import { create } from 'zustand';
import { CartItem, Staff, StoreSettings } from './types';
import { setRecordWithId } from './lib/db';

type ViewState = 'customer' | 'kasir' | 'owner';

interface AppState {
  view: ViewState;
  setView: (view: ViewState) => void;
  
  currentUser: Staff | 'owner' | null;
  setCurrentUser: (user: Staff | 'owner' | null) => void;
  
  cart: CartItem[];
  addToCart: (item: CartItem) => void;
  removeFromCart: (id: string) => void;
  updateCartItem: (id: string, item: Partial<CartItem>) => void;
  clearCart: () => void;
  
  heldBills: { id: string; name: string; items: CartItem[]; timestamp: number }[];
  holdCart: (name: string) => void;
  restoreBill: (id: string) => void;
  
  settings: StoreSettings | null;
  setSettings: (settings: StoreSettings) => void;
  updateSettings: (newSettings: Partial<StoreSettings>) => Promise<void>;

  customerPhone: string;
  customerName: string;
  loyaltyPoints: number;
  setCustomerPhone: (phone: string) => void;
  setCustomerName: (name: string) => void;
  setLoyaltyPoints: (points: number) => void;
  addLoyaltyPoints: (points: number) => void;

  activeTable: string | null;
  activeSessionId: string | null;
  setActiveTable: (table: string | null, sessionId?: string | null) => void;
  clearActiveTable: () => void;

  toastMessage: string | null;
  showToast: (msg: string) => void;
  dismissToast: () => void;
}

export const useStore = create<AppState>((set, get) => ({
  view: 'customer',
  setView: (view) => set({ view }),
  
  currentUser: null,
  setCurrentUser: (user) => set({ currentUser: user }),
  
  cart: [],
  addToCart: (item) => {
    set((state) => ({ cart: [...state.cart, item] }));
    get().showToast(`Berhasil menambahkan ${item.name} ke keranjang!`);
  },
  removeFromCart: (id) => set((state) => ({ cart: state.cart.filter(i => i.id !== id) })),
  updateCartItem: (id, updatedItem) => set((state) => ({
    cart: state.cart.map(item => item.id === id ? { ...item, ...updatedItem } : item)
  })),
  clearCart: () => set({ cart: [] }),
  
  heldBills: [],
  holdCart: (name) => {
    const { cart, heldBills } = get();
    if (cart.length === 0) return;
    const newBill = { id: Date.now().toString(), name, items: cart, timestamp: Date.now() };
    set({ heldBills: [...heldBills, newBill], cart: [] });
  },
  restoreBill: (id) => {
    const { heldBills } = get();
    const bill = heldBills.find(b => b.id === id);
    if (bill) {
      set({ cart: bill.items, heldBills: heldBills.filter(b => b.id !== id) });
    }
  },
  
  settings: null,
  setSettings: (settings) => set({ settings }),
  updateSettings: async (newSettings) => {
    const current = get().settings || {
      name: 'Mainstay Drink',
      email: 'owner@mainstaydrink.com',
      wa: '6281234567890',
      ig: '@mainstay.drink',
      tiktok: '@mainstay.drink',
      mapsLink: '',
      mapsReviewLink: '',
      receiptFooter: 'Terima kasih atas kunjungan Anda!',
      emergencyClose: false,
      openTime: '09:00',
      closeTime: '22:00',
      enableTableNumbers: true,
      enablePB1: false,
      enableTakeawayCharge: false,
    };
    const merged: StoreSettings = { ...current, ...newSettings };
    set({ settings: merged });
    await setRecordWithId('store_settings', 'main', merged);
  },

  customerPhone: typeof window !== 'undefined' ? localStorage.getItem('mainstay_customer_phone') || '' : '',
  customerName: typeof window !== 'undefined' ? localStorage.getItem('mainstay_customer_name') || '' : '',
  loyaltyPoints: typeof window !== 'undefined' ? Number(localStorage.getItem('mainstay_loyalty_points') || 0) : 0,
  setCustomerPhone: (customerPhone) => {
    if (typeof window !== 'undefined') localStorage.setItem('mainstay_customer_phone', customerPhone);
    set({ customerPhone });
  },
  setCustomerName: (customerName) => {
    if (typeof window !== 'undefined') localStorage.setItem('mainstay_customer_name', customerName);
    set({ customerName });
  },
  setLoyaltyPoints: (loyaltyPoints) => {
    if (typeof window !== 'undefined') localStorage.setItem('mainstay_loyalty_points', String(loyaltyPoints));
    set({ loyaltyPoints });
  },
  addLoyaltyPoints: (points) => set((state) => {
    const newPoints = state.loyaltyPoints + points;
    if (typeof window !== 'undefined') localStorage.setItem('mainstay_loyalty_points', String(newPoints));
    return { loyaltyPoints: newPoints };
  }),

  activeTable: typeof window !== 'undefined' ? localStorage.getItem('mainstay_active_table') : null,
  activeSessionId: typeof window !== 'undefined' ? localStorage.getItem('mainstay_active_session') : null,
  setActiveTable: (table, sessionId) => {
    const generatedSession = sessionId || (table ? `SES-${table.replace(/\s+/g, '')}-${Date.now().toString(36).substring(2, 7).toUpperCase()}` : null);
    if (typeof window !== 'undefined') {
      if (table) {
        localStorage.setItem('mainstay_active_table', table);
        if (generatedSession) localStorage.setItem('mainstay_active_session', generatedSession);
      } else {
        localStorage.removeItem('mainstay_active_table');
        localStorage.removeItem('mainstay_active_session');
      }
    }
    set({ activeTable: table, activeSessionId: generatedSession });
    if (table) {
      get().showToast(`Sesi aktif untuk ${table} (${generatedSession})`);
    } else {
      get().showToast('Sesi meja telah ditutup');
    }
  },
  clearActiveTable: () => {
    if (typeof window !== 'undefined') {
      localStorage.removeItem('mainstay_active_table');
      localStorage.removeItem('mainstay_active_session');
    }
    set({ activeTable: null, activeSessionId: null });
    get().showToast('Sesi meja telah dibersihkan');
  },

  toastMessage: null,
  showToast: (toastMessage) => {
    set({ toastMessage });
    setTimeout(() => {
      if (get().toastMessage === toastMessage) {
        set({ toastMessage: null });
      }
    }, 3200);
  },
  dismissToast: () => set({ toastMessage: null }),
}));
