import { Order } from '../types';

export interface ExportOrderHistoryCsvOptions {
  orders: Order[];
  filterLabel?: string;
  searchQuery?: string;
  storeName?: string;
  filenamePrefix?: string;
}

/**
 * Escapes a cell value for standard CSV compatibility (RFC 4180)
 */
function escapeCsv(value: string | number | null | undefined): string {
  if (value === null || value === undefined) return '""';
  const str = String(value).trim();
  if (str.includes('"') || str.includes(',') || str.includes('\n') || str.includes('\r') || str.includes(';')) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return `"${str}"`;
}

/**
 * Formats order history data into an accounting-ready CSV format
 */
export function generateOrderHistoryCsv(options: ExportOrderHistoryCsvOptions): string {
  const {
    orders,
    filterLabel = 'Semua Periode',
    searchQuery = '',
    storeName = 'Mainstay Drink POS'
  } = options;

  const now = new Date();
  const exportTimestamp = now.toLocaleString('id-ID', {
    dateStyle: 'full',
    timeStyle: 'medium'
  });

  // Calculate accounting totals
  const totalCount = orders.length;
  const totalSubtotal = orders.reduce((sum, o) => sum + (o.subtotal || o.grandTotal || 0), 0);
  const totalDiscount = orders.reduce((sum, o) => sum + (o.discount || 0), 0);
  const totalTax = orders.reduce((sum, o) => sum + (o.tax || 0), 0);
  const totalGrandTotal = orders.reduce((sum, o) => sum + (o.grandTotal || 0), 0);
  const totalCups = orders.reduce(
    (sum, o) => sum + (o.items ? o.items.reduce((iSum, it) => iSum + (it.quantity || 1), 0) : 0),
    0
  );

  const cashSales = orders
    .filter((o) => o.paymentMethod === 'Cash')
    .reduce((sum, o) => sum + (o.grandTotal || 0), 0);

  const qrisSales = orders
    .filter((o) => o.paymentMethod === 'QRIS')
    .reduce((sum, o) => sum + (o.grandTotal || 0), 0);

  const otherSales = totalGrandTotal - cashSales - qrisSales;

  const lines: string[] = [];

  // 1. Accounting Metadata Header Block
  lines.push(`${escapeCsv('LAPORAN RIWAYAT PESANAN UNTUK AKUNTANSI & PEMBUKUAN (ORDER HISTORY)')}`);
  lines.push(`${escapeCsv('Nama Usaha / Toko')},${escapeCsv(storeName)}`);
  lines.push(`${escapeCsv('Waktu Ekspor')},${escapeCsv(exportTimestamp)}`);
  lines.push(`${escapeCsv('Filter Periode Tanggal')},${escapeCsv(filterLabel)}`);
  if (searchQuery) {
    lines.push(`${escapeCsv('Kata Kunci Pencarian')},${escapeCsv(searchQuery)}`);
  }
  lines.push(''); // blank separator

  // 2. Financial Summary Block for Accounting
  lines.push(`${escapeCsv('RINGKASAN AKUNTANSI (FINANCIAL SUMMARY)')}`);
  lines.push(`${escapeCsv('Total Transaksi Ditampilkan')},${totalCount}`);
  lines.push(`${escapeCsv('Total Unit / Cup Terjual')},${totalCups}`);
  lines.push(`${escapeCsv('Total Subtotal (Kotor) (Rp)')},${totalSubtotal}`);
  lines.push(`${escapeCsv('Total Diskon / Potongan (Rp)')},${totalDiscount}`);
  lines.push(`${escapeCsv('Total Pajak PPN (Rp)')},${totalTax}`);
  lines.push(`${escapeCsv('Total Pendapatan Bersih / Grand Total (Rp)')},${totalGrandTotal}`);
  lines.push(`${escapeCsv('Pembayaran Tunai (Cash) (Rp)')},${cashSales}`);
  lines.push(`${escapeCsv('Pembayaran QRIS Digital (Rp)')},${qrisSales}`);
  lines.push(`${escapeCsv('Pembayaran Saluran Lain / Ojol (Rp)')},${otherSales}`);
  lines.push(''); // blank separator

  // 3. Transaction Table Column Headers
  const headers = [
    'No.',
    'ID Transaksi',
    'Tanggal Transaksi',
    'Jam',
    'Nama Pelanggan',
    'No. Meja',
    'Tipe Saluran',
    'Status Pesanan',
    'Metode Pembayaran',
    'Status Pembayaran',
    'Rincian Menu & Item Yang Dibeli',
    'Total Qty (Cup)',
    'Subtotal (Rp)',
    'Diskon (Rp)',
    'Pajak (Rp)',
    'Total Biaya / Grand Total (Rp)',
    'Uang Diterima (Rp)',
    'Kembalian (Rp)',
    'Catatan Pesanan'
  ];
  lines.push(headers.map(escapeCsv).join(','));

  // 4. Data Rows
  orders.forEach((order, index) => {
    let orderDateStr = '';
    let orderTimeStr = '';

    if (order.createdAt) {
      const dateObj = new Date(order.createdAt);
      if (!isNaN(dateObj.getTime())) {
        const y = dateObj.getFullYear();
        const m = String(dateObj.getMonth() + 1).padStart(2, '0');
        const d = String(dateObj.getDate()).padStart(2, '0');
        orderDateStr = `${y}-${m}-${d}`;
        orderTimeStr = dateObj.toLocaleTimeString('id-ID', {
          hour: '2-digit',
          minute: '2-digit',
          second: '2-digit',
          hour12: false
        });
      }
    }

    // Format itemized breakdown
    const itemsDescription = (order.items || [])
      .map((item) => {
        const qty = item.quantity || 1;
        const price = item.price || 0;
        const note = item.notes ? ` [${item.notes}]` : '';
        return `${item.name} (${qty}x @Rp ${price.toLocaleString('id-ID')})${note}`;
      })
      .join('; ');

    const orderCupCount = (order.items || []).reduce((acc, it) => acc + (it.quantity || 1), 0);

    const paymentStatusLabel =
      order.status === 'Completed' ? 'Paid / Lunas' : order.status === 'Void' ? 'Batal / Void' : 'Pending';

    const orderNotes =
      order.voidReason ||
      (order.voucherCode ? `Voucher: ${order.voucherCode}` : '') ||
      '-';

    const row = [
      index + 1,
      order.id || `ORD-${index + 1}`,
      orderDateStr || '-',
      orderTimeStr || '-',
      order.customerName || 'Pelanggan Umum',
      order.tableNumber || '-',
      order.type || 'Walk-in',
      order.status || 'Completed',
      order.paymentMethod || 'Cash',
      paymentStatusLabel,
      itemsDescription || '-',
      orderCupCount,
      order.subtotal || order.grandTotal || 0,
      order.discount || 0,
      order.tax || 0,
      order.grandTotal || 0,
      order.cashTendered !== undefined ? order.cashTendered : '-',
      order.change !== undefined ? order.change : '-',
      orderNotes
    ];

    lines.push(row.map(escapeCsv).join(','));
  });

  // 5. Total Summary Row
  if (orders.length > 0) {
    const summaryRow = [
      'TOTAL',
      '',
      '',
      '',
      '',
      '',
      '',
      '',
      '',
      '',
      `${orders.length} Transaksi Terhitung`,
      totalCups,
      totalSubtotal,
      totalDiscount,
      totalTax,
      totalGrandTotal,
      '',
      '',
      ''
    ];
    lines.push(summaryRow.map(escapeCsv).join(','));
  }

  return lines.join('\r\n');
}

/**
 * Triggers browser download of the accounting CSV file with UTF-8 BOM
 */
export function downloadOrderHistoryCsv(options: ExportOrderHistoryCsvOptions): boolean {
  try {
    const csvContent = generateOrderHistoryCsv(options);
    // Prepend UTF-8 Byte Order Mark (BOM) for seamless opening in Microsoft Excel
    const blob = new Blob(['\uFEFF' + csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);

    const now = new Date();
    const dateStr = now.toISOString().slice(0, 10).replace(/-/g, '');
    const timeStr = `${String(now.getHours()).padStart(2, '0')}${String(now.getMinutes()).padStart(2, '0')}`;
    const prefix = options.filenamePrefix || 'Laporan_Order_History_Accounting';

    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', `${prefix}_${dateStr}_${timeStr}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    return true;
  } catch (error) {
    console.error('Failed to export order history CSV:', error);
    return false;
  }
}
