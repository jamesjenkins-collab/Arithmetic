import { initializeApp } from "firebase/app";
import { getAuth, GoogleAuthProvider, signInWithPopup, signOut } from "firebase/auth";
import { getFirestore, collection, addDoc, query, where, orderBy, getDocs, limit, deleteDoc, doc, setDoc, getDoc, updateDoc, onSnapshot } from "firebase/firestore";

// Loads config from environment variables (e.g. .env.local)
const firebaseConfig = {
    apiKey: import.meta.env.VITE_FIREBASE_API_KEY,
    authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN,
    projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID,
    storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET,
    messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID,
    appId: import.meta.env.VITE_FIREBASE_APP_ID,
    measurementId: import.meta.env.VITE_FIREBASE_MEASUREMENT_ID
};

// Check if critical keys are present
const isConfigured = firebaseConfig.apiKey && firebaseConfig.projectId;

let app = null;
let auth = null;
let db = null;
let googleProvider = null;

if (isConfigured) {
    try {
        app = initializeApp(firebaseConfig);
        auth = getAuth(app);
        db = getFirestore(app);
        googleProvider = new GoogleAuthProvider();
    } catch (e) {
        console.error("Firebase init failed:", e);
    }
} else {
    console.warn("Firebase config missing. Auth and History features will be disabled.");
}

export { auth, db, googleProvider };

// --- Super Admin Configuration ---
export const SUPER_ADMIN_EMAILS = [
    "james.jenkins@northbeckton.ttlt.academy"
];

export const getDomain = (email) => {
    if (!email) return null;
    return email.split('@')[1] || null;
};

export const loginWithGoogle = async () => {
    if (!auth) {
        alert("Firebase not configured. Please check .env file.");
        return;
    }
    try {
        const result = await signInWithPopup(auth, googleProvider);
        const user = result.user;
        const isAllowedDomain = user && (user.email.endsWith('@ttlt.academy') || user.email.endsWith('.ttlt.academy'));
        
        if (!isAllowedDomain) {
            await signOut(auth);
            throw new Error("UNAUTHORIZED_DOMAIN");
        }
        
        return user;
    } catch (error) {
        if (error.message === "UNAUTHORIZED_DOMAIN") {
            alert("Access Denied: Please use your school account (@ttlt.academy) to sign in.");
        } else {
            console.error("Login failed", error);
        }
        throw error;
    }
};

export const logout = () => {
    if (auth) signOut(auth);
};

// --- User Profile ---
export const syncUserProfile = async (user) => {
    if (!db || !user) return null;
    
    // Safety check: Don't sync profiles for non-school emails
    const isAllowedDomain = user.email.endsWith('@ttlt.academy') || user.email.endsWith('.ttlt.academy');
    if (!isAllowedDomain) return null;

    const userRef = doc(db, "users", user.uid);
    const snap = await getDoc(userRef);

    if (!snap.exists()) {
        const isSuperAdmin = SUPER_ADMIN_EMAILS.includes(user.email);
        const isAdmin = isSuperAdmin || ["james.jenkins@northbeckton.ttlt.academy", "rhianna.rummins@northbeckton.ttlt.academy"].includes(user.email);
        const schoolDomain = getDomain(user.email);
        const profile = {
            uid: user.uid,
            email: user.email,
            displayName: user.displayName,
            photoURL: user.photoURL,
            schoolDomain: schoolDomain,
            role: isSuperAdmin ? 'super_admin' : (isAdmin ? 'teacher' : 'student'),
            groups: [], // IDs of classes/sets
            createdAt: new Date()
        };
        await setDoc(userRef, profile);
        return profile;
    } else {
        const data = snap.data();
        const schoolDomain = getDomain(user.email);
        const isSuperAdmin = SUPER_ADMIN_EMAILS.includes(user.email);
        
        // Ensure legacy users have a domain and check super_admin role
        const updates = {};
        if (!data.schoolDomain) updates.schoolDomain = schoolDomain;
        if (isSuperAdmin && data.role !== 'super_admin') updates.role = 'super_admin';
        
        if (Object.keys(updates).length > 0) {
            await updateDoc(userRef, updates);
        }
        // Update basic info if changed
        if (data.displayName !== user.displayName || data.photoURL !== user.photoURL) {
            await updateDoc(userRef, {
                displayName: user.displayName,
                photoURL: user.photoURL
            });
        }
        return { ...data, displayName: user.displayName, photoURL: user.photoURL, schoolDomain };
    }
};

