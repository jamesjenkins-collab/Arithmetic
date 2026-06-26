import React, { useState, useEffect } from 'react';
import { subscribeToLiveSession, updateLiveSessionStatus } from '../utils/firebase';

export function LiveTeacherView({ sessionCode, user, onExit }) {
    const [sessionData, setSessionData] = useState(null);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        if (!sessionCode) return;
        const unsubscribe = subscribeToLiveSession(sessionCode, (data) => {
            setSessionData(data);
            setLoading(false);
        });
        return () => unsubscribe();
    }, [sessionCode]);

    if (loading) return <div style={{ textAlign: 'center', padding: '50px' }}>Loading Live Session...</div>;
    if (!sessionData) return <div style={{ textAlign: 'center', padding: '50px' }}>Session not found or ended. <button onClick={onExit} style={{marginLeft: '10px'}}>Back</button></div>;

    const { status, questions, students } = sessionData;
    const studentList = Object.values(students || {});

    const handleStart = async () => {
        await updateLiveSessionStatus(sessionCode, 'active');
    };

    const handleEnd = async () => {
        if (window.confirm("Are you sure you want to end this session?")) {
            await updateLiveSessionStatus(sessionCode, 'finished');
        }
    };

    return (
        <div style={{ padding: '20px', maxWidth: '1200px', margin: '0 auto' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '20px' }}>
                <button onClick={onExit} className="secondary">← Exit to Dashboard</button>
                <div style={{ textAlign: 'center' }}>
                    <div style={{ fontSize: '14px', color: '#666', textTransform: 'uppercase', letterSpacing: '0.05em' }}>Join Code</div>
                    <div style={{ fontSize: '48px', fontWeight: 'bold', letterSpacing: '0.2em', color: 'var(--primary)', lineHeight: '1' }}>
                        {sessionCode}
                    </div>
                </div>
                <div>
                    {status === 'waiting' && (
                        <button onClick={handleStart} className="primary" style={{ padding: '12px 24px', fontSize: '18px' }}>
                            Start Session
                        </button>
                    )}
                    {status === 'active' && (
                        <button onClick={handleEnd} style={{ background: '#ef4444', color: 'white', border: 'none', padding: '12px 24px', fontSize: '18px', borderRadius: '8px', cursor: 'pointer' }}>
                            End Session
                        </button>
                    )}
                </div>
            </div>

            {status === 'waiting' ? (
                <div className="dashboard-card" style={{ textAlign: 'center', padding: '40px' }}>
                    <h2 style={{ fontSize: '24px', marginBottom: '20px' }}>Waiting for students to join...</h2>
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: '15px', justifyContent: 'center' }}>
                        {studentList.length === 0 ? (
                            <p style={{ color: '#666' }}>No one has joined yet. Ask them to enter the code above!</p>
                        ) : (
                            studentList.map((s, i) => (
                                <div key={i} style={{ background: '#f1f5f9', padding: '10px 20px', borderRadius: '20px', fontSize: '18px', fontWeight: 'bold' }}>
                                    👤 {s.name}
                                </div>
                            ))
                        )}
                    </div>
                    <div style={{ marginTop: '30px', color: '#666' }}>Total Joined: {studentList.length}</div>
                </div>
            ) : (
                <div className="dashboard-card" style={{ padding: 0 }}>
                    <table style={{ width: '100%', borderCollapse: 'collapse' }}>
                        <thead style={{ background: '#f8fafc' }}>
                            <tr style={{ textAlign: 'left' }}>
                                <th style={{ padding: '15px', width: '200px' }}>Student</th>
                                <th style={{ padding: '15px' }}>Progress Grid</th>
                                <th style={{ padding: '15px', textAlign: 'right', width: '100px' }}>Score</th>
                            </tr>
                        </thead>
                        <tbody>
                            {studentList.map((s, i) => {
                                const prog = s.progress || {};
                                let score = 0;
                                
                                return (
                                    <tr key={i} style={{ borderBottom: '1px solid #f1f5f9' }}>
                                        <td style={{ padding: '15px', fontWeight: 'bold' }}>{s.name}</td>
                                        <td style={{ padding: '15px' }}>
                                            <div style={{ display: 'flex', gap: '4px', flexWrap: 'wrap' }}>
                                                {questions.map((_, qIndex) => {
                                                    const ans = prog[qIndex];
                                                    let bgColor = '#e2e8f0'; // Not answered yet (grey)
                                                    if (ans) {
                                                        if (ans.correct) {
                                                            bgColor = '#22c55e'; // Green
                                                            score++;
                                                        } else {
                                                            bgColor = '#ef4444'; // Red
                                                        }
                                                    }
                                                    return (
                                                        <div 
                                                            key={qIndex} 
                                                            style={{ 
                                                                width: '16px', 
                                                                height: '24px', 
                                                                background: bgColor, 
                                                                borderRadius: '4px',
                                                                transition: 'background-color 0.3s ease'
                                                            }}
                                                            title={`Question ${qIndex + 1}`}
                                                        />
                                                    );
                                                })}
                                            </div>
                                        </td>
                                        <td style={{ padding: '15px', textAlign: 'right', fontWeight: 'bold', fontSize: '18px' }}>
                                            {score} / {questions.length}
                                        </td>
                                    </tr>
                                );
                            })}
                        </tbody>
                    </table>
                </div>
            )}
            
            {status === 'finished' && (
                <div style={{ textAlign: 'center', marginTop: '20px' }}>
                    <h3 style={{ color: '#ef4444' }}>Session Ended</h3>
                    <p style={{ color: '#666' }}>Students can no longer submit answers.</p>
                </div>
            )}
        </div>
    );
}
