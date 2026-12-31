import React, { useState, useEffect } from 'react';
import QRCode from 'qrcode';
import { useStore } from '../../store';
import { useDataStore } from '../../dataStore';
import {
  QrCode,
  Printer,
  Download,
  Copy,
  Check,
  ExternalLink,
  RefreshCw,
  Plus,
  Search,
  Filter,
  Layers,
  Store,
  Wifi,
  Coffee,
  CheckCircle2,
  AlertCircle,
  Eye,
  FileText,
  Trash2,
  X,
  Share2,
  Sparkles,
  MapPin
} from 'lucide-react';

interface TableItem {
  id: string;
  name: string;
  zone: 'indoor' | 'outdoor' | 'vip' | 'bar' | 'other';
  capacity?: number;
  sessionToken: string;
  qrDataUrl?: string;
  createdAt?: number;
}

const INITIAL_DEFAULT_TABLES: Omit<TableItem, 'qrDataUrl'>[] = [
  { id: 'tbl_01', name: 'Meja 01', zone: 'indoor', capacity: 2, sessionToken: 'SES-MEJA01-A1' },
  { id: 'tbl_02', name: 'Meja 02', zone: 'indoor', capacity: 4, sessionToken: 'SES-MEJA02-B2' },
  { id: 'tbl_03', name: 'Meja 03', zone: 'indoor', capacity: 4, sessionToken: 'SES-MEJA03-C3' },
  { id: 'tbl_04', name: 'Meja 04', zone: 'indoor', capacity: 4, sessionToken: 'SES-MEJA04-D4' },
  { id: 'tbl_05', name: 'Meja 05', zone: 'indoor', capacity: 6, sessionToken: 'SES-MEJA05-E5' },
  { id: 'tbl_06', name: 'Meja 06', zone: 'indoor', capacity: 2, sessionToken: 'SES-MEJA06-F6' },
  { id: 'tbl_07', name: 'Meja 07', zone: 'indoor', capacity: 4, sessionToken: 'SES-MEJA07-G7' },
  { id: 'tbl_08', name: 'Meja 08', zone: 'indoor', capacity: 4, sessionToken: 'SES-MEJA08-H8' },
  { id: 'tbl_09', name: 'Meja 09', zone: 'indoor', capacity: 2, sessionToken: 'SES-MEJA09-I9' },
  { id: 'tbl_10', name: 'Meja 10', zone: 'indoor', capacity: 6, sessionToken: 'SES-MEJA10-J1' },
  { id: 'tbl_vip', name: 'Meja VIP', zone: 'vip', capacity: 8, sessionToken: 'SES-VIP01-V1' },
  { id: 'tbl_out_01', name: 'Outdoor 01', zone: 'outdoor', capacity: 4, sessionToken: 'SES-OUT01-O1' },
  { id: 'tbl_out_02', name: 'Outdoor 02', zone: 'outdoor', capacity: 4, sessionToken: 'SES-OUT02-O2' },
  { id: 'tbl_bar', name: 'Bar Counter', zone: 'bar', capacity: 3, sessionToken: 'SES-BAR01-B1' },
];

function generateToken(tableName: string): string {
  const clean = tableName.replace(/[^a-zA-Z0-9]/g, '').toUpperCase().slice(0, 6) || 'TBL';
  const rand = Math.random().toString(36).substring(2, 6).toUpperCase();
  return `SES-${clean}-${rand}`;
}

export interface KasirTableQRTabProps {
  onOpenAdvancedModal?: () => void;
}

