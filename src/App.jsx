import React, { useState, useEffect } from "react";
import { Auth } from "./components/Auth";
import { Controls } from "./components/Controls";
import { QuestionCard } from "./components/QuestionCard";
import { Results } from "./components/Results";
import { TeacherDashboard } from "./components/TeacherDashboard";
import { AdminDashboard } from "./components/AdminDashboard";
import { LiveStudentView } from "./components/LiveStudentView";
import { makeQuestions } from "./utils/generators";
import { auth, saveQuizResult, getHistory, syncUserProfile, getGroups, getTasks, completeTaskForUser, logout, joinLiveSession, joinGroupByCode, leaveGroup } from "./utils/firebase";
import { checkAnswer } from "./utils/validation";
import { onAuthStateChanged } from "firebase/auth";

// TODO: Replace with your actual email(s)
const ADMIN_EMAILS = [
  "james.jenkins@northbeckton.ttlt.academy",
  "rhianna.rummins@northbeckton.ttlt.academy"
];

function App() {
  const [user, setUser] = useState(null);
  const [profile, setProfile] = useState(null);
  const [questions, setQuestions] = useState([]);
  const [settings, setSettings] = useState({
    skills: ["all"],
    yearGroup: 6,
    count: 15,
    ignoreUnanswered: false,
  });

  // Tracking current session
  const [results, setResults] = useState({}); // { questionIndex: boolean }
  const [testAnswers, setTestAnswers] = useState({}); // { questionId: userAnswer }
  const [testSubmitted, setTestSubmitted] = useState(false);
  const [history, setHistory] = useState([]);
  const [activeTasks, setActiveTasks] = useState([]);
  const [currentTask, setCurrentTask] = useState(null);
  const [enrolledGroups, setEnrolledGroups] = useState([]);
  const [classCodeInput, setClassCodeInput] = useState("");
  const [classCodeMessage, setClassCodeMessage] = useState(null);
  const [isJoiningClass, setIsJoiningClass] = useState(false);
  const [showSuperAdmin, setShowSuperAdmin] = useState(false);
  const [liveSessionCode, setLiveSessionCode] = useState(null);
  const [joinCodeInput, setJoinCodeInput] = useState("");
  const [joinError, setJoinError] = useState("");

  // Timer state
  const [timeLeft, setTimeLeft] = useState(null); // seconds
  const [isTimerPaused, setIsTimerPaused] = useState(false);

  const loadHistory = async (uid, schoolDomain) => {
    if (!uid || !schoolDomain) return;
    try {
      const h = await getHistory(uid, schoolDomain);
      setHistory(h);
    } catch (e) {
      console.error("Failed to load history:", e);
    }
  };

  const loadTasks = async (uid, schoolDomain) => {
    if (!uid || !schoolDomain) return;
    try {
      // 1. Get groups the user is in
      const allGroups = await getGroups(schoolDomain);
      const myGroups = allGroups.filter(g => (g.studentIds || []).includes(uid));
      setEnrolledGroups(myGroups);

      const userGroupIds = myGroups.map(g => g.id);
      if (userGroupIds.length === 0) {
        setActiveTasks([]);
        return;
      }

      // 2. Get tasks for those groups
      const tasks = await getTasks(schoolDomain, userGroupIds);

      // Filter out tasks the user already completed locally (optional visual refinement)
      setActiveTasks(tasks.filter(t => !(t.completedBy || []).includes(uid)));
    } catch (e) {
      console.error("Failed to load tasks:", e);
    }
  };

  const handleJoinClass = async (e) => {
    e.preventDefault();
    if (!classCodeInput.trim() || !user) return;
    setIsJoiningClass(true);
    setClassCodeMessage(null);
    try {
      const res = await joinGroupByCode(classCodeInput.trim(), user);
      if (res.alreadyJoined) {
        setClassCodeMessage({ type: 'info', text: `You are already enrolled in ${res.group.name}.` });
      } else {
        setClassCodeMessage({ type: 'success', text: `Success! You joined ${res.group.name} (${res.group.type}). 🎒` });
      }
      setClassCodeInput("");
      const domain = profile?.schoolDomain || user.email?.split('@')[1];
      if (domain) {
        await loadTasks(user.uid, domain);
      }
    } catch (err) {
      setClassCodeMessage({ type: 'error', text: err.message || "Failed to join class." });
    } finally {
      setIsJoiningClass(false);
    }
  };

  const handleLeaveClass = async (groupId, groupName) => {
    if (!user || !window.confirm(`Leave ${groupName}?`)) return;
    try {
      await leaveGroup(groupId, user.uid);
      const domain = profile?.schoolDomain || user.email?.split('@')[1];
      if (domain) {
        await loadTasks(user.uid, domain);
      }
    } catch (err) {
      console.error("Failed to leave group:", err);
    }
  };

  // Admin State
  const [showAdmin, setShowAdmin] = useState(false);
  const [showStudentDashboard, setShowStudentDashboard] = useState(false);

  // Auth Listener
  useEffect(() => {
    if (!auth) return;

    const unsub = onAuthStateChanged(auth, async (u) => {
      if (u) {
        const isAllowedDomain = u.email.endsWith('@ttlt.academy') || u.email.endsWith('.ttlt.academy');
        if (!isAllowedDomain) {
          alert("Access Denied: Only school accounts (*.ttlt.academy) are permitted. You have been signed out.");
          await logout(); // Use the logout helper from firebase.js
          setUser(null);
          setProfile(null);
          return;
        }
        setUser(u);
        const p = await syncUserProfile(u);
        setProfile(p);
        if (p?.schoolDomain) {
          loadHistory(u.uid, p.schoolDomain);
          loadTasks(u.uid, p.schoolDomain);
        }
      } else {
        setHistory([]);
        setActiveTasks([]);
        setEnrolledGroups([]);
        setClassCodeMessage(null);
        setProfile(null);
        setShowAdmin(false);
        setShowSuperAdmin(false);
      }
    });
    return () => unsub();
  }, []);

  // Timer Effect
  useEffect(() => {
    let interval = null;
    if (timeLeft !== null && timeLeft > 0 && !testSubmitted && !isTimerPaused) {
      interval = setInterval(() => {
        setTimeLeft(prev => prev - 1);
      }, 1000);
    } else if (timeLeft === 0 && !testSubmitted) {
      // Auto-submit test
      submitTest();
    }
    return () => clearInterval(interval);
  }, [timeLeft, testSubmitted, isTimerPaused]);


  const isAdmin = (user && ADMIN_EMAILS.includes(user.email)) || (profile && (profile.role === 'admin' || profile.role === 'teacher' || profile.role === 'super_admin'));
  const isSuperAdmin = profile && profile.role === 'super_admin';



  const handleGenerate = () => {
    const qs = makeQuestions(Number(settings.count), settings.skills, Number(settings.yearGroup));

    // Add IDs to questions for stable keys if needed, using index for now is ok but random fallback ok
    const qsWithIds = qs.map((q, i) => ({ ...q, id: `${Date.now()}-${i}` }));
    setQuestions(qsWithIds);
    setResults({});
    setTestAnswers({});
    setTestSubmitted(false);
    setHasSavedToFirebase(false);
    setIsSubmitting(false);

    // Initialise timer if limit set
    if (settings.timeLimit && settings.timeLimit !== "off") {
      setTimeLeft(Number(settings.timeLimit) * 60);
    } else {
      setTimeLeft(null);
    }
  };

  const handleJoinLiveSession = async (e) => {
    e.preventDefault();
    setJoinError("");
    if (!joinCodeInput.trim()) return;
    
    try {
      await joinLiveSession(joinCodeInput.trim().toUpperCase(), user);
      setLiveSessionCode(joinCodeInput.trim().toUpperCase());
    } catch (error) {
      setJoinError(error.message || "Failed to join session.");
    }
  };

  const handleResult = (isCorrect, questionData, userAnswer) => {
    // Keep testAnswers in sync for BOTH modes so answers aren't lost
    setTestAnswers(prev => ({ ...prev, [questionData.id]: userAnswer }));

    if (settings.testMode) {
      // In test mode, we don't calculate correctness until the end
      // but we need to track that an answer exists for the summary
      setResults(prev => ({ ...prev, [questionData.id]: { userAnswer, skipped: !userAnswer.trim() } }));
    } else {
      // Practice mode logic
      setResults(prev => {
        const newResults = { 
          ...prev, 
          [questionData.id]: {
            id: questionData.id,
            q: questionData.q,
            answer: questionData.answer,
            userAnswer: userAnswer,
            correct: isCorrect,
            skipped: !userAnswer.trim(),
            skill: questionData.skill
          } 
        };
        // Check if all answered
        const answeredCount = Object.keys(newResults).length;
        if (answeredCount === questions.length) {
          finishQuiz(newResults);
        }
        return newResults;
      });
    }
  };

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [hasSavedToFirebase, setHasSavedToFirebase] = useState(false);

  const submitTest = async () => {
    if (isSubmitting || testSubmitted || hasSavedToFirebase) return;
    setIsSubmitting(true);

    try {
      const newResults = {};

      questions.forEach(q => {
        const userAns = testAnswers[q.id] || "";
        const correct = checkAnswer(q.answer, userAns);
        const skipped = !userAns.trim();
        newResults[q.id] = {
          id: q.id,
          q: q.q,
          answer: q.answer,
          userAnswer: userAns,
          correct: correct,
          skipped: skipped,
          skill: q.skill
        };
      });

      setResults(newResults);
      setTestSubmitted(true);

      // If this was a task, mark it complete in the background
      if (currentTask && user) {
        const matchingTask = activeTasks.find(t =>
          t.id === currentTask.id &&
          (t.skill === 'all' || settings.skills.includes(t.skill)) &&
          questions.length >= t.count
        );
        if (matchingTask) {
          completeTaskForUser(matchingTask.id, user.uid);
          if (profile?.schoolDomain) loadTasks(user.uid, profile.schoolDomain); // Refresh tasks
        }
      }

      await finishQuiz(newResults);
      window.scrollTo({ top: document.body.scrollHeight, behavior: 'smooth' });
    } catch (error) {
      console.error("Error submitting test:", error);
      alert("There was a problem submitting your test. Please try again. \nError: " + error.message);
    } finally {
      setIsSubmitting(false);
    }
  };

  const finishQuiz = async (finalResultsArray) => {
    if (hasSavedToFirebase) return;
    try {
      setHasSavedToFirebase(true); // Lock immediately
      // backward compatibility: if object, convert to array (though we fixed call site)
      let details = finalResultsArray;
      let score = 0;

      if (Array.isArray(details)) {
        score = details.filter(r => r.correct).length;
      } else if (typeof details === 'object' && details !== null) {
        // If it's an object, check if values are objects (rich format)
        const entries = Object.values(details);
        if (entries.length > 0 && typeof entries[0] === 'object') {
          // In test mode, we might not have 'correct' yet if called before submitTest
          // but finishQuiz is usually called with newResults from submitTest
          score = entries.filter(e => e.correct).length;
          details = entries; // Use the rich objects as our details array
        }
      }

      let total = questions.length;
      if (settings.ignoreUnanswered) {
        const skippedCount = details.filter(d => d.skipped).length;
        total = Math.max(1, total - skippedCount);
      }

      // Save to firebase if logged in
      if (user && profile?.schoolDomain) {
        await saveQuizResult(user.uid, profile.schoolDomain, {
          score,
          total,
          originalTotal: questions.length,
          skippedCount: details.filter(d => d.skipped).length,
          skills: settings.skills,
          details: details,
          mode: settings.testMode ? 'Test' : 'Practice',
          userName: user.displayName || user.email,
          userEmail: user.email
        });
        // reload history
        await loadHistory(user.uid, profile.schoolDomain);
      }
    } catch (error) {
      console.error("Error in finishQuiz:", error);
      // We re-throw or handle here? Best to just log. 
      // The submitTest catch block will catch this if we re-throw, 
      // but finishQuiz is also called by handleResult (practice mode). 
      // Practice mode handles handleResult synchronously mostly, except lines 79 calling finishQuiz.
      // If practice mode calls this and it fails, we should probably alert the user too.
      throw error;
    } finally {
      setIsSubmitting(false); // Ensure lock is released if it was set independently
    }
  };



  // Initial Load
  useEffect(() => {
    handleGenerate();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []); // Run once on mount

  // Main Render
  if (!user) {
    return <Auth user={user} setUser={setUser} />;
  }

  if (showAdmin) {
    return (
      <div className="app-container">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '20px' }}>
          <button onClick={() => setShowAdmin(false)}>← Back to Class</button>
          <p style={{ margin: 0, fontWeight: 'bold' }}>Logged in as: {user.displayName} (Teacher)</p>
        </div>
        <TeacherDashboard user={user} />
      </div>
    );
  }

  if (showSuperAdmin) {
    return (
      <div className="app-container">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '20px' }}>
          <button onClick={() => setShowSuperAdmin(false)}>← Back to Student View</button>
          <p style={{ margin: 0, fontWeight: 'bold' }}>Logged in as: {user.displayName} (Super Admin)</p>
        </div>
        <AdminDashboard user={user} />
      </div>
    );
  }

  if (showStudentDashboard) {
    return (
      <div className="app-container">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '20px' }}>
          <button onClick={() => setShowStudentDashboard(false)}>← Back to Practice</button>
          <p style={{ margin: 0, fontWeight: 'bold' }}>Logged in as: {user.displayName || user.email}</p>
        </div>
        <Results history={history} />
      </div>
    );
  }

  return (
    <div className="app-container">
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '20px' }}>
        <h1 style={{ margin: 0, fontSize: '24px' }}>KS2 Arithmetic SATs</h1>

        <div style={{ display: 'flex', gap: '12px', alignItems: 'center' }}>
          <button 
            onClick={() => setShowStudentDashboard(true)} 
            style={{ background: '#f1f5f9', color: 'var(--ink)', border: 'none', fontSize: '14px', padding: '8px 16px', borderRadius: '8px', cursor: 'pointer', fontWeight: 'bold' }}
          >
            📊 My Dashboard
          </button>
          {isAdmin && (
            <button onClick={() => setShowAdmin(true)} style={{ background: 'var(--ink)', color: 'white', border: 'none', fontSize: '14px', padding: '8px 16px' }}>
              Teacher Dashboard
            </button>
          )}
          {isSuperAdmin && (
            <button onClick={() => setShowSuperAdmin(true)} style={{ background: '#7c3aed', color: 'white', border: 'none', fontSize: '14px', padding: '8px 16px' }}>
              Super Admin Console
            </button>
          )}
          <Auth user={user} setUser={setUser} />
        </div>
      </div>

      {liveSessionCode ? (
        <LiveStudentView 
          sessionCode={liveSessionCode} 
          user={user} 
          onExit={() => {
            setLiveSessionCode(null);
            setJoinCodeInput("");
          }} 
        />
      ) : (
        <>
          {/* Pupil Class Enrollment Banner & Code Box */}
          {user && (
            <div className="student-class-banner">
              <div>
                <div style={{ fontSize: '12px', fontWeight: 'bold', textTransform: 'uppercase', color: '#64748b', marginBottom: '6px' }}>
                  My Class & Sets
                </div>
                {enrolledGroups.length === 0 ? (
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px', color: '#b45309', fontSize: '14px' }}>
                    <span>⚠️ Not enrolled in any class yet. Enter your class code to join!</span>
                  </div>
                ) : (
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px', alignItems: 'center' }}>
                    {enrolledGroups.map(g => (
                      <span key={g.id} className={g.type === 'class' ? 'class-tag' : 'set-tag'}>
                        {g.type === 'class' ? '🏫 ' : '📚 '}
                        {g.name}
                        <button 
                          onClick={() => handleLeaveClass(g.id, g.name)}
                          style={{ border: 'none', background: 'none', color: '#ef4444', marginLeft: '6px', cursor: 'pointer', padding: '0 2px', fontSize: '13px', fontWeight: 'bold', boxShadow: 'none' }}
                          title="Leave this class/set"
                        >
                          ×
                        </button>
                      </span>
                    ))}
                  </div>
                )}
              </div>

              {/* Join Class with Code Form */}
              <div>
                <form onSubmit={handleJoinClass} style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
                  <input 
                    type="text" 
                    value={classCodeInput}
                    onChange={(e) => setClassCodeInput(e.target.value.toUpperCase())}
                    placeholder="Enter Class Code" 
                    maxLength={8}
                    style={{ 
                      padding: '8px 12px', 
                      borderRadius: '8px', 
                      border: '1px solid #cbd5e1', 
                      width: '170px', 
                      textTransform: 'uppercase', 
                      textAlign: 'center', 
                      letterSpacing: '0.12em', 
                      fontWeight: 'bold',
                      fontSize: '14px'
                    }}
                  />
                  <button 
                    type="submit" 
                    className="primary" 
                    style={{ padding: '8px 16px', fontSize: '14px' }}
                    disabled={isJoiningClass || !classCodeInput.trim()}
                  >
                    {isJoiningClass ? 'Joining...' : 'Join Class'}
                  </button>
                </form>
                {classCodeMessage && (
                  <div style={{ 
                    fontSize: '12px', 
                    marginTop: '6px', 
                    color: classCodeMessage.type === 'error' ? '#ef4444' : '#16a34a',
                    fontWeight: '500'
                  }}>
                    {classCodeMessage.text}
                  </div>
                )}
              </div>
            </div>
          )}

          <div style={{ textAlign: 'center', marginBottom: '32px' }}>
            <h2 style={{ fontSize: '32px', color: 'var(--primary)', marginBottom: '8px' }}>Flip Practice Board</h2>
            <p style={{ color: 'var(--muted)', marginBottom: '20px' }}>Master your arithmetic skills with targeted practice.</p>

            {/* Live Session Join Box */}
            <div style={{ background: '#f8fafc', padding: '20px', borderRadius: '12px', border: '1px solid #e2e8f0', display: 'inline-block', minWidth: '300px' }}>
              <div style={{ fontWeight: 'bold', marginBottom: '10px' }}>📡 Join a Live Session</div>
              <form onSubmit={handleJoinLiveSession} style={{ display: 'flex', gap: '10px', justifyContent: 'center' }}>
                <input 
                  type="text" 
                  value={joinCodeInput}
                  onChange={(e) => setJoinCodeInput(e.target.value.toUpperCase())}
                  placeholder="Enter 5-digit code" 
                  style={{ padding: '8px 12px', borderRadius: '6px', border: '1px solid #cbd5e1', width: '150px', textTransform: 'uppercase', textAlign: 'center', letterSpacing: '0.1em', fontWeight: 'bold' }}
                  maxLength={5}
                />
                <button type="submit" className="primary" style={{ padding: '8px 16px', fontSize: '14px' }}>Join</button>
              </form>
              {joinError && <div style={{ color: '#ef4444', fontSize: '12px', marginTop: '8px' }}>{joinError}</div>}
            </div>
          </div>

          {activeTasks.length > 0 && (
        <div style={{ background: '#f8fafc', padding: '20px', borderRadius: '16px', marginBottom: '32px', border: '1px solid #e2e8f0' }}>
          <h3 style={{ marginTop: 0, fontSize: '14px', textTransform: 'uppercase', color: '#666', letterSpacing: '0.05em' }}>🎯 Active Assignments</h3>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(250px, 1fr))', gap: '15px', marginTop: '15px' }}>
            {activeTasks.map(t => (
              <div key={t.id} className="dashboard-card" style={{ display: 'flex', flexDirection: 'column', justifyContent: 'space-between', padding: '15px' }}>
                <div>
                  <h4 style={{ margin: 0 }}>{t.title}</h4>
                  <p style={{ fontSize: '12px', color: '#666', margin: '5px 0' }}>{t.skill === 'all' ? 'Any Skill' : t.skill} • {t.count} Questions</p>
                </div>
                <button
                  className="primary"
                  style={{ fontSize: '11px', padding: '6px', width: '100%', marginTop: '10px' }}
                  onClick={() => {
                    setSettings({ skills: t.skill === 'all' ? ['all'] : [t.skill], count: t.count });
                    setCurrentTask(t);
                    handleGenerate();
                    window.scrollTo({ top: document.getElementById('questions').offsetTop - 100, behavior: 'smooth' });
                  }}
                >
                  Start Assignment
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      <Controls
        settings={settings}
        setSettings={setSettings}
        onGenerate={handleGenerate}
      />

      {timeLeft !== null && !testSubmitted && (
        <div style={{
          position: 'sticky',
          top: '20px',
          zIndex: 100,
          background: timeLeft < 60 ? '#fee2e2' : 'var(--ink)',
          color: timeLeft < 60 ? '#991b1b' : 'white',
          padding: '12px 24px',
          borderRadius: '12px',
          display: 'flex',
          justifyContent: 'center',
          alignItems: 'center',
          gap: '12px',
          boxShadow: '0 4px 6px -1px rgba(0, 0, 0, 0.1)',
          width: 'fit-content',
          margin: '0 auto 20px',
          border: timeLeft < 60 ? '2px solid #ef4444' : 'none'
        }}>
          <span style={{ fontWeight: 'bold', fontSize: '18px' }}>
            Time Remaining: {Math.floor(timeLeft / 60)}:{(timeLeft % 60).toString().padStart(2, '0')}
          </span>
          <button
            onClick={() => setIsTimerPaused(!isTimerPaused)}
            style={{
              padding: '4px 12px',
              fontSize: '12px',
              background: 'rgba(255,255,255,0.2)',
              color: 'white',
              border: 'none',
              borderRadius: '6px'
            }}
          >
            {isTimerPaused ? "Resume" : "Pause"}
          </button>
        </div>
      )}

      {settings.testMode && !testSubmitted && (
        <div style={{ textAlign: 'center', marginBottom: '20px', color: 'var(--primary)', fontWeight: '600' }}>
          Test Mode Active - Answers will be checked at the end.
        </div>
      )}

      <div id="questions" className="grid">
        {questions.map((q, i) => (
          <QuestionCard
            key={q.id}
            index={i}
            data={q}
            onResult={handleResult}
            mode={settings.testMode ? 'test' : 'practice'}
            testAnswer={testAnswers[q.id] || ""}
            showCorrection={testSubmitted}
          />
        ))}
      </div>

      {/* Test Mode Submit Button */}
      {settings.testMode && !testSubmitted && questions.length > 0 && (
        <div style={{ textAlign: 'center', margin: '40px 0' }}>
          <button
            className="primary"
            onClick={submitTest}
            disabled={isSubmitting || testSubmitted || hasSavedToFirebase}
            style={{ fontSize: '20px', padding: '16px 48px', opacity: (isSubmitting || testSubmitted || hasSavedToFirebase) ? 0.7 : 1, cursor: (isSubmitting || testSubmitted || hasSavedToFirebase) ? 'not-allowed' : 'pointer' }}
          >
            {isSubmitting ? "Submitting..." : (testSubmitted || hasSavedToFirebase) ? "Submitted" : "Finish Test"}
          </button>
          <p style={{ marginTop: '12px', color: 'var(--ink-light)' }}>
            Make sure you've answered all questions before finishing!
          </p>
        </div>
      )}

      {/* Practice Mode Manual Submit Button */}
      {!settings.testMode && !testSubmitted && Object.keys(results).length > 0 && (
        <div style={{ textAlign: 'center', margin: '40px 0' }}>
          <button
            className="secondary"
            disabled={isSubmitting || testSubmitted || hasSavedToFirebase}
            onClick={async () => {
              if (isSubmitting || testSubmitted || hasSavedToFirebase) return;
              setIsSubmitting(true);
              setTestSubmitted(true);
              await finishQuiz(results);
              setIsSubmitting(false);
            }}
            style={{ fontSize: '18px', padding: '12px 32px', opacity: (isSubmitting || testSubmitted || hasSavedToFirebase) ? 0.7 : 1, cursor: (isSubmitting || testSubmitted || hasSavedToFirebase) ? 'not-allowed' : 'pointer' }}
          >
            {isSubmitting ? "Saving..." : (testSubmitted || hasSavedToFirebase) ? "Saved" : "Finish & Save Progress"}
          </button>
          <p style={{ marginTop: '12px', color: 'var(--ink-light)', fontSize: '14px' }}>
            You've answered {Object.keys(results).length} / {questions.length} questions.
          </p>
        </div>
      )}

      {/* Footer / Results summary for current session? */}
      {Object.keys(results).length > 0 && (
        <div style={{ textAlign: 'center', marginTop: '40px', fontSize: '24px', fontWeight: 'bold', background: '#f8fafc', padding: '32px', borderRadius: '16px' }}>
          {testSubmitted && <div style={{ marginBottom: '16px', color: 'var(--success)' }}>Test Completed!</div>}
          <div style={{ color: 'var(--ink)' }}>
            Score: <span style={{ color: 'var(--primary)' }}>
              {Object.values(results).filter(r => r && r.correct).length}
            </span> / {settings.ignoreUnanswered ? Object.values(results).filter(r => r && !r.skipped).length : questions.length}
          </div>
          <p style={{ fontSize: '14px', color: 'var(--ink-light)', marginTop: '8px', fontWeight: 'normal' }}>
            {testSubmitted ? "Your results have been saved to your history." : "Keep going! Answer all questions to save your progress."}
            {settings.ignoreUnanswered && <span> (Ignored {Object.values(results).filter(r => r && r.skipped).length} empty answers)</span>}
          </p>
        </div>
      )}
      </>
      )}
    </div>
  );
}

export default App;
