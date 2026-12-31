import { useEffect } from 'react';
import { useStore } from '../store';
import { useDataStore } from '../dataStore';
import { subscribeToPath } from '../lib/db';
import {
  Menu,
  Category,
  Staff,
  StoreSettings,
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
} from '../types';

export function useSyncFirebase() {
  const setSettings = useStore(s => s.setSettings);
  const {
    setMenus,
    setCategories,
    setStaff,
    setOrders,
    setInventory,
    setFixedAssets,
    setExpenses,
    setCarousel,
    setTickers,
    setVouchers,
    setMembers,
    setNonMembers,
    setLoyaltyRewards,
    setAttendance,
    setHeldBills,
    setWaTemplates,
    setStaffActivity
  } = useDataStore();

  const toListWithId = <T extends { id?: string }>(data: Record<string, T> | null | undefined): T[] => {
    if (!data || typeof data !== 'object') return [];
    return Object.entries(data).map(([key, val]) => ({
      ...val,
      id: val?.id || key
    }));
  };
  
  useEffect(() => {
    const unsubMenus = subscribeToPath<Record<string, any>>('menus', (data) => {
      const rawList = toListWithId<any>(data);
      const normalized: Menu[] = rawList.map((m) => ({
        ...m,
        id: m.id,
        name: m.name || 'Menu Item',
        categoryId: m.categoryId || m.category || '',
        normalPrice: m.normalPrice !== undefined ? Number(m.normalPrice) : Number(m.price || 0),
        promoPrice: m.promoPrice !== undefined ? Number(m.promoPrice) : undefined,
        cogs: m.cogs !== undefined ? Number(m.cogs) : 0,
        image: m.image || m.imageUrl || '',
        isAvailable: m.isAvailable !== undefined ? Boolean(m.isAvailable) : true,
        isBestSeller: Boolean(m.isBestSeller),
        isStampEligible: m.isStampEligible !== undefined ? Boolean(m.isStampEligible) : true,
        portionCount: m.portionCount !== undefined ? Number(m.portionCount) : 25,
      }));
      setMenus(normalized);
    });
    
    const unsubCategories = subscribeToPath<Record<string, Category>>('categories', (data) => {
      setCategories(toListWithId(data).sort((a, b) => (a.order || 0) - (b.order || 0)));
    });

    const unsubStaff = subscribeToPath<Record<string, Staff>>('staff', (data) => {
      setStaff(toListWithId(data));
    });

    const unsubOrders = subscribeToPath<Record<string, Order>>('orders', (data) => {
      setOrders(toListWithId(data));
    });

    const unsubInventory = subscribeToPath<Record<string, InventoryItem>>('inventory_raw', (data) => {
      setInventory(toListWithId(data));
    });

    const unsubFixedAssets = subscribeToPath<Record<string, FixedAsset>>('fixed_assets', (data) => {
      setFixedAssets(toListWithId(data));
    });

    const unsubExpenses = subscribeToPath<Record<string, Expense>>('expenses', (data) => {
      setExpenses(toListWithId(data));
    });

    const unsubCarousel = subscribeToPath<Record<string, CarouselSlide>>('carousel', (data) => {
      setCarousel(toListWithId(data));
    });

    const unsubTickers = subscribeToPath<Record<string, TickerSegment>>('ticker', (data) => {
      setTickers(toListWithId(data));
    });

    const unsubVouchers = subscribeToPath<Record<string, Voucher>>('vouchers', (data) => {
      setVouchers(toListWithId(data));
    });

    const unsubMembers = subscribeToPath<Record<string, Member>>('members', (data) => {
      setMembers(toListWithId(data));
    });

    const unsubNonMembers = subscribeToPath<Record<string, NonMember>>('non_members', (data) => {
      setNonMembers(toListWithId(data));
    });

    const unsubLoyaltyRewards = subscribeToPath<Record<string, LoyaltyReward>>('loyalty_rewards', (data) => {
      setLoyaltyRewards(toListWithId(data));
    });

    const unsubAttendance = subscribeToPath<Record<string, AttendanceRecord>>('attendance', (data) => {
      setAttendance(toListWithId(data));
    });

    const unsubHeldBills = subscribeToPath<Record<string, HeldBill>>('held_bills', (data) => {
      setHeldBills(toListWithId(data));
    });

    const unsubWaTemplates = subscribeToPath<Record<string, WaTemplate>>('wa_templates', (data) => {
      setWaTemplates(toListWithId(data));
    });

    const unsubStaffActivity = subscribeToPath<Record<string, StaffActivityLog>>('staff_activity', (data) => {
      setStaffActivity(toListWithId(data));
    });

    const unsubSettings = subscribeToPath<StoreSettings>('store_settings', (data) => {
      if (data) setSettings(data);
    });

    return () => {
      unsubMenus();
      unsubCategories();
      unsubStaff();
      unsubOrders();
      unsubInventory();
      unsubFixedAssets();
      unsubExpenses();
      unsubCarousel();
      unsubTickers();
      unsubVouchers();
      unsubMembers();
      unsubNonMembers();
      unsubLoyaltyRewards();
      unsubAttendance();
      unsubHeldBills();
      unsubWaTemplates();
      unsubStaffActivity();
      unsubSettings();
    };
  }, [
    setSettings,
    setMenus,
    setCategories,
    setStaff,
    setOrders,
    setInventory,
    setFixedAssets,
    setExpenses,
    setCarousel,
    setTickers,
    setVouchers,
    setMembers,
    setNonMembers,
    setLoyaltyRewards,
    setAttendance,
    setHeldBills,
    setWaTemplates,
    setStaffActivity
  ]);
}
