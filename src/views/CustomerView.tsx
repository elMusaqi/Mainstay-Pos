import React, { useState, useEffect, useRef } from 'react';
import { useDataStore } from '../dataStore';
import { useStore } from '../store';
import { Menu, Order, CartItem } from '../types';
import {
  ShoppingBag,
  X,
  Search,
  Plus,
  Minus,
  QrCode,
  MapPin,
  Camera,
  Home,
  Clock,
  Coffee,
  UtensilsCrossed,
  Trash2,
} from 'lucide-react';
import { updateRecord, setRecordWithId, generateOrderId } from '../lib/db';
import { DrinkVisual } from '../components/DrinkPlaceholder';
import CustomerOrdersView from './CustomerOrdersView';
import TableQRGeneratorModal from '../components/TableQRGeneratorModal';
import TableQRScannerModal from '../components/customer/TableQRScannerModal';
import {
  CategoryNavigationTabs,
  DEFAULT_FALLBACK_CATEGORIES,
  resolveMenuCategoryId,
} from '../components/customer/CategoryNavigationTabs';
import BottomSheet from '../components/mobile/BottomSheet';
import PullToRefresh from '../components/mobile/PullToRefresh';
import {
  MenuGridSkeleton,
  BestSellerRailSkeleton,
} from '../components/mobile/SkeletonCards';
import FloatingActionButton from '../components/mobile/FloatingActionButton';
import MobileBottomNav from '../components/mobile/MobileBottomNav';
import SwipeableCartRow from '../components/mobile/SwipeableCartRow';

const CARD_THEMES = [
  'bg-gradient-to-br from-[#F1E1D1] via-[#F7ECE1] to-[#FBF5EE]', // Warm latte cream
  'bg-gradient-to-br from-[#DCE8CA] via-[#E8F0DA] to-[#F4F8EC]', // Soft matcha cream
  'bg-gradient-to-br from-[#ECDDD4] via-[#F4EAE3] to-[#FAF4EF]', // Soft cocoa blush
];

function PromoTicker() {
  const { tickers } = useDataStore();
  if (tickers.length === 0) return null;

  return (
    <div className="w-full bg-[#231710] text-[#FFFDF9] overflow-hidden py-2 px-3 rounded-2xl mb-4 shadow-sm flex items-center">
      <div className="bg-[#C46331] text-white font-bold px-2.5 py-0.5 rounded-full text-[10px] mr-2.5 shrink-0 tracking-wide">
        Promo
      </div>
      <div className="flex-1 overflow-hidden relative whitespace-nowrap">
        <div className="animate-[marquee_22s_linear_infinite] inline-block">
          {tickers.map((t, idx) => (
            <span
              key={t.id ? `promo-ticker-${t.id}` : `promo-ticker-${idx}`}
              className="mx-4 font-medium text-xs"
            >
              {t.text}{' '}
              {t.link && (
                <a href={t.link} className="text-[#F0A073] underline ml-1">
                  Klaim
                </a>
              )}
            </span>
          ))}
        </div>
      </div>
    </div>
  );
}

function BannerCarousel() {
  const { carousel } = useDataStore();
  const [current, setCurrent] = useState(0);
  const trackRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (carousel.length <= 1) return;
    const timer = setInterval(() => {
      setCurrent((c) => {
        const next = (c + 1) % carousel.length;
        if (trackRef.current) {
          trackRef.current.scrollTo({
            left: next * trackRef.current.clientWidth,
            behavior: 'smooth',
          });
        }
        return next;
      });
    }, 4500);
    return () => clearInterval(timer);
  }, [carousel.length]);

  const handleScroll = () => {
    if (!trackRef.current) return;
    const width = trackRef.current.clientWidth || 1;
    const index = Math.round(trackRef.current.scrollLeft / width);
    if (index !== current && index >= 0 && index < carousel.length) {
      setCurrent(index);
    }
  };

  if (carousel.length === 0) return null;

  return (
    <div className="relative w-full rounded-[24px] overflow-hidden mb-5 shadow-[0_8px_24px_rgba(35,23,16,0.08)]">
      <div
        ref={trackRef}
        onScroll={handleScroll}
        className="flex overflow-x-auto snap-x snap-mandatory no-scrollbar scroll-smooth"
      >
        {carousel.map((slide, idx) => (
          <div
            key={slide.id ? `carousel-slide-${slide.id}` : `carousel-slide-${idx}`}
            className="w-full aspect-[21/9] shrink-0 snap-center relative"
          >
            <img
              src={slide.imageUrl}
              alt={slide.h1 || 'Promo Banner'}
              className="w-full h-full object-cover"
            />
            {(slide.h1 || slide.subtitle) && (
              <div className="absolute inset-0 bg-gradient-to-t from-[#231710]/75 via-[#231710]/25 to-transparent flex flex-col items-start justify-end text-white p-4">
                {slide.h1 && (
                  <h2 className="text-base sm:text-2xl font-extrabold leading-tight">
                    {slide.h1}
                  </h2>
                )}
                {slide.subtitle && (
                  <p className="text-xs text-white/90 mt-0.5">{slide.subtitle}</p>
                )}
              </div>
            )}
          </div>
        ))}
      </div>

      {carousel.length > 1 && (
        <div className="absolute bottom-2.5 right-3.5 flex items-center gap-1.5 pointer-events-none">
          {carousel.map((slide, idx) => (
            <span
              key={`dot-${slide.id || idx}`}
              className={`h-1.5 rounded-full transition-all duration-200 ${
                idx === current ? 'w-5 bg-[#FFFDF9]' : 'w-1.5 bg-[#FFFDF9]/50'
              }`}
            />
          ))}
        </div>
      )}
    </div>
  );
}