export const getUsers = async (schoolDomain, role = null) => {
    if (!db || !schoolDomain) return [];
    let q = query(collection(db, "users"), where("schoolDomain", "==", schoolDomain));
    if (role) {
        q = query(q, where("role", "==", role));
    }
    const snap = await getDocs(q);
    return snap.docs.map(d => d.data());
};

// --- Class Code & Group Management (Classes & Sets) ---
export const generateClassCode = () => {
    // 6 chars alphanumeric, excluding 0, O, 1, I, L to avoid student transcription confusion
    const chars = "23456789ABCDEFGHJKMNPQRSTUVWXYZ";
    let code = "";
    for (let i = 0; i < 6; i++) {
        code += chars.charAt(Math.floor(Math.random() * chars.length));
    }
    return code;
};

export const getGroups = async (schoolDomain) => {
    if (!db || !schoolDomain) return [];
    const q = query(collection(db, "groups"), where("schoolDomain", "==", schoolDomain));
    const snap = await getDocs(q);
    return snap.docs.map(d => ({ id: d.id, ...d.data() }));
};

export const createGroup = async (schoolDomain, groupData) => {
    if (!db || !schoolDomain) return;
    // groupData: { name, type: 'class'|'set', parentId (for sets), teacherIds: [], studentIds: [], code?: string }
    const code = (groupData.code || generateClassCode()).toUpperCase();
    return await addDoc(collection(db, "groups"), {
        schoolDomain,
        ...groupData,
        code,
        createdAt: new Date()
    });
};

export const updateGroup = async (groupId, updates) => {
    if (!db) return;
    const ref = doc(db, "groups", groupId);
    await updateDoc(ref, updates);
};

export const deleteGroup = async (groupId) => {
    if (!db) return;
    await deleteDoc(doc(db, "groups", groupId));
};

export const joinGroupByCode = async (classCode, user) => {
    if (!db || !user) throw new Error("You must be logged in to join a class.");
    const cleanCode = classCode.trim().toUpperCase();
    if (!cleanCode) throw new Error("Please enter a valid class code.");

    const schoolDomain = getDomain(user.email);
    if (!schoolDomain) throw new Error("Invalid school domain.");

    // Query groups in the user's school domain with this code
    const q = query(
        collection(db, "groups"),
        where("schoolDomain", "==", schoolDomain),
        where("code", "==", cleanCode)
    );
    const snap = await getDocs(q);

    if (snap.empty) {
        throw new Error(`Class code "${cleanCode}" not found in your school. Please check with your teacher.`);
    }

    const groupDoc = snap.docs[0];
    const group = { id: groupDoc.id, ...groupDoc.data() };
    const currentStudents = group.studentIds || [];

    if (currentStudents.includes(user.uid)) {
        return { group, alreadyJoined: true };
    }

    // If joining a group of type 'class', transfer from any existing 'class' in the school
    if (group.type === 'class') {
        const allGroupsQ = query(collection(db, "groups"), where("schoolDomain", "==", schoolDomain));
        const allGroupsSnap = await getDocs(allGroupsQ);
        for (const gDoc of allGroupsSnap.docs) {
            const gData = gDoc.data();
            if (gDoc.id !== group.id && gData.type === 'class' && (gData.studentIds || []).includes(user.uid)) {
                const updated = (gData.studentIds || []).filter(id => id !== user.uid);
                await updateDoc(doc(db, "groups", gDoc.id), { studentIds: updated });
            }
        }
    }

    // Add student to the target group
    const newStudentIds = [...currentStudents, user.uid];
    await updateDoc(doc(db, "groups", group.id), { studentIds: newStudentIds });

    // Also update user profile groups if available
    try {
        const userRef = doc(db, "users", user.uid);
        const userSnap = await getDoc(userRef);
        if (userSnap.exists()) {
            const userGroups = userSnap.data().groups || [];
            if (!userGroups.includes(group.id)) {
                await updateDoc(userRef, { groups: [...userGroups, group.id] });
            }
        }
    } catch (e) {
        console.warn("Could not update user profile groups:", e);
    }

    return { group, alreadyJoined: false };
};

