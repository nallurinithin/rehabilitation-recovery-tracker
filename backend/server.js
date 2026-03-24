import express from 'express';
import dotenv from 'dotenv';
import cors from 'cors';
import mongoose from 'mongoose';
import http from 'http';
import { Server } from 'socket.io';
import jwt from 'jsonwebtoken';
import path from 'path';
import { fileURLToPath } from 'url';
import fs from 'fs';

import authRoutes from './routes/authRoutes.js';
import doctorRoutes from './routes/doctorRoutes.js';
import notificationRoutes from './routes/notificationRoutes.js';
import videoRoutes from './routes/videoRoutes.js';
import patientRoutes from './routes/patientRoutes.js';
import chatRoutes from './routes/chatRoutes.js';
import contactRoutes from './routes/contactRoutes.js';
import Message from './models/Message.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

dotenv.config();

// Ensure uploads directory exists
const uploadDir = path.join(__dirname, 'uploads');
if (!fs.existsSync(uploadDir)) {
    fs.mkdirSync(uploadDir);
}

const app = express();
const server = http.createServer(app);

// Socket.io Setup
const io = new Server(server, {
    cors: {
        origin: '*',
        methods: ['GET', 'POST']
    }
});

// Middleware
app.use(cors({
    origin: '*',
    methods: ['GET', 'POST', 'PUT', 'DELETE'],
    allowedHeaders: ['Content-Type', 'Authorization', 'x-auth-token']
}));
app.use(express.json());
app.use('/uploads', express.static(path.join(__dirname, 'uploads')));

// Debug Logging
app.use((req, res, next) => {
    console.log(`${new Date().toISOString()} - ${req.method} ${req.url}`);
    next();
});

// Routes
app.get('/', (req, res) => {
    res.send('API is running...');
});

app.use('/api/auth', authRoutes);
app.use('/api/doctors', doctorRoutes);
app.use('/api/notifications', notificationRoutes);
app.use('/api/videos', videoRoutes);
app.use('/api/patient', patientRoutes);
app.use('/api/chat', chatRoutes);
app.use('/api/contact', contactRoutes);

import User from './models/User.js';
import Connection from './models/Connection.js';

// Socket.io Logic
io.use((socket, next) => {
    const token = socket.handshake.auth.token || socket.handshake.query.token;
    if (token) {
        jwt.verify(token, process.env.JWT_SECRET, (err, decoded) => {
            if (err) return next(new Error('Authentication error'));
            socket.user = decoded.user || decoded;
            next();
        });
    } else {
        next(new Error('Authentication error'));
    }
});

