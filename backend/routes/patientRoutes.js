import express from 'express';
import multer from 'multer';
import path from 'path';
import { fileURLToPath } from 'url';
import auth from '../middleware/auth.js';
import PatientUpdate from '../models/PatientUpdate.js';
import AssignedTask from '../models/AssignedTask.js';
import Connection from '../models/Connection.js';
import ManualTask from '../models/ManualTask.js';
import Notification from '../models/Notification.js';
import User from '../models/User.js';
import ScheduledTask from '../models/ScheduledTask.js';

const router = express.Router();
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Multer Configuration
const storage = multer.diskStorage({
    destination: (req, file, cb) => {
        cb(null, path.join(__dirname, '../uploads/'));
    },
    filename: (req, file, cb) => {
        const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1E9);
        cb(null, uniqueSuffix + path.extname(file.originalname));
    }
});

const fileFilter = (req, file, cb) => {
    const allowedTypes = ['image/jpeg', 'image/png', 'application/pdf'];
    if (allowedTypes.includes(file.mimetype)) {
        cb(null, true);
    } else {
        cb(new Error('Invalid file type. Only JPG, PNG and PDF are allowed.'), false);
    }
};

const upload = multer({
    storage: storage,
    fileFilter: fileFilter,
    limits: { fileSize: 5 * 1024 * 1024 } // 5MB limit
});

// @route   POST /api/patient/update
// @desc    Submit pain level and optional files (Singleton Pattern with Merge)
router.post('/update', [auth, upload.array('files', 3)], async (req, res) => {
    try {
        const { connectionId, painLevel, note } = req.body;
        console.log('DEBUG: /api/patient/update called. Body:', req.body, 'Files:', req.files?.length);


        if (!connectionId) {
            return res.status(400).json({ msg: 'Connection ID is required.' });
        }

        // Verify connection belongs to user
        const connection = await Connection.findById(connectionId);
        if (!connection || connection.patientId.toString() !== req.user.id) {
            return res.status(403).json({ msg: 'Not authorized for this connection.' });
        }

        const filesData = req.files.map(f => ({
            originalName: f.originalname,
            filename: f.filename,
            path: `/uploads/${f.filename}`,
            mimeType: f.mimetype
        }));

        // Singleton Logic: Find existing update
        let update = await PatientUpdate.findOne({ connectionId });

        if (update) {
            // MERGE: Update existing record
            if (painLevel !== undefined && painLevel !== null && painLevel !== '') {
                update.painLevel = painLevel;
            }
            if (filesData.length > 0) {
                // Append new files to existing ones
                update.files.push(...filesData);
            }
            if (note) {
                update.note = note;
            }

            await update.save();
        } else {
            // CREATE: New record
            update = new PatientUpdate({
                connectionId,
                painLevel: (painLevel !== undefined && painLevel !== '') ? painLevel : -1,
                files: filesData,
                note
            });
            await update.save();
        }



        // --- NOTIFICATION COMPONENT ---
        const patient = await User.findById(req.user.id);
        if (patient && connection) {
            let notifMessage = '';
            let notifType = 'patient_update';

            if (painLevel !== undefined && painLevel !== null && painLevel !== '') {
                notifMessage = `${patient.firstName} ${patient.lastName} (ID: ${patient.patientId || 'N/A'}) updated their pain level to ${painLevel}.`;
            }
            if (filesData.length > 0) {
                const fileMsg = `Uploaded ${filesData.length} new file(s).`;
                notifMessage = notifMessage ? `${notifMessage} ${fileMsg}` : `${patient.firstName} ${patient.lastName} (ID: ${patient.patientId || 'N/A'}) ${fileMsg}`;
            }

            if (notifMessage) {
                const notification = new Notification({
                    userId: connection.doctorId, // Send to Doctor
                    senderId: req.user.id,       // From Patient
                    connectionId: connection._id,
                    type: notifType,
                    message: notifMessage,
                    read: false
                });
                await notification.save();
            }
        }
        // -----------------------------

        res.json(update);

    } catch (err) {
        console.error(err.message);
        res.status(500).send('Server Error');
    }
});




