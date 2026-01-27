import express from 'express';
import auth from '../middleware/auth.js';
import Message from '../models/Message.js';
import Connection from '../models/Connection.js';

import User from '../models/User.js';

const router = express.Router();

// @route   GET /api/chat/:connectionId
// @desc    Get message history
router.get('/:connectionId', auth, async (req, res) => {
    try {
        const { connectionId } = req.params;

        // Verify connection exists
        const connection = await Connection.findById(connectionId);
        if (!connection) {
            return res.status(404).json({ msg: 'Connection not found' });
        }

        // Get full user details to access Custom IDs (patientId / doctorId)
        const user = await User.findById(req.user.id);
        if (!user) {
            return res.status(401).json({ msg: 'User not found' });
        }

        // Access Control: User must be part of the connection
        // Check based on role to be precise
        let isAuthorized = false;

        if (user.role === 'patient') {
            isAuthorized = (connection.patientId === user.patientId || connection.patientId === String(user._id));
        } else if (user.role === 'doctor') {
            isAuthorized = (connection.doctorId === user.doctorId || connection.doctorId === String(user._id));
        }

        if (!isAuthorized) {
            return res.status(403).json({ msg: 'Not authorized to view this chat' });
        }

        // Filter out deleted messages based on role
        let query = { connectionId };
        if (user.role === 'patient') {
            query.deletedByPatient = { $ne: true };
        } else if (user.role === 'doctor') {
            query.deletedByDoctor = { $ne: true };
        }

        const messages = await Message.find(query).sort({ createdAt: 1 });
        res.json(messages);

    } catch (err) {
        console.error(err.message);
        res.status(500).send('Server Error');
    }
});

// @route   PUT /api/chat/:connectionId/clear
// @desc    Clear chat history for the user (Soft Delete)
router.put('/:connectionId/clear', auth, async (req, res) => {
    try {
        const { connectionId } = req.params;
        const user = await User.findById(req.user.id);

        if (!user) return res.status(401).json({ msg: 'User not found' });

        const connection = await Connection.findById(connectionId);
        if (!connection) return res.status(404).json({ msg: 'Connection not found' });

        // Auth Check
        let isAuthorized = false;
        if (user.role === 'patient') isAuthorized = (connection.patientId === user.patientId || connection.patientId === String(user._id));
        else if (user.role === 'doctor') isAuthorized = (connection.doctorId === user.doctorId || connection.doctorId === String(user._id));

        if (!isAuthorized) return res.status(403).json({ msg: 'Not authorized' });

        // Update messages
        const updateField = user.role === 'patient' ? { deletedByPatient: true } : { deletedByDoctor: true };

        await Message.updateMany(
            { connectionId },
            { $set: updateField }
        );

        res.json({ msg: 'Chat history cleared' });
    } catch (err) {
        console.error(err.message);
        res.status(500).send('Server Error');
    }
});

export default router;
