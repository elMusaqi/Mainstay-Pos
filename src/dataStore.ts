import { create } from 'zustand';
import {
  Menu,
  Category,
  Staff,
  Order,
  InventoryItem,
  FixedAsset,
  Expense,
  CarouselSlide,
  TickerSegment,
  Voucher,
  Member,
  NonMember,
  LoyaltyReward,
  AttendanceRecord,
  HeldBill,
  WaTemplate,
  StaffActivityLog
} from './types';

interface DataState {
  menus: Menu[];
  categories: Category[];
  staff: Staff[];
  orders: Order[];
  inventory: InventoryItem[];
  fixedAssets: FixedAsset[];
  expenses: Expense[];
  carousel: CarouselSlide[];
  tickers: TickerSegment[];
  vouchers: Voucher[];
  members: Member[];
  nonMembers: NonMember[];
  loyaltyRewards: LoyaltyReward[];
  attendance: AttendanceRecord[];
  heldBills: HeldBill[];
  waTemplates: WaTemplate[];
  staffActivity: StaffActivityLog[];

  setMenus: (menus: Menu[]) => void;
  setCategories: (categories: Category[]) => void;
  setStaff: (staff: Staff[]) => void;
  setOrders: (orders: Order[]) => void;
  setInventory: (inventory: InventoryItem[]) => void;
  setFixedAssets: (fixedAssets: FixedAsset[]) => void;
  setExpenses: (expenses: Expense[]) => void;
  setCarousel: (carousel: CarouselSlide[]) => void;
  setTickers: (tickers: TickerSegment[]) => void;
  setVouchers: (vouchers: Voucher[]) => void;
  setMembers: (members: Member[]) => void;
  setNonMembers: (nonMembers: NonMember[]) => void;
  setLoyaltyRewards: (rewards: LoyaltyReward[]) => void;
  setAttendance: (attendance: AttendanceRecord[]) => void;
  setHeldBills: (heldBills: HeldBill[]) => void;
  setWaTemplates: (templates: WaTemplate[]) => void;
  setStaffActivity: (staffActivity: StaffActivityLog[]) => void;
}

export const useDataStore = create<DataState>((set) => ({
  menus: [],
  categories: [],
  staff: [],
  orders: [],
  inventory: [],
  fixedAssets: [],
  expenses: [],
  carousel: [],
  tickers: [],
  vouchers: [],
  members: [],
  nonMembers: [],
  loyaltyRewards: [],
  attendance: [],
  heldBills: [],
  waTemplates: [],
  staffActivity: [],

  setMenus: (menus) => set({ menus }),
  setCategories: (categories) => set({ categories }),
  setStaff: (staff) => set({ staff }),
  setOrders: (orders) => set({ orders }),
  setInventory: (inventory) => set({ inventory }),
  setFixedAssets: (fixedAssets) => set({ fixedAssets }),
  setExpenses: (expenses) => set({ expenses }),
  setCarousel: (carousel) => set({ carousel }),
  setTickers: (tickers) => set({ tickers }),
  setVouchers: (vouchers) => set({ vouchers }),
  setMembers: (members) => set({ members }),
  setNonMembers: (nonMembers) => set({ nonMembers }),
  setLoyaltyRewards: (loyaltyRewards) => set({ loyaltyRewards }),
  setAttendance: (attendance) => set({ attendance }),
  setHeldBills: (heldBills) => set({ heldBills }),
  setWaTemplates: (waTemplates) => set({ waTemplates }),
  setStaffActivity: (staffActivity) => set({ staffActivity }),
}));
