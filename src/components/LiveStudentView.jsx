import React, { useState, useEffect, useRef } from 'react';
import { subscribeToLiveSession, updateLiveProgress, saveQuizResult } from '../utils/firebase';
import { checkAnswer } from '../utils/validation';

export function LiveStudentView({ sessionCode, user, onExit }) {
    const [sessionData, setSessionData] = useState(null);
    const [loading, setLoading] = useState(true);
    const [currentQuestionIndex, setCurrentQuestionIndex] = useState(0);
    const [localAnswer, setLocalAnswer] = useState("");
    const [feedback, setFeedback] = useState(null); // 'correct' or 'incorrect'
    const [hasSavedResult, setHasSavedResult] = useState(false);
    const inputRef = useRef(null);

    useEffect(() => {
        if (!sessionCode) return;
        const unsubscribe = subscribeToLiveSession(sessionCode, (data) => {
            setSessionData(data);
            setLoading(false);
            
            // If the session was deleted or we were kicked
            if (!data) {
                alert("This live session has ended or is unavailable.");
                onExit();
            }
        });
        return () => unsubscribe();
    }, [sessionCode, onExit]);

    const status = sessionData?.status || 'waiting';
    const questions = sessionData?.questions || [];
    const teacherId = sessionData?.teacherId || '';
    const schoolDomain = sessionData?.schoolDomain || '';

    // Save result to main dashboard when finished
    useEffect(() => {
        if (hasSavedResult || !sessionData) return;
        
        const isFinishedAll = currentQuestionIndex >= questions.length && questions.length > 0;
        if (status === 'finished' || isFinishedAll) {
            
            const saveResult = async () => {
                setHasSavedResult(true);
                const studentsMap = sessionData.students || {};
                const myStudentData = studentsMap[user?.uid] || {};
                const myProgress = myStudentData.progress || {};
                let score = 0;
                
                const details = questions.map((q, i) => {
                    const p = myProgress[i];
                    if (p?.correct) score++;
                    return {
                        id: `live-${i}`,
                        q: q.q,
                        answer: q.answer,
                        userAnswer: p ? (p.correct ? q.answer : 'Incorrect') : '', 
                        correct: !!(p?.correct),
                        skipped: !p,
                        skill: q.skill
                    };
                });

                // Only include questions the student actually reached
                const answeredKeys = Object.keys(myProgress);
                const attemptCount = answeredKeys.length;
                // We slice the details array to only include the ones they saw
                const attemptedDetails = attemptCount > 0 ? details.slice(0, attemptCount) : [];
                
                // Extract unique skills from attempted
                const uniqueSkills = [...new Set(attemptedDetails.map(q => q.skill))];

                const resultData = {
                    score,
                    total: Math.max(1, attemptCount), // Denominator should only be what they attempted
                    originalTotal: questions.length,
                    skippedCount: 0, // Sliced out the skipped ones completely
                    skills: uniqueSkills.length > 0 ? uniqueSkills : ['Mixed Practice'],
                    details: attemptedDetails,
                    mode: 'Live Session',
                    userName: user.displayName || user.email,
                    userEmail: user.email
                };

                await saveQuizResult(user.uid, schoolDomain, resultData);
            };

            saveResult();
        }
    }, [status, currentQuestionIndex, questions.length, hasSavedResult, sessionData, schoolDomain, user]);

    if (loading) return <div style={{ textAlign: 'center', padding: '50px' }}>Joining Session...</div>;
    if (!sessionData) return null; // Handled by effect above

    const handleAnswerSubmit = async (e) => {
        e.preventDefault();
        const safeLocalAns = localAnswer || "";
        if (!safeLocalAns.trim() || feedback || questions.length === 0) return;

        const currentQ = questions[currentQuestionIndex] || {};
        const isCorrect = checkAnswer(currentQ.answer, safeLocalAns);
        
        setFeedback(isCorrect ? 'correct' : 'incorrect');

        // Push to Firebase instantly
        if (user?.uid) {
            await updateLiveProgress(sessionCode, user.uid, currentQuestionIndex, isCorrect);
        }
        
        // Move to next question automatically after a short delay
        setTimeout(() => {
            setFeedback(null);
            setLocalAnswer("");
            if (currentQuestionIndex < questions.length) {
                setCurrentQuestionIndex(prev => prev + 1);
            }
            // re-focus input happens via autoFocus attribute automatically when state clears
            if (inputRef.current) inputRef.current.focus();
        }, 1200); // 1.2s delay to see the green/red flash
    };

    if (status === 'waiting') {
        return (
            <div style={{ textAlign: 'center', padding: '50px', maxWidth: '600px', margin: '0 auto' }}>
                <div className="dashboard-card">
                    <h2 style={{ color: 'var(--primary)' }}>You're in!</h2>
                    <p style={{ fontSize: '18px', marginBottom: '30px' }}>Waiting for the teacher to start the session...</p>
                    <div className="loader" style={{ margin: '0 auto' }}>⏳</div>
                </div>
                <button onClick={onExit} className="secondary" style={{ marginTop: '20px' }}>Leave Session</button>
            </div>
        );
    }

    if (status === 'finished') {
        return (
            <div style={{ textAlign: 'center', padding: '50px', maxWidth: '600px', margin: '0 auto' }}>
                <div className="dashboard-card" style={{ borderTop: '4px solid var(--primary)' }}>
                    <h2>Session Complete!</h2>
                    <p>The teacher has ended this live session.</p>
                    <button onClick={() => {
                        onExit();
                        setTimeout(() => document.getElementById('student-dashboard')?.scrollIntoView({ behavior: 'smooth' }), 100);
                    }} className="primary" style={{ marginTop: '20px' }}>View My Results Board</button>
                </div>
            </div>
        );
    }

    if (status === 'active') {
        if (currentQuestionIndex >= questions.length) {
            return (
                <div style={{ textAlign: 'center', padding: '50px', maxWidth: '600px', margin: '0 auto' }}>
                    <div className="dashboard-card" style={{ borderTop: '4px solid #10b981' }}>
                        <h2>Awesome! You finished! 🎉</h2>
                        <p>Waiting for other students to finish. Look at the board!</p>
                        <button onClick={onExit} className="secondary" style={{ marginTop: '20px' }}>Leave Early</button>
                    </div>
                </div>
            );
        }

        const currentQ = questions[currentQuestionIndex] || {};

        return (
            <div style={{ maxWidth: '800px', margin: '0 auto', padding: '20px' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '20px' }}>
                    <div style={{ fontWeight: 'bold', color: '#666' }}>Live Session: {sessionCode}</div>
                    <div style={{ fontSize: '18px', fontWeight: 'bold' }}>Question {currentQuestionIndex + 1} of {Math.max(1, questions.length)}</div>
                </div>

                {/* Progress Bar */}
                <div style={{ width: '100%', height: '8px', background: '#e2e8f0', borderRadius: '4px', marginBottom: '30px', overflow: 'hidden' }}>
                    <div style={{ 
                        width: `${(currentQuestionIndex / Math.max(1, questions.length)) * 100}%`, 
                        height: '100%', 
                        background: 'var(--primary)',
                        transition: 'width 0.3s ease'
                    }} />
                </div>

                <div className="dashboard-card" style={{ 
                    textAlign: 'center', 
                    padding: '50px 20px', 
                    border: feedback === 'correct' ? '4px solid #10b981' : (feedback === 'incorrect' ? '4px solid #ef4444' : '4px solid transparent'),
                    transition: 'border 0.2s ease',
                    position: 'relative',
                    overflow: 'hidden'
                }}>
                    {feedback === 'correct' && <div style={{ position: 'absolute', top: 0, left: 0, right: 0, background: '#10b981', color: 'white', padding: '5px', fontWeight: 'bold' }}>Correct! 🟩</div>}
                    {feedback === 'incorrect' && <div style={{ position: 'absolute', top: 0, left: 0, right: 0, background: '#ef4444', color: 'white', padding: '5px', fontWeight: 'bold' }}>Incorrect 🟥 - The answer was {currentQ.answer}</div>}

                    <div style={{ fontSize: '20px', color: 'var(--muted)', marginBottom: '15px' }}>{currentQ.skill}</div>
                    <div style={{ fontSize: '48px', fontWeight: 'bold', marginBottom: '40px', letterSpacing: '2px' }}>{currentQ.q}</div>

                    <form onSubmit={handleAnswerSubmit} style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '20px' }}>
                        <input
                            ref={inputRef}
                            type="text"
                            value={localAnswer}
                            onChange={(e) => setLocalAnswer(e.target.value)}
                            disabled={feedback !== null}
                            placeholder="Type your answer..."
                            autoFocus
                            autoComplete="off"
                            style={{
                                width: '100%',
                                maxWidth: '350px',
                                fontSize: '32px',
                                padding: '20px',
                                textAlign: 'center',
                                borderRadius: '16px',
                                border: '2px solid #cbd5e1',
                                outline: 'none',
                                boxShadow: 'inset 0 2px 4px rgba(0,0,0,0.05)'
                            }}
                        />
                        <button 
                            type="submit" 
                            className="primary" 
                            disabled={feedback !== null || !(localAnswer || "").trim()}
                            style={{ 
                                fontSize: '24px', 
                                padding: '15px 50px', 
                                borderRadius: '30px',
                                boxShadow: '0 4px 6px rgba(0,0,0,0.1)'
                            }}
                        >
                            Submit
                        </button>
                    </form>
                </div>
            </div>
        );
    }

    return null;
}