// @route   GET /api/patient/progress/:connectionId
// @desc    Get patient progress summary
router.get('/progress/:connectionId', auth, async (req, res) => {
    try {
        console.log(`DEBUG: /progress hit with id ${req.params.connectionId}`);
        const { connectionId } = req.params;

        const connection = await Connection.findById(connectionId);
        if (!connection) return res.status(404).json({ msg: 'Connection not found' });
        if (connection.patientId.toString() !== req.user.id) return res.status(403).json({ msg: 'Not authorized' });

        const [updates, assignedTasks, manualTasks] = await Promise.all([
            PatientUpdate.find({ connectionId }).sort({ createdAt: 1 }),
            AssignedTask.find({ connectionId }),
            ManualTask.find({ connectionId })
        ]);

        const painTrend = updates.filter(u => u.painLevel >= 0).map(u => ({
            date: u.createdAt,
            value: u.painLevel
        }));

        const totalVideoTasks = assignedTasks.length;
        const completedVideoTasks = assignedTasks.filter(t => t.isCompleted).length;
        const totalManualTasks = manualTasks.length;
        const completedManualTasks = manualTasks.filter(t => t.status === 'Completed').length;

        const stats = {
            tasksCompleted: completedManualTasks,
            totalTasks: totalManualTasks,
            exercisesCompleted: completedVideoTasks,
            totalExercises: totalVideoTasks,
        };

        const now = new Date();
        const sevenDaysAgo = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
        const updatesLast7Days = updates.filter(u => new Date(u.createdAt) >= sevenDaysAgo);

        // Filter for Task Completion Updates ONLY
        const taskUpdates = updatesLast7Days.filter(u => u.note === "Patient has completed assigned exercises.");
        const uniqueDaysSet = new Set(taskUpdates.map(u => new Date(u.createdAt).toDateString()));

        // Also count TODAY if there are currently completed active tasks (even if not yet notified)
        if (completedVideoTasks + completedManualTasks > 0) {
            uniqueDaysSet.add(new Date().toDateString());
        }

        const uniqueDays = uniqueDaysSet.size;

        const consistencyScore = Math.min(Math.round((uniqueDays / 7) * 100), 100);
        stats.consistency = `${consistencyScore}% this week`;

        const totalItems = totalVideoTasks + totalManualTasks;
        const completedItems = completedVideoTasks + completedManualTasks;
        const completionRate = totalItems > 0 ? (completedItems / totalItems) * 100 : 0;
        const latestPain = painTrend.length > 0 ? painTrend[painTrend.length - 1].value : 5;
        const painScore = Math.max(0, Math.min(100, (11 - latestPain) * 10));

        // Custom Logic: If no tasks completed, score should be 0
        const recoveryScore = completedItems === 0 ? 0 : Math.round((consistencyScore * 0.4) + (completionRate * 0.3) + (painScore * 0.3));

        res.json({ recoveryScore, painTrend, stats });
    } catch (err) {
        console.error(err.message);
        res.status(500).send('Server Error');
    }
});

// @route   POST /api/patient/notify-tasks
// @desc    Notify doctor about task completion
router.post('/notify-tasks', auth, async (req, res) => {
    try {
        const { connectionId, completedTaskIds } = req.body;

        if (!connectionId) {
            return res.status(400).json({ msg: 'Connection ID is required.' });
        }

        // Verify connection belongs to user
        const connection = await Connection.findById(connectionId);
        if (!connection || connection.patientId.toString() !== req.user.id) {
            return res.status(403).json({ msg: 'Not authorized for this connection.' });
        }

        // Create a Patient Update entry specifically for tasks
        // We can use a special indicator in 'note' or just generic text
        const update = new PatientUpdate({
            connectionId,
            painLevel: -1, // Indicator for "Just Task Update" or handles in frontend
            files: [],
            note: "Patient has completed assigned exercises."
        });

        await update.save();
        res.json(update);

    } catch (err) {
        console.error(err.message);
        res.status(500).send('Server Error');
    }
});