export default function CustomerView() {
  const { menus, categories } = useDataStore();
  const {
    cart,
    addToCart,
    removeFromCart,
    updateCartItem,
    clearCart,
    loyaltyPoints,
    addLoyaltyPoints,
    setCustomerPhone,
    showToast,
    activeTable,
    activeSessionId,
    setActiveTable,
    clearActiveTable,
  } = useStore();

  const [viewMode, setViewMode] = useState<'home' | 'menu' | 'cart' | 'orders'>('home');
  const [activeCategory, setActiveCategory] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [showCheckout, setShowCheckout] = useState(false);
  const [showTableQRModal, setShowTableQRModal] = useState(false);
  const [showQRScannerModal, setShowQRScannerModal] = useState(false);
  const [selectedMenu, setSelectedMenu] = useState<Menu | null>(null);
  const [isInitialLoading, setIsInitialLoading] = useState<boolean>(menus.length === 0);
  const [isRefreshing, setIsRefreshing] = useState<boolean>(false);

  useEffect(() => {
    if (menus.length > 0) {
      setIsInitialLoading(false);
      return;
    }
    const timer = setTimeout(() => setIsInitialLoading(false), 1000);
    return () => clearTimeout(timer);
  }, [menus.length]);

  useEffect(() => {
    if (typeof window !== 'undefined') {
      const params = new URLSearchParams(window.location.search);
      const tableParam = params.get('table');
      const sessionParam = params.get('session');
      if (tableParam) {
        setActiveTable(tableParam, sessionParam || undefined);
        showToast(`Selamat datang di ${tableParam}! Sesi aktif.`);
      }
    }
  }, []);

  const handleRefresh = async () => {
    setIsRefreshing(true);
    await new Promise((resolve) => setTimeout(resolve, 650));
    setIsRefreshing(false);
    showToast('Menu terbaru berhasil diperbarui');
  };

  const effectiveCategories =
    categories.length > 0 ? categories : DEFAULT_FALLBACK_CATEGORIES;

  const displayedMenus = menus.filter((m) => {
    const resolvedCatId = resolveMenuCategoryId(m, effectiveCategories);
    const matchesCategory =
      activeCategory === 'all' || resolvedCatId === activeCategory;
    const q = searchQuery.toLowerCase().trim();
    const matchesSearch =
      !q ||
      m.name.toLowerCase().includes(q) ||
      ((m as any).description &&
        (m as any).description.toLowerCase().includes(q));
    return matchesCategory && matchesSearch;
  });

  const bestSellerMenus = menus.filter((m) => m.isBestSeller && m.isAvailable);
  const featuredMenus =
    bestSellerMenus.length > 0 ? bestSellerMenus : menus.slice(0, 6);

  const cartItemCount = cart.reduce((sum, item) => sum + (item.quantity || 1), 0);
  const cartTotal = cart.reduce(
    (sum, item) => sum + (item.price || 0) * (item.quantity || 1),
    0
  );
  const showSkeleton = isInitialLoading || isRefreshing;

  const handleQuickAdd = (menu: Menu, e: React.MouseEvent) => {
    e.stopPropagation();
    const isOutOfStock =
      !menu.isAvailable ||
      (menu.portionCount !== undefined && menu.portionCount === 0);
    if (isOutOfStock) return;

    const basePrice = menu.promoPrice || menu.normalPrice || (menu as any).price || 0;
    addToCart({
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      menuId: menu.id,
      name: menu.name,
      price: basePrice,
      quantity: 1,
      size: menu.sizes?.[0] || undefined,
      iceLevel: menu.iceLevels?.[0] || undefined,
      sugarLevel: menu.sugarLevels?.[0] || undefined,
      selectedToppings: [],
    });
  };

  const handleCheckoutSubmit = async (details: any) => {
    try {
      const orderId = generateOrderId('CUS');
      const resolvedTable = details.tableNumber || activeTable || undefined;
      const order: Order = {
        id: orderId,
        type: details.orderType,
        status: 'Pending',
        items: cart,
        subtotal: details.subtotal,
        discount: 0,
        tax: 0,
        grandTotal: details.grandTotal,
        paymentMethod: details.paymentMethod,
        customerName: details.name,
        customerWA: details.wa,
        customerAddress: details.address,
        poPickupDate: details.poPickupDate,
        poPickupTime: details.poPickupTime,
        isMember: details.isMember,
        createdAt: Date.now(),
        tableNumber: resolvedTable,
        tableSessionId: activeSessionId || undefined,
        source: 'customer_device',
      };
      await setRecordWithId('orders', orderId, order);

      try {
        if (typeof window !== 'undefined') {
          window.dispatchEvent(
            new CustomEvent('mainstay_customer_order', { detail: order })
          );
          if ('BroadcastChannel' in window) {
            const bc = new BroadcastChannel('mainstay_orders_channel');
            bc.postMessage({ type: 'NEW_CUSTOMER_ORDER', order });
            bc.close();
          }
        }
      } catch (bcErr) {
        console.warn('Broadcast error:', bcErr);
      }

      for (const cartItem of cart) {
        const matchedMenu = menus.find((m) => m.id === cartItem.menuId);
        if (matchedMenu) {
          const currentPortions = matchedMenu.portionCount ?? 0;
          const nextPortions = Math.max(0, currentPortions - cartItem.quantity);
          await updateRecord('menus', matchedMenu.id, {
            portionCount: nextPortions,
            isAvailable: nextPortions > 0,
          });
        }
      }

      if (details.wa) {
        setCustomerPhone(details.wa);
      }
      if (details.isMember || details.wa) {
        const earnedPoints = Math.floor(details.grandTotal / 10000);
        if (earnedPoints > 0) {
          addLoyaltyPoints(earnedPoints);
        }
      }

      clearCart();
      setShowCheckout(false);
      setViewMode('orders');
      showToast(`Pesanan ${orderId} sedang disiapkan!`);
    } catch (e) {
      console.error(e);
      showToast('Gagal membuat pesanan, coba lagi');
    }
  };

  const navItems = [
    {
      id: 'home',
      label: 'Beranda',
      icon: Home,
      active: viewMode === 'home',
      onClick: () => setViewMode('home'),
    },
    {
      id: 'menu',
      label: 'Menu',
      icon: Coffee,
      active: viewMode === 'menu',
      onClick: () => setViewMode('menu'),
    },
    {
      id: 'cart',
      label: 'Keranjang',
      icon: ShoppingBag,
      badgeCount: cartItemCount,
      active: viewMode === 'cart',
      onClick: () => setViewMode('cart'),
    },
    {
      id: 'orders',
      label: 'Pesanan',
      icon: Clock,
      active: viewMode === 'orders',
      onClick: () => setViewMode('orders'),
    },
  ];

  const renderMenuListRow = (menu: Menu, idx: number) => {
    const resolvedCatId = resolveMenuCategoryId(menu, effectiveCategories);
    const category = effectiveCategories.find((c) => c.id === resolvedCatId);
    const categoryName = category?.name || (menu as any).category;
    const isOutOfStock =
      !menu.isAvailable ||
      (menu.portionCount !== undefined && menu.portionCount === 0);
    const displayPrice =
      menu.promoPrice || menu.normalPrice || (menu as any).price || 0;
    const description =
      (menu as any).description ||
      categoryName ||
      'Racikan segar khas Mainstay';
    const uniqueMenuKey = menu.id
      ? `menu-row-${menu.id}`
      : `menu-row-${menu.name || idx}`;

    return (
      <div
        key={uniqueMenuKey}
        onClick={() => setSelectedMenu(menu)}
        className={`cafe-card rounded-[24px] p-3 flex items-center gap-3.5 cursor-pointer transition-all duration-150 hover:shadow-[0_10px_28px_rgba(56,35,20,0.09)] active:scale-[0.99] ${
          isOutOfStock ? 'opacity-60' : ''
        }`}
      >
        <div className="w-[74px] h-[74px] sm:w-[82px] sm:h-[82px] rounded-2xl bg-[#F4ECE2] overflow-hidden shrink-0">
          <DrinkVisual
            image={menu.image}
            name={menu.name}
            categoryName={categoryName}
            theme={menu.placeholderTheme}
            isAvailable={!isOutOfStock}
            isBestSeller={false}
            showIllustration={true}
            aspect="square"
          />
        </div>

        <div className="flex-1 min-w-0 py-0.5">
          <h3 className="font-extrabold text-[15px] text-[#231710] leading-snug truncate">
            {menu.name}
          </h3>
          <p className="text-xs text-[#7A6B5F] line-clamp-2 mt-0.5 leading-relaxed">
            {description}
          </p>
          <div className="mt-1.5 flex items-center gap-2">
            <span className="font-extrabold text-[13px] text-[#231710] tabular-nums">
              Rp{(Number(displayPrice) || 0).toLocaleString('id-ID')}
            </span>
            {menu.promoPrice && menu.normalPrice && (
              <span className="text-[11px] text-[#9E8E81] line-through tabular-nums">
                Rp{(Number(menu.normalPrice) || 0).toLocaleString('id-ID')}
              </span>
            )}
            {isOutOfStock && (
              <span className="text-[11px] font-semibold text-[#B43E29]">
                Habis
              </span>
            )}
          </div>
        </div>

        <button
          type="button"
          disabled={isOutOfStock}
          onClick={(e) => handleQuickAdd(menu, e)}
          aria-label={`Tambah ${menu.name}`}
          className="w-10 h-10 rounded-full bg-[#231710] hover:bg-[#3B2A20] disabled:bg-[#D7C9BC] text-[#FFFDF9] flex items-center justify-center shrink-0 transition-transform active:scale-90 cursor-pointer shadow-[0_4px_12px_rgba(35,23,16,0.2)]"
        >
          <Plus className="w-5 h-5 stroke-[2.5]" />
        </button>
      </div>
    );
  };

  return (
    <PullToRefresh onRefresh={handleRefresh}>
      <div className="max-w-3xl mx-auto px-4 pt-2 pb-32 md:pb-16">
        {/* Desktop quick view tabs */}
        <div className="hidden md:flex items-center justify-between gap-3 mb-5">
          <div className="inline-flex items-center gap-1 p-1 rounded-full bg-[#F1E5D8]/80 border border-[#E7D8C8]">
            {navItems.map((item) => {
              const Icon = item.icon;
              return (
                <button
                  key={`desk-${item.id}`}
                  type="button"
                  onClick={item.onClick}
                  className={`px-4 py-2 rounded-full text-xs font-bold flex items-center gap-1.5 transition-all cursor-pointer ${
                    item.active
                      ? 'bg-[#231710] text-[#FFFDF9] shadow-xs'
                      : 'text-[#5D4D42] hover:text-[#231710]'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  <span>{item.label}</span>
                  {item.badgeCount !== undefined && item.badgeCount > 0 && (
                    <span className="ml-0.5 px-1.5 py-0.2 rounded-full bg-[#C46331] text-white text-[10px] tabular-nums">
                      {item.badgeCount}
                    </span>
                  )}
                </button>
              );
            })}
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setShowQRScannerModal(true)}
              className="px-3.5 py-2 rounded-full bg-[#FFFDF9]/90 border border-[#E7D8C8] text-[#231710] text-xs font-bold flex items-center gap-1.5 hover:bg-[#F3E6D8] transition-colors cursor-pointer"
            >
              <Camera className="w-3.5 h-3.5 text-[#C46331]" />
              <span>Scan QR</span>
            </button>
            <span className="text-xs font-bold text-[#7A6B5F] tabular-nums px-2">
              {loyaltyPoints} Poin
            </span>
          </div>
        </div>

        {/* === VIEW: BERANDA (HOME) === */}
        {viewMode === 'home' && (
          <div>
            {/* Compact Top Action Row (Mobile): table pill + bag button */}
            <div className="flex items-start justify-between gap-3 mb-4">
              <div className="min-w-0">
                <h2 className="text-[29px] sm:text-[38px] font-extrabold text-[#231710] tracking-[-0.03em] leading-[1.08] text-balance">
                  Mau ngopi apa
                  <br />
                  hari ini?
                </h2>
                <div className="mt-2 flex items-center gap-2 flex-wrap">
                  {activeTable ? (
                    <button
                      type="button"
                      onClick={() => setShowTableQRModal(true)}
                      className="inline-flex items-center gap-1.5 text-[11px] font-bold text-[#231710] bg-[#FFFDF9]/85 border border-[#EADACA] px-2.5 py-1 rounded-full cursor-pointer"
                    >
                      <MapPin className="w-3 h-3 text-[#C46331]" />
                      <span>{activeTable}</span>
                      <span
                        onClick={(e) => {
                          e.stopPropagation();
                          clearActiveTable();
                        }}
                        className="ml-0.5 text-[#7A6B5F] hover:text-[#231710]"
                        aria-label="Lepas meja"
                      >
                        ×
                      </span>
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setShowQRScannerModal(true)}
                      className="inline-flex items-center gap-1.5 text-[11px] font-bold text-[#5D4D42] bg-[#FFFDF9]/80 border border-[#EADACA] px-2.5 py-1 rounded-full hover:bg-[#FFFDF9] cursor-pointer"
                    >
                      <QrCode className="w-3 h-3 text-[#C46331]" />
                      <span>Scan QR Meja</span>
                    </button>
                  )}
                  <span className="text-[11px] font-semibold text-[#7A6B5F] tabular-nums">
                    · {loyaltyPoints} Poin
                  </span>
                </div>
              </div>

              {/* Minimal Circular Bag Button (matching reference video top-right) */}
              <button
                type="button"
                onClick={() => setViewMode('cart')}
                aria-label="Buka keranjang"
                className="relative w-11 h-11 rounded-full bg-[#FFFDF9]/92 backdrop-blur-md border border-[#EADACA] shadow-[0_4px_16px_rgba(35,23,16,0.08)] flex items-center justify-center text-[#231710] shrink-0 active:scale-95 transition-transform cursor-pointer mt-1"
              >
                <ShoppingBag className="w-5 h-5" />
                {cartItemCount > 0 && (
                  <span className="absolute -top-1 -right-1 min-w-[20px] h-[20px] px-1 rounded-full bg-[#C46331] text-white text-[10px] font-bold flex items-center justify-center ring-2 ring-[#FBF5EE] tabular-nums">
                    {cartItemCount}
                  </span>
                )}
              </button>
            </div>

            <PromoTicker />
            <BannerCarousel />

            {/* Peeking Horizontal Scroll-Snap Signature Cards (matching f_08.jpg!) */}
            {(showSkeleton || featuredMenus.length > 0) && (
              <section className="mb-5">
                {showSkeleton ? (
                  <BestSellerRailSkeleton count={3} />
                ) : (
                  <div className="flex overflow-x-auto snap-x snap-mandatory gap-3.5 -mx-4 px-4 sm:mx-0 sm:px-0 pb-2 no-scrollbar scroll-smooth">
                    {featuredMenus.map((menu, idx) => {
                      const theme = CARD_THEMES[idx % CARD_THEMES.length];
                      const resolvedCatId = resolveMenuCategoryId(
                        menu,
                        effectiveCategories
                      );
                      const categoryName = effectiveCategories.find(
                        (c) => c.id === resolvedCatId
                      )?.name;
                      const price =
                        menu.promoPrice ||
                        menu.normalPrice ||
                        (menu as any).price ||
                        0;
                      const isOutOfStock =
                        !menu.isAvailable ||
                        (menu.portionCount !== undefined &&
                          menu.portionCount === 0);
                      const desc =
                        (menu as any).description ||
                        categoryName ||
                        'Espresso, susu segar, gula aren';

                      return (
                        <div
                          key={`hero-card-${menu.id || idx}`}
                          onClick={() => setSelectedMenu(menu)}
                          className={`snap-start shrink-0 w-[78%] max-w-[292px] h-[218px] rounded-[28px] p-4 ${theme} border border-[#EBDCCB]/60 shadow-[0_10px_28px_rgba(56,35,20,0.08)] flex items-stretch justify-between gap-2 relative overflow-hidden cursor-pointer active:scale-[0.98] transition-transform`}
                        >
                          <div className="flex flex-col justify-between min-w-0 flex-1 z-10 py-0.5">
                            <div>
                              <h3 className="font-extrabold text-[19px] text-[#231710] leading-[1.15] line-clamp-2">
                                {menu.name}
                              </h3>
                              <p className="text-[11px] text-[#6E5F52] line-clamp-2 mt-2 leading-relaxed">
                                {desc}
                              </p>
                            </div>

                            <div className="inline-flex self-start bg-[#FFFDF9]/95 text-[#231710] font-extrabold text-[13px] px-3.5 py-1.5 rounded-full shadow-[0_4px_12px_rgba(35,23,16,0.08)] tabular-nums">
                              Rp{price.toLocaleString('id-ID')}
                            </div>
                          </div>

                          <div className="w-[46%] shrink-0 self-center aspect-[4/5] rounded-2xl overflow-hidden shadow-[0_10px_20px_rgba(35,23,16,0.12)] bg-[#FFFDF9]/50">
                            <DrinkVisual
                              image={menu.image}
                              name={menu.name}
                              categoryName={categoryName}
                              theme={menu.placeholderTheme}
                              isAvailable={!isOutOfStock}
                              isBestSeller={false}
                              showIllustration={true}
                              aspect="square"
                            />
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </section>
            )}

            {/* Sticky Espresso Category Filter Chips */}
            <div className="sticky top-14 sm:top-16 z-30 py-2.5 -mx-4 px-4 sm:mx-0 sm:px-0 bg-[#FBF5EE]/85 backdrop-blur-xl mb-2">
              <CategoryNavigationTabs
                categories={effectiveCategories}
                menus={menus}
                activeCategory={activeCategory}
                onSelectCategory={(catId) => setActiveCategory(catId)}
                searchQuery={searchQuery}
                onSearchChange={setSearchQuery}
              />
            </div>

            {/* Menu List Rows (matching f_07.jpg & f_08.jpg) */}
            {showSkeleton ? (
              <MenuGridSkeleton count={5} />
            ) : (
              <div className="space-y-3 pt-1">
                {displayedMenus.map((menu, idx) => renderMenuListRow(menu, idx))}
                {displayedMenus.length === 0 && (
                  <div className="cafe-card rounded-[28px] py-14 px-6 text-center">
                    <div className="w-12 h-12 rounded-2xl bg-[#F3E5D6] text-[#C46331] flex items-center justify-center mx-auto mb-3">
                      <UtensilsCrossed className="w-6 h-6" />
                    </div>
                    <h4 className="font-bold text-[#231710] text-base">
                      Menu belum ditemukan
                    </h4>
                    <p className="text-xs text-[#7A6B5F] mt-1 mb-4">
                      Coba pilih kategori lain untuk melihat minuman yang tersedia.
                    </p>
                    <button
                      type="button"
                      onClick={() => {
                        setActiveCategory('all');
                        setSearchQuery('');
                      }}
                      className="px-5 py-2.5 rounded-full bg-[#231710] text-white text-xs font-bold cursor-pointer"
                    >
                      Lihat Semua Menu
                    </button>
                  </div>
                )}
              </div>
            )}
          </div>
        )}

        {/* === VIEW: MENU (DEDICATED LIST + SEARCH, matching f_07.jpg) === */}
        {viewMode === 'menu' && (
          <div>
            <div className="flex items-center justify-between mb-3">
              <h2 className="text-[28px] font-extrabold text-[#231710] tracking-tight">
                Menu
              </h2>
              <button
                type="button"
                onClick={() => setViewMode('cart')}
                aria-label="Buka keranjang"
                className="relative w-10 h-10 rounded-full bg-[#FFFDF9]/92 border border-[#EADACA] flex items-center justify-center text-[#231710] cursor-pointer active:scale-95"
              >
                <ShoppingBag className="w-4 h-4" />
                {cartItemCount > 0 && (
                  <span className="absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1 rounded-full bg-[#C46331] text-white text-[9px] font-bold flex items-center justify-center ring-2 ring-[#FBF5EE] tabular-nums">
                    {cartItemCount}
                  </span>
                )}
              </button>
            </div>

            <div className="sticky top-14 sm:top-16 z-30 py-2.5 -mx-4 px-4 sm:mx-0 sm:px-0 bg-[#FBF5EE]/88 backdrop-blur-xl space-y-2.5 mb-2">
              <div className="relative">
                <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-[#8B7B6E]" />
                <input
                  type="text"
                  placeholder="Cari kopi, matcha, atau camilan..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="w-full bg-[#FFFDF9]/90 border border-[#E7D8C8] rounded-full pl-11 pr-10 py-2.5 text-sm text-[#231710] placeholder:text-[#9A8A7C] focus:outline-none focus:ring-2 focus:ring-[#231710]/20"
                />
                {searchQuery && (
                  <button
                    type="button"
                    onClick={() => setSearchQuery('')}
                    aria-label="Hapus pencarian"
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-[#8B7B6E] p-1 cursor-pointer"
                  >
                    <X className="w-4 h-4" />
                  </button>
                )}
              </div>

              <CategoryNavigationTabs
                categories={effectiveCategories}
                menus={menus}
                activeCategory={activeCategory}
                onSelectCategory={(catId) => setActiveCategory(catId)}
                searchQuery={searchQuery}
                onSearchChange={setSearchQuery}
              />
            </div>

            {showSkeleton ? (
              <MenuGridSkeleton count={6} />
            ) : (
              <div className="space-y-3 pt-1">
                {displayedMenus.map((menu, idx) => renderMenuListRow(menu, idx))}
              </div>
            )}
          </div>
        )}

        {/* === VIEW: KERANJANG (SWIPE TO DISMISS, matching f_09.jpg) === */}
        {viewMode === 'cart' && (
          <div>
            <div className="flex items-end justify-between mb-4">
              <div>
                <h2 className="text-[28px] font-extrabold text-[#231710] tracking-tight">
                  Keranjang
                </h2>
                {cart.length > 0 && (
                  <p className="text-xs text-[#7A6B5F] mt-0.5">
                    Geser item ke kiri untuk menghapus
                  </p>
                )}
              </div>
              {cart.length > 0 && (
                <button
                  type="button"
                  onClick={clearCart}
                  className="text-xs font-semibold text-[#B43E29] hover:underline cursor-pointer pb-1"
                >
                  Kosongkan
                </button>
              )}
            </div>

            {cart.length === 0 ? (
              <div className="cafe-card rounded-[28px] py-16 px-6 text-center">
                <div className="w-14 h-14 rounded-full bg-[#F3E5D6] text-[#C46331] flex items-center justify-center mx-auto mb-3">
                  <ShoppingBag className="w-6 h-6" />
                </div>
                <h3 className="font-extrabold text-[#231710] text-base">
                  Keranjang masih kosong
                </h3>
                <p className="text-xs text-[#7A6B5F] mt-1 mb-5">
                  Pilih minuman favoritmu di beranda atau daftar menu.
                </p>
                <button
                  type="button"
                  onClick={() => setViewMode('home')}
                  className="px-6 py-3 rounded-full bg-[#231710] text-[#FFFDF9] text-xs font-bold cursor-pointer active:scale-95 transition-transform"
                >
                  Jelajahi Menu
                </button>
              </div>
            ) : (
              <div className="space-y-3">
                {cart.map((item) => {
                  const matchedMenu = menus.find((m) => m.id === item.menuId);
                  const subtitle = [
                    item.size?.name,
                    item.sugarLevel?.name,
                    item.iceLevel?.name,
                    ...(item.selectedToppings?.map((t) => t.name) || []),
                  ]
                    .filter(Boolean)
                    .join(', ');

                  return (
                    <div key={item.id}>
                    <SwipeableCartRow
                      onDismiss={() => {
                        removeFromCart(item.id);
                        showToast(`${item.name} dihapus`);
                      }}
                    >
                      <div className="cafe-card rounded-[24px] p-3 flex items-center gap-3.5">
                        <div className="w-16 h-16 rounded-2xl bg-[#F4ECE2] overflow-hidden shrink-0">
                          <DrinkVisual
                            image={matchedMenu?.image}
                            name={item.name}
                            theme={matchedMenu?.placeholderTheme}
                            isAvailable={true}
                            showIllustration={true}
                            aspect="square"
                          />
                        </div>

                        <div className="flex-1 min-w-0">
                          <h3 className="font-extrabold text-sm text-[#231710] truncate">
                            {item.name}
                          </h3>
                          <p className="text-[11px] text-[#7A6B5F] truncate mt-0.5">
                            {subtitle || 'Ukuran standar'}
                          </p>
                          <div className="text-[13px] font-extrabold text-[#231710] mt-1 tabular-nums">
                            Rp{((item.price || 0) * (item.quantity || 1)).toLocaleString('id-ID')}
                          </div>
                        </div>

                        <div className="flex items-center gap-1.5 shrink-0">
                          <button
                            type="button"
                            onClick={() => {
                              if (item.quantity <= 1) {
                                removeFromCart(item.id);
                              } else {
                                updateCartItem(item.id, { quantity: item.quantity - 1 });
                              }
                            }}
                            aria-label="Kurangi jumlah"
                            className="w-8 h-8 rounded-full bg-[#F3E7DA] text-[#231710] flex items-center justify-center cursor-pointer active:scale-90"
                          >
                            {item.quantity <= 1 ? (
                              <Trash2 className="w-3.5 h-3.5 text-[#B43E29]" />
                            ) : (
                              <Minus className="w-3.5 h-3.5" />
                            )}
                          </button>
                          <span className="w-5 text-center text-xs font-extrabold text-[#231710] tabular-nums">
                            {item.quantity}
                          </span>
                          <button
                            type="button"
                            onClick={() =>
                              updateCartItem(item.id, { quantity: item.quantity + 1 })
                            }
                            aria-label="Tambah jumlah"
                            className="w-8 h-8 rounded-full bg-[#231710] text-white flex items-center justify-center cursor-pointer active:scale-90"
                          >
                            <Plus className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    </SwipeableCartRow>
                    </div>
                  );
                })}

                {/* Wide Caramel 'Bayar' Pill Bar (matching f_09.jpg!) */}
                <div className="pt-4">
                  <button
                    type="button"
                    onClick={() => setShowCheckout(true)}
                    className="w-full bg-[#C46331] hover:bg-[#A94F22] text-white rounded-full py-4 px-6 flex items-center justify-between font-bold text-base shadow-[0_12px_28px_rgba(196,99,49,0.34)] transition-all active:scale-[0.98] cursor-pointer"
                  >
                    <span>Bayar</span>
                    <span className="tabular-nums font-extrabold">
                      Rp{cartTotal.toLocaleString('id-ID')}
                    </span>
                  </button>
                </div>
              </div>
            )}
          </div>
        )}

        {/* === VIEW: PESANAN (STATUS TRACKER, matching f_10.jpg) === */}
        {viewMode === 'orders' && (
          <CustomerOrdersView
            onBack={() => setViewMode('home')}
            onReorderMenu={(menu) => {
              setSelectedMenu(menu);
            }}
          />
        )}

        {/* Iconic Circular Caramel '+' FAB (matching f_08.jpg!) */}
        {(viewMode === 'home' || viewMode === 'menu') && (
          <FloatingActionButton
            icon={cartItemCount > 0 ? ShoppingBag : Plus}
            circular
            variant="caramel"
            badgeCount={cartItemCount > 0 ? cartItemCount : undefined}
            onClick={() => {
              if (cartItemCount > 0) {
                setViewMode('cart');
              } else {
                const first = menus[0];
                if (first) setSelectedMenu(first);
                else setShowQRScannerModal(true);
              }
            }}
          />
        )}

        {/* Floating Frosted-Cream Capsule Bottom Navigation */}
        <MobileBottomNav items={navItems} />

        {/* Product Detail Bottom Sheet (matching f_05.jpg!) */}
        {selectedMenu && (
          <ProductDetailModal
            menu={selectedMenu}
            categoryName={
              effectiveCategories.find(
                (c) =>
                  c.id === resolveMenuCategoryId(selectedMenu, effectiveCategories)
              )?.name
            }
            onClose={() => setSelectedMenu(null)}
            onAddToCart={(item) => {
              addToCart(item);
              setSelectedMenu(null);
            }}
          />
        )}

        {/* Checkout Bottom Sheet */}
        {showCheckout && (
          <CheckoutModal
            cart={cart}
            activeTable={activeTable}
            activeSessionId={activeSessionId}
            onClose={() => setShowCheckout(false)}
            onSubmit={handleCheckoutSubmit}
            onOpenScanner={() => setShowQRScannerModal(true)}
          />
        )}

        <TableQRScannerModal
          isOpen={showQRScannerModal}
          onClose={() => setShowQRScannerModal(false)}
          onOpenOrders={() => setViewMode('orders')}
        />

        <TableQRGeneratorModal
          isOpen={showTableQRModal}
          onClose={() => setShowTableQRModal(false)}
          initialTable={activeTable || undefined}
        />
      </div>
    </PullToRefresh>
  );
}

function ProductDetailModal({
  menu,
  categoryName,
  onClose,
  onAddToCart,
}: {
  menu: Menu;
  categoryName?: string;
  onClose: () => void;
  onAddToCart: (item: CartItem) => void;
}) {
  const basePrice =
    menu.promoPrice || menu.normalPrice || (menu as any).price || 0;
  const [selectedSize, setSelectedSize] = useState(menu.sizes?.[0] || null);
  const [selectedIce, setSelectedIce] = useState(menu.iceLevels?.[0] || null);
  const [selectedSugar, setSelectedSugar] = useState(
    menu.sugarLevels?.[0] || null
  );
  const [selectedToppings, setSelectedToppings] = useState<
    { name: string; price: number }[]
  >([]);
  const [quantity, setQuantity] = useState(1);
  const [notes, setNotes] = useState('');

  const sizePrice = Number(selectedSize?.price) || 0;
  const toppingsPrice = selectedToppings.reduce(
    (sum, t) => sum + (Number(t?.price) || 0),
    0
  );
  const unitPrice = (Number(basePrice) || 0) + sizePrice + toppingsPrice;
  const totalPrice = unitPrice * quantity;

  const toggleTopping = (topping: { name: string; price: number }) => {
    if (selectedToppings.some((t) => t.name === topping.name)) {
      setSelectedToppings(
        selectedToppings.filter((t) => t.name !== topping.name)
      );
    } else {
      setSelectedToppings([...selectedToppings, topping]);
    }
  };

  const handleAdd = () => {
    onAddToCart({
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      menuId: menu.id,
      name: menu.name,
      price: unitPrice,
      quantity,
      size: selectedSize || undefined,
      iceLevel: selectedIce || undefined,
      sugarLevel: selectedSugar || undefined,
      selectedToppings,
      notes,
    });
  };

  const isOutOfStock =
    !menu.isAvailable ||
    (menu.portionCount !== undefined && menu.portionCount === 0);

  return (
    <BottomSheet
      isOpen={true}
      onClose={onClose}
      footer={
        <div className="flex items-center gap-3">
          <div className="flex items-center gap-2 bg-[#F4ECE2] rounded-full p-1">
            <button
              type="button"
              onClick={() => setQuantity(Math.max(1, quantity - 1))}
              aria-label="Kurangi jumlah"
              className="w-9 h-9 rounded-full bg-[#FFFDF9] text-[#231710] flex items-center justify-center shadow-xs cursor-pointer active:scale-90"
            >
              <Minus className="w-4 h-4" />
            </button>
            <span className="font-extrabold text-sm w-5 text-center text-[#231710] tabular-nums">
              {quantity}
            </span>
            <button
              type="button"
              onClick={() => setQuantity(quantity + 1)}
              aria-label="Tambah jumlah"
              className="w-9 h-9 rounded-full bg-[#231710] text-white flex items-center justify-center cursor-pointer active:scale-90"
            >
              <Plus className="w-4 h-4" />
            </button>
          </div>
          <button
            type="button"
            disabled={isOutOfStock}
            onClick={handleAdd}
            className="flex-1 bg-[#C46331] hover:bg-[#A94F22] disabled:bg-[#D7C9BC] text-white font-bold px-5 py-3.5 rounded-full shadow-[0_8px_22px_rgba(196,99,49,0.3)] transition-all cursor-pointer active:scale-[0.98] text-sm tabular-nums whitespace-nowrap"
          >
            {isOutOfStock
              ? 'Habis'
              : `Tambah · Rp${(totalPrice || 0).toLocaleString('id-ID')}`}
          </button>
        </div>
      }
    >
      <div className="space-y-5">
        {/* Top Row matching f_05.jpg: title + caramel price left, rounded cup preview right */}
        <div className="flex items-center justify-between gap-4">
          <div className="min-w-0 flex-1">
            {categoryName && (
              <span className="text-[11px] font-semibold text-[#7A6B5F] block mb-1">
                {categoryName}
              </span>
            )}
            <h2 className="text-xl font-extrabold text-[#231710] leading-tight">
              {menu.name}
            </h2>
            <p className="text-[#C46331] font-extrabold text-lg mt-1 tabular-nums">
              Rp{(basePrice || 0).toLocaleString('id-ID')}
            </p>
          </div>
          <div className="w-24 h-24 rounded-3xl overflow-hidden bg-[#F4ECE2] shrink-0 shadow-[0_8px_20px_rgba(35,23,16,0.12)]">
            <DrinkVisual
              image={menu.image}
              name={menu.name}
              categoryName={categoryName}
              theme={menu.placeholderTheme}
              isAvailable={!isOutOfStock}
              isBestSeller={false}
              showIllustration={true}
              aspect="square"
            />
          </div>
        </div>

        {/* Ukuran */}
        {menu.sizes && menu.sizes.length > 0 && (
          <div className="space-y-2">
            <label className="font-bold text-xs text-[#3B2A20]">Ukuran</label>
            <div className="grid grid-cols-3 gap-2">
              {menu.sizes.map((size, idx) => (
                <button
                  key={size.name ? `size-${size.name}-${idx}` : `size-${idx}`}
                  type="button"
                  onClick={() => setSelectedSize(size)}
                  className={`py-2.5 px-3 rounded-full font-bold text-xs transition-all cursor-pointer active:scale-95 ${
                    selectedSize?.name === size.name
                      ? 'bg-[#231710] text-[#FFFDF9] shadow-xs'
                      : 'bg-[#F4ECE2] text-[#3B2A20] hover:bg-[#EBDCCA]'
                  }`}
                >
                  <div>{size.name}</div>
                  {(Number(size.price) || 0) > 0 && (
                    <div className="text-[10px] opacity-80 tabular-nums">
                      +Rp{(Number(size.price) || 0).toLocaleString('id-ID')}
                    </div>
                  )}
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Gula */}
        {menu.sugarLevels && menu.sugarLevels.length > 0 && (
          <div className="space-y-2">
            <label className="font-bold text-xs text-[#3B2A20]">Gula</label>
            <div className="grid grid-cols-3 gap-2">
              {menu.sugarLevels.map((sugar, idx) => (
                <button
                  key={sugar.name ? `sugar-${sugar.name}-${idx}` : `sugar-${idx}`}
                  type="button"
                  onClick={() => setSelectedSugar(sugar)}
                  className={`py-2.5 px-3 rounded-full font-bold text-xs transition-all cursor-pointer active:scale-95 ${
                    selectedSugar?.name === sugar.name
                      ? 'bg-[#231710] text-[#FFFDF9] shadow-xs'
                      : 'bg-[#F4ECE2] text-[#3B2A20] hover:bg-[#EBDCCA]'
                  }`}
                >
                  {sugar.name}
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Es */}
        {menu.iceLevels && menu.iceLevels.length > 0 && (
          <div className="space-y-2">
            <label className="font-bold text-xs text-[#3B2A20]">Es</label>
            <div className="grid grid-cols-3 gap-2">
              {menu.iceLevels.map((ice, idx) => (
                <button
                  key={ice.name ? `ice-${ice.name}-${idx}` : `ice-${idx}`}
                  type="button"
                  onClick={() => setSelectedIce(ice)}
                  className={`py-2.5 px-3 rounded-full font-bold text-xs transition-all cursor-pointer active:scale-95 ${
                    selectedIce?.name === ice.name
                      ? 'bg-[#231710] text-[#FFFDF9] shadow-xs'
                      : 'bg-[#F4ECE2] text-[#3B2A20] hover:bg-[#EBDCCA]'
                  }`}
                >
                  {ice.name}
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Topping */}
        {menu.toppings && menu.toppings.length > 0 && (
          <div className="space-y-2">
            <label className="font-bold text-xs text-[#3B2A20]">
              Topping Tambahan
            </label>
            <div className="grid grid-cols-2 gap-2">
              {menu.toppings.map((topping, idx) => {
                const isSelected = selectedToppings.some(
                  (t) => t.name === topping.name
                );
                return (
                  <button
                    key={topping.name ? `top-${topping.name}-${idx}` : `top-${idx}`}
                    type="button"
                    onClick={() => toggleTopping(topping)}
                    className={`py-2.5 px-3.5 rounded-2xl font-bold text-xs flex justify-between items-center transition-all cursor-pointer active:scale-95 ${
                      isSelected
                        ? 'bg-[#231710] text-[#FFFDF9]'
                        : 'bg-[#F4ECE2] text-[#3B2A20]'
                    }`}
                  >
                    <span className="truncate">{topping.name}</span>
                    <span className="text-[10px] opacity-80 tabular-nums shrink-0 ml-1">
                      +Rp{(Number(topping.price) || 0).toLocaleString('id-ID')}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* Catatan */}
        <div className="space-y-2">
          <label className="font-bold text-xs text-[#3B2A20]">Catatan</label>
          <input
            type="text"
            placeholder="Contoh: Kurangi es, lebih creamy..."
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            className="w-full bg-[#F6EFE7] border border-[#E7D8C8] rounded-2xl px-4 py-3 text-sm text-[#231710] placeholder:text-[#9A8A7C] focus:outline-none focus:ring-2 focus:ring-[#231710]/20"
          />
        </div>
      </div>
    </BottomSheet>
  );
}

function CheckoutModal({
  cart,
  onClose,
  onSubmit,
  activeTable,
  activeSessionId,
  onOpenScanner,
}: any) {
  const [name, setName] = useState('');
  const [wa, setWa] = useState('');
  const [tableNumber, setTableNumber] = useState(activeTable || '');
  const [isMember, setIsMember] = useState(false);
  const [orderType, setOrderType] = useState('Walk-in');
  const [paymentMethod, setPaymentMethod] = useState('Cash');
  const [address, setAddress] = useState('');
  const [poPickupDate, setPoPickupDate] = useState('');
  const [poPickupTime, setPoPickupTime] = useState('Pagi');

  const subtotal = cart.reduce(
    (sum: number, item: any) => sum + item.price * item.quantity,
    0
  );
  const grandTotal = subtotal;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (orderType === 'Pre-Order' && (!name || !wa || !poPickupDate)) {
      alert('Untuk Pre-Order, Nama, WhatsApp, dan Tanggal Pengambilan wajib diisi!');
      return;
    }
    onSubmit({
      name,
      wa,
      address,
      poPickupDate,
      poPickupTime,
      isMember,
      orderType,
      paymentMethod,
      subtotal,
      grandTotal,
      tableNumber: activeTable || tableNumber || undefined,
    });
  };

  return (
    <BottomSheet
      isOpen={true}
      onClose={onClose}
      title="Konfirmasi Pesanan"
      subtitle={`${cart.reduce((sum: number, item: any) => sum + (item.quantity || 1), 0)} item · Total Rp${(grandTotal || 0).toLocaleString('id-ID')}`}
      maxWidthClass="sm:max-w-md"
      footer={
        <button
          type="button"
          onClick={handleSubmit}
          className="w-full bg-[#C46331] hover:bg-[#A94F22] text-white font-bold py-4 px-6 rounded-full flex items-center justify-between transition-all shadow-[0_10px_26px_rgba(196,99,49,0.34)] cursor-pointer active:scale-[0.98]"
        >
          <span>Bayar Sekarang</span>
          <span className="tabular-nums font-extrabold">
            Rp{(grandTotal || 0).toLocaleString('id-ID')}
          </span>
        </button>
      }
    >
      <div className="space-y-5">
        {activeTable ? (
          <div className="bg-[#F4ECE2] border border-[#E6D6C5] p-3.5 rounded-2xl flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-full bg-[#231710] text-white flex items-center justify-center">
                <MapPin className="w-4 h-4" />
              </div>
              <div>
                <div className="text-xs font-extrabold text-[#231710]">
                  {activeTable} (Dine-in)
                </div>
                <div className="text-[10px] text-[#7A6B5F] font-mono">
                  #{activeSessionId}
                </div>
              </div>
            </div>
            {onOpenScanner && (
              <button
                type="button"
                onClick={onOpenScanner}
                className="px-3 py-1.5 bg-[#FFFDF9] rounded-full text-xs font-bold text-[#231710] cursor-pointer"
              >
                Ganti
              </button>
            )}
          </div>
        ) : (
          <div className="space-y-1.5">
            <div className="flex justify-between items-center">
              <label className="text-xs font-bold text-[#3B2A20]">
                Nomor Meja (Opsional)
              </label>
              {onOpenScanner && (
                <button
                  type="button"
                  onClick={onOpenScanner}
                  className="text-xs font-bold text-[#C46331] flex items-center gap-1 cursor-pointer"
                >
                  <Camera className="w-3.5 h-3.5" />
                  <span>Scan QR</span>
                </button>
              )}
            </div>
            <input
              type="text"
              placeholder="Contoh: Meja 03 (Kosongkan jika Takeaway)"
              value={tableNumber}
              onChange={(e) => setTableNumber(e.target.value)}
              className="w-full bg-[#F6EFE7] border border-[#E7D8C8] rounded-2xl px-4 py-2.5 text-xs text-[#231710] focus:outline-none focus:ring-2 focus:ring-[#231710]/20"
            />
          </div>
        )}

        <div className="space-y-2">
          <h3 className="font-bold text-[#231710] text-xs">Tipe Pesanan</h3>
          <div className="grid grid-cols-2 gap-2">
            {['Walk-in', 'Pre-Order'].map((type) => (
              <button
                key={type}
                type="button"
                onClick={() => setOrderType(type)}
                className={`py-2.5 rounded-full font-bold text-xs transition-all cursor-pointer ${
                  orderType === type
                    ? 'bg-[#231710] text-white'
                    : 'bg-[#F4ECE2] text-[#3B2A20]'
                }`}
              >
                {type}
              </button>
            ))}
          </div>
        </div>

        <div className="space-y-2.5">
          <h3 className="font-bold text-[#231710] text-xs">Data Pemesan</h3>
          <input
            type="text"
            placeholder={`Nama ${orderType === 'Pre-Order' ? '(Wajib)' : '(Opsional)'}`}
            value={name}
            onChange={(e) => setName(e.target.value)}
            className="w-full bg-[#F6EFE7] border border-[#E7D8C8] rounded-2xl px-4 py-3 text-sm text-[#231710] focus:outline-none focus:ring-2 focus:ring-[#231710]/20"
          />
          <input
            type="tel"
            placeholder={`No. WhatsApp ${orderType === 'Pre-Order' ? '(Wajib)' : '(Opsional)'}`}
            value={wa}
            onChange={(e) => setWa(e.target.value)}
            className="w-full bg-[#F6EFE7] border border-[#E7D8C8] rounded-2xl px-4 py-3 text-sm text-[#231710] focus:outline-none focus:ring-2 focus:ring-[#231710]/20"
          />
          {orderType === 'Pre-Order' && (
            <>
              <textarea
                placeholder="Alamat Pengiriman"
                value={address}
                onChange={(e) => setAddress(e.target.value)}
                rows={2}
                className="w-full bg-[#F6EFE7] border border-[#E7D8C8] rounded-2xl px-4 py-3 text-sm text-[#231710] focus:outline-none focus:ring-2 focus:ring-[#231710]/20"
              />
              <div className="grid grid-cols-2 gap-2">
                <input
                  type="date"
                  value={poPickupDate}
                  onChange={(e) => setPoPickupDate(e.target.value)}
                  className="w-full bg-[#F6EFE7] border border-[#E7D8C8] rounded-2xl px-3.5 py-2.5 text-xs text-[#231710]"
                />
                <select
                  value={poPickupTime}
                  onChange={(e) => setPoPickupTime(e.target.value)}
                  className="w-full bg-[#F6EFE7] border border-[#E7D8C8] rounded-2xl px-3.5 py-2.5 text-xs text-[#231710]"
                >
                  <option value="Pagi">Pagi</option>
                  <option value="Siang">Siang</option>
                  <option value="Sore">Sore</option>
                  <option value="Malam">Malam</option>
                </select>
              </div>
            </>
          )}

          <label className="flex items-center gap-2.5 text-xs text-[#3B2A20] cursor-pointer p-3 bg-[#F6EFE7] rounded-2xl">
            <input
              type="checkbox"
              checked={isMember}
              onChange={(e) => setIsMember(e.target.checked)}
              className="w-4 h-4 accent-[#C46331] rounded"
            />
            <span className="font-semibold">Gabung Member &amp; Kumpulkan Poin</span>
          </label>
        </div>

        <div className="space-y-2">
          <h3 className="font-bold text-[#231710] text-xs">Pembayaran</h3>
          <div className="grid grid-cols-2 gap-2">
            {['Cash', 'QRIS'].map((method) => (
              <button
                key={method}
                type="button"
                onClick={() => setPaymentMethod(method)}
                className={`py-2.5 rounded-full font-bold text-xs transition-all cursor-pointer ${
                  paymentMethod === method
                    ? 'bg-[#231710] text-white'
                    : 'bg-[#F4ECE2] text-[#3B2A20]'
                }`}
              >
                {method}
              </button>
            ))}
          </div>

          {paymentMethod === 'QRIS' && (
            <div className="mt-3 p-4 bg-[#F6EFE7] rounded-2xl flex flex-col items-center">
              <p className="text-[11px] font-bold text-[#7A6B5F] mb-2">
                Scan QRIS untuk membayar
              </p>
              <img
                src="/qris-mainstay.png"
                alt="QRIS"
                className="w-44 h-44 object-contain rounded-xl shadow-xs bg-white p-2"
              />
            </div>
          )}
        </div>
      </div>
    </BottomSheet>
  );
}