export const leaveGroup = async (groupId, userId) => {
    if (!db || !groupId || !userId) return;
    const groupRef = doc(db, "groups", groupId);
    const snap = await getDoc(groupRef);
    if (snap.exists()) {
        const studentIds = (snap.data().studentIds || []).filter(id => id !== userId);
        await updateDoc(groupRef, { studentIds });
    }
};

export const bulkMoveStudents = async (sourceGroupId, targetGroupId, studentIdsToMove) => {
    if (!db || !studentIdsToMove || studentIdsToMove.length === 0) return;

    if (sourceGroupId) {
        const srcRef = doc(db, "groups", sourceGroupId);
        const srcSnap = await getDoc(srcRef);
        if (srcSnap.exists()) {
            const updatedSrc = (srcSnap.data().studentIds || []).filter(id => !studentIdsToMove.includes(id));
            await updateDoc(srcRef, { studentIds: updatedSrc });
        }
    }

    if (targetGroupId) {
        const tgtRef = doc(db, "groups", targetGroupId);
        const tgtSnap = await getDoc(tgtRef);
        if (tgtSnap.exists()) {
            const currentTgt = tgtSnap.data().studentIds || [];
            const merged = Array.from(new Set([...currentTgt, ...studentIdsToMove]));
            await updateDoc(tgtRef, { studentIds: merged });
        }
    }
};

export const migrateLegacyData = async () => {
    if (!db) return;
    const defaultDomain = "northbeckton.ttlt.academy";
    const collections = ['groups', 'results', 'tasks'];
    for (const coll of collections) {
        const q = collection(db, coll);
        const snap = await getDocs(q);
        for (const d of snap.docs) {
            const data = d.data();
            const updates = {};
            if (!data.schoolDomain) updates.schoolDomain = defaultDomain;
            if (coll === 'groups' && !data.code) updates.code = generateClassCode();
            if (Object.keys(updates).length > 0) {
                await updateDoc(doc(db, coll, d.id), updates);
            }
        }
    }
};

export const updateUserRole = async (userId, role) => {
    if (!db) return;
    const userRef = doc(db, "users", userId);
    await updateDoc(userRef, { role });
};

// Helper to save a session result
export const saveQuizResult = async (userId, schoolDomain, resultData) => {
    if (!db || !schoolDomain) return;
    // resultData: { score, total, skills, date, details }
    try {
        await addDoc(collection(db, "results"), {
            userId,
            schoolDomain,
            timestamp: new Date(),
            ...resultData
        });
    } catch (e) {
        console.error("Error saving result", e);
    }
};

export const getHistory = async (userId, schoolDomain) => {
    if (!db || !schoolDomain) return [];
    // Get last 50 results (more than needed to account for filtering)
    const q = query(
        collection(db, "results"),
        where("userId", "==", userId),
        orderBy("timestamp", "desc"),
        limit(50)
    );

    const snapshot = await getDocs(q);
    const allResults = snapshot.docs.map(d => ({ id: d.id, ...d.data() }));
    
    // Filter by domain, treating missing domain as North Beckton
    return allResults.filter(r => 
        r.schoolDomain === schoolDomain || 
        (!r.schoolDomain && schoolDomain === 'northbeckton.ttlt.academy')
    ).slice(0, 20);
};

export const getAllResults = async (schoolDomain) => {
    if (!db || !schoolDomain) return [];
    // Get last 500 results for this school
    const q = query(
        collection(db, "results"),
        where("schoolDomain", "==", schoolDomain),
        orderBy("timestamp", "desc"),
        limit(500)
    );

    const snapshot = await getDocs(q);
    return snapshot.docs.map(d => ({ id: d.id, ...d.data() }));
};

export const deleteResult = async (resultId) => {
    if (!db) return;
    try {
        await deleteDoc(doc(db, "results", resultId));
    } catch (e) {
        console.error("Error deleting result:", e);
        throw e;
    }
};

