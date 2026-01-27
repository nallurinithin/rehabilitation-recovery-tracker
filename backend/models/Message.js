import mongoose from 'mongoose';

const messageSchema = new mongoose.Schema({
    connectionId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Connection',
        required: true
    },
    senderId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User',
        required: true
    },
    senderRole: {
        type: String,
        enum: ['patient', 'doctor'],
        required: true
    },
    // Snapshot context in case connection details change
    patientId: { type: String, required: true },
    doctorId: { type: String, required: true },
    problemDomain: { type: String, required: true },

    message: { type: String, required: true },
    read: { type: Boolean, default: false },
    createdAt: { type: Date, default: Date.now },

    // Soft Delete / Hide Flags
    deletedByPatient: { type: Boolean, default: false },
    deletedByDoctor: { type: Boolean, default: false }
});

const Message = mongoose.model('Message', messageSchema);
export default Message;
