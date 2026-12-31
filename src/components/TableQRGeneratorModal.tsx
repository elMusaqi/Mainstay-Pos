import React, { useState, useEffect, useRef } from 'react';
import QRCode from 'qrcode';
import { useStore } from '../store';
import {
  X,
  QrCode,
  Download,
  Printer,
  Copy,
  Check,
  ExternalLink,
  Sparkles,
  RefreshCw,
  Layers,
  Store,
  Wifi,
  Coffee,
  CheckCircle2,
  Share2
} from 'lucide-react';

interface TableQRGeneratorModalProps {
  isOpen: boolean;
  onClose: () => void;
  initialTable?: string;
}

const DEFAULT_TABLES = [
  'Meja 01',
  'Meja 02',
  'Meja 03',
  'Meja 04',
  'Meja 05',
  'Meja 06',
  'Meja 07',
  'Meja 08',
  'Meja 09',
  'Meja 10',
  'Meja VIP',
  'Outdoor 01',
  'Outdoor 02',
  'Bar Counter'
];

export default function TableQRGeneratorModal({
  isOpen,
  onClose,
  initialTable
}: TableQRGeneratorModalProps) {
  const { settings, setActiveTable, setView, showToast } = useStore();

  const [selectedTable, setSelectedTable] = useState<string>(initialTable || 'Meja 01');
  const [customTable, setCustomTable] = useState<string>('');
  const [sessionId, setSessionId] = useState<string>('');
  const [includeSession, setIncludeSession] = useState<boolean>(true);
  const [qrDataUrl, setQrDataUrl] = useState<string>('');
  const [copied, setCopied] = useState<boolean>(false);
  const [activeTab, setActiveTab] = useState<'single' | 'batch'>('single');
  const [qrColor, setQrColor] = useState<string>('#18181b'); // Charcoal
  const [batchQrs, setBatchQrs] = useState<{ table: string; qrUrl: string; session: string }[]>([]);

  // Generate random session id token
  const generateNewSessionId = (tableName: string) => {
    const cleanTable = tableName.replace(/[^a-zA-Z0-9]/g, '').toUpperCase().slice(0, 6) || 'TBL';
    const rand = Math.random().toString(36).substring(2, 7).toUpperCase();
    return `SES-${cleanTable}-${rand}`;
  };

  // When initialTable changes or modal opens
  useEffect(() => {
    if (initialTable) {
      setSelectedTable(initialTable);
      setSessionId(generateNewSessionId(initialTable));
    } else if (!sessionId) {
      setSessionId(generateNewSessionId(selectedTable));
    }
  }, [initialTable, isOpen]);

  // Construct target URL
  const getTableUrl = (tableName: string, currentSession?: string) => {
    if (typeof window === 'undefined') return '';
    const origin = window.location.origin;
    const pathname = window.location.pathname;
    const params = new URLSearchParams();
    params.set('table', tableName);
    if (includeSession && currentSession) {
      params.set('session', currentSession);
    }
    // Also include view=customer to guarantee it lands on customer view
    params.set('view', 'customer');
    return `${origin}${pathname}?${params.toString()}#menu`;
  };

  const currentUrl = getTableUrl(selectedTable, sessionId);

  // Generate QR Code data URL whenever parameters change
  useEffect(() => {
    if (!isOpen) return;

    let isMounted = true;
    QRCode.toDataURL(currentUrl, {
      width: 450,
      margin: 2,
      color: {
        dark: qrColor,
        light: '#ffffff'
      },
      errorCorrectionLevel: 'M'
    })
      .then((url) => {
        if (isMounted) {
          setQrDataUrl(url);
        }
      })
      .catch((err) => {
        console.error('Failed to generate QR code', err);
      });

    return () => {
      isMounted = false;
    };
  }, [currentUrl, qrColor, isOpen]);

  // Generate batch QR codes for multi-table print
  useEffect(() => {
    if (activeTab !== 'batch') return;

    const generateBatch = async () => {
      const results: { table: string; qrUrl: string; session: string }[] = [];
      for (const tbl of DEFAULT_TABLES.slice(0, 10)) {
        const sess = generateNewSessionId(tbl);
        const url = getTableUrl(tbl, sess);
        try {
          const qrUrl = await QRCode.toDataURL(url, {
            width: 320,
            margin: 2,
            color: { dark: qrColor, light: '#ffffff' },
            errorCorrectionLevel: 'M'
          });
          results.push({ table: tbl, qrUrl, session: sess });
        } catch (e) {
          console.error(e);
        }
      }
      setBatchQrs(results);
    };

    generateBatch();
  }, [activeTab, qrColor, includeSession]);

  const handleSelectTable = (tbl: string) => {
    setSelectedTable(tbl);
    setSessionId(generateNewSessionId(tbl));
  };

  const handleApplyCustomTable = () => {
    if (!customTable.trim()) return;
    const formatted = customTable.trim().startsWith('Meja')
      ? customTable.trim()
      : `Meja ${customTable.trim()}`;
    setSelectedTable(formatted);
    setSessionId(generateNewSessionId(formatted));
    setCustomTable('');
  };

  const handleCopyLink = () => {
    navigator.clipboard.writeText(currentUrl);
    setCopied(true);
    showToast('Tautan sesi meja berhasil disalin!');
    setTimeout(() => setCopied(false), 2000);
  };

  const handleDownloadQR = () => {
    if (!qrDataUrl) return;
    const link = document.createElement('a');
    link.href = qrDataUrl;
    link.download = `QR_${selectedTable.replace(/\s+/g, '_')}_Mainstay.png`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    showToast(`QR Code ${selectedTable} berhasil diunduh!`);
  };

  const handleOpenDirectSession = () => {
    setActiveTable(selectedTable, sessionId);
    setView('customer');
    onClose();
    showToast(`Sesi pemesanan aktif untuk ${selectedTable}!`);
  };

  const handlePrint = () => {
    window.print();
  };

  if (!isOpen) return null;

  const storeName = settings?.name || 'Mainstay Drink Shop';
  const storeWa = settings?.wa || '0812-3456-7890';
  const storeIg = settings?.ig || '@mainstay.drink';

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/70 backdrop-blur-xs animate-fadeIn overflow-y-auto">
      {/* Modal Container */}
      <div className="bg-white rounded-3xl max-w-3xl w-full max-h-[92vh] overflow-hidden flex flex-col shadow-2xl border border-gray-100 my-auto">
        {/* Header */}
        <div className="p-4 sm:p-5 border-b border-gray-100 flex items-center justify-between bg-amber-50/50 shrink-0">
          <div className="flex items-center gap-2.5">
            <div className="w-10 h-10 rounded-2xl bg-amber-500 text-white flex items-center justify-center shadow-xs">
              <QrCode className="w-5 h-5" />
            </div>
            <div>
              <h2 className="font-black text-gray-900 text-base sm:text-lg tracking-tight">
                Generator QR Code Meja
              </h2>
              <p className="text-xs text-gray-500">
                Scan untuk buka sesi pemesanan otomatis per meja
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {/* View Mode Toggle: Single vs Batch */}
            <div className="bg-gray-100 p-1 rounded-xl flex text-xs font-bold">
              <button
                type="button"
                onClick={() => setActiveTab('single')}
                className={`px-3 py-1.5 rounded-lg transition-colors cursor-pointer ${
                  activeTab === 'single'
                    ? 'bg-white text-amber-800 shadow-2xs'
                    : 'text-gray-600 hover:text-gray-900'
                }`}
              >
                Meja Tunggal
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('batch')}
                className={`px-3 py-1.5 rounded-lg transition-colors cursor-pointer ${
                  activeTab === 'batch'
                    ? 'bg-white text-amber-800 shadow-2xs'
                    : 'text-gray-600 hover:text-gray-900'
                }`}
              >
                Cetak Massal (1-10)
              </button>
            </div>

            <button
              onClick={onClose}
              className="w-9 h-9 rounded-full bg-gray-100 hover:bg-gray-200 text-gray-600 flex items-center justify-center transition-colors cursor-pointer shrink-0"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Modal Body */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-6">
          {activeTab === 'single' ? (
            <div className="grid grid-cols-1 md:grid-cols-12 gap-6">
              {/* Left Column: Table Selection & Session Settings (5 cols) */}
              <div className="md:col-span-6 space-y-5">
                {/* Preset Tables Selection */}
                <div>
                  <label className="block text-xs font-bold text-gray-700 uppercase tracking-wider mb-2">
                    Pilih Nomor / Nama Meja:
                  </label>
                  <div className="grid grid-cols-3 sm:grid-cols-4 gap-1.5">
                    {DEFAULT_TABLES.map((tbl) => (
                      <button
                        key={tbl}
                        type="button"
                        onClick={() => handleSelectTable(tbl)}
                        className={`py-2 px-1 text-center rounded-xl text-xs font-bold transition-all cursor-pointer truncate ${
                          selectedTable === tbl
                            ? 'bg-amber-500 text-white shadow-xs scale-[1.02]'
                            : 'bg-gray-50 hover:bg-gray-100 text-gray-700 border border-gray-200'
                        }`}
                      >
                        {tbl}
                      </button>
                    ))}
                  </div>

                  {/* Custom Table Input */}
                  <div className="mt-3 flex gap-2">
                    <input
                      type="text"
                      placeholder="Nomor meja kustom (cth: Meja 12, Lantai 2)..."
                      value={customTable}
                      onChange={(e) => setCustomTable(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          e.preventDefault();
                          handleApplyCustomTable();
                        }
                      }}
                      className="flex-1 bg-gray-50 border border-gray-200 rounded-xl px-3 py-2 text-xs focus:ring-2 focus:ring-amber-500 focus:bg-white"
                    />
                    <button
                      type="button"
                      onClick={handleApplyCustomTable}
                      className="px-3.5 py-2 bg-gray-800 hover:bg-gray-900 text-white font-bold text-xs rounded-xl cursor-pointer"
                    >
                      Pilih
                    </button>
                  </div>
                </div>

                {/* Unique Session Details */}
                <div className="bg-amber-50/60 p-4 rounded-2xl border border-amber-200/80 space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-amber-900">Sesi Meja Unik:</span>
                    <button
                      type="button"
                      onClick={() => setSessionId(generateNewSessionId(selectedTable))}
                      className="text-[11px] font-bold text-amber-700 hover:text-amber-900 flex items-center gap-1 cursor-pointer"
                    >
                      <RefreshCw className="w-3 h-3" />
                      <span>Buat Sesi Baru</span>
                    </button>
                  </div>

                  <div className="bg-white p-2.5 rounded-xl border border-amber-200 font-mono text-xs font-bold text-gray-800 flex items-center justify-between">
                    <span className="text-amber-800">{sessionId}</span>
                    <span className="text-[10px] bg-emerald-100 text-emerald-800 px-2 py-0.5 rounded-full uppercase tracking-wider font-sans">
                      Aktif
                    </span>
                  </div>

                  <label className="flex items-center gap-2 text-xs text-amber-900 cursor-pointer select-none">
                    <input
                      type="checkbox"
                      checked={includeSession}
                      onChange={(e) => setIncludeSession(e.target.checked)}
                      className="w-4 h-4 rounded text-amber-600 focus:ring-amber-500"
                    />
                    <span>Kaitkan token sesi ini dalam QR (Sesi otomatis aktif)</span>
                  </label>
                </div>

                {/* QR Styling Color Picker */}
                <div>
                  <label className="block text-xs font-bold text-gray-700 uppercase tracking-wider mb-2">
                    Warna QR Code:
                  </label>
                  <div className="flex items-center gap-2">
                    {[
                      { label: 'Hitam', value: '#18181b' },
                      { label: 'Kopi Amber', value: '#92400e' },
                      { label: 'Emerald', value: '#065f46' },
                      { label: 'Navy Blue', value: '#1e3a8a' }
                    ].map((col) => (
                      <button
                        key={col.value}
                        type="button"
                        onClick={() => setQrColor(col.value)}
                        className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl text-xs font-bold border transition-all cursor-pointer ${
                          qrColor === col.value
                            ? 'border-amber-500 bg-amber-50 text-amber-900 shadow-2xs'
                            : 'border-gray-200 bg-white text-gray-600 hover:bg-gray-50'
                        }`}
                      >
                        <span
                          className="w-3 h-3 rounded-full border border-black/10"
                          style={{ backgroundColor: col.value }}
                        />
                        <span>{col.label}</span>
                      </button>
                    ))}
                  </div>
                </div>

                {/* Direct Link Preview */}
                <div className="space-y-1.5">
                  <label className="block text-xs font-bold text-gray-500 uppercase tracking-wider">
                    Tautan Pemesanan Langsung:
                  </label>
                  <div className="flex items-center gap-2 bg-gray-50 border border-gray-200 rounded-xl p-2 text-xs">
                    <input
                      type="text"
                      readOnly
                      value={currentUrl}
                      className="flex-1 bg-transparent text-gray-600 font-mono text-[11px] truncate focus:outline-hidden"
                    />
                    <button
                      type="button"
                      onClick={handleCopyLink}
                      className="px-2.5 py-1 bg-white hover:bg-gray-100 border border-gray-200 rounded-lg text-gray-700 font-bold text-xs flex items-center gap-1 transition-colors cursor-pointer shrink-0 shadow-2xs"
                    >
                      {copied ? (
                        <>
                          <Check className="w-3 h-3 text-emerald-600" />
                          <span className="text-emerald-600">Disalin!</span>
                        </>
                      ) : (
                        <>
                          <Copy className="w-3 h-3 text-gray-500" />
                          <span>Salin</span>
                        </>
                      )}
                    </button>
                  </div>
                </div>

                {/* Instant Simulator Action */}
                <div className="pt-2">
                  <button
                    type="button"
                    onClick={handleOpenDirectSession}
                    className="w-full py-3 px-4 bg-amber-500 hover:bg-amber-600 text-white rounded-2xl font-bold text-xs sm:text-sm flex items-center justify-center gap-2 shadow-md shadow-amber-500/25 transition-all cursor-pointer"
                  >
                    <ExternalLink className="w-4 h-4" />
                    <span>Buka & Simulasikan Sesi {selectedTable} Sekarang</span>
                  </button>
                  <p className="text-[11px] text-gray-400 text-center mt-1.5">
                    Langsung mengaktifkan sesi meja ini di tampilan customer tanpa perlu scan fisik.
                  </p>
                </div>
              </div>

              {/* Right Column: Live Standee / Tent Card Preview (6 cols) */}
              <div className="md:col-span-6 flex flex-col items-center">
                <span className="text-xs font-bold text-gray-500 uppercase tracking-wider mb-2">
                  Pratinjau Standee Meja Akrilik (Siap Cetak)
                </span>

                {/* Standee Acrylic Card Container */}
                <div
                  id="print-table-standee"
                  className="w-full max-w-sm bg-white rounded-3xl border-2 border-amber-300 shadow-xl overflow-hidden p-6 flex flex-col items-center text-center relative"
                  style={{ minHeight: '440px' }}
                >
                  {/* Decorative top header accent */}
                  <div className="absolute top-0 inset-x-0 h-3 bg-gradient-to-r from-amber-400 via-amber-500 to-amber-600" />

                  {/* Brand & Logo */}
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
                    {selectedTable}
                  </div>

                  <p className="text-xs font-bold text-gray-800 mt-1">
                    Scan untuk Pesan Menu & Minuman
                  </p>
                  <p className="text-[11px] text-gray-500">
                    Tanpa antri ke kasir • Diantar langsung ke meja
                  </p>

                  {/* The QR Image */}
                  <div className="my-3 p-3 bg-white rounded-2xl border-2 border-dashed border-amber-300 shadow-inner">
                    {qrDataUrl ? (
                      <img
                        src={qrDataUrl}
                        alt={`QR Code ${selectedTable}`}
                        className="w-48 h-48 sm:w-52 sm:h-52 object-contain"
                      />
                    ) : (
                      <div className="w-48 h-48 flex items-center justify-center text-gray-400 text-xs">
                        Membuat QR...
                      </div>
                    )}
                  </div>

                  {/* 3 Step Instruction */}
                  <div className="w-full bg-amber-50/70 rounded-2xl p-2.5 border border-amber-200/80 text-[10px] text-left text-gray-700 space-y-1">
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
                      <span>Pilih menu minuman & topping favorit</span>
                    </div>
                    <div className="flex items-center gap-1.5 font-bold text-amber-900">
                      <span className="w-4 h-4 rounded-full bg-amber-500 text-white flex items-center justify-center text-[9px] font-black shrink-0">
                        3
                      </span>
                      <span>Konfirmasi pesanan dan santai, kami yang antar!</span>
                    </div>
                  </div>

                  {/* Footer Wi-Fi / Social */}
                  <div className="mt-3 pt-2 border-t border-gray-100 w-full flex items-center justify-between text-[10px] text-gray-500">
                    <span className="flex items-center gap-1">
                      <Wifi className="w-3 h-3 text-amber-600" /> Free WiFi: Mainstay
                    </span>
                    <span>IG: {storeIg}</span>
                  </div>
                </div>

                {/* Action Buttons for Standee */}
                <div className="flex items-center gap-2 mt-4 w-full max-w-sm">
                  <button
                    type="button"
                    onClick={handleDownloadQR}
                    className="flex-1 py-2.5 px-3 bg-white hover:bg-gray-50 border border-gray-300 text-gray-800 font-bold text-xs rounded-xl flex items-center justify-center gap-1.5 transition-colors cursor-pointer shadow-2xs"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>Unduh PNG</span>
                  </button>

                  <button
                    type="button"
                    onClick={handlePrint}
                    className="flex-1 py-2.5 px-3 bg-gray-900 hover:bg-black text-white font-bold text-xs rounded-xl flex items-center justify-center gap-1.5 transition-colors cursor-pointer shadow-xs"
                  >
                    <Printer className="w-3.5 h-3.5" />
                    <span>Cetak Standee</span>
                  </button>
                </div>
              </div>
            </div>
          ) : (
            /* Batch Multi-Table Grid View for Bulk Printing */
            <div className="space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 bg-amber-50 p-4 rounded-2xl border border-amber-200">
                <div>
                  <h3 className="font-bold text-sm text-amber-900">
                    Cetak Massal Standee Meja (Meja 01 s/d Meja 10)
                  </h3>
                  <p className="text-xs text-amber-800/80">
                    Cetak seluruh kartu QR meja sekaligus untuk ditempel pada akrilik meja kafe.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={handlePrint}
                  className="px-4 py-2 bg-amber-600 hover:bg-amber-700 text-white rounded-xl font-bold text-xs flex items-center gap-1.5 shadow-xs cursor-pointer shrink-0"
                >
                  <Printer className="w-4 h-4" />
                  <span>Cetak Semua (10 Meja)</span>
                </button>
              </div>

              {/* Grid of 10 Tables */}
              <div
                id="print-batch-container"
                className="grid grid-cols-2 md:grid-cols-3 gap-4"
              >
                {batchQrs.map((item) => (
                  <div
                    key={item.table}
                    className="bg-white p-4 rounded-2xl border-2 border-amber-200 flex flex-col items-center text-center shadow-xs"
                  >
                    <span className="text-[10px] font-bold text-gray-500 uppercase">
                      {storeName}
                    </span>
                    <span className="my-1 px-3 py-1 bg-amber-500 text-white font-black text-xs rounded-full">
                      {item.table}
                    </span>
                    <img
                      src={item.qrUrl}
                      alt={item.table}
                      className="w-32 h-32 object-contain my-2"
                    />
                    <span className="text-[11px] font-bold text-gray-800">
                      Scan untuk Pesan Menu
                    </span>
                    <span className="text-[9px] font-mono text-gray-400 mt-1">
                      {item.session}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Footer info */}
        <div className="p-3.5 bg-gray-50 border-t border-gray-100 flex items-center justify-between text-xs text-gray-500">
          <div className="flex items-center gap-1.5">
            <Sparkles className="w-3.5 h-3.5 text-amber-600" />
            <span>Format URL: ?table=[nama_meja]&session=[token_unik]</span>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-1.5 bg-gray-200 hover:bg-gray-300 text-gray-800 font-bold rounded-xl transition-colors cursor-pointer"
          >
            Tutup
          </button>
        </div>
      </div>
    </div>
  );
}
