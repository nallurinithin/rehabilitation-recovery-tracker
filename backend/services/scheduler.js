import ScheduledTask from '../models/ScheduledTask.js';
import AssignedTask from '../models/AssignedTask.js';
import ManualTask from '../models/ManualTask.js';
import Connection from '../models/Connection.js'; // Ensure Model is registered for populate

// Helper to get Start of Day
const getStartOfDay = (date = new Date()) => {
    const d = new Date(date);
    d.setHours(0, 0, 0, 0);
    return d;
};

// Check if a task should run today based on frequency
const shouldScheduleToday = (task, today) => {
    const { scheduling } = task;
    if (!scheduling) return true; // Default to run if no scheduling defined (legacy)

    const startDate = new Date(scheduling.startDate);
    if (today < getStartOfDay(startDate)) return false; // Hasn't started yet

    if (scheduling.endDate) {
        const endDate = new Date(scheduling.endDate);
        if (today > endDate) return false; // Already ended
    }

    if (scheduling.frequency === 'Daily') {
        return true;
    }

    if (scheduling.frequency === 'Alternate Days') {
        const diffTime = Math.abs(today - getStartOfDay(startDate));
        const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
        return diffDays % 2 === 0;
    }

    if (scheduling.frequency === 'Custom') {
        const dayOfWeek = today.getDay(); // 0 = Sun, 1 = Mon...
        return scheduling.customDays && scheduling.customDays.includes(dayOfWeek);
    }

    return false;
};

export const generateDailyTasks = async () => {
    console.log('Running Task Generation...');
    const today = getStartOfDay(); // 00:00:00 today

    try {
        // 1. Fetch Active Definitions with Connection info
        const assignedTasks = await AssignedTask.find({ status: 'Active' })
            .populate('videoId')
            .populate('connectionId');

        const manualTasks = await ManualTask.find({ status: 'Active' })
            .populate('connectionId');

        let createdCount = 0;

        // 2. Process Assigned Video Tasks
        for (const task of assignedTasks) {
            // Robustness: Handle both populated object and ObjectId
            let conn = task.connectionId;
            if (!conn) continue; // Should not happen if required, but safety first

            // If populate failed or wasn't used/full, conn might be an ObjectId (or look like one)
            // or if it's an object but missing patientId (partial select?)
            if (!conn.patientId) {
                // Fetch manually to be safe
                conn = await Connection.findById(conn); // Mongoose handles ID or Object with _id
            }

            if (!conn || !conn.patientId) {
                console.warn(`Scheduler: Connection not found or missing patientId for Task ${task._id}`);
                continue;
            }

            if (shouldScheduleToday(task, today)) {
                // ... rest of logic checks existing
                const existing = await ScheduledTask.findOne({
                    originalTaskId: task._id,
                    scheduledDate: today
                });

                if (!existing) {
                    await ScheduledTask.create({
                        originalTaskId: task._id,
                        taskType: 'AssignedTask',
                        connectionId: conn._id,
                        patientId: conn.patientId,
                        scheduledDate: today,
                        status: 'scheduled',
                        titleSnapshot: task.videoTitle || 'Assigned Exercise',
                        videoUrlSnapshot: task.youtubeId
                    });
                    createdCount++;
                }
            }
        }

        // 3. Process Manual Tasks
        for (const task of manualTasks) {
            if (!task.connectionId) continue;

            if (shouldScheduleToday(task, today)) {
                const existing = await ScheduledTask.findOne({
                    originalTaskId: task._id,
                    scheduledDate: today
                });

                if (!existing) {
                    await ScheduledTask.create({
                        originalTaskId: task._id,
                        taskType: 'ManualTask',
                        connectionId: task.connectionId._id,
                        patientId: task.connectionId.patientId,
                        scheduledDate: today,
                        status: 'scheduled',
                        titleSnapshot: task.title,
                        videoUrlSnapshot: null
                    });
                    createdCount++;
                }
            }
        }

        console.log(`Task Generation Complete. Created ${createdCount} tasks for ${today.toDateString()}`);

    } catch (err) {
        console.error('Error generating daily tasks:', err);
    }
};

// Optimization Note: To get patientId efficiently, we should probably populate 'connectionId' to access 'patientId' 
// OR just rely on the API fetching logic. For now, let's fix the patientId issue by populating connection.

export const processTaskLifecycle = async () => {
    console.log('Running Lifecycle Checks...');
    const today = getStartOfDay();

    // Find scheduled/active tasks from BEFORE today (Yesterday or older)
    // If they are not completed, mark them as 'expired' or 'missed'
    try {
        const result = await ScheduledTask.updateMany(
            {
                scheduledDate: { $lt: today },
                status: { $in: ['scheduled', 'active'] }
            },
            {
                $set: { status: 'missed' }
            }
        );
        console.log(`Lifecycle Check: Marked ${result.modifiedCount} tasks as missed.`);
    } catch (err) {
        console.error('Lifecycle Error:', err);
    }
};