export const updateResult = async (resultId, updates) => {
    if (!db) return;
    // updates: { score, details, etc. }
    try {
        const ref = doc(db, "results", resultId);
        await updateDoc(ref, updates);
    } catch (e) {
        console.error("Error updating result:", e);
        throw e;
    }
};

// --- Tasks (Assignments) ---
export const createTask = async (schoolDomain, taskData) => {
    if (!db || !schoolDomain) return;
    try {
        const docRef = await addDoc(collection(db, "tasks"), {
            ...taskData,
            schoolDomain,
            timestamp: new Date(),
            status: 'active',
            completedBy: [] // Array of userIds
        });
        return docRef.id;
    } catch (e) {
        console.error("Error creating task:", e);
    }
};

export const getTasks = async (schoolDomain, groupIds = []) => {
    if (!db || !schoolDomain) return [];
    try {
        let q = query(collection(db, "tasks"), where("schoolDomain", "==", schoolDomain));
        if (groupIds.length > 0) {
            q = query(q, where("groupId", "in", groupIds));
        }
        const snap = await getDocs(q);
        return snap.docs.map(doc => ({ id: doc.id, ...doc.data() }));
    } catch (e) {
        console.error("Error getting tasks:", e);
        return [];
    }
};

export const deleteTask = async (taskId) => {
    if (!db) return;
    try {
        await deleteDoc(doc(db, "tasks", taskId));
    } catch (e) {
        console.error("Error deleting task:", e);
    }
};

// --- Global Queries (Super Admin) ---
export const getGlobalUsers = async () => {
    if (!db) return [];
    const snap = await getDocs(collection(db, "users"));
    return snap.docs.map(d => d.data());
};

export const getGlobalGroups = async () => {
    if (!db) return [];
    const snap = await getDocs(collection(db, "groups"));
    return snap.docs.map(d => ({ id: d.id, ...d.data() }));
};

export const getGlobalResults = async () => {
    if (!db) return [];
    const q = query(
        collection(db, "results"),
        orderBy("timestamp", "desc"),
        limit(1000)
    );
    const snap = await getDocs(q);
    return snap.docs.map(d => ({ id: d.id, ...d.data() }));
};

export const completeTaskForUser = async (taskId, userId) => {
    if (!db) return;
    try {
        const ref = doc(db, "tasks", taskId);
        const taskSnap = await getDoc(ref);
        if (taskSnap.exists()) {
            const completedBy = taskSnap.data().completedBy || [];
            if (!completedBy.includes(userId)) {
                await updateDoc(ref, {
                    completedBy: [...completedBy, userId]
                });
            }
        }
    } catch (e) {
        console.error("Error completing task:", e);
    }
};

// --- Live Sessions ---
export const createLiveSession = async (teacherId, schoolDomain, questions) => {
    if (!db) return null;
    const code = Math.random().toString(36).substring(3, 8).toUpperCase();
    await setDoc(doc(db, "live_sessions", code), {
        code,
        teacherId,
        schoolDomain,
        questions,
        status: 'waiting',
        students: {},
        createdAt: new Date()
    });
    return code;
};

export const joinLiveSession = async (sessionCode, user) => {
    if (!db || !user) return;
    const ref = doc(db, "live_sessions", sessionCode);
    const snap = await getDoc(ref);
    if (!snap.exists()) throw new Error("Session not found");
    
    await updateDoc(ref, {
        [`students.${user.uid}`]: {
            uid: user.uid,
            name: user.displayName || user.email,
            progress: {}
        }
    });
};

export const subscribeToLiveSession = (sessionCode, callback) => {
    if (!db) return () => {};
    return onSnapshot(doc(db, "live_sessions", sessionCode), (snap) => {
        callback(snap.data());
    });
};

export const updateLiveSessionStatus = async (sessionCode, status) => {
    if (!db) return;
    await updateDoc(doc(db, "live_sessions", sessionCode), { status });
};

export const updateLiveProgress = async (sessionCode, userId, questionIndex, isCorrect) => {
    if (!db) return;
    await updateDoc(doc(db, "live_sessions", sessionCode), {
        [`students.${userId}.progress.${questionIndex}`]: { correct: isCorrect, timestamp: new Date() }
    });
};
