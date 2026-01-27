import mongoose from 'mongoose';

const ScheduledTaskSchema = new mongoose.Schema({
    // Link to the definition
    originalTaskId: { type: mongoose.Schema.Types.ObjectId, required: true, refPath: 'taskType' },
    taskType: { type: String, required: true, enum: ['AssignedTask', 'ManualTask'] },

    // Context
    connectionId: { type: mongoose.Schema.Types.ObjectId, ref: 'Connection', required: true },
    patientId: { type: String, required: true }, // Store Patient ID string or ObjectId depending on system usage

    // Scheduling Info
    scheduledDate: { type: Date, required: true }, // Midnight of the day scheduled

    // State of THIS specific instance
    status: {
        type: String,
        enum: ['scheduled', 'active', 'completed', 'skipped', 'expired', 'missed'],
        default: 'scheduled'
    },

    completedAt: { type: Date },
    skippedReason: { type: String },

    // Snapshot of crucial info (in case original is modified)
    titleSnapshot: { type: String },
    videoUrlSnapshot: { type: String }

}, { timestamps: true });

// Prevent duplicate generation for same task on same day
ScheduledTaskSchema.index({ originalTaskId: 1, scheduledDate: 1 }, { unique: true });

export default mongoose.model('ScheduledTask', ScheduledTaskSchema);
