import React, { useState, useEffect } from 'react';
import { getAllResults, updateResult, getGroups, getUsers, createGroup, updateGroup, deleteGroup, updateUserRole, createLiveSession, bulkMoveStudents, generateClassCode, getTasks, createTask, deleteTask } from '../utils/firebase';
import { makeQuestions } from '../utils/generators';
import { LiveTeacherView } from './LiveTeacherView';

export const SKILL_OPTIONS = [
    { id: "place", label: "Place Value / Partitioning" },
    { id: "addsub", label: "Addition & Subtraction" },
    { id: "mult_short", label: "Multiplication – short (3×1)" },
    { id: "mult_long", label: "Multiplication – long (4×2)" },
    { id: "div_short", label: "Division – short" },
    { id: "div_long", label: "Division – long" },
    { id: "equations", label: "Missing Number / Inverse" },
    { id: "scale10s", label: "× / ÷ by 10, 100, 1000" },
    { id: "frac_addsub", label: "Fractions – add/sub" },
    { id: "frac_xfrac", label: "Fractions – multiply fractions" },
    { id: "frac_div_int", label: "Fractions – divide by int" },
    { id: "frac_xdiv_int", label: "Fractions – × / ÷ by int" },
    { id: "frac_of", label: "Fraction of an amount" },
    { id: "dec_ops", label: "Decimals – + / −" },
    { id: "dec_times_int", label: "Decimals – × integer" },
    { id: "fdp", label: "F ↔ D ↔ % conversions" },
    { id: "percent", label: "Percent of an amount" },
    { id: "bodmas", label: "Order of Operations" }
];

