import { initializeApp, getApps } from 'firebase/app';
import { getAuth } from 'firebase/auth';
import { getFirestore } from 'firebase/firestore';

declare const __firebase_config: string | undefined;
declare const __app_id: string | undefined;
declare const __initial_auth_token: string | undefined;

// ============================================================================
// CONFIGURACIÓN DE FIREBASE (PROYECTO INDEPENDIENTE: diagrama-centro-engorda)
// ============================================================================
const BEQA_FIREBASE_CONFIG = {
  apiKey: 'AIzaSyD7G4jZt8U9e2zyfg6MqYDRBAZSoPld2FM',
  authDomain: 'diagrama-centro-engorda.firebaseapp.com',
  projectId: 'diagrama-centro-engorda',
  storageBucket: 'diagrama-centro-engorda.firebasestorage.app',
  messagingSenderId: '659070110505',
  appId: '1:659070110505:web:d802604e29abf55cad8538',
};

const getFirebaseConfig = () => {
  try {
    if (typeof __firebase_config !== 'undefined' && __firebase_config) {
      return JSON.parse(__firebase_config);
    }
  } catch {
    // ignore invalid injected config
  }
  try {
    const metaEnv =
      typeof import.meta !== 'undefined' && (import.meta as any).env
        ? (import.meta as any).env
        : {};
    if (metaEnv.VITE_FIREBASE_API_KEY) {
      return {
        apiKey: metaEnv.VITE_FIREBASE_API_KEY,
        authDomain: metaEnv.VITE_FIREBASE_AUTH_DOMAIN,
        projectId: metaEnv.VITE_FIREBASE_PROJECT_ID,
        storageBucket: metaEnv.VITE_FIREBASE_STORAGE_BUCKET,
        messagingSenderId: metaEnv.VITE_FIREBASE_MESSAGING_SENDER_ID,
        appId: metaEnv.VITE_FIREBASE_APP_ID,
      };
    }
  } catch {
    // ignore env lookup error
  }
  return BEQA_FIREBASE_CONFIG;
};

const firebaseConfig = getFirebaseConfig();
export const firebaseApp = firebaseConfig
  ? getApps().length === 0
    ? initializeApp(firebaseConfig)
    : getApps()[0]
  : null;

export const auth = firebaseApp ? getAuth(firebaseApp) : null;
export const db = firebaseApp ? getFirestore(firebaseApp) : null;
export const appId =
  typeof __app_id !== 'undefined' && __app_id ? __app_id : 'plano-centro-engorda-beqa';
export const initialAuthToken =
  typeof __initial_auth_token !== 'undefined' ? __initial_auth_token : undefined;
