import express from 'express';
import {
    registerUser,
    loginUser,
    syncUser,
    getUserProfile,
    updateProfile,
    updateSettings,
    deleteAccount,
    changePassword,
    forgotPassword,
    verifyOtp,
    resetPassword
} from '../controllers/authController.js';
import auth from '../middleware/auth.js';

const router = express.Router();

router.post('/register', registerUser);
router.post('/login', loginUser);
router.get('/me', auth, getUserProfile);
router.post('/sync', syncUser);
router.put('/profile', auth, updateProfile);
router.put('/settings', auth, updateSettings);
router.put('/change-password', auth, changePassword);
router.delete('/account', auth, deleteAccount);

// OTP Password Reset
router.post('/forgot-password', forgotPassword);
router.post('/verify-otp', verifyOtp);
router.post('/reset-password', resetPassword);

export default router;
