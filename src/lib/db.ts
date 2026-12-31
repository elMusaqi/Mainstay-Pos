import { ref, push, set, update, get, remove, onValue } from 'firebase/database';
import { 
  collection, 
  doc, 
  setDoc, 
  getDocs, 
  updateDoc, 
  deleteDoc, 
  onSnapshot 
} from 'firebase/firestore';
import { db, firestore } from './firebase';
import { Order, InventoryItem } from '../types';

function sanitizeForFirestore(obj: any): any {
  if (obj === null || obj === undefined) return null;
  if (typeof obj !== 'object') return obj;
  if (Array.isArray(obj)) return obj.map(sanitizeForFirestore);
  const clean: Record<string, any> = {};
  for (const [key, value] of Object.entries(obj)) {
    if (value !== undefined) {
      clean[key] = sanitizeForFirestore(value);
    }
  }
  return clean;
}

export function subscribeToPath<T>(path: string, callback: (data: T | null) => void) {
  const dbRef = ref(db, path);
  return onValue(dbRef, (snapshot) => {
    callback(snapshot.val() as T | null);
  });
}

export async function addRecord<T>(path: string, data: Omit<T, 'id'>): Promise<string> {
  const dbRef = ref(db, path);
  const newRef = push(dbRef);
  if (!newRef.key) throw new Error('Failed to generate key');
  
  const fullData = { ...data, id: newRef.key };
  await set(newRef, fullData);

  // Synchronize to Firestore collection asynchronously
  try {
    const firestoreDoc = doc(firestore, path, newRef.key);
    await setDoc(firestoreDoc, sanitizeForFirestore(fullData), { merge: true });
  } catch (err) {
    console.warn(`Firestore sync for ${path}/${newRef.key} failed:`, err);
  }

  return newRef.key;
}

export async function updateRecord<T>(path: string, id: string, data: Partial<T>): Promise<void> {
  const dbRef = ref(db, `${path}/${id}`);
  await update(dbRef, data);

  // Synchronize update to Firestore
  try {
    const firestoreDoc = doc(firestore, path, id);
    await setDoc(firestoreDoc, sanitizeForFirestore(data), { merge: true });
  } catch (err) {
    console.warn(`Firestore update for ${path}/${id} failed:`, err);
  }
}

export async function deleteRecord(path: string, id: string): Promise<void> {
  const dbRef = ref(db, `${path}/${id}`);
  await remove(dbRef);

  // Synchronize deletion to Firestore
  try {
    const firestoreDoc = doc(firestore, path, id);
    await deleteDoc(firestoreDoc);
  } catch (err) {
    console.warn(`Firestore delete for ${path}/${id} failed:`, err);
  }
}

export async function getRecord<T>(path: string, id: string): Promise<T | null> {
  const dbRef = ref(db, `${path}/${id}`);
  const snapshot = await get(dbRef);
  return snapshot.val() as T | null;
}

export async function setRecordWithId<T>(path: string, id: string, data: T): Promise<void> {
  const dbRef = ref(db, `${path}/${id}`);
  await set(dbRef, data);

  // Synchronize to Firestore collection
  try {
    const firestoreDoc = doc(firestore, path, id);
    await setDoc(firestoreDoc, sanitizeForFirestore(data), { merge: true });
  } catch (err) {
    console.warn(`Firestore setRecord for ${path}/${id} failed:`, err);
  }
}

/**
 * Directly fetch past orders from Firestore 'orders' collection.
 */
export async function getFirestoreOrders(): Promise<Order[]> {
  try {
    const ordersCol = collection(firestore, 'orders');
    const snapshot = await getDocs(ordersCol);
    if (snapshot.empty) return [];
    const list: Order[] = snapshot.docs.map((docSnap) => ({
      ...(docSnap.data() as any),
      id: docSnap.id
    }));
    return list.sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
  } catch (err) {
    console.warn('Failed to get orders from Firestore:', err);
    throw err;
  }
}

/**
 * Subscribe directly to Firestore 'orders' collection in real-time.
 */
export function subscribeToFirestoreOrders(callback: (orders: Order[]) => void, onError?: (err: any) => void) {
  const ordersCol = collection(firestore, 'orders');
  return onSnapshot(
    ordersCol,
    (snapshot) => {
      const list: Order[] = snapshot.docs.map((docSnap) => ({
        ...(docSnap.data() as any),
        id: docSnap.id
      }));
      list.sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
      callback(list);
    },
    (err) => {
      console.warn('Firestore orders snapshot error:', err);
      if (onError) onError(err);
    }
  );
}

