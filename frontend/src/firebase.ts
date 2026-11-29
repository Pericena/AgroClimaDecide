import { initializeApp } from 'firebase/app'
import { getAuth } from 'firebase/auth'
import { getDatabase } from 'firebase/database'

const env = import.meta.env
const cfg = {
  apiKey: env.VITE_EVAL_FIREBASE_API_KEY as string | undefined,
  authDomain: env.VITE_EVAL_FIREBASE_AUTH_DOMAIN as string | undefined,
  databaseURL: env.VITE_EVAL_FIREBASE_DATABASE_URL as string | undefined,
  projectId: env.VITE_EVAL_FIREBASE_PROJECT_ID as string | undefined,
  storageBucket: env.VITE_EVAL_FIREBASE_STORAGE_BUCKET as string | undefined,
  messagingSenderId: env.VITE_EVAL_FIREBASE_MESSAGING_SENDER_ID as string | undefined,
  appId: env.VITE_EVAL_FIREBASE_APP_ID as string | undefined,
}

export const firebaseReady = Boolean(cfg.apiKey && cfg.projectId)
const app = firebaseReady ? initializeApp(cfg) : null
export const auth = app ? getAuth(app) : null
export const db = app && cfg.databaseURL ? getDatabase(app) : null
