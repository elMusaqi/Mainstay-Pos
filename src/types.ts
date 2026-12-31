// Global Types

export interface Menu {
  id: string;
  categoryId: string;
  name: string;
  normalPrice: number;
  promoPrice?: number;
  cogs: number;
  image: string;
  isAvailable: boolean;
  isBestSeller: boolean;
  isStampEligible: boolean;
  portionCount: number;
  lowStockThreshold?: number;
  placeholderTheme?: string;
  sizes?: { name: string; price: number }[];
  iceLevels?: { name: string; price: number }[];
  sugarLevels?: { name: string; price: number }[];
  toppings?: { name: string; price: number }[];
}

export interface Category {
  id: string;
  name: string;
  order: number;
  icon?: string;
  description?: string;
}

export interface Staff {
  id: string;
  name: string;
  pin: string;
  photo?: string;
  address?: string;
  wa?: string;
  phone?: string;
  role?: string;
  status: 'Pegawai Tetap' | 'Kontrak' | 'Part-Time';
  payrollInterval: 'Per Jam' | 'Per Hari' | 'Per Bulan';
  payrollAmount?: number;
  salary?: number;
  hourlyRate?: number;
  bankInfo?: string;
  bankAccount?: string;
  shiftHours?: string;
  shiftStart?: string;
  shiftEnd?: string;
  active?: boolean;
}

export interface CartItem {
  id: string;
  menuId: string;
  name: string;
  price: number;
  quantity: number;
  size?: { name: string; price: number };
  iceLevel?: { name: string; price: number };
  sugarLevel?: { name: string; price: number };
  selectedToppings?: { name: string; price: number }[];
  notes?: string;
  isReward?: boolean;
}

export interface Order {
  id: string; // KSR-DDMM001, CSH-DDMM002, etc.
  type: 'Walk-in' | 'GrabFood' | 'GoFood' | 'ShopeeFood' | 'Pre-Order';
  status: 'Pending' | 'Cooking' | 'Ready' | 'Completed' | 'Void';
  items: CartItem[];
  subtotal: number;
  discount: number;
  tax: number;
  grandTotal: number;
  cashTendered?: number;
  change?: number;
  paymentMethod: 'Cash' | 'QRIS' | 'Split' | 'Ojol-Pay';
  splitCashAmount?: number;
  splitQrisAmount?: number;
  customerName?: string;
  customerWA?: string;
  customerAddress?: string; // For PO
  poPickupTime?: 'Pagi' | 'Siang' | 'Sore' | 'Malam';
  poPickupDate?: string;
  createdAt: number;
  staffId?: string;
  staffName?: string;
  isMember?: boolean;
  voucherCode?: string;
  voidReason?: string;
  tableNumber?: string;
  tableSessionId?: string;
  source?: 'customer_device' | 'pos' | 'online_channel';
  pointsEarned?: number;
  pointsRedeemed?: number;
  pointsDiscount?: number;
  tags?: string[];
  cookingAt?: number;
  readyAt?: number;
  completedAt?: number;
  processingTimeMinutes?: number;
  completedByStaffId?: string;
  completedByStaffName?: string;
}

export interface StaffActivityLog {
  id: string;
  staffId: string;
  staffName: string;
  role?: string;
  type: 'login' | 'logout' | 'order_processed' | 'order_completed' | 'attendance_checkin' | 'attendance_checkout';
  timestamp: number;
  details?: string;
  orderId?: string;
  processingTimeMinutes?: number;
  device?: string;
}

export interface InventoryItem {
  id: string;
  name: string;
  quantity: number;
  unit: string;
  minThreshold: number;
  type?: 'raw' | 'fixed';
  costPerUnit?: number;
  category?: string;
  lastUpdated?: number;
}

export interface StockNotification {
  id: string;
  itemId: string;
  itemName: string;
  itemType?: 'raw' | 'menu';
  currentQuantity: number;
  threshold: number;
  unit: string;
  category?: string;
  severity: 'critical' | 'warning';
  triggeredAt: number;
  read: boolean;
  dismissed: boolean;
  message: string;
  previousQuantity?: number;
}

export interface FixedAsset {
  id: string;
  name: string;
  quantity: number;
  condition: 'Baik' | 'Perlu Servis' | 'Rusak';
  purchaseDate?: string;
  notes?: string;
}

export type Attendance = AttendanceRecord;

export interface AttendanceRecord {
  id: string;
  staffId: string;
  staffName: string;
  type: 'Masuk' | 'Pulang';
  timestamp: number;
  photo: string;
  selfiePhoto?: string;
  tardinessMinutes: number;
  shiftScheduledStart?: string;
  shiftStart?: string;
  notes?: string;
  isLocked?: boolean;
}

export interface HeldBill {
  id: string;
  name: string;
  items: CartItem[];
  timestamp: number;
  customerWA?: string;
  orderType?: 'Walk-in' | 'GrabFood' | 'GoFood' | 'ShopeeFood' | 'Pre-Order';
}

export interface Voucher {
  id: string;
  code: string;
  discountType: 'percentage' | 'fixed';
  discountValue: number;
  minPurchase: number;
  targetAudience: 'all' | 'members' | 'custom';
  targetPhones?: string[];
  validUntil: string | number;
  isActive: boolean;
  active?: boolean;
  usageCount?: number;
  usedCount?: number;
  type?: 'percentage' | 'fixed';
  value?: number;
  minOrder?: number;
}

export interface Member {
  id: string;
  name: string;
  phone: string;
  stamps: number; // 0-5
  sessionsCompleted: number;
  joinedAt: number;
  hasJoinedWaGroup?: boolean;
  joinedGroup?: boolean;
}

export interface NonMember {
  id: string;
  name: string;
  phone: string;
  totalOrders: number;
  lastOrderAt: number;
}

export interface LoyaltyReward {
  id: string;
  title: string;
  requiredSessions: number;
  rewardMenuId?: string;
  rewardMenuName?: string;
  rewardDrink?: string;
  description?: string;
  isActive?: boolean;
  active?: boolean;
}

export interface WaTemplate {
  id: string;
  type: 'order_confirmation' | 'receipt' | 'po_alert' | 'voucher';
  title: string;
  content: string;
}

export interface Expense {
  id: string;
  date: number;
  category: string;
  amount: number;
  notes?: string;
  note?: string;
  staffId?: string;
  staffName?: string;
}

export interface CarouselSlide {
  id: string;
  imageUrl: string;
  h1?: string;
  h2?: string;
  subtitle?: string;
  ctaText?: string;
  ctaLink?: string;
}

export interface TickerSegment {
  id: string;
  text: string;
  link?: string;
}

export interface StoreSettings {
  name: string;
  storeName?: string;
  email: string;
  tagline?: string;
  address?: string;
  wa: string;
  waNumber?: string;
  ig: string;
  instagram?: string;
  tiktok: string;
  mapsLink: string;
  gmapsUrl?: string;
  mapsReviewLink: string;
  gmapsReviewUrl?: string;
  receiptFooter: string;
  emergencyClose: boolean;
  isEmergencyClosed?: boolean;
  emergencyPin?: string;
  masterPin?: string;
  openTime: string;
  closeTime: string;
  enableTableNumbers: boolean;
  enableTableNumber?: boolean;
  enablePB1: boolean;
  enableTax?: boolean;
  enableTakeawayCharge: boolean;
  gasUrl?: string;
  waGroupLink?: string;
}
