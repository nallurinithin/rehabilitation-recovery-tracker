import cron from 'node-cron';
import { generateDailyTasks, processTaskLifecycle } from './services/scheduler.js';

const initCronJobs = () => {
    console.log('Initializing Cron Jobs...');

    // 1. Daily Task Generator - Runs at 00:01 (IST best effort if server is local, else 00:01 server time)
    // To be safe, running this more frequently (e.g. every hour) is also fine as it's idempotent.
    // "0 * * * *" means every hour.
    cron.schedule('0 * * * *', () => {
        console.log('Running Hourly Schedule Check...');
        generateDailyTasks();
    });

    // 2. Lifecycle Processor - Runs every 15 minutes
    // Checks for missed/expired tasks
    cron.schedule('*/15 * * * *', () => {
        console.log('Running Lifecycle Worker...');
        processTaskLifecycle();
    });

    // Run immediately on startup to catch up if missed
    generateDailyTasks();
    processTaskLifecycle();
};

export default initCronJobs;