export default function KasirTableQRTab({ onOpenAdvancedModal }: KasirTableQRTabProps) {
  const { settings, setActiveTable, setView, showToast } = useStore();
  const { orders } = useDataStore();

  // Saved tables state with local storage persistence
  const [tables, setTables] = useState<TableItem[]>(() => {
    if (typeof window !== 'undefined') {
      const saved = localStorage.getItem('mainstay_kasir_tables');
      if (saved) {
        try {
          return JSON.parse(saved);
        } catch (e) {
          console.error(e);
        }
      }
    }
    return INITIAL_DEFAULT_TABLES.map(t => ({
      ...t,
      sessionToken: generateToken(t.name)
    }));
  });

  // Filter & Search states
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedZone, setSelectedZone] = useState<string>('all');
  const [statusFilter, setStatusFilter] = useState<'all' | 'active_orders' | 'idle'>('all');

  // Preview / Print Modal states
  const [selectedTableForPreview, setSelectedTableForPreview] = useState<TableItem | null>(null);
  const [previewPrintMode, setPreviewPrintMode] = useState<'standee' | 'thermal'>('standee');
  const [thermalPaperWidth, setThermalPaperWidth] = useState<'58mm' | '80mm'>('58mm');
  const [batchPrintModalOpen, setBatchPrintModalOpen] = useState(false);
  const [selectedBatchTables, setSelectedBatchTables] = useState<string[]>([]);
  const [isAddingTable, setIsAddingTable] = useState(false);
  const [newTableName, setNewTableName] = useState('');
  const [newTableZone, setNewTableZone] = useState<'indoor' | 'outdoor' | 'vip' | 'bar'>('indoor');
  const [copiedId, setCopiedId] = useState<string | null>(null);

  // Store brand info
  const storeName = settings?.name || 'Mainstay Drink Shop';
  const storeWa = settings?.wa || '0812-3456-7890';
  const storeIg = settings?.ig || '@mainstay.drink';

  // Construct table URL
  const getTableUrl = (tableName: string, sessionToken: string) => {
    if (typeof window === 'undefined') return '';
    const origin = window.location.origin;
    const pathname = window.location.pathname;
    const params = new URLSearchParams();
    params.set('view', 'customer');
    params.set('table', tableName);
    if (sessionToken) {
      params.set('session', sessionToken);
    }
    return `${origin}${pathname}?${params.toString()}#menu`;
  };

  // Generate QR codes for all tables
  useEffect(() => {
    let isCancelled = false;

    const generateAllQrs = async () => {
      const updated = await Promise.all(
        tables.map(async (table) => {
          if (table.qrDataUrl) return table;
          const url = getTableUrl(table.name, table.sessionToken);
          try {
            const qrDataUrl = await QRCode.toDataURL(url, {
              width: 400,
              margin: 2,
              color: { dark: '#18181b', light: '#ffffff' },
              errorCorrectionLevel: 'M'
            });
            return { ...table, qrDataUrl };
          } catch (e) {
            console.error('Error generating QR for table', table.name, e);
            return table;
          }
        })
      );

      if (!isCancelled) {
        setTables(updated);
        try {
          localStorage.setItem('mainstay_kasir_tables', JSON.stringify(updated));
        } catch (e) {
          console.error(e);
        }
      }
    };

    generateAllQrs();

    return () => {
      isCancelled = true;
    };
  }, [tables.length]);

  // Find active orders for a table
  const getActiveOrdersForTable = (tableName: string) => {
    const cleanTarget = tableName.toLowerCase().trim();
    return orders.filter(
      (o) =>
        (o.status === 'Pending' || o.status === 'Cooking') &&
        o.tableNumber &&
        (o.tableNumber.toLowerCase().trim() === cleanTarget ||
          cleanTarget.includes(o.tableNumber.toLowerCase().trim()))
    );
  };

  // Regenerate Session Token for a specific table
  const handleRegenerateSession = async (tableId: string) => {
    const table = tables.find((t) => t.id === tableId);
    if (!table) return;

    const newToken = generateToken(table.name);
    const newUrl = getTableUrl(table.name, newToken);
    let newQr = '';
    try {
      newQr = await QRCode.toDataURL(newUrl, {
        width: 400,
        margin: 2,
        color: { dark: '#18181b', light: '#ffffff' },
        errorCorrectionLevel: 'M'
      });
    } catch (e) {
      console.error(e);
    }

    const updated = tables.map((t) =>
      t.id === tableId ? { ...t, sessionToken: newToken, qrDataUrl: newQr } : t
    );
    setTables(updated);
    try {
      localStorage.setItem('mainstay_kasir_tables', JSON.stringify(updated));
    } catch (e) {
      console.error(e);
    }

    if (selectedTableForPreview && selectedTableForPreview.id === tableId) {
      setSelectedTableForPreview({ ...selectedTableForPreview, sessionToken: newToken, qrDataUrl: newQr });
    }

    showToast(`Token sesi baru untuk ${table.name} berhasil dibuat!`);
  };

  // Add new custom table
  const handleAddTable = async () => {
    const trimmed = newTableName.trim();
    if (!trimmed) {
      showToast('Masukkan nama atau nomor meja terlebih dahulu');
      return;
    }

    const formattedName = trimmed.toLowerCase().startsWith('meja')
      ? trimmed
      : `Meja ${trimmed}`;

    const id = `tbl_${Date.now()}`;
    const token = generateToken(formattedName);
    const url = getTableUrl(formattedName, token);
    let qrDataUrl = '';
    try {
      qrDataUrl = await QRCode.toDataURL(url, {
        width: 400,
        margin: 2,
        color: { dark: '#18181b', light: '#ffffff' },
        errorCorrectionLevel: 'M'
      });
    } catch (e) {
      console.error(e);
    }

    const newTable: TableItem = {
      id,
      name: formattedName,
      zone: newTableZone,
      sessionToken: token,
      qrDataUrl,
      createdAt: Date.now()
    };

    const updated = [...tables, newTable];
    setTables(updated);
    try {
      localStorage.setItem('mainstay_kasir_tables', JSON.stringify(updated));
    } catch (e) {
      console.error(e);
    }

    setNewTableName('');
    setIsAddingTable(false);
    showToast(`Meja baru "${formattedName}" berhasil ditambahkan!`);
  };

  // Delete custom table
  const handleDeleteTable = (tableId: string) => {
    const table = tables.find((t) => t.id === tableId);
    if (!table) return;
    if (confirm(`Hapus ${table.name} dari daftar meja?`)) {
      const updated = tables.filter((t) => t.id !== tableId);
      setTables(updated);
      try {
        localStorage.setItem('mainstay_kasir_tables', JSON.stringify(updated));
      } catch (e) {
        console.error(e);
      }
      showToast(`${table.name} telah dihapus.`);
    }
  };

  // Copy link
  const handleCopyLink = (table: TableItem) => {
    const url = getTableUrl(table.name, table.sessionToken);
    navigator.clipboard.writeText(url);
    setCopiedId(table.id);
    showToast(`Tautan sesi ${table.name} disalin ke clipboard!`);
    setTimeout(() => setCopiedId(null), 2000);
  };

  // Download QR Code image
  const handleDownloadQR = (table: TableItem) => {
    if (!table.qrDataUrl) return;
    const link = document.createElement('a');
    link.href = table.qrDataUrl;
    link.download = `QR_${table.name.replace(/\s+/g, '_')}_${table.sessionToken}.png`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    showToast(`Gambar QR ${table.name} berhasil diunduh!`);
  };

  // Simulate customer scan
  const handleSimulateCustomerSession = (table: TableItem) => {
    setActiveTable(table.name, table.sessionToken);
    setView('customer');
    showToast(`Simulasi sesi aktif: Meja ${table.name} (${table.sessionToken})`);
  };

  // Trigger print dialog
  const handlePrint = () => {
    window.print();
  };

  // Filtered tables
  const filteredTables = tables.filter((t) => {
    const matchSearch =
      !searchQuery ||
      t.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      t.sessionToken.toLowerCase().includes(searchQuery.toLowerCase());

    const matchZone = selectedZone === 'all' || t.zone === selectedZone;

    const activeOrders = getActiveOrdersForTable(t.name);
    const matchStatus =
      statusFilter === 'all'
        ? true
        : statusFilter === 'active_orders'
        ? activeOrders.length > 0
        : activeOrders.length === 0;

    return matchSearch && matchZone && matchStatus;
  });

  const totalTables = tables.length;
  const activeTablesCount = tables.filter((t) => getActiveOrdersForTable(t.name).length > 0).length;

  return (
    <div className="space-y-4">
      {/* Top Banner & Management Stats */}
      <div className="bg-gradient-to-r from-amber-500/10 via-orange-50 to-amber-50/40 rounded-3xl p-4 sm:p-5 border border-amber-200/80 shadow-2xs">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="flex items-start sm:items-center gap-3.5">
            <div className="w-12 h-12 rounded-2xl bg-amber-500 text-white flex items-center justify-center shadow-md shadow-amber-500/20 shrink-0">
              <QrCode className="w-6 h-6" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-lg font-black text-gray-900 tracking-tight">
                  Manajemen & QR Code Meja Pelanggan
                </h2>
                <span className="text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-amber-500 text-white shadow-2xs">
                  {totalTables} Meja Terdaftar
                </span>
              </div>
              <p className="text-xs text-gray-600 mt-0.5">
                Generate kode QR unik untuk setiap meja. Pelanggan cukup scan untuk langsung terhubung & memesan mandiri ke meja tersebut.
              </p>
            </div>
          </div>

          {/* Quick Actions in Header */}
          <div className="flex flex-wrap items-center gap-2 self-start md:self-center">
            <button
              type="button"
              onClick={() => {
                setSelectedBatchTables(tables.map((t) => t.id));
                setBatchPrintModalOpen(true);
              }}
              className="px-3.5 py-2 rounded-xl bg-gray-900 hover:bg-black text-white font-bold text-xs flex items-center gap-1.5 shadow-xs cursor-pointer transition-all"
            >
              <Printer className="w-3.5 h-3.5" />
              <span>Cetak Massal (Batch)</span>
            </button>

            <button
              type="button"
              onClick={() => setIsAddingTable(true)}
              className="px-3.5 py-2 rounded-xl bg-amber-500 hover:bg-amber-600 text-white font-bold text-xs flex items-center gap-1.5 shadow-xs cursor-pointer transition-all"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Tambah Meja</span>
            </button>

            {onOpenAdvancedModal && (
              <button
                type="button"
                onClick={onOpenAdvancedModal}
                className="px-3 py-2 rounded-xl bg-white hover:bg-gray-50 border border-gray-200 text-gray-700 font-bold text-xs flex items-center gap-1.5 shadow-2xs cursor-pointer transition-all"
                title="Buka Generator Kustom Tingkat Lanjut"
              >
                <Sparkles className="w-3.5 h-3.5 text-amber-600" />
                <span className="hidden sm:inline">Generator Kustom</span>
              </button>
            )}
          </div>
        </div>

        {/* Real-time Status Badges */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 mt-4 pt-3 border-t border-amber-200/60">
          <div className="bg-white/80 backdrop-blur rounded-2xl p-2.5 border border-amber-100 flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-xl bg-amber-100 text-amber-800 flex items-center justify-center font-black text-xs">
              {totalTables}
            </div>
            <div>
              <div className="text-[10px] uppercase font-bold text-gray-400">Total Meja</div>
              <div className="text-xs font-black text-gray-800">Semua Area</div>
            </div>
          </div>

          <div className="bg-white/80 backdrop-blur rounded-2xl p-2.5 border border-amber-100 flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-xl bg-emerald-100 text-emerald-800 flex items-center justify-center font-black text-xs">
              {activeTablesCount}
            </div>
            <div>
              <div className="text-[10px] uppercase font-bold text-gray-400">Sedang Digunakan</div>
              <div className="text-xs font-black text-emerald-700">Ada Pesanan Aktif</div>
            </div>
          </div>

          <div className="bg-white/80 backdrop-blur rounded-2xl p-2.5 border border-amber-100 flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-xl bg-blue-100 text-blue-800 flex items-center justify-center font-black text-xs">
              {totalTables - activeTablesCount}
            </div>
            <div>
              <div className="text-[10px] uppercase font-bold text-gray-400">Meja Kosong / Siap</div>
              <div className="text-xs font-black text-blue-700">Tersedia untuk Tamu</div>
            </div>
          </div>

          <div className="bg-white/80 backdrop-blur rounded-2xl p-2.5 border border-amber-100 flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-xl bg-purple-100 text-purple-800 flex items-center justify-center font-black text-xs">
              <Wifi className="w-4 h-4" />
            </div>
            <div>
              <div className="text-[10px] uppercase font-bold text-gray-400">Format URL QR</div>
              <div className="text-xs font-mono font-bold text-purple-700 truncate max-w-[120px]">
                ?table=..&session=..
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Toolbar: Search, Zone Filters, Status Filters */}
      <div className="bg-white rounded-2xl border border-gray-200 p-3 shadow-2xs flex flex-col md:flex-row md:items-center justify-between gap-3">
        {/* Search */}
        <div className="relative flex-1 max-w-md">
          <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
          <input
            type="text"
            placeholder="Cari meja atau token sesi (cth: Meja 03, VIP)..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full bg-gray-50 hover:bg-white focus:bg-white border border-gray-200 rounded-xl pl-10 pr-8 py-2 text-xs focus:outline-hidden focus:ring-2 focus:ring-amber-500 transition-all"
          />
          {searchQuery && (
            <button
              onClick={() => setSearchQuery('')}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600 p-1"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>

        {/* Zone Filters */}
        <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar py-0.5">
          {[
            { id: 'all', label: 'Semua Area' },
            { id: 'indoor', label: 'Indoor Utama' },
            { id: 'outdoor', label: 'Outdoor' },
            { id: 'vip', label: 'VIP' },
            { id: 'bar', label: 'Bar' },
          ].map((zone) => (
            <button
              key={zone.id}
              type="button"
              onClick={() => setSelectedZone(zone.id)}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold whitespace-nowrap transition-all cursor-pointer ${
                selectedZone === zone.id
                  ? 'bg-amber-500 text-white shadow-2xs'
                  : 'bg-gray-100 hover:bg-gray-200 text-gray-600'
              }`}
            >
              {zone.label}
            </button>
          ))}
        </div>

        {/* Status Filter */}
        <div className="flex items-center gap-1 bg-gray-100 p-1 rounded-xl text-xs font-bold shrink-0">
          <button
            type="button"
            onClick={() => setStatusFilter('all')}
            className={`px-2.5 py-1 rounded-lg transition-colors cursor-pointer ${
              statusFilter === 'all' ? 'bg-white text-gray-800 shadow-2xs' : 'text-gray-600 hover:text-gray-900'
            }`}
          >
            Semua
          </button>
          <button
            type="button"
            onClick={() => setStatusFilter('active_orders')}
            className={`px-2.5 py-1 rounded-lg transition-colors cursor-pointer flex items-center gap-1 ${
              statusFilter === 'active_orders' ? 'bg-emerald-600 text-white shadow-2xs' : 'text-gray-600 hover:text-gray-900'
            }`}
          >
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-300 animate-ping" />
            <span>Ada Pesanan</span>
          </button>
          <button
            type="button"
            onClick={() => setStatusFilter('idle')}
            className={`px-2.5 py-1 rounded-lg transition-colors cursor-pointer ${
              statusFilter === 'idle' ? 'bg-white text-gray-800 shadow-2xs' : 'text-gray-600 hover:text-gray-900'
            }`}
          >
            Meja Siap
          </button>
        </div>
      </div>

      {/* Tables Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
        {filteredTables.map((table) => {
          const activeOrders = getActiveOrdersForTable(table.name);
          const hasActiveOrders = activeOrders.length > 0;
          const isCopied = copiedId === table.id;

          return (
            <div
              key={table.id}
              className={`bg-white rounded-3xl border transition-all p-4 flex flex-col justify-between relative group hover:shadow-md ${
                hasActiveOrders
                  ? 'border-emerald-300 ring-1 ring-emerald-400/40 bg-gradient-to-b from-emerald-50/20 to-white'
                  : 'border-gray-200'
              }`}
            >
              {/* Card Header: Table Title & Zone badge */}
              <div>
                <div className="flex items-start justify-between gap-2 mb-2">
                  <div>
                    <div className="flex items-center gap-1.5">
                      <h3 className="font-black text-gray-900 text-base tracking-tight">
                        {table.name}
                      </h3>
                      {table.zone === 'vip' && (
                        <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-purple-100 text-purple-800">
                          VIP
                        </span>
                      )}
                      {table.zone === 'outdoor' && (
                        <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-sky-100 text-sky-800">
                          Outdoor
                        </span>
                      )}
                      {table.zone === 'bar' && (
                        <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-amber-100 text-amber-800">
                          Bar
                        </span>
                      )}
                    </div>
                    <span className="text-[11px] font-mono text-gray-400">
                      ID: {table.id}
                    </span>
                  </div>

                  {/* Active Orders Indicator */}
                  {hasActiveOrders ? (
                    <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-emerald-100 text-emerald-800 text-[11px] font-bold animate-pulse">
                      <span className="w-2 h-2 rounded-full bg-emerald-500" />
                      <span>{activeOrders.length} Pesanan</span>
                    </span>
                  ) : (
                    <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-gray-100 text-gray-500">
                      Siap Dipakai
                    </span>
                  )}
                </div>

                {/* QR Code Container with Hover Overlay Actions */}
                <div className="relative my-2 p-3 bg-gray-50/90 rounded-2xl border border-gray-100 flex items-center justify-center group/qr">
                  {table.qrDataUrl ? (
                    <img
                      src={table.qrDataUrl}
                      alt={`QR Code ${table.name}`}
                      className="w-36 h-36 object-contain cursor-pointer transition-transform group-hover/qr:scale-105"
                      onClick={() => {
                        setSelectedTableForPreview(table);
                        setPreviewPrintMode('standee');
                      }}
                    />
                  ) : (
                    <div className="w-36 h-36 flex items-center justify-center text-xs text-gray-400">
                      Membuat QR...
                    </div>
                  )}

                  {/* Quick Click-to-Zoom Button */}
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedTableForPreview(table);
                      setPreviewPrintMode('standee');
                    }}
                    className="absolute inset-0 m-auto w-24 h-8 rounded-xl bg-black/75 hover:bg-black text-white text-[11px] font-bold flex items-center justify-center gap-1 opacity-0 group-hover/qr:opacity-100 transition-opacity cursor-pointer shadow-md"
                  >
                    <Eye className="w-3.5 h-3.5" />
                    <span>Pratinjau</span>
                  </button>
                </div>

                {/* Session Token Pill with Refresh Button */}
                <div className="flex items-center justify-between gap-1.5 p-2 rounded-xl bg-amber-50/70 border border-amber-200/80 text-xs mb-3">
                  <div className="flex items-center gap-1 truncate">
                    <span className="text-[10px] font-bold text-amber-800 uppercase">Sesi:</span>
                    <span className="font-mono font-bold text-gray-800 text-[11px] truncate">
                      {table.sessionToken}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleRegenerateSession(table.id)}
                    className="p-1 text-amber-700 hover:text-amber-900 hover:bg-amber-100 rounded-lg transition-colors cursor-pointer shrink-0"
                    title="Ganti ke Token Sesi Baru (untuk tamu berikutnya)"
                  >
                    <RefreshCw className="w-3.5 h-3.5" />
                  </button>
                </div>

                {/* Live Order details preview if any */}
                {hasActiveOrders && (
                  <div className="bg-emerald-50 rounded-xl p-2 border border-emerald-200 mb-3 text-[11px] space-y-1">
                    <div className="font-bold text-emerald-900 flex items-center justify-between">
                      <span>Pesanan Aktif:</span>
                      <span>#{activeOrders[0].id.slice(-5)}</span>
                    </div>
                    <div className="text-emerald-800 truncate">
                      {activeOrders[0].customerName || 'Pelanggan Dine-in'} • Rp{' '}
                      {(activeOrders[0].grandTotal || 0).toLocaleString('id-ID')}
                    </div>
                  </div>
                )}
              </div>

              {/* Action Buttons */}
              <div className="space-y-1.5 pt-1">
                {/* Print Standee & Print Slip */}
                <div className="grid grid-cols-2 gap-1.5">
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedTableForPreview(table);
                      setPreviewPrintMode('standee');
                    }}
                    className="w-full py-2 px-2 bg-amber-500 hover:bg-amber-600 text-white rounded-xl font-bold text-xs flex items-center justify-center gap-1 shadow-2xs transition-colors cursor-pointer"
                  >
                    <Printer className="w-3.5 h-3.5" />
                    <span>Cetak Standee</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setSelectedTableForPreview(table);
                      setPreviewPrintMode('thermal');
                    }}
                    className="w-full py-2 px-2 bg-gray-100 hover:bg-gray-200 text-gray-800 rounded-xl font-bold text-xs flex items-center justify-center gap-1 transition-colors cursor-pointer"
                  >
                    <FileText className="w-3.5 h-3.5 text-gray-600" />
                    <span>Slip Thermal</span>
                  </button>
                </div>

                {/* Secondary Actions: Copy Link, Download, Simulate */}
                <div className="grid grid-cols-3 gap-1">
                  <button
                    type="button"
                    onClick={() => handleCopyLink(table)}
                    className="py-1.5 px-2 bg-gray-50 hover:bg-gray-100 border border-gray-200 rounded-xl text-gray-700 font-bold text-[11px] flex items-center justify-center gap-1 transition-colors cursor-pointer"
                    title="Salin Tautan Sesi Meja"
                  >
                    {isCopied ? (
                      <Check className="w-3 h-3 text-emerald-600" />
                    ) : (
                      <Copy className="w-3 h-3 text-gray-500" />
                    )}
                    <span>{isCopied ? 'Disalin' : 'Salin'}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => handleDownloadQR(table)}
                    className="py-1.5 px-2 bg-gray-50 hover:bg-gray-100 border border-gray-200 rounded-xl text-gray-700 font-bold text-[11px] flex items-center justify-center gap-1 transition-colors cursor-pointer"
                    title="Unduh Gambar PNG QR"
                  >
                    <Download className="w-3 h-3 text-gray-500" />
                    <span>PNG</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => handleSimulateCustomerSession(table)}
                    className="py-1.5 px-2 bg-amber-50 hover:bg-amber-100 border border-amber-200 rounded-xl text-amber-800 font-bold text-[11px] flex items-center justify-center gap-1 transition-colors cursor-pointer"
                    title="Simulasikan sebagai Customer di Meja ini"
                  >
                    <ExternalLink className="w-3 h-3 text-amber-600" />
                    <span>Tes Sesi</span>
                  </button>
                </div>

                {/* Delete Custom Table if not initial */}
                {table.id.startsWith('tbl_') && Number(table.id.replace('tbl_', '')) > 1000 && (
                  <button
                    type="button"
                    onClick={() => handleDeleteTable(table.id)}
                    className="w-full text-center text-[10px] text-rose-500 hover:text-rose-700 py-0.5 cursor-pointer"
                  >
                    Hapus Meja Ini
                  </button>
                )}
              </div>
            </div>
          );
        })}

        {/* Empty state when search yields no tables */}
        {filteredTables.length === 0 && (
          <div className="col-span-full py-16 text-center bg-white rounded-3xl border border-dashed border-gray-300">
            <QrCode className="w-10 h-10 text-gray-400 mx-auto mb-2" />
            <h4 className="font-bold text-gray-700 text-sm">Tidak ada meja yang cocok</h4>
            <p className="text-xs text-gray-400 mt-1 max-w-xs mx-auto">
              Coba sesuaikan kata kunci pencarian atau reset filter area dan status.
            </p>
            <button
              type="button"
              onClick={() => {
                setSearchQuery('');
                setSelectedZone('all');
                setStatusFilter('all');
              }}
              className="mt-3 px-4 py-1.5 bg-amber-500 text-white rounded-xl text-xs font-bold cursor-pointer"
            >
              Reset Filter
            </button>
          </div>
        )}
      </div>

      {/* MODAL: Add Custom Table */}
      {isAddingTable && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs animate-fadeIn">
          <div className="bg-white rounded-3xl max-w-md w-full p-5 shadow-2xl border border-gray-100 space-y-4">
            <div className="flex items-center justify-between border-b border-gray-100 pb-3">
              <div className="flex items-center gap-2">
                <div className="w-9 h-9 rounded-xl bg-amber-500 text-white flex items-center justify-center">
                  <Plus className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="font-black text-gray-900 text-base">Tambah Meja Baru</h3>
                  <p className="text-[11px] text-gray-500">QR code unik akan dibuat secara otomatis</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setIsAddingTable(false)}
                className="w-8 h-8 rounded-full bg-gray-100 hover:bg-gray-200 text-gray-600 flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-3 text-xs">
              <div>
                <label className="block font-bold text-gray-700 mb-1">Nama / Nomor Meja:</label>
                <input
                  type="text"
                  placeholder="Contoh: Meja 11, Gazebo A, VIP 2..."
                  value={newTableName}
                  onChange={(e) => setNewTableName(e.target.value)}
                  className="w-full bg-gray-50 border border-gray-200 rounded-xl px-3 py-2.5 text-xs focus:ring-2 focus:ring-amber-500 focus:bg-white"
                  autoFocus
                />
              </div>

              <div>
                <label className="block font-bold text-gray-700 mb-1">Zona / Area:</label>
                <div className="grid grid-cols-4 gap-2">
                  {[
                    { id: 'indoor', label: 'Indoor' },
                    { id: 'outdoor', label: 'Outdoor' },
                    { id: 'vip', label: 'VIP' },
                    { id: 'bar', label: 'Bar' },
                  ].map((z) => (
                    <button
                      key={z.id}
                      type="button"
                      onClick={() => setNewTableZone(z.id as any)}
                      className={`py-2 text-center rounded-xl font-bold border transition-all cursor-pointer ${
                        newTableZone === z.id
                          ? 'bg-amber-500 text-white border-amber-600 shadow-2xs'
                          : 'bg-gray-50 text-gray-700 border-gray-200 hover:bg-gray-100'
                      }`}
                    >
                      {z.label}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <div className="flex items-center justify-end gap-2 pt-2 border-t border-gray-100">
              <button
                type="button"
                onClick={() => setIsAddingTable(false)}
                className="px-4 py-2 rounded-xl bg-gray-100 hover:bg-gray-200 text-gray-700 font-bold text-xs cursor-pointer"
              >
                Batal
              </button>
              <button
                type="button"
                onClick={handleAddTable}
                className="px-5 py-2 rounded-xl bg-amber-500 hover:bg-amber-600 text-white font-bold text-xs shadow-xs cursor-pointer"
              >
                Simpan & Buat QR
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL: Printable Standee / Thermal Slip Preview for Single Table */}
      {selectedTableForPreview && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/70 backdrop-blur-xs animate-fadeIn overflow-y-auto">
          <div className="bg-white rounded-3xl max-w-xl w-full max-h-[92vh] overflow-hidden flex flex-col shadow-2xl border border-gray-100 my-auto">
            {/* Header */}
            <div className="p-4 border-b border-gray-100 flex items-center justify-between bg-amber-50/60 shrink-0">
              <div className="flex items-center gap-2">
                <div className="w-9 h-9 rounded-xl bg-amber-500 text-white flex items-center justify-center shadow-xs">
                  <QrCode className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="font-black text-gray-900 text-base">
                    Cetak QR Code {selectedTableForPreview.name}
                  </h3>
                  <p className="text-[11px] text-gray-500">
                    Pilih format standee akrilik atau slip thermal kasir
                  </p>
                </div>
              </div>

              {/* Mode Toggle: Standee vs Thermal */}
              <div className="flex items-center gap-2">
                <div className="bg-gray-100 p-1 rounded-xl flex text-xs font-bold">
                  <button
                    type="button"
                    onClick={() => setPreviewPrintMode('standee')}
                    className={`px-3 py-1.5 rounded-lg transition-colors cursor-pointer ${
                      previewPrintMode === 'standee'
                        ? 'bg-white text-amber-900 shadow-2xs'
                        : 'text-gray-600 hover:text-gray-900'
                    }`}
                  >
                    Standee Akrilik
                  </button>
                  <button
                    type="button"
                    onClick={() => setPreviewPrintMode('thermal')}
                    className={`px-3 py-1.5 rounded-lg transition-colors cursor-pointer ${
                      previewPrintMode === 'thermal'
                        ? 'bg-white text-amber-900 shadow-2xs'
                        : 'text-gray-600 hover:text-gray-900'
                    }`}
                  >
                    Slip Thermal
                  </button>
                </div>

                <button
                  type="button"
                  onClick={() => setSelectedTableForPreview(null)}
                  className="w-8 h-8 rounded-full bg-gray-100 hover:bg-gray-200 text-gray-600 flex items-center justify-center transition-colors cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* Modal Body: Printable Canvas Preview */}
            <div className="flex-1 overflow-y-auto p-4 sm:p-6 flex flex-col items-center justify-center bg-gray-50/60">
              {previewPrintMode === 'standee' ? (
                /* Standee Akrilik Tent Card Format */
                <div
                  id="print-table-standee"
                  className="w-full max-w-sm bg-white rounded-3xl border-2 border-amber-400 shadow-xl overflow-hidden p-6 flex flex-col items-center text-center relative"
                >
                  {/* Decorative top header accent */}
                  <div className="absolute top-0 inset-x-0 h-3 bg-gradient-to-r from-amber-400 via-amber-500 to-amber-600" />

                  {/* Brand & Store Name */}
                  <div className="flex items-center gap-2 mt-2 mb-1">
                    <div className="w-8 h-8 rounded-xl bg-amber-500 text-white flex items-center justify-center font-black shadow-xs">
                      <Coffee className="w-4 h-4" />
                    </div>
                    <span className="font-black text-gray-900 text-sm tracking-tight">
                      {storeName}
                    </span>
                  </div>

                  {/* Big Bold Table Banner */}
                  <div className="my-2 py-1.5 px-6 rounded-full bg-amber-500 text-white font-black text-base sm:text-lg tracking-wider uppercase shadow-xs">
                    {selectedTableForPreview.name}
                  </div>

                  <p className="text-xs font-bold text-gray-800 mt-1">
                    Scan untuk Pesan Menu & Minuman
                  </p>
                  <p className="text-[11px] text-gray-500">
                    Tanpa antri ke kasir • Diantar langsung ke meja
                  </p>

                  {/* High Resolution Scannable QR Code */}
                  <div className="my-3 p-3 bg-white rounded-2xl border-2 border-dashed border-amber-300 shadow-inner">
                    {selectedTableForPreview.qrDataUrl ? (
                      <img
                        src={selectedTableForPreview.qrDataUrl}
                        alt={`QR Code ${selectedTableForPreview.name}`}
                        className="w-48 h-48 sm:w-52 sm:h-52 object-contain"
                      />
                    ) : (
                      <div className="w-48 h-48 flex items-center justify-center text-xs text-gray-400">
                        Membuat QR...
                      </div>
                    )}
                  </div>

                  {/* 3 Step Instruction */}
                  <div className="w-full bg-amber-50/80 rounded-2xl p-2.5 border border-amber-200/80 text-[10px] text-left text-gray-700 space-y-1">
                    <div className="flex items-center gap-1.5 font-bold text-amber-900">
                      <span className="w-4 h-4 rounded-full bg-amber-500 text-white flex items-center justify-center text-[9px] font-black shrink-0">
                        1
                      </span>
                      <span>Buka kamera HP / QR scanner & scan kode di atas</span>
                    </div>
                    <div className="flex items-center gap-1.5 font-bold text-amber-900">
                      <span className="w-4 h-4 rounded-full bg-amber-500 text-white flex items-center justify-center text-[9px] font-black shrink-0">
                        2
                      </span>
                      <span>Pilih menu minuman & varian favoritmu</span>
                    </div>
                    <div className="flex items-center gap-1.5 font-bold text-amber-900">
                      <span className="w-4 h-4 rounded-full bg-amber-500 text-white flex items-center justify-center text-[9px] font-black shrink-0">
                        3
                      </span>
                      <span>Konfirmasi pesanan, staf kami antar ke meja!</span>
                    </div>
                  </div>

                  {/* Footer Wi-Fi & Social */}
                  <div className="mt-3 pt-2 border-t border-gray-100 w-full flex items-center justify-between text-[10px] text-gray-500">
                    <span className="flex items-center gap-1">
                      <Wifi className="w-3 h-3 text-amber-600" /> Free WiFi: Mainstay
                    </span>
                    <span>IG: {storeIg}</span>
                  </div>

                  <div className="mt-1 text-[9px] font-mono text-gray-400">
                    Sesi: {selectedTableForPreview.sessionToken}
                  </div>
                </div>
              ) : (
                /* Thermal Slip 58mm / 80mm Layout */
                <div className="flex flex-col items-center">
                  <div className="flex bg-white rounded-xl p-1 border border-gray-200 text-xs font-semibold mb-3">
                    <button
                      onClick={() => setThermalPaperWidth('58mm')}
                      className={`px-3 py-1 rounded-lg transition-all ${
                        thermalPaperWidth === '58mm' ? 'bg-gray-800 text-white' : 'text-gray-500 hover:text-gray-900'
                      }`}
                    >
                      Lebar 58mm
                    </button>
                    <button
                      onClick={() => setThermalPaperWidth('80mm')}
                      className={`px-3 py-1 rounded-lg transition-all ${
                        thermalPaperWidth === '80mm' ? 'bg-gray-800 text-white' : 'text-gray-500 hover:text-gray-900'
                      }`}
                    >
                      Lebar 80mm
                    </button>
                  </div>

                  <div
                    id="print-table-standee"
                    className={`printable-thermal-table-slip bg-white p-5 rounded-2xl shadow-md border border-dashed border-gray-300 font-mono text-xs text-gray-800 text-center space-y-2 ${
                      thermalPaperWidth === '58mm' ? 'w-64 max-w-full' : 'w-80 max-w-full'
                    }`}
                  >
                    <div className="pb-2 border-b border-dashed border-gray-300">
                      <h4 className="font-bold text-sm text-gray-900 uppercase tracking-tight">
                        {storeName}
                      </h4>
                      <p className="text-[10px] text-gray-500">Self-Ordering QR Slip</p>
                    </div>

                    <div className="py-1">
                      <div className="inline-block px-4 py-1 rounded-lg bg-black text-white font-black text-sm uppercase">
                        {selectedTableForPreview.name}
                      </div>
                    </div>

                    <div className="flex justify-center my-1">
                      {selectedTableForPreview.qrDataUrl && (
                        <img
                          src={selectedTableForPreview.qrDataUrl}
                          alt="QR"
                          className="w-40 h-40 object-contain mx-auto"
                        />
                      )}
                    </div>

                    <div className="text-[11px] font-bold text-gray-900">
                      Scan untuk Pesan Menu
                    </div>
                    <p className="text-[10px] text-gray-500">
                      Pesanan akan langsung terhubung ke meja ini.
                    </p>

                    <div className="pt-2 border-t border-dashed border-gray-300 text-[10px] text-gray-500 space-y-0.5">
                      <div>Token Sesi: {selectedTableForPreview.sessionToken}</div>
                      <div>WiFi: Mainstay • WA: {storeWa}</div>
                      <div>Terima kasih atas kunjungan Anda!</div>
                    </div>
                  </div>
                </div>
              )}
            </div>

            {/* Action Buttons in Modal Footer */}
            <div className="p-4 bg-white border-t border-gray-100 flex items-center justify-between gap-3 shrink-0">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => handleRegenerateSession(selectedTableForPreview.id)}
                  className="px-3 py-2 rounded-xl bg-amber-50 hover:bg-amber-100 text-amber-800 font-bold text-xs flex items-center gap-1.5 transition-colors cursor-pointer border border-amber-200"
                  title="Buat token sesi baru untuk tamu selanjutnya"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  <span>Sesi Baru</span>
                </button>

                <button
                  type="button"
                  onClick={() => handleDownloadQR(selectedTableForPreview)}
                  className="px-3 py-2 rounded-xl bg-gray-100 hover:bg-gray-200 text-gray-800 font-bold text-xs flex items-center gap-1.5 transition-colors cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>Unduh PNG</span>
                </button>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handlePrint}
                  className="px-5 py-2.5 rounded-xl bg-gray-900 hover:bg-black text-white font-bold text-xs flex items-center gap-1.5 shadow-xs cursor-pointer transition-all"
                >
                  <Printer className="w-4 h-4" />
                  <span>Cetak Sekarang</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* MODAL: Batch Print All Tables (Ready for Cutting & Lamination) */}
      {batchPrintModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/70 backdrop-blur-xs animate-fadeIn overflow-y-auto">
          <div className="bg-white rounded-3xl max-w-4xl w-full max-h-[94vh] overflow-hidden flex flex-col shadow-2xl border border-gray-100 my-auto">
            {/* Header */}
            <div className="p-4 border-b border-gray-100 flex items-center justify-between bg-amber-50/60 shrink-0">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-amber-500 text-white flex items-center justify-center shadow-xs">
                  <Printer className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="font-black text-gray-900 text-base">
                    Cetak Massal QR Code Standee Meja
                  </h3>
                  <p className="text-[11px] text-gray-500">
                    Cetak {selectedBatchTables.length} meja sekaligus dalam lembar siap potong & laminasi
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    if (selectedBatchTables.length === tables.length) {
                      setSelectedBatchTables([]);
                    } else {
                      setSelectedBatchTables(tables.map((t) => t.id));
                    }
                  }}
                  className="px-3 py-1.5 rounded-xl bg-white border border-gray-200 text-gray-700 font-bold text-xs hover:bg-gray-50 cursor-pointer"
                >
                  {selectedBatchTables.length === tables.length ? 'Batal Pilih Semua' : 'Pilih Semua'}
                </button>

                <button
                  type="button"
                  onClick={() => setBatchPrintModalOpen(false)}
                  className="w-8 h-8 rounded-full bg-gray-100 hover:bg-gray-200 text-gray-600 flex items-center justify-center cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* Batch Grid Preview */}
            <div className="flex-1 overflow-y-auto p-4 sm:p-6 bg-gray-50">
              <div
                id="print-batch-container"
                className="grid grid-cols-2 md:grid-cols-3 gap-4"
              >
                {tables
                  .filter((t) => selectedBatchTables.includes(t.id))
                  .map((table) => (
                    <div
                      key={table.id}
                      className="bg-white p-4 rounded-2xl border-2 border-amber-300 shadow-xs flex flex-col items-center text-center relative"
                    >
                      <span className="text-[10px] font-bold text-gray-500 uppercase tracking-tight">
                        {storeName}
                      </span>
                      <span className="my-1 px-3 py-0.5 bg-amber-500 text-white font-black text-xs rounded-full uppercase">
                        {table.name}
                      </span>
                      {table.qrDataUrl ? (
                        <img
                          src={table.qrDataUrl}
                          alt={table.name}
                          className="w-32 h-32 object-contain my-1.5"
                        />
                      ) : (
                        <div className="w-32 h-32 flex items-center justify-center text-xs text-gray-400">
                          Membuat...
                        </div>
                      )}
                      <span className="text-[11px] font-bold text-gray-800">
                        Scan untuk Pesan Menu
                      </span>
                      <span className="text-[9px] font-mono text-gray-400 mt-0.5">
                        {table.sessionToken}
                      </span>
                    </div>
                  ))}
              </div>
            </div>

            {/* Footer with Print Trigger */}
            <div className="p-4 bg-white border-t border-gray-100 flex items-center justify-between shrink-0">
              <span className="text-xs text-gray-500">
                {selectedBatchTables.length} meja terpilih untuk dicetak
              </span>
              <button
                type="button"
                onClick={handlePrint}
                className="px-6 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-600 text-white font-bold text-xs flex items-center gap-2 shadow-xs cursor-pointer"
              >
                <Printer className="w-4 h-4" />
                <span>Cetak Lembar Batch Sekarang</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
