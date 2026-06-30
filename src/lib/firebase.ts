import { initializeApp } from 'firebase/app';
import { getAuth, GoogleAuthProvider, signInWithPopup, signInWithEmailAndPassword } from 'firebase/auth';
import { getDatabase, ref, set, get, onValue, push, remove } from 'firebase/database';

// WARNING: Client-side Firebase configuration is generally public by design in Firebase apps,
// but ensure your Firebase Security Rules are correctly configured.
// For true server-only secrets, use backend API routes.
const firebaseConfig = {
  apiKey: "AIzaSyCUXjNH_MN-cH4RiUwD6eaiM3Ki1sNxhCo",
  authDomain: "rafliiot.firebaseapp.com",
  databaseURL: "https://rafliiot-default-rtdb.asia-southeast1.firebasedatabase.app",
  projectId: "rafliiot",
  storageBucket: "rafliiot.firebasestorage.app",
  messagingSenderId: "902455343148",
  appId: "1:902455343148:web:b4225485561053c7687989",
  measurementId: "G-5C763BKC2P"
};

const app = initializeApp(firebaseConfig);
export const auth = getAuth(app);
export const db = getDatabase(app);
export const googleProvider = new GoogleAuthProvider();

export async function logActivity(message: string) {
  try {
    const logsRef = ref(db, 'IoT/Logs');
    await push(logsRef, {
      timestamp: Date.now(),
      message
    });
  } catch (error) {
    console.error("Failed to log activity:", error);
  }
}

export async function clearLogs() {
  try {
    const logsRef = ref(db, 'IoT/Logs');
    await remove(logsRef);
  } catch (error) {
    console.error("Failed to delete logs:", error);
  }
}
