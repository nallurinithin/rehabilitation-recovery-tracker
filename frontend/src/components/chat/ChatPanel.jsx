import React, { useState, useEffect } from 'react';
import axios from 'axios';
import { ArrowLeft, MessageCircle } from 'lucide-react';
import SlidePanel from '../common/SlidePanel';
import ChatWindow from './ChatWindow';

const ChatPanel = ({ isOpen, onClose, currentUserRole }) => {
    const [view, setView] = useState('list'); // 'list' or 'chat'
    const [connections, setConnections] = useState([]);
    const [selectedConnection, setSelectedConnection] = useState(null);
    const [loading, setLoading] = useState(false);

    useEffect(() => {
        if (isOpen && view === 'list') {
            fetchConnections();
        }
    }, [isOpen, view, currentUserRole]);

    const fetchConnections = async () => {
        setLoading(true);
        try {
            const token = localStorage.getItem('token');
            const endpoint = currentUserRole === 'patient'
                ? `${import.meta.env.VITE_API_URL}/api/doctors/active-doctors`
                : `${import.meta.env.VITE_API_URL}/api/doctors/active-patients`;

            const res = await axios.get(endpoint, {
                headers: { 'x-auth-token': token }
            });
            setConnections(res.data);
        } catch (err) {
            console.error("Failed to fetch chat connections", err);
        } finally {
            setLoading(false);
        }
    };

    const handleSelectConnection = (conn) => {
        setSelectedConnection(conn);
        setView('chat');
    };

    const handleBack = () => {
        setSelectedConnection(null);
        setView('list');
        fetchConnections(); // Refresh list to update any unread status (if implemented later)
    };

    const getDisplayName = (conn) => {
        if (currentUserRole === 'patient') {
            return `Dr. ${conn.doctor?.lastName || 'Unknown'}`;
        }
        return `${conn.patient?.firstName} ${conn.patient?.lastName}`;
    };

    const getDisplayInfo = (conn) => {
        return conn.problem || 'General';
    };

    return (
        <SlidePanel
            isOpen={isOpen}
            onClose={onClose}
            title={
                view === 'chat' && selectedConnection ? (
                    <div className="flex items-center gap-2">
                        <button onClick={handleBack} className="p-1 hover:bg-gray-100 dark:hover:bg-slate-800 rounded-full">
                            <ArrowLeft size={20} />
                        </button>
                        <span>{getDisplayName(selectedConnection)}</span>
                    </div>
                ) : "Messages"
            }
            width="w-full md:w-[450px]"
        >
            {view === 'list' ? (
                <div className="h-full overflow-y-auto bg-gray-50 dark:bg-slate-900">
                    {loading ? (
                        <div className="flex justify-center p-8">
                            <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-indigo-600"></div>
                        </div>
                    ) : connections.length === 0 ? (
                        <div className="flex flex-col items-center justify-center h-64 text-gray-500">
                            <MessageCircle size={48} className="mb-2 opacity-20" />
                            <p>No active connections found.</p>
                        </div>
                    ) : (
                        <div className="divide-y divide-gray-100 dark:divide-slate-800">
                            {connections.map((conn) => (
                                <button
                                    key={conn.connectionId}
                                    onClick={() => handleSelectConnection(conn)}
                                    className="w-full text-left p-4 hover:bg-white dark:hover:bg-slate-800 transition-colors flex items-center justify-between group"
                                >
                                    <div>
                                        <h3 className="font-semibold text-gray-800 dark:text-gray-100">
                                            {getDisplayName(conn)}
                                        </h3>
                                        <p className="text-sm text-gray-500 dark:text-gray-400">
                                            {getDisplayInfo(conn)}
                                        </p>
                                    </div>
                                    <div className="text-gray-300 group-hover:text-indigo-500 transition-colors">
                                        <MessageCircle size={20} />
                                    </div>
                                </button>
                            ))}
                        </div>
                    )}
                </div>
            ) : (
                selectedConnection && (
                    <ChatWindow
                        connectionId={selectedConnection.connectionId}
                        recipientName={getDisplayName(selectedConnection)}
                        currentUserRole={currentUserRole}
                        onClose={onClose} // Optional: allows closing entire panel from chat
                    />
                )
            )}
        </SlidePanel>
    );
};

export default ChatPanel;
