import { initializeApp, getApps, getApp, type FirebaseApp } from "firebase/app";
import { getAuth, type Auth } from "firebase/auth";
import { getFirestore, type Firestore } from "firebase/firestore";
import { getStorage, type FirebaseStorage } from "firebase/storage";

const firebaseConfig = {
  apiKey: "AIzaSyAyb9oCU1SmBjlOlQ3uINDYUHxFbr9Mm90",
  authDomain: "punto-de-venta-c2cec.firebaseapp.com",
  projectId: "punto-de-venta-c2cec",
  storageBucket: "punto-de-venta-c2cec.firebasestorage.app",
  messagingSenderId: "411831296788",
  appId: "1:411831296788:web:2ade3e8683e047b4875801",
};

export const isFirebaseConfigured = true;

export function getFirebaseProjectId(): string {
  return firebaseConfig.projectId;
}

let app: FirebaseApp | null = null;
let auth: Auth | null = null;
let db: Firestore | null = null;
let storage: FirebaseStorage | null = null;

export function getFirebaseApp(): FirebaseApp {
  if (!app) {
    app = getApps().length ? getApp() : initializeApp(firebaseConfig);
  }
  return app;
}

export function getFirebaseAuth(): Auth {
  if (!auth) auth = getAuth(getFirebaseApp());
  return auth;
}

export function getDb(): Firestore {
  if (!db) db = getFirestore(getFirebaseApp());
  return db;
}

export function getFirebaseStorage(): FirebaseStorage {
  if (!storage) storage = getStorage(getFirebaseApp());
  return storage;
}
