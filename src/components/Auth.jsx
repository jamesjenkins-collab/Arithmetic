import React from 'react';
import { loginWithGoogle, logout } from '../utils/firebase';

export function Auth({ user, setUser }) {
    const handleLogin = async () => {
        try {
            const u = await loginWithGoogle();
            setUser(u);
        } catch (e) {
            alert("Login failed. Check console or firebase config.");
        }
    };

    const handleLogout = async () => {
        await logout();
        setUser(null);
    };

    if (!user) {
        return (
            <div className="login-page">
                <div className="login-card">
                    <h1>KS2 Arithmetic SATs</h1>
                    <p>Master your arithmetic skills with targeted practice.</p>
                    <button className="primary" onClick={handleLogin} style={{ fontSize: '18px', padding: '16px 32px' }}>
                        Sign in with Google to Start
                    </button>
                    <div style={{ marginTop: '32px', fontSize: '14px', color: '#94a3b8' }}>
                        Track your progress • Identify weak spots • Prepare for success
                    </div>
                </div>
            </div>
        );
    }

    return (
        <div className="auth-status">
            <img src={user.photoURL} alt={user.displayName} title={user.displayName} />
            <span style={{ marginRight: '8px' }}>{user.displayName.split(' ')[0]}</span>
            <button onClick={handleLogout} style={{ padding: '6px 12px', fontSize: '14px' }}>Sign Out</button>
        </div>
    );
}
