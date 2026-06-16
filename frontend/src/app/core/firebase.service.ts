import { Injectable } from '@angular/core';
import { initializeApp, getApp, getApps, FirebaseApp } from 'firebase/app';
import { 
  getAuth, 
  Auth, 
  connectAuthEmulator, 
  signInWithEmailAndPassword, 
  createUserWithEmailAndPassword, 
  signInWithPopup, 
  GoogleAuthProvider, 
  signOut, 
  onAuthStateChanged 
} from 'firebase/auth';
import { 
  getFirestore, 
  Firestore, 
  connectFirestoreEmulator, 
  doc, 
  setDoc, 
  updateDoc, 
  collection, 
  onSnapshot, 
  query, 
  orderBy, 
  limit 
} from 'firebase/firestore';
import { 
  getFunctions, 
  Functions, 
  connectFunctionsEmulator, 
  httpsCallable 
} from 'firebase/functions';
import { initializeAppCheck, ReCaptchaV3Provider, AppCheck } from 'firebase/app-check';

@Injectable({
  providedIn: 'root'
})
export class FirebaseService {
  app: FirebaseApp | null = null;
  auth: Auth | null = null;
  db: Firestore | null = null;
  functions: Functions | null = null;
  appCheck: AppCheck | null = null;
  isFirebaseEnabled = false;
  isTestingEnv = typeof (window as any).__karma__ !== 'undefined' || typeof (window as any).jasmine !== 'undefined';

  // Exposed Firebase functions to allow easy spying/mocking in unit tests
  signInWithPopup = signInWithPopup;
  signInWithEmailAndPassword = signInWithEmailAndPassword;
  createUserWithEmailAndPassword = createUserWithEmailAndPassword;
  signOut = signOut;
  onAuthStateChanged = onAuthStateChanged;
  doc = doc;
  setDoc = setDoc;
  updateDoc = updateDoc;
  collection = collection;
  onSnapshot = onSnapshot;
  query = query;
  orderBy = orderBy;
  limit = limit;
  httpsCallable = httpsCallable;
  GoogleAuthProvider = GoogleAuthProvider;
  initializeApp(config: any): FirebaseApp {
    return initializeApp(config);
  }

  initializeAppCheck(app: FirebaseApp, options: any): AppCheck {
    return initializeAppCheck(app, options);
  }

  getApps(): FirebaseApp[] {
    return getApps();
  }

  getApp(): FirebaseApp {
    return getApp();
  }

  getHostname(): string {
    return window.location.hostname;
  }

  constructor() {
    this.initFirebase();
  }

  private initFirebase() {
    try {
      if (this.isTestingEnv) {
        throw new Error('Running inside unit test environment. Skipping Firebase Web SDK initialization to use local mocks.');
      }

      const firebaseConfig = {
        apiKey: "AIzaSyDummyKeyForLocalAndEmulatorUseOnly", // Standard non-secret API key required by Firebase Web SDK to boot
        authDomain: "learned-mind-426313-c6.firebaseapp.com",
        projectId: "learned-mind-426313-c6",
        storageBucket: "learned-mind-426313-c6.appspot.com",
        messagingSenderId: "1234567890",
        appId: "1:1234567890:web:abcdef123456"
      };

      if (this.getApps().length === 0) {
        this.app = this.initializeApp(firebaseConfig);
      } else {
        this.app = this.getApp();
      }

      this.auth = getAuth(this.app);
      this.db = getFirestore(this.app);
      this.functions = getFunctions(this.app, 'us-central1'); // Set region region as defined in infrastructure

      const host = this.getHostname();
      const isLocal = host === 'localhost' || host === '127.0.0.1';

      if (isLocal) {
        console.log('Firebase local emulator environment detected. Connecting Auth, Firestore and Functions...');
        connectAuthEmulator(this.auth, 'http://localhost:9099');
        connectFirestoreEmulator(this.db, 'localhost', 8080);
        connectFunctionsEmulator(this.functions, 'localhost', 5001);
      } else {
        // Initialize App Check in production environment using reCAPTCHA v3
        try {
          this.appCheck = this.initializeAppCheck(this.app, {
            provider: new ReCaptchaV3Provider('6Lc0K3AqAAAAAFDummyKeyForRecaptchaV3'),
            isTokenAutoRefreshEnabled: true
          });
          console.log('Firebase App Check initialized successfully.');
        } catch (acErr) {
          console.warn('App Check initialization failed. Proceeding without App Check blocking:', acErr);
        }
      }

      this.isFirebaseEnabled = true;
      console.log('Firebase successfully initialized for project [learned-mind-426313-c6].');
    } catch (err) {
      console.warn('Firebase initialization failed/skipped. Falling back to local storage mocks.', err);
      this.isFirebaseEnabled = false;
    }
  }
}
