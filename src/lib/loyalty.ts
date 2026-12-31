import { doc, getDoc, setDoc, onSnapshot, collection, getDocs } from 'firebase/firestore';
import { ref, get, set } from 'firebase/database';
import { firestore, db as rtdb } from './firebase';

export interface LoyaltyTransaction {
  id: string;
  orderId: string;
  type: 'earn' | 'redeem' | 'bonus' | 'initial';
  points: number;
  timestamp: number;
  description: string;
  orderTotal?: number;
}

export interface LoyaltyAccount {
  id: string; // normalized phone e.g. "08123456789"
  phone: string;
  name?: string;
  points: number;
  totalEarned: number;
  totalRedeemed: number;
  totalSpent: number;
  totalOrders: number;
  tier?: 'Bronze' | 'Silver' | 'Gold' | 'VIP';
  createdAt: number;
  lastUpdated: number;
  lastOrderId?: string;
  history?: LoyaltyTransaction[];
}

/**
 * Standardize Indonesian phone numbers to uniform 08xxx format.
 */
export function normalizeCustomerPhone(raw: string): string {
  if (!raw) return '';
  const digits = raw.replace(/\D/g, '');
  if (digits.startsWith('628')) {
    return '08' + digits.slice(3);
  }
  if (digits.startsWith('6208')) {
    return '08' + digits.slice(4);
  }
  if (digits.startsWith('8')) {
    return '08' + digits.slice(1);
  }
  return digits;
}

/**
 * Calculate loyalty points earned per order.
 * Rule: 1 point for every Rp 10.000 spent (minimum 1 point for orders > 0).
 */
export function calculateEarnedPoints(grandTotal: number): number {
  if (grandTotal <= 0) return 0;
  return Math.max(1, Math.floor(grandTotal / 10000));
}

/**
 * Calculate member tier based on lifetime points earned.
 */
export function getLoyaltyTier(totalEarned: number): { name: 'Bronze' | 'Silver' | 'Gold' | 'VIP'; color: string; perk: string } {
  if (totalEarned >= 100) return { name: 'VIP', color: 'from-purple-600 to-indigo-600 text-white', perk: 'Diskon Prioritas 15% & Double Point Weekend' };
  if (totalEarned >= 50) return { name: 'Gold', color: 'from-amber-500 to-yellow-600 text-white', perk: 'Diskon Spesial 10% & Bonus Ulang Tahun' };
  if (totalEarned >= 20) return { name: 'Silver', color: 'from-slate-400 to-slate-600 text-white', perk: 'Voucher Minuman Gratis Tiap 5 Pesanan' };
  return { name: 'Bronze', color: 'from-amber-700 to-amber-900 text-white', perk: 'Kumpulkan 1 Poin tiap kelipatan Rp 10.000' };
}

/**
 * Fetch a customer loyalty account from Firestore.
 */
export async function getLoyaltyAccountFromFirestore(phone: string): Promise<LoyaltyAccount | null> {
  const normPhone = normalizeCustomerPhone(phone);
  if (!normPhone || normPhone.length < 8) return null;

  try {
    const docRef = doc(firestore, 'loyalty_accounts', normPhone);
    const snap = await getDoc(docRef);
    if (snap.exists()) {
      const data = snap.data() as LoyaltyAccount;
      return {
        ...data,
        id: normPhone,
        phone: normPhone,
        points: typeof data.points === 'number' ? data.points : 0,
        totalEarned: typeof data.totalEarned === 'number' ? data.totalEarned : 0,
        totalRedeemed: typeof data.totalRedeemed === 'number' ? data.totalRedeemed : 0,
        totalSpent: typeof data.totalSpent === 'number' ? data.totalSpent : 0,
        totalOrders: typeof data.totalOrders === 'number' ? data.totalOrders : 0,
      };
    }
  } catch (err) {
    console.warn(`Firestore getLoyaltyAccount failed for ${normPhone}:`, err);
  }

  // Secondary fallback check in Realtime DB if Firestore had network issue
  try {
    const rtdbRef = ref(rtdb, `loyalty_accounts/${normPhone}`);
    const rtdbSnap = await get(rtdbRef);
    if (rtdbSnap.exists()) {
      return rtdbSnap.val() as LoyaltyAccount;
    }
  } catch (rtdbErr) {
    console.warn(`RTDB loyalty check failed for ${normPhone}:`, rtdbErr);
  }

  return null;
}

/**
 * Real-time listener for customer's loyalty account in Firestore.
 */
