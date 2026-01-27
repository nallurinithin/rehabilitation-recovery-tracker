import mongoose from 'mongoose';

const AssignedTaskSchema = new mongoose.Schema({
    connectionId: { type: mongoose.Schema.Types.ObjectId, ref: 'Connection', required: true },
    videoId: { type: mongoose.Schema.Types.ObjectId, ref: 'Video', required: true },
    videoTitle: { type: String }, // Cache
    youtubeId: { type: String },  // Cache

    // Scheduling Configuration
    scheduling: {
        frequency: {
            type: String,
            enum: ['Daily', 'Alternate Days', 'Custom'],
            default: 'Daily'
        },
        customDays: [{ type: Number }], // 0=Sun, 1=Mon, etc. (for Custom frequency)
        startDate: { type: Date, default: Date.now },
        endDate: { type: Date }
    },

    // Status of the ASSIGNMENT (not just a single task instance)
    status: {
        type: String,
        enum: ['Active', 'Paused', 'Archived'],
        default: 'Active'
    },

    // Legacy/Fallback (Optional, keep for backward compatibility if needed)
    frequencyHours: { type: Number, default: 24 },
    resetIntervalSeconds: { type: Number, default: 86400 },
    isCompleted: { type: Boolean, default: false }, // Legacy: tracks "latest" completion
    lastCompletedAt: { type: Date }
}, { timestamps: true });

export default mongoose.model('AssignedTask', AssignedTaskSchema);