export function TeacherDashboard({ user }) {
    const userDomain = user?.email?.split('@')[1];
    const [results, setResults] = useState([]);
    const [groups, setGroups] = useState([]);
    const [allUsers, setAllUsers] = useState([]);
    const [loading, setLoading] = useState(true);
    const [activeTab, setActiveTab] = useState('classroom'); // 'classroom', 'groups', or 'tasks' 
    const [tasks, setTasks] = useState([]);
    const [viewFilter, setViewFilter] = useState('mine'); // 'mine' or 'all'
    const [selectedStudent, setSelectedStudent] = useState(null);
    const [reviewingResult, setReviewingResult] = useState(null);
    const [activeLiveSessionCode, setActiveLiveSessionCode] = useState(null);
    const [projectorGroup, setProjectorGroup] = useState(null);
    const [copiedCodeId, setCopiedCodeId] = useState(null);
    const [selectedStudentsByGroup, setSelectedStudentsByGroup] = useState({});
    const [studentSearchFilter, setStudentSearchFilter] = useState('');
    const [targetMoveGroup, setTargetMoveGroup] = useState({});
    const [showUnassignedDrawer, setShowUnassignedDrawer] = useState(false);
    
    // State for the new task form to allow Live Session to read it easily
    const [newTaskForm, setNewTaskForm] = useState({
        title: '',
        skill: 'all',
        count: 15,
        groupId: '',
        dueDate: ''
    });

    const fetchData = async () => {
        try {
            const [resultsData, groupsData, usersData, tasksData] = await Promise.all([
                getAllResults(userDomain),
                getGroups(userDomain),
                getUsers(userDomain, null),
                getTasks(userDomain, [])
            ]);

            const res = resultsData || [];
            const grp = groupsData || [];
            const usr = usersData || [];

            // Auto backfill missing codes for existing groups
            for (const g of grp) {
                if (!g.code) {
                    const newCode = generateClassCode();
                    g.code = newCode;
                    updateGroup(g.id, { code: newCode }).catch(console.error);
                }
            }

            setResults(res);
            setGroups(grp);
            setTasks(tasksData || []);

            // Merge users from profiles with users found in results
            const usersMap = new Map();
            usr.forEach(u => usersMap.set(u.uid, u));

            res.forEach(r => {
                if (r.userId && !usersMap.has(r.userId)) {
                    usersMap.set(r.userId, {
                        uid: r.userId,
                        displayName: r.userName || r.userEmail || "Student " + r.userId.slice(0, 4),
                        email: r.userEmail || '',
                        role: 'student'
                    });
                }
            });

            const mergedUsers = Array.from(usersMap.values());
            setAllUsers(mergedUsers);
            setLoading(false);
        } catch (error) {
            console.error("Error fetching dashboard data:", error);
            setLoading(false);
        }
    };

    useEffect(() => {
        fetchData();
    }, []);

    if (loading) return <div style={{ textAlign: 'center', marginTop: '40px' }}>Loading Dashboard...</div>;

    if (activeLiveSessionCode) {
        return (
            <LiveTeacherView 
                sessionCode={activeLiveSessionCode} 
                user={user} 
                onExit={() => setActiveLiveSessionCode(null)} 
            />
        );
    }

    // --- Actions ---
    const handleCopyCode = (code, id) => {
        if (!code) return;
        navigator.clipboard.writeText(code);
        setCopiedCodeId(id);
        setTimeout(() => setCopiedCodeId(null), 2500);
    };

    const handleToggleSelectStudent = (groupId, studentId) => {
        setSelectedStudentsByGroup(prev => {
            const list = prev[groupId] || [];
            const updated = list.includes(studentId)
                ? list.filter(id => id !== studentId)
                : [...list, studentId];
            return { ...prev, [groupId]: updated };
        });
    };

    const handleSelectAllInGroup = (groupId, studentIds) => {
        setSelectedStudentsByGroup(prev => {
            const list = prev[groupId] || [];
            const isAllSelected = studentIds.length > 0 && studentIds.every(id => list.includes(id));
            return { ...prev, [groupId]: isAllSelected ? [] : [...studentIds] };
        });
    };

    const handleBulkMove = async (sourceGroupId, targetGroupId) => {
        const toMove = selectedStudentsByGroup[sourceGroupId] || [];
        if (!toMove.length || !targetGroupId) return;

        const targetGroup = groups.find(g => g.id === targetGroupId);
        if (targetGroup?.type === 'class') {
            const otherClasses = groups.filter(g => g.type === 'class' && g.id !== targetGroupId);
            for (const oc of otherClasses) {
                const affected = (oc.studentIds || []).filter(id => toMove.includes(id));
                if (affected.length > 0) {
                    const remaining = (oc.studentIds || []).filter(id => !toMove.includes(id));
                    await updateGroup(oc.id, { studentIds: remaining });
                }
            }
        }

        await bulkMoveStudents(sourceGroupId, targetGroupId, toMove);
        setSelectedStudentsByGroup(prev => ({ ...prev, [sourceGroupId]: [] }));
        fetchData();
    };

    const handleBulkRemove = async (groupId) => {
        const toRemove = selectedStudentsByGroup[groupId] || [];
        if (!toRemove.length) return;
        const group = groups.find(g => g.id === groupId);
        if (!group) return;
        const remaining = (group.studentIds || []).filter(id => !toRemove.includes(id));
        await updateGroup(groupId, { studentIds: remaining });
        setSelectedStudentsByGroup(prev => ({ ...prev, [groupId]: [] }));
        fetchData();
    };

    const handleQuickMove = async (sourceGroupId, targetGroupId, studentId) => {
        if (!targetGroupId || !studentId) return;
        await handleAssignUser(targetGroupId, studentId, 'student');
        if (sourceGroupId !== targetGroupId) {
            const srcGroup = groups.find(g => g.id === sourceGroupId);
            if (srcGroup && srcGroup.type !== 'class') {
                await handleUnassignUser(sourceGroupId, studentId, 'student');
            }
        }
    };

    const handleExportCSV = () => {
        const studentList = Object.values(students);
        if (studentList.length === 0) return;
        const headers = ["Student", "Tests", "Avg Score %", "Top Strength", "Focus Area"];
        const rows = studentList.map(s => {
            const stats = getSkillStats(s);
            const avg = Math.round((s.totalScore / s.totalQuestions) * 100);
            return [s.name, s.totalTests, `${avg}%`, stats.best?.name || '-', stats.worst?.name || '-'];
        });
        const csvContent = [headers, ...rows].map(e => e.join(",")).join("\n");
        const blob = new Blob([csvContent], { type: 'text/csv' });
        const link = document.createElement("a");
        link.href = URL.createObjectURL(blob);
        link.download = `class_report_${new Date().toISOString().split('T')[0]}.csv`;
        link.click();
    };

    const handleCreateGroup = async (e) => {
        e.preventDefault();
        const formData = new FormData(e.target);
        const customCode = formData.get('customCode')?.trim()?.toUpperCase();
        await createGroup(userDomain, {
            name: formData.get('groupName'),
            type: formData.get('groupType'),
            code: customCode || undefined,
            teacherIds: [user.uid], // Assign creator by default
            studentIds: []
        });
        fetchData();
        e.target.reset();
    };

    const handleAssignUser = async (groupId, userId, role) => {
        const group = groups.find(g => g.id === groupId);
        if (!group) return;
        const key = role === 'teacher' ? 'teacherIds' : 'studentIds';

        if (role === 'student') {
            const targetType = group.type; // 'class' or 'set'
            // Find if student is in another group of the same type
            const oldGroup = groups.find(g => g.type === targetType && g.studentIds?.includes(userId));

            if (oldGroup && oldGroup.id !== groupId) {
                // Remove from old group before moving
                const updatedIds = (oldGroup.studentIds || []).filter(id => id !== userId);
                await updateGroup(oldGroup.id, { studentIds: updatedIds });
            }
        }

        const currentIds = group[key] || [];
        if (currentIds.includes(userId)) return;
        await updateGroup(groupId, { [key]: [...currentIds, userId] });
        fetchData();
    };

    const handleUnassignUser = async (groupId, userId, role) => {
        const group = groups.find(g => g.id === groupId);
        if (!group) return;
        const key = role === 'teacher' ? 'teacherIds' : 'studentIds';
        const currentIds = group[key] || [];
        await updateGroup(groupId, { [key]: currentIds.filter(id => id !== userId) });
        fetchData();
    };

    const handleRoleUpdate = async (userId, newRole) => {
        await updateUserRole(userId, newRole);
        fetchData();
    };

    // --- Analytics Processing ---
    const students = {};
    
    // Initialize students object with all known users from this school
    allUsers.forEach(u => {
        if (u.role === 'student' || !u.role) {
            students[u.uid] = {
                id: u.uid,
                name: u.displayName || u.email || "Student " + u.uid.slice(0, 4),
                totalTests: 0,
                totalScore: 0,
                totalQuestions: 0,
                skills: {},
                history: []
            };
        }
    });

    results.forEach(r => {
        const uid = r.userId;
        if (!uid) return;
        // If student exists (from allUsers), we update them. 
        // If not (legacy result from user not in allUsers?), we create them.
        if (!students[uid]) {
            students[uid] = {
                id: uid,
                name: r.userName || r.userEmail || "Student " + uid.slice(0, 4),
                totalTests: 0,
                totalScore: 0,
                totalQuestions: 0,
                skills: {},
                history: []
            };
        }
        const s = students[uid];
        s.totalTests++;
        s.totalScore += r.score;
        s.totalQuestions += r.total;
        s.history.push(r);
        if (r.details) {
            // Handle legacy data where details might be an object instead of an array
            const detailsArray = Array.isArray(r.details) ? r.details : Object.values(r.details);
            
            detailsArray.forEach(q => {
                // Compatibility check: If q is just a boolean (very old format), skip it or handle gracefully
                if (typeof q !== 'object') return;
                
                const skill = q.skill || 'General';
                if (!s.skills[skill]) s.skills[skill] = { correct: 0, total: 0 };
                s.skills[skill].total++;
                if (q.correct) s.skills[skill].correct++;
            });
        }
    });

    const getSkillStats = (student) => {
        const stats = Object.keys(student.skills).map(name => ({
            name,
            accuracy: Math.round((student.skills[name].correct / student.skills[name].total) * 100),
            count: student.skills[name].total
        }));
        stats.sort((a, b) => b.accuracy - a.accuracy);
        return { best: stats[0], worst: stats[stats.length - 1], all: stats };
    };

    // --- Sub-Views ---
    if (reviewingResult) {
        const r = reviewingResult;
        const details = Array.isArray(r.details) ? r.details : (r.details ? Object.values(r.details) : []);

        const toggleCorrect = (idx) => {
            const newDetails = [...details];
            newDetails[idx].correct = !newDetails[idx].correct;
            const newScore = newDetails.filter(d => d.correct).length;
            setReviewingResult({ ...r, details: newDetails, score: newScore });
        };

        const saveChanges = async () => {
            await updateResult(r.id, { details: r.details, score: r.score });
            alert("Changes saved successfully!");
            fetchData();
            setReviewingResult(null);
        };

        return (
            <div style={{ padding: '20px' }}>
                <button onClick={() => setReviewingResult(null)} className="secondary" style={{ marginBottom: '20px' }}>← Back to Profile</button>
                <h2>Reviewing Test: {r.userName || 'Student'}</h2>
                <div className="dashboard-card" style={{ marginBottom: '20px' }}>
                    <p style={{ fontSize: '18px' }}>Adjusted Score: <b style={{ color: 'var(--primary)' }}>{r.score} / {r.total}</b></p>
                </div>
                <div className="dashboard-card" style={{ padding: '0' }}>
                    <table style={{ width: '100%', borderCollapse: 'collapse' }}>
                        <thead style={{ background: '#f8fafc' }}>
                            <tr style={{ textAlign: 'left' }}>
                                <th style={{ padding: '12px' }}>Question</th>
                                <th style={{ padding: '12px' }}>Correct Ans</th>
                                <th style={{ padding: '12px' }}>Student Ans</th>
                                <th style={{ padding: '12px', textAlign: 'center' }}>Status</th>
                                <th style={{ padding: '12px' }}>Action</th>
                            </tr>
                        </thead>
                        <tbody>
                            {details.map((q, i) => (
                                <tr key={i} style={{ borderBottom: '1px solid #eee' }}>
                                    <td style={{ padding: '12px' }} dangerouslySetInnerHTML={{ __html: q.q }}></td>
                                    <td style={{ padding: '12px', color: 'green', fontWeight: 'bold' }}>{q.answer}</td>
                                    <td style={{ padding: '12px', color: q.correct ? 'inherit' : 'red', fontWeight: q.correct ? 'normal' : 'bold' }}>{q.userAnswer || (q.skipped ? 'Skipped' : '')}</td>
                                    <td style={{ padding: '12px', textAlign: 'center' }}>
                                        {q.skipped ? <span title="Skipped/Ignored" style={{ opacity: 0.5 }}>⚪</span> : (q.correct ? "✅" : "❌")}
                                    </td>
                                    <td style={{ padding: '12px' }}>
                                        <button onClick={() => toggleCorrect(i)} style={{ fontSize: '11px', padding: '4px 8px' }}>
                                            {q.correct ? "Mark Incorrect" : "Mark Correct"}
                                        </button>
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
                <button onClick={saveChanges} className="primary" style={{ marginTop: '20px', width: '100%', padding: '15px' }}>Save Changes & Update Score</button>
            </div>
        );
    }

    if (selectedStudent) {
        const s = students[selectedStudent];
        if (!s) return <button onClick={() => setSelectedStudent(null)}>Back</button>;
        const stats = getSkillStats(s);

        return (
            <div style={{ padding: '20px' }}>
                <button onClick={() => setSelectedStudent(null)} className="secondary" style={{ marginBottom: '20px' }}>← Back to Classroom</button>

                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '30px' }}>
                    <div>
                        <h1 style={{ margin: 0 }}>{s.name}</h1>
                        <p style={{ color: '#666' }}>Student Performance Profile</p>
                    </div>
                    <div style={{ textAlign: 'right', display: 'flex', gap: '20px', alignItems: 'center' }}>
                        <button onClick={() => window.print()} className="secondary" style={{ padding: '8px 16px' }}>🖨️ Print Report</button>
                        <div>
                            <div style={{ fontSize: '32px', fontWeight: 'bold', color: 'var(--primary)' }}>{Math.round((s.totalScore / s.totalQuestions) * 100)}%</div>
                            <div style={{ color: '#666', fontSize: '12px' }}>Overall Average</div>
                        </div>
                    </div>
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))', gap: '30px' }}>
                    <div>
                        <h3>Skill Proficiency</h3>
                        <div className="dashboard-card">
                            {stats.all.map(sk => (
                                <div key={sk.name} style={{ marginBottom: '15px' }}>
                                    <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '4px', fontSize: '13px' }}>
                                        <span>{sk.name}</span>
                                        <span>{sk.accuracy}% ({sk.count} qs)</span>
                                    </div>
                                    <div style={{ width: '100%', height: '8px', background: '#e2e8f0', borderRadius: '4px', overflow: 'hidden' }}>
                                        <div style={{
                                            width: `${sk.accuracy}%`,
                                            height: '100%',
                                            background: sk.accuracy > 75 ? '#22c55e' : sk.accuracy > 50 ? '#eab308' : '#ef4444',
                                            transition: 'width 0.5s ease-out'
                                        }} />
                                    </div>
                                </div>
                            ))}
                        </div>
                    </div>

                    <div>
                        <h3>Test History</h3>
                        <div className="dashboard-card" style={{ padding: '0' }}>
                            <table style={{ width: '100%', borderCollapse: 'collapse' }}>
                                <thead style={{ background: '#f8fafc' }}>
                                    <tr style={{ textAlign: 'left' }}>
                                        <th style={{ padding: '12px', fontSize: '13px' }}>Date</th>
                                        <th style={{ padding: '12px', fontSize: '13px' }}>Score</th>
                                        <th style={{ padding: '12px', textAlign: 'right' }}>Action</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {s.history.sort((a, b) => b.timestamp - a.timestamp).map((h, i) => (
                                        <tr key={i} style={{ borderBottom: '1px solid #eee' }}>
                                            <td style={{ padding: '12px', fontSize: '13px' }}>
                                                {h.timestamp?.toDate ? h.timestamp.toDate().toLocaleDateString() : 'Recent'}
                                            </td>
                                            <td style={{ padding: '12px', fontSize: '13px' }}>
                                                <b>{h.score}/{h.total}</b> ({Math.round(h.score / h.total * 100)}%)
                                            </td>
                                            <td style={{ padding: '12px', textAlign: 'right' }}>
                                                <button onClick={() => setReviewingResult(h)} style={{ fontSize: '11px', padding: '4px 8px' }}>Edit/Mark</button>
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    </div>
                </div>
            </div>
        );
    }

    if (activeTab === 'groups') {
        const teachersPool = allUsers.filter(u => u.role === 'teacher' || u.role === 'admin');
        const studentsPool = allUsers.filter(u => u.role === 'student' || !u.role);
        const unassignedStudents = studentsPool.filter(s => !groups.some(g => g.type === 'class' && (g.studentIds || []).includes(s.uid)));

        return (
            <div style={{ padding: '20px' }}>
                {/* Projector Mode Modal */}
                {projectorGroup && (
                    <div className="projector-overlay" onClick={() => setProjectorGroup(null)}>
                        <div className="projector-card" onClick={e => e.stopPropagation()}>
                            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px' }}>
                                <span style={{ fontSize: '14px', textTransform: 'uppercase', letterSpacing: '0.1em', color: '#64748b', fontWeight: 'bold' }}>
                                    Class Join Code
                                </span>
                                <button onClick={() => setProjectorGroup(null)} style={{ border: 'none', background: '#f1f5f9', borderRadius: '50%', width: '36px', height: '36px', cursor: 'pointer', fontSize: '18px' }}>
                                    ✕
                                </button>
                            </div>
                            <h1 style={{ fontSize: '36px', margin: '0 0 8px 0', color: '#0f172a' }}>{projectorGroup.name}</h1>
                            <p style={{ color: '#64748b', fontSize: '16px', margin: '0 0 16px 0' }}>
                                Open Arithmetic Practice and enter this class code:
                            </p>
                            <div className="projector-code">
                                {projectorGroup.code}
                            </div>
                            <div style={{ display: 'flex', gap: '12px', justifyContent: 'center' }}>
                                <button
                                    className="primary"
                                    onClick={() => handleCopyCode(projectorGroup.code, 'projector')}
                                    style={{ fontSize: '16px', padding: '12px 24px' }}
                                >
                                    {copiedCodeId === 'projector' ? '✓ Copied!' : '📋 Copy Code'}
                                </button>
                                <button onClick={() => setProjectorGroup(null)} style={{ fontSize: '16px', padding: '12px 24px' }}>
                                    Close
                                </button>
                            </div>
                        </div>
                    </div>
                )}

                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '15px', marginBottom: '25px' }}>
                    <div style={{ display: 'flex', gap: '15px' }}>
                        <button onClick={() => setActiveTab('classroom')} className="secondary">Classroom Data</button>
                        <button onClick={() => setActiveTab('groups')} className="primary">Manage Groups & Pupils</button>
                        <button onClick={() => setActiveTab('tasks')} className="secondary">Assign Tasks</button>
                    </div>

                    <div style={{ display: 'flex', gap: '10px', alignItems: 'center' }}>
                        <input 
                            type="text" 
                            placeholder="🔍 Search pupil by name..." 
                            value={studentSearchFilter}
                            onChange={e => setStudentSearchFilter(e.target.value)}
                            style={{ padding: '8px 14px', borderRadius: '8px', border: '1px solid #cbd5e1', fontSize: '14px', width: '220px' }}
                        />
                        {unassignedStudents.length > 0 && (
                            <button 
                                onClick={() => setShowUnassignedDrawer(prev => !prev)}
                                style={{ background: '#fef3c7', color: '#92400e', border: '1px solid #fde68a', fontSize: '13px', padding: '8px 14px', borderRadius: '8px' }}
                            >
                                ⚠️ {unassignedStudents.length} Unassigned Pupil{unassignedStudents.length > 1 ? 's' : ''}
                            </button>
                        )}
                    </div>
                </div>

                {/* Unassigned Pupils Drawer */}
                {showUnassignedDrawer && (
                    <div className="dashboard-card" style={{ marginBottom: '25px', background: '#fffbeb', border: '1px solid #fef08a' }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '12px' }}>
                            <h3 style={{ margin: 0, color: '#92400e', fontSize: '16px' }}>
                                📋 Unassigned Pupils ({unassignedStudents.length}) — Not enrolled in any class
                            </h3>
                            <button onClick={() => setShowUnassignedDrawer(false)} style={{ border: 'none', background: 'none', cursor: 'pointer', color: '#92400e' }}>Close ✕</button>
                        </div>
                        <p style={{ margin: '0 0 15px 0', fontSize: '13px', color: '#b45309' }}>
                            Pupils can join themselves using a Class Code, or you can assign them directly:
                        </p>
                        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(260px, 1fr))', gap: '10px' }}>
                            {unassignedStudents.map(s => (
                                <div key={s.uid} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', background: 'white', padding: '8px 12px', borderRadius: '8px', border: '1px solid #fed7aa' }}>
                                    <span style={{ fontSize: '13px', fontWeight: '500' }}>{s.displayName || s.email}</span>
                                    <select 
                                        onChange={e => {
                                            if (e.target.value) handleAssignUser(e.target.value, s.uid, 'student');
                                        }}
                                        defaultValue=""
                                        style={{ fontSize: '11px', padding: '4px 6px', maxWidth: '130px' }}
                                    >
                                        <option value="" disabled>+ Assign to...</option>
                                        {groups.filter(g => g.type === 'class').map(g => (
                                            <option key={g.id} value={g.id}>{g.name}</option>
                                        ))}
                                    </select>
                                </div>
                            ))}
                        </div>
                    </div>
                )}

                <div style={{ display: 'flex', gap: '30px', alignItems: 'flex-start', flexWrap: 'wrap' }}>
                    <div style={{ flex: '2', minWidth: '400px' }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '15px' }}>
                            <h2 style={{ margin: 0 }}>Classes & Sets ({groups.length})</h2>
                        </div>

                        {/* Create Group Card */}
                        <div className="dashboard-card" style={{ marginBottom: '25px', background: '#f8fafc' }}>
                            <h3 style={{ margin: '0 0 10px 0', fontSize: '16px' }}>✨ Create Class or Set</h3>
                            <form onSubmit={handleCreateGroup} style={{ display: 'flex', gap: '10px', flexWrap: 'wrap', alignItems: 'center' }}>
                                <input name="groupName" placeholder="Name (e.g. Year 6 Willow or Set 1)" required style={{ flex: 2, minWidth: '200px' }} />
                                <select name="groupType" style={{ flex: 1, minWidth: '120px' }}>
                                    <option value="class">Class (Main)</option>
                                    <option value="set">Set (Intervention/Group)</option>
                                </select>
                                <input 
                                    name="customCode" 
                                    placeholder="Code (optional, auto if blank)" 
                                    maxLength={8}
                                    style={{ flex: 1, minWidth: '140px', textTransform: 'uppercase' }} 
                                />
                                <button type="submit" className="primary" style={{ padding: '10px 20px' }}>Create Group</button>
                            </form>
                        </div>

                        {/* Group Cards Grid */}
                        <div style={{ display: 'grid', gridTemplateColumns: '1fr', gap: '20px' }}>
                            {groups.map(g => {
                                const studentIds = g.studentIds || [];
                                const selectedInGroup = selectedStudentsByGroup[g.id] || [];
                                const isAllSelected = studentIds.length > 0 && studentIds.every(id => selectedInGroup.includes(id));
                                
                                const filteredStudentIds = studentIds.filter(sid => {
                                    if (!studentSearchFilter) return true;
                                    const s = allUsers.find(u => u.uid === sid);
                                    const query = studentSearchFilter.toLowerCase();
                                    return s?.displayName?.toLowerCase().includes(query) || s?.email?.toLowerCase().includes(query);
                                });

                                return (
                                    <div key={g.id} className="dashboard-card" style={{ borderLeft: g.type === 'class' ? '4px solid #4f46e5' : '4px solid #06b6d4' }}>
                                        {/* Header */}
                                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: '10px', marginBottom: '15px' }}>
                                            <div>
                                                <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                                                    <h3 style={{ margin: 0, fontSize: '20px' }}>{g.name}</h3>
                                                    <span style={{ 
                                                        fontSize: '11px', 
                                                        fontWeight: 'bold', 
                                                        textTransform: 'uppercase', 
                                                        padding: '2px 8px', 
                                                        borderRadius: '12px',
                                                        background: g.type === 'class' ? '#e0e7ff' : '#cffafe',
                                                        color: g.type === 'class' ? '#3730a3' : '#0e7490'
                                                    }}>
                                                        {g.type}
                                                    </span>
                                                    <span style={{ fontSize: '13px', color: '#64748b' }}>
                                                        • {studentIds.length} pupil{studentIds.length === 1 ? '' : 's'}
                                                    </span>
                                                </div>

                                                {/* Class Code Section */}
                                                <div style={{ marginTop: '8px', display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                                                    <span style={{ fontSize: '12px', fontWeight: '600', color: '#475569' }}>Class Code:</span>
                                                    <div className="class-code-badge">
                                                        <span>{g.code || 'NO-CODE'}</span>
                                                        <button 
                                                            type="button" 
                                                            onClick={() => handleCopyCode(g.code, g.id)}
                                                            title="Copy code to share with pupils"
                                                        >
                                                            {copiedCodeId === g.id ? '✓ Copied' : 'Copy'}
                                                        </button>
                                                    </div>
                                                    <button 
                                                        type="button"
                                                        onClick={() => setProjectorGroup(g)}
                                                        style={{ 
                                                            fontSize: '12px', 
                                                            padding: '4px 10px', 
                                                            borderRadius: '6px', 
                                                            background: '#f1f5f9', 
                                                            color: '#1e293b', 
                                                            border: '1px solid #cbd5e1', 
                                                            cursor: 'pointer' 
                                                        }}
                                                    >
                                                        📽️ Project Code
                                                    </button>
                                                </div>
                                            </div>

                                            <button 
                                                onClick={() => {
                                                    if (window.confirm(`Are you sure you want to delete ${g.name}?`)) {
                                                        deleteGroup(g.id);
                                                    }
                                                }} 
                                                style={{ background: '#fee2e2', color: '#dc2626', border: 'none', padding: '6px 10px', borderRadius: '6px', cursor: 'pointer', fontSize: '12px' }}
                                                title="Delete group"
                                            >
                                                🗑️ Delete
                                            </button>
                                        </div>

                                        {/* Teachers row */}
                                        <div style={{ marginBottom: '16px', background: '#f8fafc', padding: '10px 14px', borderRadius: '8px' }}>
                                            <div style={{ fontSize: '12px', fontWeight: 'bold', color: '#64748b', textTransform: 'uppercase', marginBottom: '6px' }}>Teachers</div>
                                            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px', alignItems: 'center' }}>
                                                {(g.teacherIds || []).map(tid => {
                                                    const t = allUsers.find(u => u.uid === tid);
                                                    return (
                                                        <span key={tid} style={{ background: '#e2e8f0', padding: '3px 10px', borderRadius: '15px', fontSize: '12px', display: 'inline-flex', alignItems: 'center', gap: '5px' }}>
                                                            👤 {t?.displayName || tid}
                                                            <button 
                                                                onClick={() => handleUnassignUser(g.id, tid, 'teacher')} 
                                                                style={{ border: 'none', background: 'none', color: '#ef4444', cursor: 'pointer', padding: '0 2px', fontWeight: 'bold', boxShadow: 'none' }}
                                                            >
                                                                ×
                                                            </button>
                                                        </span>
                                                    );
                                                })}
                                                <select 
                                                    onChange={(e) => {
                                                        if (e.target.value) handleAssignUser(g.id, e.target.value, 'teacher');
                                                    }} 
                                                    value="" 
                                                    style={{ fontSize: '12px', padding: '4px 8px', borderRadius: '6px' }}
                                                >
                                                    <option value="" disabled>+ Add Teacher</option>
                                                    {teachersPool.filter(t => !(g.teacherIds || []).includes(t.uid)).map(t => (
                                                        <option key={t.uid} value={t.uid}>{t.displayName}</option>
                                                    ))}
                                                </select>
                                            </div>
                                        </div>

                                        {/* Students Section */}
                                        <div>
                                            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '10px' }}>
                                                <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                                                    <label style={{ fontSize: '13px', fontWeight: 'bold', display: 'flex', alignItems: 'center', gap: '6px', cursor: 'pointer' }}>
                                                        <input 
                                                            type="checkbox" 
                                                            checked={isAllSelected}
                                                            onChange={() => handleSelectAllInGroup(g.id, studentIds)}
                                                            disabled={studentIds.length === 0}
                                                        />
                                                        Select All ({studentIds.length})
                                                    </label>
                                                </div>

                                                {/* Add single student dropdown */}
                                                <select 
                                                    onChange={(e) => {
                                                        if (e.target.value) handleAssignUser(g.id, e.target.value, 'student');
                                                    }} 
                                                    value="" 
                                                    style={{ fontSize: '12px', padding: '4px 8px' }}
                                                >
                                                    <option value="" disabled>+ Manually Add Pupil...</option>
                                                    {studentsPool.filter(s => !(g.studentIds || []).includes(s.uid)).map(s => {
                                                        const currentGroup = groups.find(other => other.type === g.type && other.studentIds?.includes(s.uid));
                                                        return (
                                                            <option key={s.uid} value={s.uid}>
                                                                {s.displayName} {currentGroup ? `(in ${currentGroup.name})` : '(unassigned)'}
                                                            </option>
                                                        );
                                                    })}
                                                </select>
                                            </div>

                                            {/* Bulk Action Toolbar */}
                                            {selectedInGroup.length > 0 && (
                                                <div className="bulk-action-bar">
                                                    <div style={{ fontSize: '13px', fontWeight: 'bold' }}>
                                                        ✓ {selectedInGroup.length} pupil{selectedInGroup.length > 1 ? 's' : ''} selected
                                                    </div>
                                                    <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
                                                        <select 
                                                            value={targetMoveGroup[g.id] || ''}
                                                            onChange={e => setTargetMoveGroup(prev => ({ ...prev, [g.id]: e.target.value }))}
                                                            style={{ padding: '6px 10px', fontSize: '12px', borderRadius: '6px' }}
                                                        >
                                                            <option value="" disabled>Move to class/set...</option>
                                                            {groups.filter(other => other.id !== g.id).map(other => (
                                                                <option key={other.id} value={other.id}>{other.name} ({other.type})</option>
                                                            ))}
                                                        </select>
                                                        <button 
                                                            className="primary" 
                                                            style={{ padding: '6px 12px', fontSize: '12px' }}
                                                            disabled={!targetMoveGroup[g.id]}
                                                            onClick={() => handleBulkMove(g.id, targetMoveGroup[g.id])}
                                                        >
                                                            Move
                                                        </button>
                                                        <button 
                                                            onClick={() => handleBulkRemove(g.id)}
                                                            style={{ background: '#fee2e2', color: '#b91c1c', border: 'none', padding: '6px 12px', fontSize: '12px', borderRadius: '6px' }}
                                                        >
                                                            Remove Selected
                                                        </button>
                                                    </div>
                                                </div>
                                            )}

                                            {/* Pupils Roster Grid */}
                                            {studentIds.length === 0 ? (
                                                <div style={{ padding: '24px', textAlign: 'center', background: '#f8fafc', borderRadius: '8px', color: '#94a3b8', fontSize: '13px' }}>
                                                    No pupils in this group yet. Share class code <b>{g.code}</b> with pupils so they can join!
                                                </div>
                                            ) : (
                                                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(260px, 1fr))', gap: '8px', maxHeight: '300px', overflowY: 'auto', paddingRight: '4px' }}>
                                                    {filteredStudentIds.map(sid => {
                                                        const s = allUsers.find(u => u.uid === sid);
                                                        const isSelected = selectedInGroup.includes(sid);
                                                        return (
                                                            <div 
                                                                key={sid} 
                                                                style={{ 
                                                                    display: 'flex', 
                                                                    alignItems: 'center', 
                                                                    justifyContent: 'space-between',
                                                                    padding: '6px 10px', 
                                                                    borderRadius: '8px', 
                                                                    background: isSelected ? '#eff6ff' : '#f8fafc',
                                                                    border: isSelected ? '1px solid #93c5fd' : '1px solid #e2e8f0',
                                                                    fontSize: '13px' 
                                                                }}
                                                            >
                                                                <label style={{ display: 'flex', alignItems: 'center', gap: '8px', cursor: 'pointer', flex: 1, minWidth: 0, overflow: 'hidden' }}>
                                                                    <input 
                                                                        type="checkbox" 
                                                                        checked={isSelected}
                                                                        onChange={() => handleToggleSelectStudent(g.id, sid)}
                                                                    />
                                                                    <span style={{ textOverflow: 'ellipsis', overflow: 'hidden', whiteSpace: 'nowrap', fontWeight: isSelected ? '600' : 'normal' }}>
                                                                        {s?.displayName || sid}
                                                                    </span>
                                                                </label>

                                                                <div style={{ display: 'flex', gap: '4px', alignItems: 'center' }}>
                                                                    {/* Quick Move Dropdown */}
                                                                    <select 
                                                                        defaultValue="" 
                                                                        onChange={(e) => {
                                                                            if (e.target.value) handleQuickMove(g.id, e.target.value, sid);
                                                                        }}
                                                                        title="Quick move to another class/set"
                                                                        style={{ fontSize: '11px', padding: '2px 4px', maxWidth: '85px' }}
                                                                    >
                                                                        <option value="" disabled>Move →</option>
                                                                        {groups.filter(other => other.id !== g.id).map(other => (
                                                                            <option key={other.id} value={other.id}>{other.name}</option>
                                                                        ))}
                                                                    </select>

                                                                    <button 
                                                                        onClick={() => handleUnassignUser(g.id, sid, 'student')} 
                                                                        title="Remove from group"
                                                                        style={{ border: 'none', background: 'none', color: '#ef4444', cursor: 'pointer', padding: '0 4px', fontSize: '15px', boxShadow: 'none' }}
                                                                    >
                                                                        ×
                                                                    </button>
                                                                </div>
                                                            </div>
                                                        );
                                                    })}
                                                </div>
                                            )}
                                        </div>
                                    </div>
                                );
                            })}
                        </div>
                    </div>

                    <div style={{ flex: '1', minWidth: '300px' }}>
                        <h2>User Roles</h2>
                        <div className="dashboard-card" style={{ padding: '0' }}>
                            <table style={{ width: '100%', borderCollapse: 'collapse' }}>
                                <thead style={{ background: '#f8fafc' }}>
                                    <tr>
                                        <th style={{ padding: '12px', textAlign: 'left', fontSize: '13px' }}>User</th>
                                        <th style={{ padding: '12px', textAlign: 'left', fontSize: '13px' }}>Role</th>
                                        <th style={{ padding: '12px' }}></th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {allUsers.sort((a, b) => b.role.localeCompare(a.role)).map(u => (
                                        <tr key={u.uid} style={{ borderBottom: '1px solid #eee' }}>
                                            <td style={{ padding: '10px 12px', fontSize: '13px' }}>{u.displayName}</td>
                                            <td style={{ padding: '10px 12px', fontSize: '13px' }}>
                                                <span style={{ padding: '2px 6px', borderRadius: '4px', background: u.role === 'teacher' ? '#dcfce7' : '#f1f5f9', color: u.role === 'teacher' ? '#166534' : '#475569' }}>
                                                    {u.role}
                                                </span>
                                            </td>
                                            <td style={{ padding: '10px 12px' }}>
                                                <button
                                                    onClick={() => handleRoleUpdate(u.uid, u.role === 'teacher' ? 'student' : 'teacher')}
                                                    style={{ fontSize: '10px', padding: '4px 8px', border: '1px solid #ddd' }}
                                                >
                                                    {u.role === 'teacher' ? 'Demote' : 'Promote'}
                                                </button>
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    </div>
                </div>
            </div>
        );
    }

    if (activeTab === 'tasks') {
        const handleCreateTask = async (e) => {
            e.preventDefault();
            await createTask(userDomain, {
                title: newTaskForm.title,
                skill: newTaskForm.skill,
                count: Number(newTaskForm.count),
                groupId: newTaskForm.groupId,
                dueDate: newTaskForm.dueDate,
                teacherId: user.uid
            });
            fetchData();
            // Reset form minimally
            setNewTaskForm(prev => ({ ...prev, title: '' }));
        };

        const handleDeleteTask = async (taskId) => {
            await deleteTask(taskId);
            fetchData();
        };

        const handleHostLiveSession = async (e) => {
            e.preventDefault();
            
            const skill = newTaskForm.skill;
            const count = Number(newTaskForm.count);
            
            // Generate exact questions for everyone
            const sessionQuestions = makeQuestions(count, skill === 'all' ? ['all'] : [skill]);
            
            if (sessionQuestions.length === 0) {
                alert(`Error: Could not generate questions for skill '${skill}'.`);
                return;
            }

            try {
                const code = await createLiveSession(user.uid, userDomain, sessionQuestions);
                setActiveLiveSessionCode(code);
            } catch (error) {
                alert("Failed to create live session: " + error.message);
            }
        };

        return (
            <div style={{ padding: '20px' }}>
                <div style={{ display: 'flex', gap: '15px', marginBottom: '30px' }}>
                    <button onClick={() => setActiveTab('classroom')} className="secondary">Classroom Data</button>
                    <button onClick={() => setActiveTab('groups')} className="secondary">Manage Groups</button>
                    <button onClick={() => setActiveTab('tasks')} className="primary">Assign Tasks</button>
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: 'minmax(300px, 400px) 1fr', gap: '40px' }}>
                    <div>
                        <h2>Set New Task</h2>
                        <div className="dashboard-card">
                            <form onSubmit={handleCreateTask} style={{ display: 'flex', flexDirection: 'column', gap: '15px' }}>
                                <div>
                                    <label style={{ display: 'block', fontSize: '13px', marginBottom: '5px' }}>Task Title</label>
                                    <input 
                                        name="title" 
                                        placeholder="e.g. Weekly Decimal Practice" 
                                        required 
                                        style={{ width: '100%' }} 
                                        value={newTaskForm.title}
                                        onChange={e => setNewTaskForm(prev => ({ ...prev, title: e.target.value }))}
                                    />
                                </div>
                                <div style={{ display: 'flex', gap: '10px' }}>
                                    <div style={{ flex: 1 }}>
                                        <label style={{ display: 'block', fontSize: '13px', marginBottom: '5px' }}>Skill</label>
                                        <select 
                                            name="skill" 
                                            style={{ width: '100%' }}
                                            value={newTaskForm.skill}
                                            onChange={e => setNewTaskForm(prev => ({ ...prev, skill: e.target.value }))}
                                        >
                                            <option value="all">Mixed Practice</option>
                                            {SKILL_OPTIONS.map(s => <option key={s.id} value={s.id}>{s.label}</option>)}
                                        </select>
                                    </div>
                                    <div style={{ width: '80px' }}>
                                        <label style={{ display: 'block', fontSize: '13px', marginBottom: '5px' }}>Qs</label>
                                        <input 
                                            name="count" 
                                            type="number" 
                                            style={{ width: '100%' }} 
                                            value={newTaskForm.count}
                                            onChange={e => setNewTaskForm(prev => ({ ...prev, count: e.target.value }))}
                                        />
                                    </div>
                                </div>
                                <div>
                                    <label style={{ display: 'block', fontSize: '13px', marginBottom: '5px' }}>Assign to Group</label>
                                    <select 
                                        name="groupId" 
                                        style={{ width: '100%' }}
                                        value={newTaskForm.groupId}
                                        onChange={e => setNewTaskForm(prev => ({ ...prev, groupId: e.target.value }))}
                                    >
                                        <option value="" disabled>Select Class/Set</option>
                                        {groups.filter(g => g.teacherIds?.includes(user?.uid)).map(g => (
                                            <option key={g.id} value={g.id}>{g.name} ({g.type})</option>
                                        ))}
                                    </select>
                                </div>
                                <div>
                                    <label style={{ display: 'block', fontSize: '13px', marginBottom: '5px' }}>Due Date</label>
                                    <input 
                                        name="dueDate" 
                                        type="date" 
                                        style={{ width: '100%' }} 
                                        value={newTaskForm.dueDate}
                                        onChange={e => setNewTaskForm(prev => ({ ...prev, dueDate: e.target.value }))}
                                    />
                                </div>
                                <div style={{ display: 'flex', gap: '10px', marginTop: '10px' }}>
                                    <button type="submit" className="primary" style={{ flex: 1 }}>Assign Task</button>
                                    <button 
                                        type="button" 
                                        onClick={handleHostLiveSession} 
                                        style={{ background: '#10b981', color: 'white', border: 'none', padding: '10px', borderRadius: '8px', cursor: 'pointer', fontWeight: 'bold' }}
                                    >
                                        📡 Host Live Session
                                    </button>
                                </div>
                            </form>
                        </div>
                    </div>

                    <div>
                        <h2>Active Tasks & Completion</h2>
                        <div style={{ display: 'grid', gap: '20px' }}>
                            {tasks.filter(t => t.teacherId === user.uid).map(t => {
                                const group = groups.find(g => g.id === t.groupId);
                                const totalStudents = group?.studentIds?.length || 0;
                                const completedCount = t.completedBy?.length || 0;
                                const percent = totalStudents > 0 ? Math.round((completedCount / totalStudents) * 100) : 0;

                                return (
                                    <div key={t.id} className="dashboard-card">
                                        <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '15px' }}>
                                            <div>
                                                <h3 style={{ margin: 0 }}>{t.title}</h3>
                                                <p style={{ margin: '5px 0', fontSize: '13px', color: '#666' }}>
                                                    {t.skill === 'all' ? 'Mixed Practice' : (SKILL_OPTIONS.find(s => s.id === t.skill)?.label || t.skill)} • {t.count} Questions • Due: {new Date(t.dueDate).toLocaleDateString()}
                                                </p>
                                            </div>
                                            <button onClick={() => handleDeleteTask(t.id)} style={{ padding: '0 10px', height: '30px', background: '#fee2e2', color: '#dc2626', border: 'none', borderRadius: '4px' }}>🗑️</button>
                                        </div>

                                        <div style={{ marginBottom: '10px' }}>
                                            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '13px', marginBottom: '5px' }}>
                                                <span>Completion Report ({group?.name})</span>
                                                <b>{completedCount} / {totalStudents} students</b>
                                            </div>
                                            <div style={{ height: '10px', background: '#e2e8f0', borderRadius: '5px', overflow: 'hidden' }}>
                                                <div style={{ width: `${percent}%`, height: '100%', background: 'var(--primary)', transition: 'width 0.3s' }} />
                                            </div>
                                        </div>
                                    </div>
                                );
                            })}
                            {tasks.length === 0 && <p style={{ color: '#666' }}>No active tasks. Create one on the left!</p>}
                        </div>
                    </div>
                </div>
            </div>
        );
    }


    // --- Main Classroom View Logic ---
    const myGroupIds = groups.filter(g => g.teacherIds?.includes(user?.uid)).map(g => g.id);
    const myStudentIds = new Set();
    groups.filter(g => myGroupIds.includes(g.id)).forEach(g => {
        (g.studentIds || []).forEach(sid => myStudentIds.add(sid));
    });

    const studentListAll = Object.values(students);
    const studentListFiltered = viewFilter === 'mine' && myGroupIds.length > 0
        ? studentListAll.filter(s => myStudentIds.has(s.id))
        : studentListAll;

    // Aggregate Skill Stats for Class Weakness Detection
    const classSkillTotals = {};
    studentListFiltered.forEach(s => {
        Object.keys(s.skills).forEach(skill => {
            if (!classSkillTotals[skill]) classSkillTotals[skill] = { correct: 0, total: 0 };
            classSkillTotals[skill].correct += s.skills[skill].correct;
            classSkillTotals[skill].total += s.skills[skill].total;
        });
    });

    const classSkillStats = Object.keys(classSkillTotals).map(name => ({
        name,
        accuracy: Math.round((classSkillTotals[name].correct / classSkillTotals[name].total) * 100)
    })).sort((a, b) => a.accuracy - b.accuracy);

    const topWeakness = classSkillStats.length > 0 ? classSkillStats[0] : null;

    const classAvg = studentListFiltered.length > 0
        ? Math.round(studentListFiltered.reduce((acc, s) => acc + (s.totalScore / s.totalQuestions), 0) / studentListFiltered.length * 100)
        : 0;

    const totalTestsFiltered = studentListFiltered.reduce((acc, s) => acc + s.totalTests, 0);

    // Knowledge Fade Check (14 days)
    const fourteenDaysAgo = Date.now() - (14 * 24 * 60 * 60 * 1000);
    const fadeAlerts = studentListFiltered.filter(s => {
        const lastActivity = s.history.reduce((max, h) => {
            const time = h.timestamp?.toMillis ? h.timestamp.toMillis() : Date.now();
            return Math.max(max, time);
        }, 0);
        return lastActivity < fourteenDaysAgo && s.history.length > 0;
    });

    if (activeLiveSessionCode) {
        return (
            <LiveTeacherView 
                sessionCode={activeLiveSessionCode} 
                user={user} 
                onExit={() => setActiveLiveSessionCode(null)} 
            />
        );
    }

    return (
        <div style={{ padding: '20px' }}>
            <div style={{ display: 'flex', gap: '15px', marginBottom: '30px' }}>
                <button onClick={() => setActiveTab('classroom')} className={activeTab === 'classroom' ? "primary" : "secondary"}>Classroom Data</button>
                <button onClick={() => setActiveTab('groups')} className={activeTab === 'groups' ? "primary" : "secondary"}>Manage Groups</button>
                <button onClick={() => setActiveTab('tasks')} className={activeTab === 'tasks' ? "primary" : "secondary"}>Assign Tasks</button>
            </div>

            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '30px' }}>
                <div>
                    <h1>Teacher Dashboard</h1>
                    <div style={{ display: 'flex', gap: '10px', marginTop: '10px' }}>
                        <button
                            onClick={() => setViewFilter('mine')}
                            style={{
                                padding: '4px 12px', fontSize: '12px',
                                background: viewFilter === 'mine' ? 'var(--primary)' : '#f1f5f9',
                                color: viewFilter === 'mine' ? 'white' : 'var(--ink)'
                            }}
                        >
                            My Students ({myStudentIds.size})
                        </button>
                        <button
                            onClick={() => setViewFilter('all')}
                            style={{
                                padding: '4px 12px', fontSize: '12px',
                                background: viewFilter === 'all' ? 'var(--primary)' : '#f1f5f9',
                                color: viewFilter === 'all' ? 'white' : 'var(--ink)'
                            }}
                        >
                            All Students ({studentListAll.length})
                        </button>
                    </div>
                </div>
                <button onClick={handleExportCSV} className="secondary">📥 Export CSV Reports</button>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '20px', marginBottom: '30px' }}>
                <div className="dashboard-card" style={{ borderLeft: '4px solid var(--primary)' }}>
                    <div style={{ fontSize: '12px', color: '#666', textTransform: 'uppercase' }}>{viewFilter === 'mine' ? 'My Classes' : 'System'} Avg</div>
                    <div style={{ fontSize: '28px', fontWeight: 'bold' }}>{classAvg}%</div>
                </div>
                <div className="dashboard-card" style={{ borderLeft: '4px solid #ef4444' }}>
                    <div style={{ fontSize: '12px', color: '#666', textTransform: 'uppercase' }}>Class Weakness</div>
                    <div style={{ fontSize: '16px', fontWeight: 'bold', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                        {topWeakness ? `${topWeakness.name} (${topWeakness.accuracy}%)` : 'Not enough data'}
                    </div>
                </div>
                <div className="dashboard-card" style={{ borderLeft: '4px solid #f97316' }}>
                    <div style={{ fontSize: '12px', color: '#666', textTransform: 'uppercase' }}>Knowledge Fade</div>
                    <div style={{ fontSize: '28px', fontWeight: 'bold' }}>{fadeAlerts.length} <span style={{ fontSize: '12px', fontWeight: 'normal' }}>students flagged</span></div>
                </div>
            </div>

            <div className="dashboard-card" style={{ padding: '0' }}>
                <table style={{ width: '100%', borderCollapse: 'collapse' }}>
                    <thead style={{ background: '#f8fafc' }}>
                        <tr style={{ textAlign: 'left' }}>
                            <th style={{ padding: '15px' }}>Student</th>
                            <th style={{ padding: '15px' }}>Tests</th>
                            <th style={{ padding: '15px' }}>Avg Score</th>
                            <th style={{ padding: '15px' }}>Mastery Alert</th>
                            <th style={{ padding: '15px' }}>Actions</th>
                        </tr>
                    </thead>
                    <tbody>
                        {studentListFiltered.map(s => {
                            const isFading = fadeAlerts.includes(s);
                            return (
                                <tr key={s.id} style={{ borderBottom: '1px solid #eee' }}>
                                    <td style={{ padding: '15px', fontWeight: 'bold' }}>{s.name}</td>
                                    <td style={{ padding: '15px' }}>{s.totalTests}</td>
                                    <td style={{ padding: '15px' }}>
                                        {s.totalQuestions > 0 ? `${Math.round((s.totalScore / s.totalQuestions) * 100)}%` : '-%'}
                                    </td>
                                    <td style={{ padding: '15px' }}>
                                        {isFading ? (
                                            <span style={{ color: '#dc2626', fontSize: '12px', background: '#fee2e2', padding: '2px 8px', borderRadius: '10px' }}>⚠️ Inactive &gt; 14 days</span>
                                        ) : (
                                            <span style={{ color: '#16a34a', fontSize: '12px' }}>Active</span>
                                        )}
                                    </td>
                                    <td style={{ padding: '15px' }}>
                                        <button onClick={() => setSelectedStudent(s.id)} className="primary" style={{ fontSize: '12px', padding: '6px 12px' }}>View Detail</button>
                                    </td>
                                </tr>
                            );
                        })}
                    </tbody>
                </table>
            </div>
        </div>
    );
}
