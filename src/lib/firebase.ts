import { initializeApp } from "firebase/app";
import { getDatabase } from "firebase/database";
import { getStorage } from "firebase/storage";
import { getFirestore } from "firebase/firestore";

const firebaseConfig = {
  apiKey: "AIzaSyAwBNnNulXL2MA1QGUOu1BAEqnihqHFn0o",
  authDomain: "mainstay-pos.firebaseapp.com",
  databaseURL: "https://mainstay-pos-default-rtdb.asia-southeast1.firebasedatabase.app",
  projectId: "mainstay-pos",
  storageBucket: "mainstay-pos.firebasestorage.app",
  messagingSenderId: "97498275061",
  appId: "1:97498275061:web:c2088d6672aabb5886b9bc",
  measurementId: "G-WL2PV7WB5L"
};

const app = initializeApp(firebaseConfig);
export const db = getDatabase(app);
export const storage = getStorage(app);
export const firestore = getFirestore(app);