/**
 * Syncs any missing orders into Firestore.
 */
export async function syncOrdersToFirestore(orders: Order[]): Promise<number> {
  let count = 0;
  for (const order of orders) {
    if (!order.id) continue;
    try {
      const docRef = doc(firestore, 'orders', order.id);
      await setDoc(docRef, sanitizeForFirestore(order), { merge: true });
      count++;
    } catch (e) {
      console.warn(`Failed to sync order #${order.id} to Firestore:`, e);
    }
  }
  return count;
}


// Generate Order ID helper according to standard: [PREFIX]-[DDMM][Sequence]
// Prefixes: KSR (Kasir Walk-in), CSH (Customer Self-Order), GRB (GrabFood), GOF (GoFood), SHP (ShopeeFood), ORD (Other)
let globalOrderCounter = 1;
export function generateOrderId(channelOrType: string): string {
  let prefix = 'CSH';
  const upper = channelOrType.toUpperCase();
  if (upper.includes('GRAB')) prefix = 'GRB';
  else if (upper.includes('GOF') || upper.includes('GOJEK')) prefix = 'GOF';
  else if (upper.includes('SHOPEE') || upper.includes('SHP')) prefix = 'SHP';
  else if (upper.includes('KASIR') || upper.includes('KSR')) prefix = 'KSR';
  else if (upper.includes('WALK')) prefix = 'KSR';
  else if (upper.includes('PRE')) prefix = 'KSR';

  const date = new Date();
  const dd = String(date.getDate()).padStart(2, '0');
  const mm = String(date.getMonth() + 1).padStart(2, '0');
  const dateStr = `${dd}${mm}`;

  const storedSeqKey = `mainstay_seq_${date.toDateString()}`;
  let seq = 1;
  try {
    const saved = localStorage.getItem(storedSeqKey);
    if (saved) {
      seq = parseInt(saved, 10) + 1;
    }
    localStorage.setItem(storedSeqKey, String(seq));
  } catch (e) {
    seq = globalOrderCounter++;
  }

  const seqStr = String(seq).padStart(3, '0');
  return `${prefix}-${dateStr}${seqStr}`;
}

/**
 * Directly fetch inventory items from Firestore 'inventory_raw' collection.
 */
export async function getFirestoreInventory(): Promise<InventoryItem[]> {
  try {
    const invCol = collection(firestore, 'inventory_raw');
    const snapshot = await getDocs(invCol);
    if (snapshot.empty) return [];
    return snapshot.docs.map((docSnap) => ({
      ...(docSnap.data() as any),
      id: docSnap.id
    }));
  } catch (err) {
    console.warn('Failed to get inventory from Firestore:', err);
    throw err;
  }
}

/**
 * Subscribe directly to Firestore 'inventory_raw' collection in real-time.
 */
export function subscribeToFirestoreInventory(
  callback: (items: InventoryItem[]) => void,
  onError?: (err: any) => void
) {
  const invCol = collection(firestore, 'inventory_raw');
  return onSnapshot(
    invCol,
    (snapshot) => {
      const list: InventoryItem[] = snapshot.docs.map((docSnap) => ({
        ...(docSnap.data() as any),
        id: docSnap.id
      }));
      callback(list);
    },
    (err) => {
      console.warn('Firestore inventory snapshot error:', err);
      if (onError) onError(err);
    }
  );
}

/**
 * Update stock quantity directly in Firestore and Realtime DB.
 */
export async function updateFirestoreStockQuantity(
  itemId: string,
  newQuantity: number
): Promise<void> {
  await updateRecord<InventoryItem>('inventory_raw', itemId, {
    quantity: Math.max(0, newQuantity),
    lastUpdated: Date.now()
  });
}

/**
 * Update defined minimum threshold directly in Firestore and Realtime DB.
 */
export async function updateFirestoreStockThreshold(
  itemId: string,
  newThreshold: number
): Promise<void> {
  await updateRecord<InventoryItem>('inventory_raw', itemId, {
    minThreshold: Math.max(0, newThreshold),
    lastUpdated: Date.now()
  });
}
