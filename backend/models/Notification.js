import mongoose from 'mongoose';

const NotificationSchema = new mongoose.Schema({
    userId: {
        type: String, // Recipient ID (Doctor)
        required: true
    },
    senderId: {
        type: String, // Sender ID (Patient)
        required: true
    },
    connectionId: {
        type: String,
        required: true
    },
    type: {
        type: String,
        enum: ['info', 'decline', 'success', 'warning', 'patient_update', 'task_completion'],
        default: 'info'
    },
    message: {
        type: String,
        required: true
    },
    reason: {
        type: String, // Specific for decline reasons
    },
    read: {
        type: Boolean,
        default: false
    }
}, { timestamps: true });

export default mongoose.models.Notification || mongoose.model('Notification', NotificationSchema);