export function subscribeLoyaltyAccountFromFirestore(
  phone: string,
  callback: (account: LoyaltyAccount | null) => void,
  onError?: (err: any) => void
): () => void {
  const normPhone = normalizeCustomerPhone(phone);
  if (!normPhone || normPhone.length < 8) {
    callback(null);
    return () => {};
  }

  const docRef = doc(firestore, 'loyalty_accounts', normPhone);
  return onSnapshot(
    docRef,
    (snap) => {
      if (snap.exists()) {
        const data = snap.data() as LoyaltyAccount;
        callback({
          ...data,
          id: normPhone,
          phone: normPhone,
          points: typeof data.points === 'number' ? data.points : 0,
          totalEarned: typeof data.totalEarned === 'number' ? data.totalEarned : 0,
          totalRedeemed: typeof data.totalRedeemed === 'number' ? data.totalRedeemed : 0,
          totalSpent: typeof data.totalSpent === 'number' ? data.totalSpent : 0,
          totalOrders: typeof data.totalOrders === 'number' ? data.totalOrders : 0,
        });
      } else {
        callback(null);
      }
    },
    (err) => {
      console.warn(`Firestore loyalty subscription error for ${normPhone}:`, err);
      if (onError) onError(err);
    }
  );
}

/**
 * Record loyalty points earned per order and update Firestore.
 */
export async function earnOrderLoyaltyPoints({
  phone,
  name,
  orderId,
  grandTotal,
  pointsToRedeem = 0,
  isMember = true,
}: {
  phone: string;
  name?: string;
  orderId: string;
  grandTotal: number;
  pointsToRedeem?: number;
  isMember?: boolean;
}): Promise<{ pointsEarned: number; pointsRedeemed: number; newBalance: number; account: LoyaltyAccount }> {
  const normPhone = normalizeCustomerPhone(phone);
  if (!normPhone) {
    throw new Error('Nomor telepon/WhatsApp pelanggan tidak valid');
  }

  const earned = calculateEarnedPoints(grandTotal);
  const now = Date.now();

  // Fetch current account or start fresh
  const existing = await getLoyaltyAccountFromFirestore(normPhone);

  const prevBalance = existing?.points ?? 0;
  const prevTotalEarned = existing?.totalEarned ?? 0;
  const prevTotalRedeemed = existing?.totalRedeemed ?? 0;
  const prevTotalSpent = existing?.totalSpent ?? 0;
  const prevTotalOrders = existing?.totalOrders ?? 0;
  const prevHistory = existing?.history ?? [];

  const actualRedeemed = Math.min(prevBalance, Math.max(0, pointsToRedeem));
  const newBalance = Math.max(0, prevBalance - actualRedeemed + earned);
  const newTotalEarned = prevTotalEarned + earned;
  const newTotalRedeemed = prevTotalRedeemed + actualRedeemed;
  const newTotalSpent = prevTotalSpent + grandTotal;
  const newTotalOrders = prevTotalOrders + 1;
  const tierInfo = getLoyaltyTier(newTotalEarned);

  const newTransactions: LoyaltyTransaction[] = [];

  if (actualRedeemed > 0) {
    newTransactions.push({
      id: `TX-RED-${orderId}-${now}`,
      orderId,
      type: 'redeem',
      points: -actualRedeemed,
      timestamp: now,
      description: `Penukaran ${actualRedeemed} Poin untuk diskon pesanan #${orderId}`,
      orderTotal: grandTotal,
    });
  }

  if (earned > 0) {
    newTransactions.push({
      id: `TX-EARN-${orderId}-${now}`,
      orderId,
      type: 'earn',
      points: earned,
      timestamp: now,
      description: `Poin diperoleh dari pesanan #${orderId} (Rp ${grandTotal.toLocaleString('id-ID')})`,
      orderTotal: grandTotal,
    });
  }

  const updatedHistory = [...newTransactions, ...prevHistory].slice(0, 30);

  const account: LoyaltyAccount = {
    id: normPhone,
    phone: normPhone,
    name: name?.trim() || existing?.name || 'Pelanggan Setia',
    points: newBalance,
    totalEarned: newTotalEarned,
    totalRedeemed: newTotalRedeemed,
    totalSpent: newTotalSpent,
    totalOrders: newTotalOrders,
    tier: tierInfo.name,
    createdAt: existing?.createdAt || now,
    lastUpdated: now,
    lastOrderId: orderId,
    history: updatedHistory,
  };

  // 1. Primary write to Firestore collection 'loyalty_accounts'
  try {
    const docRef = doc(firestore, 'loyalty_accounts', normPhone);
    await setDoc(docRef, account, { merge: true });
  } catch (firestoreErr) {
    console.error('Failed writing loyalty to Firestore:', firestoreErr);
  }

  // 2. Secondary mirror to Realtime Database
  try {
    const rtdbRef = ref(rtdb, `loyalty_accounts/${normPhone}`);
    await set(rtdbRef, account);
  } catch (rtdbErr) {
    console.warn('Failed writing loyalty to RTDB:', rtdbErr);
  }

  // 3. Cache locally for instant UI response in current browser
  try {
    if (typeof window !== 'undefined') {
      localStorage.setItem('mainstay_customer_phone', normPhone);
      localStorage.setItem('mainstay_loyalty_points', String(newBalance));
      if (account.name) {
        localStorage.setItem('mainstay_customer_name', account.name);
      }
    }
  } catch (storageErr) {
    console.warn('LocalStorage loyalty caching failed:', storageErr);
  }

  return {
    pointsEarned: earned,
    pointsRedeemed: actualRedeemed,
    newBalance,
    account,
  };
}
