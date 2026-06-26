import React from 'react';

export function Results({ history }) {
    if (!history || history.length === 0) {
        return (
            <div id="student-dashboard" style={{ padding: '20px' }}>
                <h2 style={{ textAlign: 'center', marginBottom: '32px', color: 'var(--ink)' }}>My Progress Dashboard</h2>
                <div style={{ background: '#f8fafc', padding: '50px 20px', borderRadius: '16px', textAlign: 'center', border: '2px dashed var(--border)' }}>
                    <div style={{ fontSize: '48px', marginBottom: '20px' }}>📊</div>
                    <h3 style={{ margin: '0 0 10px 0', color: 'var(--ink)', fontSize: '24px' }}>No Data Yet</h3>
                    <p style={{ color: 'var(--ink-light)', fontSize: '18px', margin: 0 }}>Complete some practice questions or join a live session to see your progress!</p>
                </div>
            </div>
        );
    }

    // Calculate stats
    const totalQuizzes = history.length;
    const avgScore = Math.round(
        history.reduce((acc, curr) => acc + (curr.score / curr.total) * 100, 0) / totalQuizzes
    );
    const bestScore = Math.max(...history.map(h => (h.score / h.total) * 100));

    return (
        <div id="student-dashboard" style={{ padding: '20px', animation: 'fadeIn 0.3s ease' }}>
            <h2 style={{ textAlign: 'center', marginBottom: '32px', color: 'var(--ink)' }}>My Progress Dashboard</h2>

            {/* Stats Cards */}
            <div style={{ display: 'flex', justifyContent: 'center', gap: '24px', marginBottom: '40px', flexWrap: 'wrap' }}>
                <StatCard label="Total Quizzes" value={totalQuizzes} />
                <StatCard label="Average Score" value={`${avgScore}%`} />
                <StatCard label="Best Score" value={`${Math.round(bestScore)}%`} highlight />
            </div>

            <div style={{ background: 'white', borderRadius: 'var(--radius)', boxShadow: 'var(--shadow-sm)', overflow: 'hidden' }}>
                <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left' }}>
                    <thead>
                        <tr style={{ background: '#f8fafc', borderBottom: '1px solid var(--border)' }}>
                            <th style={{ padding: '16px 24px', fontWeight: '600', color: 'var(--ink-light)', fontSize: '14px' }}>Date</th>
                            <th style={{ padding: '16px 24px', fontWeight: '600', color: 'var(--ink-light)', fontSize: '14px' }}>Score</th>
                            <th style={{ padding: '16px 24px', fontWeight: '600', color: 'var(--ink-light)', fontSize: '14px' }}>Focus Skills</th>
                        </tr>
                    </thead>
                    <tbody>
                        {history.map((res) => (
                            <tr key={res.id} style={{ borderBottom: '1px solid var(--border)' }}>
                                <td style={{ padding: '16px 24px', color: 'var(--ink)' }}>
                                    {(() => {
                                        const d = res.timestamp?.toDate ? res.timestamp.toDate() : (res.timestamp?.seconds ? new Date(res.timestamp.seconds * 1000) : new Date(res.timestamp));
                                        return (
                                            <>
                                                {d.toLocaleDateString()}
                                                <span style={{ color: 'var(--ink-light)', fontSize: '12px', marginLeft: '8px' }}>
                                                    {d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                                                </span>
                                            </>
                                        );
                                    })()}
                                </td>
                                <td style={{ padding: '16px 24px' }}>
                                    <span style={{
                                        fontWeight: '700',
                                        color: res.score === res.total ? 'var(--success)' : 'var(--primary)',
                                        background: res.score === res.total ? '#ecfdf5' : '#e0e7ff',
                                        padding: '4px 10px',
                                        borderRadius: '20px',
                                        fontSize: '14px'
                                    }}>
                                        {res.score} / {res.total}
                                    </span>
                                </td>
                                <td style={{ padding: '16px 24px', color: 'var(--ink-light)' }}>
                                    {res.skills && res.skills.includes('all') ? 'SATs Mix (All)' : (res.skills || []).join(', ')}
                                </td>
                            </tr>
                        ))}
                    </tbody>
                </table>
            </div>
        </div>
    );
}

function StatCard({ label, value, highlight }) {
    return (
        <div style={{
            background: 'white',
            padding: '24px',
            borderRadius: 'var(--radius)',
            boxShadow: 'var(--shadow-sm)',
            minWidth: '160px',
            textAlign: 'center',
            border: highlight ? '2px solid var(--accent)' : '1px solid var(--border)'
        }}>
            <div style={{ fontSize: '14px', color: 'var(--ink-light)', textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: '8px' }}>{label}</div>
            <div style={{ fontSize: '32px', fontWeight: '800', color: 'var(--ink)' }}>{value}</div>
        </div>
    );
}
