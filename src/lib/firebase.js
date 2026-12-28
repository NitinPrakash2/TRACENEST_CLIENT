import { initializeApp } from 'firebase/app';
import { getAuth, GoogleAuthProvider, GithubAuthProvider } from 'firebase/auth';

// Use same-origin Vercel proxy for /__/auth on production so Chrome/Safari third-party
// cookie partitioning never drops Google/GitHub popup or redirect login state.
const useSameOriginAuth =
  typeof window !== 'undefined' &&
  window.location.hostname !== 'localhost' &&
  window.location.hostname !== '127.0.0.1';

const firebaseConfig = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY,
  authDomain: useSameOriginAuth
    ? window.location.hostname
    : 'my-project-24e20.firebaseapp.com',
  projectId: 'my-project-24e20',
  storageBucket: 'my-project-24e20.firebasestorage.app',
  messagingSenderId: '159455009978',
  appId: '1:159455009978:web:1429bc0216ad628ef87683',
};

const app = initializeApp(firebaseConfig);
export const auth = getAuth(app);
export const googleProvider = new GoogleAuthProvider();
export const githubProvider = new GithubAuthProvider();