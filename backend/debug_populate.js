import mongoose from 'mongoose';
import dotenv from 'dotenv';
import AssignedTask from './models/AssignedTask.js';
import Connection from './models/Connection.js';
import Video from './models/Video.js'; // Ensure Video is registered

dotenv.config();

const debug = async () => {
    try {
        await mongoose.connect(process.env.MONGO_URI);
        console.log('Connected.');

        // 1. Create Data
        const conn = await Connection.create({
            patientId: 'DebugPat',
            doctorId: 'DebugDoc',
            problem: 'Debug',
            message: 'Debug',
            status: 'accepted'
        });
        console.log('Connection Created:', conn._id);

        const task = await AssignedTask.create({
            connectionId: conn._id,
            videoId: new mongoose.Types.ObjectId(),
            videoTitle: 'Debug Video',
            youtubeId: '123',
            status: 'Active',
            scheduling: { frequency: 'Daily', startDate: new Date() }
        });
        console.log('Task Created:', task._id);

        // 2. Query
        const tasks = await AssignedTask.find({ _id: task._id }).populate('connectionId');
        console.log('Tasks Found:', tasks.length);
        if (tasks.length > 0) {
            console.log('Populated Connection:', tasks[0].connectionId);
            if (!tasks[0].connectionId) console.log('Connection is NULL/Undefined!');
        }

        // Cleanup
        await Connection.deleteOne({ _id: conn._id });
        await AssignedTask.deleteOne({ _id: task._id });
        process.exit(0);
    } catch (e) {
        console.error(e);
        process.exit(1);
    }
}
debug();
