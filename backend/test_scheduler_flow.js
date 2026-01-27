import mongoose from 'mongoose';
import dotenv from 'dotenv';
import AssignedTask from './models/AssignedTask.js';
import ScheduledTask from './models/ScheduledTask.js';
import Connection from './models/Connection.js';
import { generateDailyTasks } from './services/scheduler.js';

dotenv.config();

const runTest = async () => {
    try {
        console.log('Connecting to DB...');
        await mongoose.connect(process.env.MONGO_URI);
        console.log('Connected.');

        // 1. Create Mock Connection
        console.log('Creating Mock Connection...');
        const conn = await Connection.create({
            patientId: 'TEST_PATIENT_' + Date.now(),
            doctorId: 'TEST_DOCTOR_' + Date.now(),
            problem: 'Scheduler Test',
            message: 'Testing',
            status: 'accepted'
        });

        // 2. Create Assigned Task (Daily)
        console.log('Creating AssignedTask...');
        const task = await AssignedTask.create({
            connectionId: conn._id,
            videoId: new mongoose.Types.ObjectId(), // Fake ID
            videoTitle: 'Test Video',
            youtubeId: 'xyz123',
            scheduling: {
                frequency: 'Daily',
                startDate: new Date(), // Starts Today
                status: 'Active'
            }
        });

        // 3. Run Scheduler
        console.log('Running Scheduler Generator...');
        await generateDailyTasks();

        // 4. Verify Generation
        console.log('Verifying ScheduledTask existence...');
        const today = new Date();
        today.setHours(0, 0, 0, 0);

        const scheduled = await ScheduledTask.findOne({
            originalTaskId: task._id,
            scheduledDate: today
        });

        if (scheduled) {
            console.log('SUCCESS: ScheduledTask created!', scheduled._id);
            console.log('Status:', scheduled.status);
        } else {
            console.error('FAILURE: ScheduledTask NOT found!');
        }

        // 5. Cleanup
        console.log('Cleaning up...');
        await AssignedTask.deleteOne({ _id: task._id });
        await ScheduledTask.deleteMany({ originalTaskId: task._id });
        await Connection.deleteOne({ _id: conn._id });

        console.log('Done.');
        process.exit(0);

    } catch (err) {
        console.error('Test Failed:', err);
        process.exit(1);
    }
};

runTest();
