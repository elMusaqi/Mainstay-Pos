import React, { useState, useEffect } from 'react';
import { useDataStore } from '../dataStore';
import { useStore } from '../store';
import { Menu, Order } from '../types';
import { Search, MessageCircle, Plus, Camera, MapPin } from 'lucide-react';
import TableQRScannerModal from '../components/customer/TableQRScannerModal';
import { OrderListSkeleton } from '../components/mobile/SkeletonCards';
import { DrinkVisual } from '../components/DrinkPlaceholder';

export default function CustomerOrdersView({
  onBack,
  onReorderMenu,
}: {
  onBack: () => void;
  onReorderMenu?: (menu: Menu) => void;
}) {
  const { orders, menus } = useDataStore();
  const { customerPhone, activeTable } = useStore();
  const [phoneQuery, setPhoneQuery] = useState(customerPhone || '');
  const [filterByTable, setFilterByTable] = useState(Boolean(activeTable));
  const [searched, setSearched] = useState(Boolean(customerPhone));
  const [showScanner, setShowScanner] = useState(false);

  useEffect(() => {
    if (customerPhone) {
      setPhoneQuery(customerPhone);
      setSearched(true);
    }
  }, [customerPhone]);

  const customerOrders = orders
    .filter((o) => {
      if (filterByTable && activeTable) {
        return o.tableNumber === activeTable;
      }
      if (searched && phoneQuery) {
        return o.customerWA && o.customerWA.includes(phoneQuery);
      }
      return true;
    })
    .slice(-10)
    .reverse();

  const activeOrder = customerOrders.find((o) => o.status !== 'Void') || null;
  const pastOrders = activeOrder
    ? customerOrders.filter((o) => o.id !== activeOrder.id)
    : [];

  const getProgressInfo = (status: Order['status']) => {
    switch (status) {
      case 'Pending':
        return {
          step: 1,
          headline: 'Pesanan diterima',
          sub: 'Menunggu konfirmasi barista',
        };
      case 'Cooking':
        return {
          step: 2,
          headline: 'Lagi diracik',
          sub: 'Barista mulai menuang',
        };
      case 'Ready':
        return {
          step: 3,
          headline: 'Siap diambil',
          sub: 'Ambil di konter atau diantar ke meja',
        };
      case 'Completed':
        return {
          step: 3,
          headline: 'Pesanan selesai',
          sub: 'Selamat menikmati minumanmu',
        };
      default:
        return {
          step: 0,
          headline: 'Dibatalkan',
          sub: 'Pesanan ini telah dibatalkan',
        };
    }
  };

  const handleShareWhatsApp = (order: Order) => {
    const itemsText = order.items
      .map(
        (i) =>
          `- ${i.quantity}x ${i.name} ${i.size?.name ? `(${i.size.name})` : ''} @ Rp${(i.price || 0).toLocaleString('id-ID')}`
      )
      .join('\n');
    const info = getProgressInfo(order.status);
    const message = `Halo Mainstay Drink,\n\nDetail pesanan saya:\n*No. Order:* ${order.id}\n*Status:* ${info.headline}\n*Metode:* ${order.paymentMethod}\n\n${itemsText}\n\n*Total:* Rp${(order.grandTotal || 0).toLocaleString('id-ID')}`;
    window.open(`https://wa.me/?text=${encodeURIComponent(message)}`, '_blank');
  };

  const reorderMenu = menus.find(
    (m) =>
      activeOrder?.items?.[0]?.menuId && m.id === activeOrder.items[0].menuId
  ) || menus[0];

  const heroInfo = activeOrder ? getProgressInfo(activeOrder.status) : null;
  const heroFirstItem = activeOrder?.items?.[0];
  const heroMenu = heroFirstItem
    ? menus.find((m) => m.id === heroFirstItem.menuId)
    : undefined;

  return (
    <div className="space-y-5">
      <div className="flex items-end justify-between gap-3">
        <div>
          <h2 className="text-[28px] font-extrabold text-[#231710] tracking-tight">
            Pesanan
          </h2>
          {activeTable && (
            <div className="inline-flex items-center gap-1.5 text-[11px] font-bold text-[#7A6B5F] mt-0.5">
              <MapPin className="w-3 h-3 text-[#C46331]" />
              <span>{activeTable}</span>
            </div>
          )}
        </div>
        <button
          type="button"
          onClick={() => setShowScanner(true)}
          className="px-3.5 py-2 rounded-full bg-[#FFFDF9]/90 border border-[#E7D8C8] text-[#231710] text-xs font-bold flex items-center gap-1.5 cursor-pointer active:scale-95"
        >
          <Camera className="w-3.5 h-3.5 text-[#C46331]" />
          <span>{activeTable ? 'Ganti Meja' : 'Scan Meja'}</span>
        </button>
      </div>

      {/* Active Order Hero Card (matching f_10.jpg 'Lagi diracik' card!) */}
      {activeOrder && heroInfo ? (
        <div className="bg-gradient-to-br from-[#F4E6D8] via-[#FAF2E8] to-[#F7EFE5] rounded-[30px] p-5 border border-[#EBDCCB]/80 shadow-[0_10px_28px_rgba(56,35,20,0.08)]">
          <div className="flex items-center justify-between gap-4">
            <div className="min-w-0 flex-1">
              <h3 className="text-[26px] font-extrabold text-[#231710] leading-[1.08] tracking-tight">
                {heroInfo.headline}
              </h3>
              <p className="text-xs text-[#6E5F52] mt-1.5 leading-relaxed">
                {heroInfo.sub}
              </p>
              <div className="mt-2.5 text-[11px] font-semibold text-[#7A6B5F] font-mono">
                {activeOrder.id}
                {activeOrder.tableNumber ? ` · ${activeOrder.tableNumber}` : ''}
              </div>
            </div>
            <div className="w-24 h-24 rounded-2xl overflow-hidden bg-[#FFFDF9]/60 shadow-[0_8px_18px_rgba(35,23,16,0.12)] shrink-0">
              <DrinkVisual
                image={heroMenu?.image}
                name={heroFirstItem?.name || 'Minuman'}
                theme={heroMenu?.placeholderTheme}
                isAvailable={true}
                showIllustration={true}
                aspect="square"
              />
            </div>
          </div>

          {/* 3-Step Espresso Progress Bar */}
          <div className="mt-5">
            <div className="grid grid-cols-3 gap-1.5 mb-2">
              {[1, 2, 3].map((step) => (
                <div
                  key={`prog-${step}`}
                  className={`h-1.5 rounded-full transition-colors ${
                    heroInfo.step >= step ? 'bg-[#231710]' : 'bg-[#D8C6B4]/70'
                  }`}
                />
              ))}
            </div>
            <div className="grid grid-cols-3 text-[11px]">
              <span
                className={
                  heroInfo.step >= 1
                    ? 'font-bold text-[#231710]'
                    : 'text-[#8B7B6E]'
                }
              >
                Diterima
              </span>
              <span
                className={`text-center ${
                  heroInfo.step >= 2
                    ? 'font-bold text-[#231710]'
                    : 'text-[#8B7B6E]'
                }`}
              >
                Diracik
              </span>
              <span
                className={`text-right ${
                  heroInfo.step >= 3
                    ? 'font-bold text-[#231710]'
                    : 'text-[#8B7B6E]'
                }`}
              >
                Siap
              </span>
            </div>
          </div>

          <div className="mt-4 pt-3.5 border-t border-[#E6D5C4]/80 flex items-center justify-between gap-3">
            <div className="text-xs font-extrabold text-[#231710] tabular-nums">
              {activeOrder.items.length} item · Rp
              {(activeOrder.grandTotal || 0).toLocaleString('id-ID')}
            </div>
            <button
              type="button"
              onClick={() => handleShareWhatsApp(activeOrder)}
              className="px-3.5 py-1.5 rounded-full bg-[#231710] text-[#FFFDF9] text-[11px] font-bold flex items-center gap-1.5 cursor-pointer active:scale-95"
            >
              <MessageCircle className="w-3.5 h-3.5" />
              <span>WhatsApp</span>
            </button>
          </div>
        </div>
      ) : (
        <div className="cafe-card rounded-[28px] py-12 px-6 text-center">
          <p className="font-extrabold text-[#231710] text-base">
            Belum ada pesanan aktif
          </p>
          <p className="text-xs text-[#7A6B5F] mt-1 mb-4">
            Tarik layar ke bawah untuk menyegarkan status terbaru.
          </p>
          <button
            type="button"
            onClick={onBack}
            className="px-6 py-2.5 rounded-full bg-[#231710] text-white text-xs font-bold cursor-pointer"
          >
            Pesan Sekarang
          </button>
        </div>
      )}

      {/* 'Pesan lagi' Quick Reorder Section (matching f_10.jpg!) */}
      {reorderMenu && (
        <section className="space-y-2.5">
          <h3 className="text-sm font-extrabold text-[#231710]">Pesan lagi</h3>
          <div
            onClick={() => onReorderMenu?.(reorderMenu)}
            className="cafe-card rounded-[24px] p-3 flex items-center gap-3.5 cursor-pointer active:scale-[0.99] transition-transform"
          >
            <div className="w-16 h-16 rounded-2xl bg-[#F4ECE2] overflow-hidden shrink-0">
              <DrinkVisual
                image={reorderMenu.image}
                name={reorderMenu.name}
                theme={reorderMenu.placeholderTheme}
                isAvailable={reorderMenu.isAvailable}
                showIllustration={true}
                aspect="square"
              />
            </div>
            <div className="flex-1 min-w-0">
              <h4 className="font-extrabold text-sm text-[#231710] truncate">
                {reorderMenu.name}
              </h4>
              <p className="text-[11px] text-[#7A6B5F] truncate mt-0.5">
                {(reorderMenu as any).description || 'Pesan ulang favoritmu'}
              </p>
              <div className="text-xs font-extrabold text-[#231710] mt-1 tabular-nums">
                Rp
                {(
                  reorderMenu.promoPrice ||
                  reorderMenu.normalPrice ||
                  0
                ).toLocaleString('id-ID')}
              </div>
            </div>
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onReorderMenu?.(reorderMenu);
              }}
              aria-label={`Pesan lagi ${reorderMenu.name}`}
              className="w-10 h-10 rounded-full bg-[#231710] text-white flex items-center justify-center shrink-0 cursor-pointer active:scale-90"
            >
              <Plus className="w-5 h-5 stroke-[2.5]" />
            </button>
          </div>
        </section>
      )}

      {/* Search by WhatsApp */}
      <div className="cafe-card rounded-[24px] p-4 space-y-2.5">
        <label className="text-xs font-bold text-[#3B2A20] block">
          Cari riwayat dengan No. WhatsApp
        </label>
        <div className="flex gap-2">
          <div className="relative flex-1">
            <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-[#8B7B6E]" />
            <input
              type="tel"
              placeholder="08xxxxxxxxxx"
              value={phoneQuery}
              onChange={(e) => setPhoneQuery(e.target.value)}
              className="w-full bg-[#F6EFE7] border border-[#E7D8C8] rounded-full pl-10 pr-4 py-2.5 text-xs text-[#231710] focus:outline-none focus:ring-2 focus:ring-[#231710]/20"
            />
          </div>
          <button
            type="button"
            onClick={() => {
              setSearched(true);
              setFilterByTable(false);
            }}
            className="px-5 py-2.5 rounded-full bg-[#231710] text-[#FFFDF9] text-xs font-bold cursor-pointer active:scale-95"
          >
            Cari
          </button>
        </div>
      </div>

      {/* Past Orders */}
      {pastOrders.length > 0 && (
        <section className="space-y-2.5">
          <h3 className="text-sm font-extrabold text-[#231710]">
            Riwayat sebelumnya
          </h3>
          {pastOrders.map((order, idx) => {
            const info = getProgressInfo(order.status);
            return (
              <div
                key={order.id || `past-${idx}`}
                className="cafe-card rounded-[22px] p-4 flex items-center justify-between gap-3"
              >
                <div className="min-w-0">
                  <div className="font-bold text-xs text-[#231710] truncate">
                    {order.id} · {info.headline}
                  </div>
                  <div className="text-[11px] text-[#7A6B5F] mt-0.5 truncate">
                    {order.items.map((i) => `${i.quantity}x ${i.name}`).join(', ')}
                  </div>
                </div>
                <div className="text-right shrink-0">
                  <div className="text-xs font-extrabold text-[#231710] tabular-nums">
                    Rp{(order.grandTotal || 0).toLocaleString('id-ID')}
                  </div>
                </div>
              </div>
            );
          })}
        </section>
      )}

      {!orders && <OrderListSkeleton count={2} />}

      <TableQRScannerModal
        isOpen={showScanner}
        onClose={() => setShowScanner(false)}
        onOpenOrders={() => setFilterByTable(true)}
      />
    </div>
  );
}
