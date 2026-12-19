import { initializeApp } from 'firebase/app';
import { getAuth, GoogleAuthProvider, GithubAuthProvider } from 'firebase/auth';

const firebaseConfig = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY,
  authDomain: 'my-project-24e20.firebaseapp.com',
  projectId: 'my-project-24e20',
  storageBucket: 'my-project-24e20.firebasestorage.app',
  messagingSenderId: '159455009978',
  appId: '1:159455009978:web:1429bc0216ad628ef87683',
};

const app = initializeApp(firebaseConfig);
export const auth = getAuth(app);
export const googleProvider = new GoogleAuthProvider();
export const githubProvider = new GithubAuthProvider();