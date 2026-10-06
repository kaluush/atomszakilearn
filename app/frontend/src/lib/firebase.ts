import { initializeApp } from 'firebase/app';
import {
  User,
  createUserWithEmailAndPassword,
  getAuth,
  onAuthStateChanged,
  sendEmailVerification,
  signInWithEmailAndPassword,
  signOut,
} from 'firebase/auth';

const firebaseConfig = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY,
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN,
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID,
  appId: import.meta.env.VITE_FIREBASE_APP_ID,
};

const missing = Object.entries(firebaseConfig)
  .filter(([, value]) => !value)
  .map(([key]) => key);

if (missing.length) {
  console.warn('Firebase Auth is not configured:', missing.join(', '));
}

const app = initializeApp(firebaseConfig);
export const firebaseAuth = getAuth(app);

export function watchAuth(callback: (user: User | null) => void) {
  return onAuthStateChanged(firebaseAuth, callback);
}

export async function signInWithEmail(email: string, password: string) {
  return signInWithEmailAndPassword(firebaseAuth, email, password);
}

export async function signUpWithEmail(email: string, password: string) {
  const credential = await createUserWithEmailAndPassword(firebaseAuth, email, password);
  await sendEmailVerification(credential.user);
  return credential;
}

export async function signOutUser() {
  return signOut(firebaseAuth);
}

export function goToSignIn(mode: 'signin' | 'signup' = 'signin', returnTo?: string) {
  const current = returnTo ?? `${window.location.pathname}${window.location.search}`;
  const params = new URLSearchParams({ mode });

  if (current.startsWith('/') && !current.startsWith('//') && !current.startsWith('/auth/sign-in')) {
    params.set('redirect', current);
  }

  const nextUrl = `/auth/sign-in?${params.toString()}`;
  window.history.pushState({}, '', nextUrl);
  window.dispatchEvent(new PopStateEvent('popstate'));
}

export async function getFirebaseIdToken(): Promise<string | null> {
  return firebaseAuth.currentUser ? firebaseAuth.currentUser.getIdToken() : null;
}
