import React, { useState, useEffect } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import axios from 'axios';
import toast from 'react-hot-toast';
import { Loader, Lock, Clock, RefreshCw } from 'lucide-react';

const OtpVerificationPage = () => {
    const location = useLocation();
    const navigate = useNavigate();
    const { email, otpSentAt } = location.state || {}; // Expect email and timestamp

    const [otp, setOtp] = useState('');
    const [loading, setLoading] = useState(false);

    // Calculate initial timer based on actual send time to prevent restart on "Back" navigation
    const calculateTimeLeft = () => {
        if (!otpSentAt) return 0;
        const elapsed = Math.floor((Date.now() - otpSentAt) / 1000);
        const remaining = 60 - elapsed;
        return remaining > 0 ? remaining : 0;
    };

    const [timer, setTimer] = useState(calculateTimeLeft());

    useEffect(() => {
        if (!email) {
            toast.error("Session missing. Please start again.");
            navigate('/forgot-password');
            return;
        }

        // Only start interval if there is time left
        if (timer > 0) {
            const countdown = setInterval(() => {
                setTimer((prev) => (prev > 0 ? prev - 1 : 0));
            }, 1000);
            return () => clearInterval(countdown);
        }
    }, [email, navigate, timer]); // timer in dep array ensures effect re-evaluates stop condition

    const handleVerify = async (e) => {
        e.preventDefault();
        if (otp.length !== 6) {
            toast.error('Please enter a valid 6-digit OTP');
            return;
        }

        setLoading(true);
        try {
            const res = await axios.post(`${import.meta.env.VITE_API_URL}/api/auth/verify-otp`, { email, otp });

            if (res.data.valid) {
                toast.success('OTP Verified!');
                // Navigate to Reset Password, passing email AND OTP (needed for final verification)
                navigate('/reset-password', { state: { email, otp } });
            }
        } catch (error) {
            console.error(error);
            toast.error(error.response?.data?.message || 'Verification failed');
        } finally {
            setLoading(false);
        }
    };

    const handleResend = async () => {
        if (timer > 0) return;

        setLoading(true);
        try {
            await axios.post(`${import.meta.env.VITE_API_URL}/api/auth/forgot-password`, { email });
            toast.success('New OTP sent!');

            // Update the state with new timestamp to restart timer logic correctly
            // We use replace: true to update the current history entry or navigation context
            navigate('/verify-otp', {
                state: { email, otpSentAt: Date.now() },
                replace: true
            });
            setTimer(60);
        } catch (error) {
            toast.error('Failed to resend OTP');
        } finally {
            setLoading(false);
        }
    };

    if (!email) return null;

    return (
        <div className="min-h-screen bg-slate-50 dark:bg-slate-900 flex flex-col justify-center py-12 sm:px-6 lg:px-8">
            <div className="sm:mx-auto sm:w-full sm:max-w-md">
                <h2 className="mt-6 text-center text-3xl font-extrabold text-slate-900 dark:text-white">
                    Verify OTP
                </h2>
                <p className="mt-2 text-center text-sm text-slate-600 dark:text-slate-400">
                    Sent to <strong>{email}</strong>
                </p>
            </div>

            <div className="mt-8 sm:mx-auto sm:w-full sm:max-w-md">
                <div className="bg-white dark:bg-slate-800 py-8 px-4 shadow sm:rounded-lg sm:px-10 border border-slate-200 dark:border-slate-700">
                    <form className="space-y-6" onSubmit={handleVerify}>
                        <div>
                            <label htmlFor="otp" className="block text-sm font-medium text-slate-700 dark:text-slate-300">
                                Enter 6-digit code
                            </label>
                            <div className="mt-1 relative rounded-md shadow-sm">
                                <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                                    <Lock className="h-5 w-5 text-slate-400" />
                                </div>
                                <input
                                    id="otp"
                                    name="otp"
                                    type="text"
                                    maxLength={6}
                                    pattern="\d{6}"
                                    autoComplete="one-time-code"
                                    required
                                    value={otp}
                                    onChange={(e) => setOtp(e.target.value.replace(/\D/g, ''))} // Only numbers
                                    className="focus:ring-indigo-500 focus:border-indigo-500 block w-full pl-10 sm:text-lg tracking-widest font-mono border-gray-300 rounded-md dark:bg-slate-700 dark:border-slate-600 dark:text-white dark:placeholder-slate-400 p-2.5 text-center"
                                    placeholder="123456"
                                />
                            </div>
                        </div>

                        <div className="flex items-center justify-between text-sm">
                            <div className="flex items-center text-slate-500 dark:text-slate-400">
                                <Clock className="h-4 w-4 mr-1" />
                                {timer > 0 ? (
                                    <span>Resend in {timer}s</span>
                                ) : (
                                    <span className="text-red-500 font-medium">Expired</span>
                                )}
                            </div>
                            <button
                                type="button"
                                onClick={handleResend}
                                disabled={timer > 0 || loading}
                                className={`flex items-center font-medium ${timer > 0 ? 'text-gray-400 cursor-not-allowed' : 'text-indigo-600 hover:text-indigo-500'}`}
                            >
                                <RefreshCw className={`h-4 w-4 mr-1 ${loading && timer === 0 ? 'animate-spin' : ''}`} />
                                Resend Code
                            </button>
                        </div>

                        <button
                            type="submit"
                            disabled={loading}
                            className="w-full flex justify-center py-2 px-4 border border-transparent rounded-md shadow-sm text-sm font-medium text-white bg-indigo-600 hover:bg-indigo-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-indigo-500 disabled:opacity-50 transition-colors"
                        >
                            {loading ? <Loader className="animate-spin h-5 w-5" /> : 'Verify Code'}
                        </button>
                    </form>
                </div>
            </div>
        </div>
    );
};

export default OtpVerificationPage;
