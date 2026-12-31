import { StaffActivityLog, Order, Staff } from '../types';
import { formatProcessingDuration } from '../lib/activityLogger';

export interface ExportEmployeeActivityCsvOptions {
  activities: StaffActivityLog[];
  orders: Order[];
  staffMembers: Staff[];
  filterLabel?: string;
  storeName?: string;
}

function escapeCsv(value: string | number | null | undefined): string {
  if (value === null || value === undefined) return '""';
  const str = String(value).trim();
  if (str.includes('"') || str.includes(',') || str.includes('\n') || str.includes('\r') || str.includes(';')) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return `"${str}"`;
}

export function downloadEmployeeActivityCsv(options: ExportEmployeeActivityCsvOptions) {
  const {
    activities,
    orders,
    staffMembers,
    filterLabel = 'Semua Data',
    storeName = 'Mainstay Drink'
  } = options;

  const now = new Date();
  const dateStr = now.toLocaleDateString('id-ID', { dateStyle: 'medium' });

  const rows: string[] = [];

  // Metadata Header
  rows.push(escapeCsv(`LAPORAN AKTIVITAS KARYAWAN & WAKTU PEMROSESAN PESANAN`));
  rows.push(`${escapeCsv('Toko:')},${escapeCsv(storeName)}`);
  rows.push(`${escapeCsv('Tanggal Ekspor:')},${escapeCsv(dateStr)}`);
  rows.push(`${escapeCsv('Periode Filter:')},${escapeCsv(filterLabel)}`);
  rows.push('');

  // 1. RINGKASAN KINERJA PER KARYAWAN
  rows.push(escapeCsv('=== 1. RINGKASAN KINERJA & WAKTU PROSES PER STAF ==='));
  rows.push([
    escapeCsv('Nama Staf'),
    escapeCsv('Jabatan / Role'),
    escapeCsv('Status'),
    escapeCsv('Total Pesanan Diproses'),
    escapeCsv('Rata-rata Waktu Proses'),
    escapeCsv('Target SLA (<15m) %'),
    escapeCsv('Pesanan Cepat (<8m)'),
    escapeCsv('Pesanan Standar (8-15m)'),
    escapeCsv('Pesanan Lambat (>15m)'),
    escapeCsv('Total Omset Ditangani (Rp)')
  ].join(','));

  staffMembers.forEach((staff) => {
    const staffOrders = orders.filter(
      (o) => (o.completedByStaffId === staff.id || o.staffId === staff.id) && o.status === 'Completed'
    );
    const totalCount = staffOrders.length;
    const totalMinutes = staffOrders.reduce((sum, o) => {
      const min = o.processingTimeMinutes || (o.completedAt && o.createdAt ? (o.completedAt - o.createdAt) / 60000 : 8);
      return sum + min;
    }, 0);
    const avgMinutes = totalCount > 0 ? totalMinutes / totalCount : 0;
    const withinSla = staffOrders.filter((o) => {
      const min = o.processingTimeMinutes || (o.completedAt && o.createdAt ? (o.completedAt - o.createdAt) / 60000 : 8);
      return min <= 15;
    }).length;
    const slaPercent = totalCount > 0 ? Math.round((withinSla / totalCount) * 100) : 100;
    const fastCount = staffOrders.filter((o) => (o.processingTimeMinutes || 8) < 8).length;
    const normalCount = staffOrders.filter((o) => {
      const m = o.processingTimeMinutes || 8;
      return m >= 8 && m <= 15;
    }).length;
    const slowCount = staffOrders.filter((o) => (o.processingTimeMinutes || 8) > 15).length;
    const totalRevenue = staffOrders.reduce((sum, o) => sum + (o.grandTotal || 0), 0);

    rows.push([
      escapeCsv(staff.name),
      escapeCsv(staff.role || 'Staff'),
      escapeCsv(staff.status),
      escapeCsv(totalCount),
      escapeCsv(formatProcessingDuration(avgMinutes)),
      escapeCsv(`${slaPercent}%`),
      escapeCsv(fastCount),
      escapeCsv(normalCount),
      escapeCsv(slowCount),
      escapeCsv(totalRevenue)
    ].join(','));
  });

  rows.push('');

  // 2. AUDIT LOG AKTIVITAS & LOGIN
  rows.push(escapeCsv('=== 2. AUDIT LOG AKTIVITAS & SESI LOGIN STAF ==='));
  rows.push([
    escapeCsv('Waktu (WIB)'),
    escapeCsv('Tanggal'),
    escapeCsv('Nama Staf'),
    escapeCsv('Role'),
    escapeCsv('Tipe Event'),
    escapeCsv('Keterangan / Detail'),
    escapeCsv('ID Pesanan Terkait'),
    escapeCsv('Durasi Proses (Menit)')
  ].join(','));

  activities.forEach((act) => {
    const d = new Date(act.timestamp);
    const timeStr = d.toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit', second: '2-digit' });
    const dateStr = d.toLocaleDateString('id-ID', { year: 'numeric', month: '2-digit', day: '2-digit' });

    rows.push([
      escapeCsv(timeStr),
      escapeCsv(dateStr),
      escapeCsv(act.staffName),
      escapeCsv(act.role || 'Staff'),
      escapeCsv(act.type),
      escapeCsv(act.details || '-'),
      escapeCsv(act.orderId || '-'),
      escapeCsv(act.processingTimeMinutes ? formatProcessingDuration(act.processingTimeMinutes) : '-')
    ].join(','));
  });

  const csvContent = '\uFEFF' + rows.join('\r\n');
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.setAttribute('href', url);
  link.setAttribute('download', `Aktivitas_Karyawan_${new Date().toISOString().slice(0, 10)}.csv`);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
}
