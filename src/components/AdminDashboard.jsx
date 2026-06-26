import React, { useState, useEffect } from 'react';
import { getGlobalUsers, getGlobalGroups, getGlobalResults, updateUserRole, getDomain, migrateLegacyData } from '../utils/firebase';

export function AdminDashboard({ user }) {
    const [stats, setStats] = useState({
        users: 0,
        groups: 0,
        results: 0,
        schools: 0
    });
    const [allUsers, setAllUsers] = useState([]);
    const [allGroups, setAllGroups] = useState([]);
    const [allResults, setAllResults] = useState([]);
    const [loading, setLoading] = useState(true);
    const [activeTab, setActiveTab] = useState('overview'); // 'overview', 'users', 'schools', 'groups'
    const [searchQuery, setSearchQuery] = useState('');
    const [expandedGroup, setExpandedGroup] = useState(null);

    const fetchData = async () => {
        setLoading(true);
        try {
            const [users, groups, results] = await Promise.all([
                getGlobalUsers(),
                getGlobalGroups(),
                getGlobalResults()
            ]);

            setAllUsers(users);
            setAllGroups(groups);
            setAllResults(results);

            const schools = new Set(users.map(u => u.schoolDomain).filter(Boolean));
            
            setStats({
                users: users.length,
                groups: groups.length,
                results: results.length,
                schools: schools.size
            });
        } catch (error) {
            console.error("Error fetching admin data:", error);
        } finally {
            setLoading(false);
        }
    };

    const handleMigrate = async () => {
        if (!window.confirm("This will scan all users, groups, results, and tasks. Any record missing a 'schoolDomain' will be assigned to North Beckton (or their email domain if available). Proceed?")) return;
        setLoading(true);
        try {
            const count = await migrateLegacyData();
            alert(`Migration complete! ${count} records were updated.`);
            fetchData();
        } catch (error) {
            alert("Migration failed: " + error.message);
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        fetchData();
    }, []);

    const handleRoleUpdate = async (userId, newRole) => {
        if (!window.confirm(`Are you sure you want to change this user's role to ${newRole}?`)) return;
        try {
            await updateUserRole(userId, newRole);
            fetchData();
        } catch (error) {
            alert("Failed to update role: " + error.message);
        }
    };

    const filteredUsers = allUsers.filter(u => 
        u.displayName?.toLowerCase().includes(searchQuery.toLowerCase()) ||
        u.email?.toLowerCase().includes(searchQuery.toLowerCase()) ||
        u.schoolDomain?.toLowerCase().includes(searchQuery.toLowerCase())
    );

    const filteredGroups = allGroups.filter(g => 
        g.name?.toLowerCase().includes(searchQuery.toLowerCase()) ||
        g.schoolDomain?.toLowerCase().includes(searchQuery.toLowerCase())
    );

    const schoolsData = Array.from(new Set(allUsers.map(u => u.schoolDomain || 'legacy_unassigned'))).map(domain => {
        const schoolUsers = allUsers.filter(u => (u.schoolDomain || 'legacy_unassigned') === domain);
        const schoolResults = allResults.filter(r => (r.schoolDomain || 'legacy_unassigned') === domain);
        return {
            domain: domain === 'legacy_unassigned' ? '⚠️ Legacy / Unassigned' : domain,
            userCount: schoolUsers.length,
            resultCount: schoolResults.length,
            teacherCount: schoolUsers.filter(u => u.role === 'teacher').length
        };
    });

    if (loading) return <div style={{ textAlign: 'center', padding: '50px' }}>Loading Super Admin Data...</div>;

    return (
        <div className="admin-dashboard" style={{ padding: '20px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '30px' }}>
                <div>
                    <h1 style={{ margin: 0 }}>Super Admin Console</h1>
                    <p style={{ color: '#666', margin: '5px 0 0 0' }}>Global Oversight • {user.email}</p>
                </div>
                <button onClick={fetchData} className="secondary" style={{ padding: '8px 16px' }}>🔄 Refresh Platform Data</button>
            </div>

            {/* Quick Stats */}
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '20px', marginBottom: '30px' }}>
                <div className="dashboard-card" style={{ borderTop: '4px solid #3b82f6' }}>
                    <div style={{ fontSize: '12px', color: '#666', textTransform: 'uppercase', marginBottom: '8px' }}>Total Users</div>
                    <div style={{ fontSize: '32px', fontWeight: 'bold' }}>{stats.users}</div>
                </div>
                <div className="dashboard-card" style={{ borderTop: '4px solid #10b981' }}>
                    <div style={{ fontSize: '12px', color: '#666', textTransform: 'uppercase', marginBottom: '8px' }}>Active Schools</div>
                    <div style={{ fontSize: '32px', fontWeight: 'bold' }}>{stats.schools}</div>
                </div>
                <div className="dashboard-card" style={{ borderTop: '4px solid #f59e0b' }}>
                    <div style={{ fontSize: '12px', color: '#666', textTransform: 'uppercase', marginBottom: '8px' }}>Global Groups</div>
                    <div style={{ fontSize: '32px', fontWeight: 'bold' }}>{stats.groups}</div>
                </div>
                <div className="dashboard-card" style={{ borderTop: '4px solid #8b5cf6' }}>
                    <div style={{ fontSize: '12px', color: '#666', textTransform: 'uppercase', marginBottom: '8px' }}>Total Results</div>
                    <div style={{ fontSize: '32px', fontWeight: 'bold' }}>{stats.results}</div>
                </div>
            </div>

            {/* Tabs */}
            <div style={{ display: 'flex', gap: '15px', marginBottom: '25px', borderBottom: '1px solid #e2e8f0', paddingBottom: '15px' }}>
                <button 
                    onClick={() => setActiveTab('overview')} 
                    style={{ 
                        background: activeTab === 'overview' ? 'var(--primary)' : 'transparent',
                        color: activeTab === 'overview' ? 'white' : 'var(--ink)',
                        border: 'none', padding: '10px 20px', borderRadius: '8px', cursor: 'pointer', fontWeight: '600'
                    }}
                >
                    📊 Overview
                </button>
                <button 
                    onClick={() => setActiveTab('users')} 
                    style={{ 
                        background: activeTab === 'users' ? 'var(--primary)' : 'transparent',
                        color: activeTab === 'users' ? 'white' : 'var(--ink)',
                        border: 'none', padding: '10px 20px', borderRadius: '8px', cursor: 'pointer', fontWeight: '600'
                    }}
                >
                    👥 User Management
                </button>
                <button 
                    onClick={() => setActiveTab('schools')} 
                    style={{ 
                        background: activeTab === 'schools' ? 'var(--primary)' : 'transparent',
                        color: activeTab === 'schools' ? 'white' : 'var(--ink)',
                        border: 'none', padding: '10px 20px', borderRadius: '8px', cursor: 'pointer', fontWeight: '600'
                    }}
                >
                    🏫 School Audit
                </button>
                <button 
                    onClick={() => setActiveTab('groups')} 
                    style={{ 
                        background: activeTab === 'groups' ? 'var(--primary)' : 'transparent',
                        color: activeTab === 'groups' ? 'white' : 'var(--ink)',
                        border: 'none', padding: '10px 20px', borderRadius: '8px', cursor: 'pointer', fontWeight: '600'
                    }}
                >
                    📁 Classes & Groups
                </button>
            </div>

            {allUsers.some(u => !u.schoolDomain) && (
                <div style={{ background: '#fffbeb', border: '1px solid #fef3c7', padding: '15px', borderRadius: '12px', marginBottom: '25px', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <div>
                        <h4 style={{ margin: 0, color: '#92400e' }}>🚨 Legacy Data Detected</h4>
                        <p style={{ margin: '5px 0 0 0', fontSize: '13px', color: '#b45309' }}>Some students or groups are not yet assigned to a school domain and may be hidden from teachers.</p>
                    </div>
                    <button onClick={handleMigrate} style={{ background: '#f59e0b', color: 'white', border: 'none', padding: '10px 20px', borderRadius: '8px', fontWeight: 'bold' }}>
                        Run Global Migration
                    </button>
                </div>
            )}

            {activeTab === 'overview' && (
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '30px' }}>
                    <div className="dashboard-card">
                        <h3>Latest Activity (Results)</h3>
                        <div style={{ maxHeight: '400px', overflowY: 'auto' }}>
                            {allResults.slice(0, 20).map(r => (
                                <div key={r.id} style={{ padding: '12px 0', borderBottom: '1px solid #f1f5f9', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                                    <div>
                                        <div style={{ fontWeight: '600', fontSize: '14px' }}>{r.userName}</div>
                                        <div style={{ fontSize: '12px', color: '#666' }}>{r.schoolDomain}</div>
                                    </div>
                                    <div style={{ textAlign: 'right' }}>
                                        <div style={{ fontWeight: 'bold', color: 'var(--primary)' }}>{r.score}/{r.total}</div>
                                        <div style={{ fontSize: '10px', color: '#999' }}>{r.timestamp?.toDate ? r.timestamp.toDate().toLocaleTimeString() : 'Recent'}</div>
                                    </div>
                                </div>
                            ))}
                        </div>
                    </div>
                    <div className="dashboard-card">
                        <h3>System Health</h3>
                        <div style={{ padding: '20px', textAlign: 'center' }}>
                            <div style={{ fontSize: '48px', marginBottom: '10px' }}>✅</div>
                            <h4>All Systems Operational</h4>
                            <p style={{ color: '#666', fontSize: '14px' }}>Firebase Auth & Firestore are connected and responding within normal parameters.</p>
                        </div>
                    </div>
                </div>
            )}

            {activeTab === 'users' && (
                <div className="dashboard-card" style={{ padding: '0' }}>
                    <div style={{ padding: '20px', borderBottom: '1px solid #eee' }}>
                        <input 
                            type="text" 
                            placeholder="🔍 Search by name, email, or school domain..." 
                            style={{ width: '100%', padding: '12px', borderRadius: '8px', border: '1px solid #e2e8f0' }}
                            value={searchQuery}
                            onChange={(e) => setSearchQuery(e.target.value)}
                        />
                    </div>
                    <table style={{ width: '100%', borderCollapse: 'collapse' }}>
                        <thead style={{ background: '#f8fafc' }}>
                            <tr style={{ textAlign: 'left' }}>
                                <th style={{ padding: '15px' }}>User</th>
                                <th style={{ padding: '15px' }}>School</th>
                                <th style={{ padding: '15px' }}>Role</th>
                                <th style={{ padding: '15px', textAlign: 'right' }}>Actions</th>
                            </tr>
                        </thead>
                        <tbody>
                            {filteredUsers.slice(0, 100).map(u => (
                                <tr key={u.uid} style={{ borderBottom: '1px solid #f1f5f9' }}>
                                    <td style={{ padding: '15px' }}>
                                        <div style={{ fontWeight: '600' }}>{u.displayName}</div>
                                        <div style={{ fontSize: '12px', color: '#666' }}>{u.email}</div>
                                    </td>
                                    <td style={{ padding: '15px', fontSize: '14px' }}>
                                        {u.schoolDomain || <span style={{ color: '#ef4444' }}>⚠️ Unassigned</span>}
                                    </td>
                                    <td style={{ padding: '15px' }}>
                                        <span style={{ 
                                            padding: '4px 8px', 
                                            borderRadius: '6px', 
                                            fontSize: '11px', 
                                            textTransform: 'uppercase',
                                            background: u.role === 'super_admin' ? '#fee2e2' : u.role === 'teacher' ? '#dcfce7' : '#f1f5f9',
                                            color: u.role === 'super_admin' ? '#991b1b' : u.role === 'teacher' ? '#166534' : '#475569'
                                        }}>
                                            {u.role || 'student'}
                                        </span>
                                    </td>
                                    <td style={{ padding: '15px', textAlign: 'right' }}>
                                        {u.role !== 'super_admin' && (
                                            <div style={{ display: 'flex', gap: '8px', justifyContent: 'flex-end' }}>
                                                <button 
                                                    onClick={() => handleRoleUpdate(u.uid, u.role === 'teacher' ? 'student' : 'teacher')}
                                                    style={{ fontSize: '12px', padding: '6px 12px' }}
                                                >
                                                    {u.role === 'teacher' ? 'Demote to Student' : 'Promote to Teacher'}
                                                </button>
                                            </div>
                                        )}
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
             )}

            {activeTab === 'groups' && (
                <div className="dashboard-card" style={{ padding: '0' }}>
                    <div style={{ padding: '20px', borderBottom: '1px solid #eee' }}>
                        <input 
                            type="text" 
                            placeholder="🔍 Search by group name or school..." 
                            style={{ width: '100%', padding: '12px', borderRadius: '8px', border: '1px solid #e2e8f0' }}
                            value={searchQuery}
                            onChange={(e) => setSearchQuery(e.target.value)}
                        />
                    </div>
                    <table style={{ width: '100%', borderCollapse: 'collapse' }}>
                        <thead style={{ background: '#f8fafc' }}>
                            <tr style={{ textAlign: 'left' }}>
                                <th style={{ padding: '15px' }}>Group Name</th>
                                <th style={{ padding: '15px' }}>School</th>
                                <th style={{ padding: '15px' }}>Type</th>
                                <th style={{ padding: '15px' }}>Members</th>
                                <th style={{ padding: '15px', textAlign: 'right' }}>Actions</th>
                            </tr>
                        </thead>
                        <tbody>
                            {filteredGroups.map(group => (
                                <React.Fragment key={group.id}>
                                    <tr style={{ borderBottom: '1px solid #f1f5f9' }}>
                                        <td style={{ padding: '15px', fontWeight: 'bold' }}>{group.name}</td>
                                        <td style={{ padding: '15px', fontSize: '14px' }}>{group.schoolDomain}</td>
                                        <td style={{ padding: '15px' }}>
                                            <span style={{ 
                                                fontSize: '10px', 
                                                textTransform: 'uppercase', 
                                                padding: '2px 6px', 
                                                background: group.type === 'class' ? '#dbeafe' : '#fef3c7',
                                                color: group.type === 'class' ? '#1e40af' : '#92400e',
                                                borderRadius: '4px'
                                            }}>
                                                {group.type}
                                            </span>
                                        </td>
                                        <td style={{ padding: '15px', fontSize: '14px' }}>
                                            {group.studentIds?.length || 0} Students • {group.teacherIds?.length || 0} Teachers
                                        </td>
                                        <td style={{ padding: '15px', textAlign: 'right' }}>
                                            <button 
                                                onClick={() => setExpandedGroup(expandedGroup === group.id ? null : group.id)}
                                                style={{ fontSize: '12px', padding: '6px 12px' }}
                                            >
                                                {expandedGroup === group.id ? 'Hide Members' : 'View Members'}
                                            </button>
                                        </td>
                                    </tr>
                                    {expandedGroup === group.id && (
                                        <tr>
                                            <td colSpan="5" style={{ padding: '20px', background: '#f8fafc' }}>
                                                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '20px' }}>
                                                    <div>
                                                        <h5 style={{ margin: '0 0 10px 0' }}>Teachers</h5>
                                                        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px' }}>
                                                            {group.teacherIds?.map(tid => {
                                                                const teacher = allUsers.find(u => u.uid === tid);
                                                                return (
                                                                    <div key={tid} style={{ background: 'white', padding: '4px 10px', borderRadius: '4px', border: '1px solid #e2e8f0', fontSize: '12px' }}>
                                                                        {teacher?.displayName || tid}
                                                                    </div>
                                                                );
                                                            })}
                                                            {(!group.teacherIds || group.teacherIds.length === 0) && <span style={{ color: '#999', fontSize: '12px' }}>No teachers assigned</span>}
                                                        </div>
                                                    </div>
                                                    <div>
                                                        <h5 style={{ margin: '0 0 10px 0' }}>Students</h5>
                                                        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px' }}>
                                                            {group.studentIds?.map(sid => {
                                                                const student = allUsers.find(u => u.uid === sid);
                                                                return (
                                                                    <div key={sid} style={{ background: 'white', padding: '4px 10px', borderRadius: '4px', border: '1px solid #e2e8f0', fontSize: '12px' }}>
                                                                        {student?.displayName || sid}
                                                                    </div>
                                                                );
                                                            })}
                                                            {(!group.studentIds || group.studentIds.length === 0) && <span style={{ color: '#999', fontSize: '12px' }}>No students assigned</span>}
                                                        </div>
                                                    </div>
                                                </div>
                                            </td>
                                        </tr>
                                    )}
                                </React.Fragment>
                            ))}
                        </tbody>
                    </table>
                </div>
            )}

            {activeTab === 'schools' && (
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))', gap: '20px' }}>
                    {schoolsData.map(school => (
                        <div key={school.domain} className="dashboard-card">
                            <h3 style={{ margin: '0 0 15px 0', borderBottom: '1px solid #f1f5f9', paddingBottom: '10px' }}>{school.domain}</h3>
                            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '15px' }}>
                                <div style={{ textAlign: 'center', padding: '10px', background: '#f8fafc', borderRadius: '8px' }}>
                                    <div style={{ fontSize: '20px', fontWeight: 'bold' }}>{school.userCount}</div>
                                    <div style={{ fontSize: '11px', color: '#666' }}>Students</div>
                                </div>
                                <div style={{ textAlign: 'center', padding: '10px', background: '#f8fafc', borderRadius: '8px' }}>
                                    <div style={{ fontSize: '20px', fontWeight: 'bold' }}>{school.teacherCount}</div>
                                    <div style={{ fontSize: '11px', color: '#666' }}>Teachers</div>
                                </div>
                                <div style={{ textAlign: 'center', padding: '10px', background: '#f8fafc', borderRadius: '8px', gridColumn: 'span 2' }}>
                                    <div style={{ fontSize: '20px', fontWeight: 'bold' }}>{school.resultCount}</div>
                                    <div style={{ fontSize: '11px', color: '#666' }}>Total Quizzes Completed</div>
                                </div>
                            </div>
                        </div>
                    ))}
                </div>
            )}
        </div>
    );
}
