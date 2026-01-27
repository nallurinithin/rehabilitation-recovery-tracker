import mongoose from 'mongoose';

const ManualTaskSchema = new mongoose.Schema({
    connectionId: { type: mongoose.Schema.Types.ObjectId, ref: 'Connection', required: true },
    doctorId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    title: { type: String, required: true },
    description: { type: String },
    type: { type: String, enum: ['Exercise', 'Instruction'], default: 'Exercise' },

    // Scheduling
    scheduling: {
        frequency: { type: String, enum: ['Daily', 'Alternate Days', 'Custom'], default: 'Daily' },
        customDays: [{ type: Number }],
        startDate: { type: Date, default: Date.now },
        endDate: { type: Date }
    },

    status: { type: String, enum: ['Active', 'Paused', 'Archived'], default: 'Active' },

    // Legacy/Fallback
    frequency: { type: String, enum: ['Daily', 'Alternate Days'], default: 'Daily' },
    reminderInterval: { type: Number, default: 24 },

    // Legacy/Instance tracking (managed via ScheduledTask now, but keeping for compatibility)
    instanceStatus: { type: String, enum: ['Pending', 'Completed'], default: 'Pending' },
    lastCompletedAt: { type: Date }
}, { timestamps: true });

export default mongoose.model('ManualTask', ManualTaskSchema);