io.on('connection', (socket) => {
    console.log('User Connected:', socket.user.id);

    // Join room based on Connection ID
    socket.on('join_room', async (connectionId) => {
        try {
            // Security Check: Ensure user belongs to this connection
            const valUser = await User.findById(socket.user.id);
            const connection = await Connection.findById(connectionId);

            if (!valUser || !connection) {
                console.error(`Join Error: User or Connection not found. User: ${socket.user.id}, Conn: ${connectionId}`);
                socket.emit('error', { message: 'Connection not found' });
                return;
            }

            let isAuthorized = false;
            if (valUser.role === 'patient') {
                isAuthorized = (connection.patientId === valUser.patientId || connection.patientId === String(valUser._id));
            } else if (valUser.role === 'doctor') {
                isAuthorized = (connection.doctorId === valUser.doctorId || connection.doctorId === String(valUser._id));
            }

            if (isAuthorized) {
                socket.join(connectionId);
                console.log(`User ${valUser.email} (${valUser.role}) joined room: ${connectionId}`);
            } else {
                console.warn(`Unauthorized join attempt by ${valUser.email} for room ${connectionId}`);
                console.warn(`Expected: ${valUser.patientId} or ${valUser._id}, Got: ${connection.patientId}`);
                socket.emit('error', { message: 'Unauthorized access to this chat' });
            }
        } catch (err) {
            console.error('Join Room Error:', err);
            socket.emit('error', { message: 'Server error during join' });
        }
    });

    // Send Message
    socket.on('send_message', async (data) => {
        // data: { connectionId, message, clientMsgId }
        const { connectionId, message, clientMsgId } = data;

        try {
            const valUser = await User.findById(socket.user.id);
            const connection = await Connection.findById(connectionId);

            if (!valUser || !connection) return;

            // Verify sender is part of connection (Double check)
            let isAuthorized = false;
            if (valUser.role === 'patient') {
                isAuthorized = (connection.patientId === valUser.patientId || connection.patientId === String(valUser._id));
            } else if (valUser.role === 'doctor') {
                isAuthorized = (connection.doctorId === valUser.doctorId || connection.doctorId === String(valUser._id));
            }

            if (!isAuthorized) {
                console.warn(`Unauthorized send attempt by ${valUser.email}`);
                return;
            }

            // Save to DB with full context
            const newMessage = new Message({
                connectionId,
                senderId: valUser._id,
                senderRole: valUser.role,
                patientId: connection.patientId,
                doctorId: connection.doctorId,
                problemDomain: connection.problem,
                message,
                createdAt: new Date(),
                read: false,
                deletedByPatient: false,
                deletedByDoctor: false
            });
            await newMessage.save();

            // Emit to Room (Echo clientMsgId for deduplication)
            const emissionData = newMessage.toObject();
            if (clientMsgId) {
                emissionData.clientMsgId = clientMsgId;
            }

            io.to(connectionId).emit('receive_message', emissionData);

        } catch (err) {
            console.error('Socket Message Error:', err);
        }
    });

    // Mark as Read
    socket.on('mark_read', async (data) => {
        const { connectionId, role } = data;
        try {
            // Update all messages where sender is NOT role
            await Message.updateMany(
                { connectionId, senderRole: { $ne: role }, read: false },
                { $set: { read: true } }
            );

            // Notify other user
            io.to(connectionId).emit('messages_read', { readerRole: role });
        } catch (err) {
            console.error(err);
        }
    });

    socket.on('disconnect', () => {
        console.log('User Disconnected', socket.id);
    });
});

// Database Connection
const connectDB = async () => {
    try {
        const mongoUri = process.env.MONGO_URI;
        if (!mongoUri) {
            throw new Error('MONGO_URI is not set');
        }

        // If the URI doesn't specify a database (e.g. ends with "/" or "/?"), MongoDB defaults to "test".
        // Default to the project DB name to avoid writing to the wrong database.
        let uriDbName = '';
        try {
            const parsed = new URL(mongoUri);
            uriDbName = (parsed.pathname || '').replace(/^\//, '').trim();
        } catch {
            // Ignore parse failures; we'll just not infer dbName.
        }

        const options = {};
        if (!uriDbName) {
            options.dbName = process.env.MONGO_DB_NAME || 'rehabtracer';
        }

        await mongoose.connect(mongoUri, options);
        console.log(`MongoDB Connected Successfully (db: ${mongoose.connection.name})`);
    } catch (err) {
        console.error('MongoDB Connection Failed:', err.message);
        process.exit(1);
    }
};

import initCronJobs from './cronJob.js';

const PORT = process.env.PORT || 5000;

const startServer = async () => {
    await connectDB();
    initCronJobs();

    server.on('error', (err) => {
        if (err && err.code === 'EADDRINUSE') {
            console.error(`Port ${PORT} is already in use. Stop the other process or change PORT in .env.`);
        } else {
            console.error('Server error:', err);
        }
        process.exit(1);
    });

    server.listen(PORT, () => {
        console.log(`Server running on port ${PORT}`);
    });
};

startServer();

// Graceful shutdown — release port on SIGINT/SIGTERM
const shutdown = () => {
    console.log('Shutting down gracefully...');
    server.close(() => {
        mongoose.connection.close(false).then(() => {
            console.log('MongoDB connection closed.');
            process.exit(0);
        });
    });
    // Force exit after 3s if graceful close hangs
    setTimeout(() => process.exit(0), 3000);
};
process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
// Nodemon sends SIGUSR2 before restart
process.once('SIGUSR2', () => {
    server.close(() => {
        process.kill(process.pid, 'SIGUSR2');
    });
});
