import React, { useState, useRef, useEffect } from "react";
import { checkAnswer } from "../utils/validation";
// We don't need prop-types if we assume correct usage or use TS (no TS here).

import { Scratchpad } from "./Scratchpad";

export function QuestionCard({ data, onResult, index, mode, testAnswer, showCorrection }) {
    const [flipped, setFlipped] = useState(false);
    const [userAnswer, setUserAnswer] = useState("");
    const [submitted, setSubmitted] = useState(false);
    const [showScratch, setShowScratch] = useState(false);

    // Reset state when data changes (new question)
    useEffect(() => {
        setFlipped(false);
        setUserAnswer("");
        setSubmitted(true); // Wait, why was this false? Oh, reset for new question. 
        setSubmitted(false);
        setShowScratch(false);
    }, [data]);

    // Handle initial value in test mode if regenerating
    useEffect(() => {
        if (mode === 'test' && testAnswer) setUserAnswer(testAnswer);
    }, [mode, testAnswer]);

    const handleCheck = (e) => {
        e.stopPropagation(); // prevent card flip if we click button
        if (submitted && mode !== 'test') return;

        if (submitted && mode !== 'test') return;

        const correct = checkAnswer(data.answer, userAnswer);
        console.log(`Question: ${data.q}, Expected: ${data.answer}, Actual: ${userAnswer}, Correct: ${correct}`);
        setSubmitted(true);
        // Notify parent to track score
        onResult(correct, data, userAnswer);
        if (mode !== 'test') setFlipped(true);
    };

    const handleChange = (e) => {
        const val = e.target.value;
        setUserAnswer(val);
        if (mode === 'test') {
            // Pass answer up immediately for safe keeping
            onResult(null, data, val);
        }
    };



    // In test mode, we might show correction if showCorrection is true
    // In test mode, we might show correction if showCorrection is true
    const isCorrect = checkAnswer(data.answer, userAnswer);
    const displayFlipped = flipped || (mode === 'test' && showCorrection);

    return (
        <div className={`card ${displayFlipped ? "flipped" : ""}`}>
            <div className="inner">
                {/* FRONT */}
                <div className="front">
                    {showScratch && <Scratchpad onClose={() => setShowScratch(false)} question={data.q} />}
                    <div className="qnum">Q{index + 1}</div>
                    <div className="question-text" dangerouslySetInnerHTML={{ __html: data.q }}></div>

                    <div className="answer-section" onClick={(e) => e.stopPropagation()}>
                        <input
                            type="text"
                            value={userAnswer}
                            onChange={handleChange}
                            placeholder="Answer"
                            onKeyDown={(e) => mode !== 'test' && e.key === 'Enter' && handleCheck(e)}
                            disabled={submitted && mode !== 'test' || (mode === 'test' && showCorrection)}
                        />
                        <div style={{ display: 'flex', gap: '8px' }}>
                            <button
                                type="button"
                                style={{ background: 'var(--ink-light)', fontSize: '12px', whiteSpace: 'nowrap' }}
                                onClick={(e) => { e.stopPropagation(); setShowScratch(true); }}
                            >
                                Working Out
                            </button>
                            {mode !== 'test' && (
                                <button className="primary" onClick={handleCheck} disabled={submitted}>
                                    Check
                                </button>
                            )}
                        </div>
                    </div>

                    <div className="skill">{data.skill}</div>
                </div>

                {/* BACK */}
                <div className="back" onClick={() => mode !== 'test' && setFlipped(false)}>
                    <div style={{ color: data.skipped ? '#94a3b8' : (isCorrect ? 'var(--success)' : 'var(--error)'), fontWeight: 'bold' }}>
                        {data.skipped ? "Skipped / Unanswered" : (isCorrect ? "Correct!" : "Incorrect")}
                    </div>
                    <div style={{ fontSize: '20px', marginTop: '10px', color: 'var(--ink)' }}>
                        Answer: <span style={{ color: 'var(--accent)' }}>{data.answer}</span>
                    </div>
                    {!isCorrect && !data.skipped && <div style={{ fontSize: '16px', marginTop: '5px' }}>You put: {userAnswer}</div>}
                    {data.skipped && <div style={{ fontSize: '14px', marginTop: '5px', color: '#64748b' }}>This question was not answered.</div>}

                    {data.stepByStep && (
                        <div style={{
                            marginTop: '16px',
                            padding: '12px',
                            background: '#f8fafc',
                            borderRadius: '8px',
                            fontSize: '13px',
                            textAlign: 'left',
                            color: '#475569',
                            borderLeft: '4px solid var(--primary)'
                        }}>
                            <div style={{ fontWeight: 'bold', marginBottom: '4px', color: 'var(--ink)' }}>How to solve:</div>
                            <div style={{ whiteSpace: 'pre-line' }}>{data.stepByStep}</div>
                        </div>
                    )}

                    {!isCorrect && (
                        <div style={{ fontSize: '10px', color: '#999', marginTop: '8px', borderTop: '1px solid #eee', paddingTop: '4px', textAlign: 'left', overflowWrap: 'anywhere' }}>
                            Debug:<br />
                            Exp: "{String(data.answer)}" (Len: {String(data.answer).length})<br />
                            Act: "{String(userAnswer)}" (Len: {String(userAnswer).length})
                        </div>
                    )}
                    {mode !== 'test' && <div style={{ fontSize: '12px', marginTop: '20px', color: 'var(--muted)' }}>Click to flip back</div>}
                </div>
            </div>
        </div>
    );
}