// @route   GET /api/patient/tasks/:connectionId
// @desc    Get TODAY's assigned tasks (Scheduled Instances) with Smart Reset
router.get('/tasks/:connectionId', auth, async (req, res) => {
    try {
        const { connectionId } = req.params;
        const today = new Date();
        today.setHours(0, 0, 0, 0);

        // Fetch ScheduledTasks for this connection, specifically Video Tasks
        const tasks = await ScheduledTask.find({
            connectionId,
            taskType: 'AssignedTask',
            scheduledDate: { $lte: today }, // Today or earlier
            status: { $in: ['scheduled', 'active', 'missed', 'completed'] }
        }).populate('originalTaskId').sort({ scheduledDate: -1 });

        const now = new Date();

        // Adapter to match Frontend Expectation + Smart Reset Logic
        const response = tasks.map(t => {
            const def = t.originalTaskId || {};
            let isCompleted = t.status === 'completed';

            // SMART SCHEDULING: Reset Logic
            // If completed, check if enough time has passed to reset it
            if (isCompleted && t.completedAt && def.resetIntervalSeconds) {
                const resetTime = new Date(t.completedAt.getTime() + (def.resetIntervalSeconds * 1000));

                // If now is past the reset time, return as Pending
                if (now > resetTime) {
                    isCompleted = false;
                }
            } else if (t.status === 'completed' && !def.resetIntervalSeconds) {
                // If legacy task without resetInterval, default to 24h reset logic implicitly by creating 'resetDisplay'
                // But for logic here, we stick to status unless overridden.
            }

            // Filter out old completed tasks from previous days IF they are not effectively "reset" (pending)
            // But actually, ScheduledTasks are daily instances. 
            // If it's from yesterday and completed, and reset time passed, does it show up today?
            // The NEW system creates a NEW instance for today. 
            // So this instance is technically "Yesterday's".
            // We should ideally only return TODAY's instance.
            // But if the scheduler failed or hasn't run, we might want to show yesterday's?
            // Let's stick to: Show if date is today OR if it's not completed (missed).
            // If completed and from yesterday, hide it (new one should exist).

            const tDate = new Date(t.scheduledDate);
            tDate.setHours(0, 0, 0, 0);
            const isToday = tDate.getTime() === today.getTime();

            if (!isToday && t.status === 'completed') return null; // Hide past completed

            return {
                _id: t._id, // Instance ID
                originalTaskId: t.originalTaskId?._id,
                videoTitle: t.titleSnapshot,
                youtubeId: t.videoUrlSnapshot,
                isCompleted: isCompleted,
                status: isCompleted ? 'Completed' : 'Pending',
                scheduledDate: t.scheduledDate,
                // Pass reset info for UI
                resetIntervalSeconds: def.resetIntervalSeconds || 86400,
                frequencyHours: (def.resetIntervalSeconds || 86400) / 3600
            };
        }).filter(Boolean); // Remove nulls

        res.json(response);
    } catch (err) {
        console.error(err.message);
        res.status(500).send('Server Error');
    }
});

// @route   PUT /api/patient/task/:taskId/complete
// @desc    Mark task INSTANCE as complete
router.put('/task/:taskId/complete', auth, async (req, res) => {
    try {
        const task = await ScheduledTask.findById(req.params.taskId);
        if (!task) return res.status(404).json({ msg: 'Task instance not found' });

        task.status = 'completed';
        task.completedAt = new Date(); // Update timestamp for reset logic
        await task.save();

        res.json(task);
    } catch (err) {
        console.error(err.message);
        res.status(500).send('Server Error');
    }
});



// @route   GET /api/patient/manual-tasks/:connectionId
// @desc    Get TODAY's manual tasks
router.get('/manual-tasks/:connectionId', auth, async (req, res) => {
    try {
        const { connectionId } = req.params;
        const today = new Date();
        today.setHours(0, 0, 0, 0);

        const tasks = await ScheduledTask.find({
            connectionId,
            taskType: 'ManualTask',
            scheduledDate: { $lte: today },
            status: { $in: ['scheduled', 'active', 'missed', 'completed'] }
        }).sort({ scheduledDate: -1 });

        // Filter logic: Only show completed if from today.
        const visibleTasks = tasks.filter(t => {
            if (t.status === 'completed') {
                const tDate = new Date(t.scheduledDate);
                tDate.setHours(0, 0, 0, 0);
                return tDate.getTime() === today.getTime();
            }
            return true;
        });

        // Adapter
        const response = await Promise.all(visibleTasks.map(async t => {
            // We need 'description', 'type', 'frequency' which are on the Original ManualTask
            // Efficiently, we should have populated this. reliable fallback: fetch or duplicate data.
            // For now, let's fetch original to get static details (description, type).
            // Optimization: In scheduler, we could snapshot description/type too.
            // Or just populate here.

            const original = await ManualTask.findById(t.originalTaskId);

            return {
                _id: t._id,
                title: t.titleSnapshot,
                description: original ? original.description : '',
                type: original ? original.type : 'Exercise',
                status: t.status === 'completed' ? 'Completed' : 'Pending', // Frontend expects 'Completed'/'Pending'
                isCompleted: t.status === 'completed',
                frequency: original ? original.scheduling?.frequency : 'Daily'
            };
        }));

        res.json(response);
    } catch (err) {
        console.error(err.message);
        res.status(500).send('Server Error');
    }
});

// @route   PUT /api/patient/manual-tasks/:taskId/complete
// @desc    Mark manual task INSTANCE as completed
router.put('/manual-tasks/:taskId/complete', auth, async (req, res) => {
    try {
        const task = await ScheduledTask.findById(req.params.taskId);
        if (!task) return res.status(404).json({ msg: 'Task not found' });

        task.status = 'completed';
        task.completedAt = new Date();
        await task.save();

        res.json(task);
    } catch (err) {
        console.error(err.message);
        res.status(500).send('Server Error');
    }
});



export default router;
