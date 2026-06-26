
import { db } from './src/utils/firebase.js';
import { collection, getDocs, updateDoc, doc, query, where } from 'firebase/firestore';

async function migrate() {
    console.log("Starting migration...");
    const defaultDomain = "northbeckton.ttlt.academy";
    
    const collections = ['groups', 'results', 'tasks'];
    
    for (const coll of collections) {
        console.log(`Checking collection: ${coll}...`);
        const q = collection(db, coll);
        const snap = await getDocs(q);
        
        let count = 0;
        for (const d of snap.docs) {
            const data = d.data();
            if (!data.schoolDomain) {
                await updateDoc(doc(db, coll, d.id), { schoolDomain: defaultDomain });
                count++;
            }
        }
        console.log(`Updated ${count} documents in ${coll}.`);
    }
    console.log("Migration complete!");
}

migrate().catch(console.error);
