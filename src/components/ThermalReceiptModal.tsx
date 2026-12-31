import React, { useState, useEffect } from 'react';
import { Order, StoreSettings } from '../types';
import { X, Printer, Bluetooth, Share2, FileText, CheckCircle2, AlertCircle } from 'lucide-react';

interface ThermalReceiptModalProps {
  order: Order | null;
  settings?: StoreSettings | null;
  onClose: () => void;
  defaultMode?: 'customer' | 'kitchen';
  autoPrint?: boolean;
}

export default function ThermalReceiptModal({
  order,
  settings,
  onClose,
  defaultMode = 'customer',
  autoPrint = false
}: ThermalReceiptModalProps) {
  const [printMode, setPrintMode] = useState<'customer' | 'kitchen'>(defaultMode);
  const [paperWidth, setPaperWidth] = useState<'58mm' | '80mm'>('58mm');
  const [btConnected, setBtConnected] = useState(false);
  const [btLoading, setBtLoading] = useState(false);
  const [btError, setBtError] = useState<string | null>(null);

  if (!order) return null;

  const storeName = settings?.name || 'MAINSTAY DRINK SHOP';
  const storeWa = settings?.wa || '081234567890';
  const receiptFooter = settings?.receiptFooter || 'Terima kasih atas kunjungan Anda!';
  const mapsReview = settings?.mapsReviewLink || settings?.mapsLink || 'https://maps.google.com';

  const orderDate = new Date(order.createdAt);
  const dateFormatted = orderDate.toLocaleDateString('id-ID', {
    day: '2-digit',
    month: 'short',
    year: 'numeric'
  });
  const timeFormatted = orderDate.toLocaleTimeString('id-ID', {
    hour: '2-digit',
    minute: '2-digit'
  });

  // Handle standard browser print window formatted with receipt layout
  const handlePrint = () => {
    document.body.classList.add('print-receipt-active');
    try {
      window.print();
    } catch (err) {
      console.warn('Browser print dialog invocation error:', err);
    }
    const cleanup = () => {
      document.body.classList.remove('print-receipt-active');
      window.removeEventListener('afterprint', cleanup);
    };
    window.addEventListener('afterprint', cleanup);
    setTimeout(cleanup, 2000);
  };

  // Automatically trigger print dialog if autoPrint is requested
  useEffect(() => {
    if (autoPrint && order) {
      const timer = setTimeout(() => {
        handlePrint();
      }, 250);
      return () => clearTimeout(timer);
    }
  }, [autoPrint, order]);

  // Web Bluetooth ESC/POS connect attempt
  const handleBluetoothConnect = async () => {
    setBtLoading(true);
    setBtError(null);
    try {
      if (!(navigator as any).bluetooth) {
        setBtError('Web Bluetooth API tidak didukung di browser ini. Gunakan tombol Cetak Standar.');
        setBtLoading(false);
        return;
      }
      const device = await (navigator as any).bluetooth.requestDevice({
        acceptAllDevices: true,
        optionalServices: ['000018f0-0000-1000-8000-00805f9b34fb']
      });
      if (device) {
        setBtConnected(true);
      }
    } catch (err: any) {
      if (err.name !== 'NotFoundError') {
        setBtError(err.message || 'Gagal menyambungkan printer Bluetooth');
      }
    } finally {
      setBtLoading(false);
    }
  };

  // WhatsApp formatted receipt text
  const generateWhatsAppReceipt = () => {
    let text = `*MAINSTAY DRINK SHOP*\n`;
    text += `Bukti Transaksi Resmi\n`;
    text += `--------------------------------\n`;
    text += `No. Pesanan: *${order.id}*\n`;
    text += `Waktu      : ${dateFormatted} ${timeFormatted}\n`;
    text += `Tipe       : ${order.type}\n`;
    if (order.tableNumber) text += `Meja       : *${order.tableNumber}*\n`;
    text += `Pembayaran : ${order.paymentMethod}\n`;
    if (order.customerName) text += `Pemesan    : ${order.customerName}\n`;
    if (order.tags && order.tags.length > 0) text += `Tags       : [ ${order.tags.join(' ] [ ')} ]\n`;
    text += `--------------------------------\n`;

    order.items.forEach((item) => {
      text += `*${item.quantity}x ${item.name}*\n`;
      if (item.size) text += `  • Size: ${item.size.name}\n`;
      if (item.iceLevel) text += `  • Es: ${item.iceLevel.name}\n`;
      if (item.sugarLevel) text += `  • Gula: ${item.sugarLevel.name}\n`;
      if (item.selectedToppings && item.selectedToppings.length > 0) {
        text += `  • Topping: ${item.selectedToppings.map(t => t.name).join(', ')}\n`;
      }
      if (item.notes) text += `  • Catatan: "${item.notes}"\n`;
      text += `  Rp {((item.price || 0) * (item.quantity || 1)).toLocaleString('id-ID')}\n`;
    });

    text += `--------------------------------\n`;
    text += `Subtotal   : Rp ${(order.subtotal || order.grandTotal || 0).toLocaleString('id-ID')}\n`;
    if (order.discount && order.discount > 0) text += `Diskon     : -Rp ${(order.discount || 0).toLocaleString('id-ID')}\n`;
    if (order.tax && order.tax > 0) text += `PB1 (Tax)  : Rp ${(order.tax || 0).toLocaleString('id-ID')}\n`;
    text += `*TOTAL      : Rp ${(order.grandTotal || 0).toLocaleString('id-ID')}*\n`;
    if (order.cashTendered) {
      text += `Tunai      : Rp ${(order.cashTendered || 0).toLocaleString('id-ID')}\n`;
      text += `Kembali    : Rp ${(order.change || 0).toLocaleString('id-ID')}\n`;
    }
    text += `--------------------------------\n`;
    text += `${receiptFooter}\n`;
    text += `Beri review kami di: ${mapsReview}\n`;

    return encodeURIComponent(text);
  };

  const handleShareWhatsApp = () => {
    const phone = order.customerWA ? order.customerWA.replace(/\D/g, '') : '';
    const formattedPhone = phone.startsWith('0') ? '62' + phone.slice(1) : phone;
    const url = `https://api.whatsapp.com/send?phone=${formattedPhone}&text=${generateWhatsAppReceipt()}`;
    window.open(url, '_blank');
  };

  return (
    <div className="fixed inset-0 bg-black/60 z-50 flex items-center justify-center p-3 sm:p-4 backdrop-blur-xs print:static print:inset-auto print:bg-transparent print:p-0 print:block">
      <div className="bg-white rounded-3xl max-w-lg w-full max-h-[92vh] overflow-hidden flex flex-col shadow-2xl border border-gray-100 animate-in fade-in zoom-in-95 print:shadow-none print:border-none print:max-w-none print:w-auto print:bg-transparent print:max-h-none print:overflow-visible">
        
        {/* Modal Header */}
        <div className="p-4 sm:p-5 border-b border-gray-100 flex items-center justify-between bg-amber-50/50 no-print">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-amber-500 text-white flex items-center justify-center shadow-xs">
              <Printer className="w-5 h-5" />
            </div>
            <div>
              <h2 className="font-bold text-gray-900 text-base">Cetak Bukti & Struk</h2>
              <p className="text-xs text-gray-500">Order #{order.id}</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-2 hover:bg-amber-100/60 rounded-full text-gray-500 hover:text-gray-900 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Modal Controls Bar */}
        <div className="px-4 py-3 bg-gray-50 border-b border-gray-100 flex flex-wrap items-center justify-between gap-2 no-print">
          {/* Mode Switcher */}
          <div className="flex bg-white rounded-xl p-1 border border-gray-200 text-xs font-bold">
            <button
              onClick={() => setPrintMode('customer')}
              className={`px-3 py-1.5 rounded-lg transition-all ${
                printMode === 'customer'
                  ? 'bg-amber-500 text-white shadow-xs'
                  : 'text-gray-600 hover:text-gray-900'
              }`}
            >
              Struk Pelanggan
            </button>
            <button
              onClick={() => setPrintMode('kitchen')}
              className={`px-3 py-1.5 rounded-lg transition-all ${
                printMode === 'kitchen'
                  ? 'bg-amber-500 text-white shadow-xs'
                  : 'text-gray-600 hover:text-gray-900'
              }`}
            >
              Tiket Dapur (Tanpa Harga)
            </button>
          </div>

          {/* Paper Width */}
          <div className="flex bg-white rounded-xl p-1 border border-gray-200 text-xs font-semibold">
            <button
              onClick={() => setPaperWidth('58mm')}
              className={`px-2.5 py-1 rounded-lg transition-all ${
                paperWidth === '58mm' ? 'bg-gray-800 text-white' : 'text-gray-500 hover:text-gray-900'
              }`}
            >
              58mm
            </button>
            <button
              onClick={() => setPaperWidth('80mm')}
              className={`px-2.5 py-1 rounded-lg transition-all ${
                paperWidth === '80mm' ? 'bg-gray-800 text-white' : 'text-gray-500 hover:text-gray-900'
              }`}
            >
              80mm
            </button>
          </div>
        </div>

        {/* Receipt Preview Area */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-6 bg-gray-100 flex justify-center">
          <div
            id="printable-receipt"
            className={`bg-white p-5 rounded-2xl shadow-md border border-dashed border-gray-300 font-mono text-xs leading-relaxed text-gray-800 transition-all ${
              paperWidth === '58mm' ? 'w-72 max-w-full' : 'w-96 max-w-full'
            }`}
          >
            {printMode === 'customer' ? (
              /* CUSTOMER RECEIPT */
              <div className="space-y-3">
                <div className="text-center pb-2 border-b border-dashed border-gray-300">
                  <h3 className="font-bold text-sm text-gray-900 uppercase tracking-tight">{storeName}</h3>
                  <p className="text-[11px] text-gray-500">Katalog Minuman Segar & Kopi</p>
                  <p className="text-[11px] text-gray-500">WA: {storeWa}</p>
                </div>

                <div className="text-[11px] space-y-0.5 border-b border-dashed border-gray-300 pb-2">
                  <div className="flex justify-between">
                    <span>No. Order:</span>
                    <span className="font-bold text-gray-900">{order.id}</span>
                  </div>
                  <div className="flex justify-between">
                    <span>Waktu:</span>
                    <span>{dateFormatted} {timeFormatted}</span>
                  </div>
                  <div className="flex justify-between">
                    <span>Kasir:</span>
                    <span>{order.staffName || 'Staff POS'}</span>
                  </div>
                  <div className="flex justify-between">
                    <span>Tipe:</span>
                    <span className="font-semibold text-amber-700">{order.type}</span>
                  </div>
                  {order.tableNumber && (
                    <div className="flex justify-between font-bold">
                      <span>Meja:</span>
                      <span className="text-purple-900 bg-purple-100 px-1.5 py-0.5 rounded text-[10px]">
                        📍 {order.tableNumber}
                      </span>
                    </div>
                  )}
                  {order.customerName && (
                    <div className="flex justify-between">
                      <span>Pelanggan:</span>
                      <span className="font-semibold">{order.customerName}</span>
                    </div>
                  )}
                  {order.customerWA && (
                    <div className="flex justify-between">
                      <span>WhatsApp:</span>
                      <span>{order.customerWA}</span>
                    </div>
                  )}
                  {order.tags && order.tags.length > 0 && (
                    <div className="flex justify-between items-center pt-0.5 font-bold">
                      <span>TAG:</span>
                      <span>{order.tags.join(', ')}</span>
                    </div>
                  )}
                </div>

                {/* Items List with Prices */}
                <div className="space-y-2.5 border-b border-dashed border-gray-300 pb-3">
                  {order.items.map((item, idx) => (
                    <div key={idx} className="space-y-0.5">
                      <div className="flex justify-between font-bold text-gray-900">
                        <span>{item.quantity}x {item.name}</span>
                        <span>Rp {((item.price || 0) * (item.quantity || 1)).toLocaleString('id-ID')}</span>
                      </div>
                      <div className="text-[10px] text-gray-500 pl-3">
                        {item.size && <div>Size: {item.size.name}</div>}
                        {item.iceLevel && <div>Es: {item.iceLevel.name}</div>}
                        {item.sugarLevel && <div>Gula: {item.sugarLevel.name}</div>}
                        {item.selectedToppings && item.selectedToppings.length > 0 && (
                          <div>Topping: {item.selectedToppings.map(t => t.name).join(', ')}</div>
                        )}
                        {item.notes && <div className="italic font-sans text-amber-700">"{item.notes}"</div>}
                      </div>
                    </div>
                  ))}
                </div>

                {/* Totals */}
                <div className="space-y-1 text-[11px] border-b border-dashed border-gray-300 pb-2">
                  <div className="flex justify-between">
                    <span>Subtotal</span>
                    <span>Rp {(order.subtotal || order.grandTotal || 0).toLocaleString('id-ID')}</span>
                  </div>
                  {order.discount != null && order.discount > 0 && (
                    <div className="flex justify-between text-rose-600">
                      <span>Diskon {order.voucherCode ? `(${order.voucherCode})` : ''}</span>
                      <span>-Rp {(order.discount || 0).toLocaleString('id-ID')}</span>
                    </div>
                  )}
                  {order.tax != null && order.tax > 0 && (
                    <div className="flex justify-between">
                      <span>PB1 (Resto Tax)</span>
                      <span>Rp {(order.tax || 0).toLocaleString('id-ID')}</span>
                    </div>
                  )}
                  <div className="flex justify-between font-bold text-sm text-gray-900 pt-1">
                    <span>TOTAL</span>
                    <span>Rp {(order.grandTotal || 0).toLocaleString('id-ID')}</span>
                  </div>
                  <div className="flex justify-between pt-1">
                    <span>Metode Bayar</span>
                    <span className="font-semibold">{order.paymentMethod}</span>
                  </div>
                  {order.cashTendered != null && order.cashTendered > 0 && (
                    <>
                      <div className="flex justify-between">
                        <span>Tunai Diterima</span>
                        <span>Rp {(order.cashTendered || 0).toLocaleString('id-ID')}</span>
                      </div>
                      <div className="flex justify-between font-bold text-amber-700">
                        <span>Kembalian</span>
                        <span>Rp {(order.change || 0).toLocaleString('id-ID')}</span>
                      </div>
                    </>
                  )}
                </div>

                {/* Footer */}
                <div className="text-center text-[10px] text-gray-500 pt-1 space-y-1">
                  <p className="font-medium">{receiptFooter}</p>
                  <p className="text-[9px]">Ulasan & Review: {mapsReview}</p>
                  <p className="text-[9px]">Simpan struk ini sebagai bukti pembayaran sah.</p>
                </div>
              </div>
            ) : (
              /* KITCHEN TICKET (TIKET DAPUR - STRICTLY NO PRICES) */
              <div className="space-y-3">
                <div className="text-center pb-2 border-b-2 border-dashed border-gray-400">
                  <span className="bg-gray-900 text-white text-xs px-2 py-0.5 rounded font-bold uppercase tracking-wider">
                    TIKET DAPUR / BAR
                  </span>
                  <div className="text-xl font-black text-gray-900 mt-2">{order.id}</div>
                  <div className="text-[11px] text-gray-600 font-bold mt-0.5">
                    Tipe: {order.type} • {timeFormatted}
                  </div>
                  {order.tableNumber && (
                    <div className="my-1.5">
                      <span className="text-sm font-black bg-gray-900 text-white px-3 py-1 rounded">
                        MEJA: {order.tableNumber}
                      </span>
                    </div>
                  )}
                  {order.customerName && (
                    <div className="text-xs font-bold text-amber-700">
                      Pemesan: {order.customerName}
                    </div>
                  )}
                  {order.type === 'Pre-Order' && (
                    <div className="bg-amber-100 text-amber-800 text-[10px] p-1 rounded font-bold mt-1">
                      PO: {order.poPickupDate} ({order.poPickupTime})
                    </div>
                  )}
                </div>

                {/* Items strictly without prices */}
                <div className="space-y-3 border-b-2 border-dashed border-gray-400 pb-3">
                  {order.items.map((item, idx) => (
                    <div key={idx} className="bg-gray-50 p-2.5 rounded-lg border border-gray-200">
                      <div className="text-base font-black text-gray-900">
                        [{item.quantity}x] {item.name}
                      </div>
                      <div className="text-xs text-gray-700 font-medium space-y-0.5 mt-1">
                        {item.size && <div>• Ukuran: <span className="font-bold">{item.size.name}</span></div>}
                        {item.iceLevel && <div>• Es: <span className="font-bold">{item.iceLevel.name}</span></div>}
                        {item.sugarLevel && <div>• Gula: <span className="font-bold">{item.sugarLevel.name}</span></div>}
                        {item.selectedToppings && item.selectedToppings.length > 0 && (
                          <div>• Topping: <span className="font-bold">{item.selectedToppings.map(t => t.name).join(', ')}</span></div>
                        )}
                        {item.notes && (
                          <div className="mt-1 bg-amber-50 text-amber-900 p-1.5 rounded font-bold text-xs border border-amber-200">
                            Catatan: {item.notes}
                          </div>
                        )}
                      </div>
                    </div>
                  ))}
                </div>

                <div className="text-center text-[11px] font-bold text-gray-500">
                  Total {order.items.reduce((s, i) => s + i.quantity, 0)} Porsi Minuman
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Footer Actions */}
        <div className="p-4 bg-white border-t border-gray-100 flex flex-wrap items-center justify-between gap-2.5">
          <div className="flex items-center gap-2">
            <button
              onClick={handleBluetoothConnect}
              disabled={btLoading}
              className={`flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold border transition-colors cursor-pointer ${
                btConnected
                  ? 'bg-emerald-50 text-emerald-700 border-emerald-300'
                  : 'bg-blue-50 text-blue-700 border-blue-200 hover:bg-blue-100'
              }`}
            >
              <Bluetooth className="w-4 h-4" />
              <span>{btConnected ? 'Bluetooth Tersambung' : btLoading ? 'Mencari...' : 'Hubungkan BT'}</span>
            </button>

            <button
              onClick={handleShareWhatsApp}
              className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold bg-emerald-600 hover:bg-emerald-700 text-white transition-colors cursor-pointer shadow-xs"
            >
              <Share2 className="w-4 h-4" />
              <span>Kirim Struk WA</span>
            </button>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={handlePrint}
              className="flex items-center gap-1.5 px-5 py-2.5 rounded-xl text-xs font-bold bg-amber-500 hover:bg-amber-600 text-white transition-colors cursor-pointer shadow-md shadow-amber-500/20"
            >
              <Printer className="w-4 h-4" />
              <span>Cetak Sekarang</span>
            </button>
          </div>
        </div>

        {btError && (
          <div className="px-4 py-2 bg-amber-50 text-amber-800 text-xs border-t border-amber-200 flex items-center gap-1.5">
            <AlertCircle className="w-4 h-4 shrink-0 text-amber-600" />
            <span>{btError}</span>
          </div>
        )}
      </div>
    </div>
  );
}
