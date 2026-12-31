import React, { useState, useEffect, useRef } from 'react';
import jsQR from 'jsqr';
import {
  X,
  Camera,
  QrCode,
  FlipHorizontal,
  Flashlight,
  Upload,
  Sparkles,
  CheckCircle2,
  AlertCircle,
  MapPin,
  Clock,
  ArrowRight,
  RefreshCw,
  Info,
  ChevronRight
} from 'lucide-react';
import { useStore } from '../../store';
import { useDataStore } from '../../dataStore';
import { parseTableQR, ParsedTableQR } from '../../lib/qrParser';
import { playOrderChime } from '../../lib/audio';

interface TableQRScannerModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccessScan?: (table: string, session?: string) => void;
  onOpenOrders?: () => void;
}

const QUICK_TEST_TABLES = [
  { table: 'Meja 01', session: 'SES-MEJA01-A1B2' },
  { table: 'Meja 03', session: 'SES-MEJA03-X8Y9' },
  { table: 'Meja 07', session: 'SES-MEJA07-K3M4' },
  { table: 'Meja VIP', session: 'SES-VIP-V1P9' },
  { table: 'Outdoor 02', session: 'SES-OUT02-R5T6' }
];

const AVAILABLE_MANUAL_TABLES = [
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

export default function TableQRScannerModal({
  isOpen,
  onClose,
  onSuccessScan,
  onOpenOrders
}: TableQRScannerModalProps) {
  const { setActiveTable, showToast, activeTable } = useStore();
  const { orders } = useDataStore();

  const [activeTab, setActiveTab] = useState<'camera' | 'manual'>('camera');
  const [cameraFacing, setCameraFacing] = useState<'environment' | 'user'>('environment');
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [torchEnabled, setTorchEnabled] = useState(false);
  const [hasTorch, setHasTorch] = useState(false);
  const [isScanning, setIsScanning] = useState(false);
  const [scannedResult, setScannedResult] = useState<ParsedTableQR | null>(null);
  const [fileScanning, setFileScanning] = useState(false);

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const animationFrameRef = useRef<number | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  // Stop camera stream safely
  const stopCamera = () => {
    if (animationFrameRef.current) {
      cancelAnimationFrame(animationFrameRef.current);
      animationFrameRef.current = null;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach(track => {
        try {
          track.stop();
        } catch (e) {
          // Ignore
        }
      });
      streamRef.current = null;
    }
    setIsScanning(false);
  };

  // Start camera stream
  const startCamera = async () => {
    stopCamera();
    setCameraError(null);
    setScannedResult(null);

    if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia) {
      setCameraError('Kamera tidak didukung oleh peramban atau perangkat Anda.');
      return;
    }

    try {
      // First attempt with preferred facing mode
      let stream: MediaStream;
      try {
        stream = await navigator.mediaDevices.getUserMedia({
          video: {
            facingMode: { ideal: cameraFacing },
            width: { ideal: 1280 },
            height: { ideal: 720 }
          },
          audio: false
        });
      } catch (err) {
        // Fallback with basic video constraint
        stream = await navigator.mediaDevices.getUserMedia({
          video: true,
          audio: false
        });
      }

      streamRef.current = stream;

      // Check if torch/flashlight is supported
      const track = stream.getVideoTracks()[0];
      if (track && 'getCapabilities' in track) {
        const capabilities = (track as any).getCapabilities?.() || {};
        setHasTorch(Boolean(capabilities.torch));
      } else {
        setHasTorch(false);
      }

      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        videoRef.current.setAttribute('playsinline', 'true');
        videoRef.current.muted = true;
        await videoRef.current.play().catch(() => {});
        setIsScanning(true);
        startScanLoop();
      }
    } catch (err: any) {
      console.warn('Camera access failed:', err);
      let errorMsg = 'Tidak dapat mengakses kamera perangkat.';
      if (err.name === 'NotAllowedError' || err.name === 'PermissionDeniedError') {
        errorMsg = 'Izin kamera ditolak. Silakan izinkan akses kamera di peramban Anda.';
      } else if (err.name === 'NotFoundError' || err.name === 'DevicesNotFoundError') {
        errorMsg = 'Kamera tidak ditemukan pada perangkat ini.';
      } else if (err.name === 'NotReadableError' || err.name === 'TrackStartError') {
        errorMsg = 'Kamera sedang digunakan oleh aplikasi lain.';
      }
      setCameraError(errorMsg);
      setIsScanning(false);
    }
  };

  // Continuous frame analysis loop
  const startScanLoop = () => {
    const scan = () => {
      if (!videoRef.current || !canvasRef.current) {
        animationFrameRef.current = requestAnimationFrame(scan);
        return;
      }

      const video = videoRef.current;
      const canvas = canvasRef.current;
      const ctx = canvas.getContext('2d', { willReadFrequently: true });

      if (video.readyState === video.HAVE_ENOUGH_DATA && ctx) {
        const width = video.videoWidth;
        const height = video.videoHeight;

        if (width > 0 && height > 0) {
          canvas.width = width;
          canvas.height = height;
          ctx.drawImage(video, 0, 0, width, height);

          // Get image data and search for QR code
          const imageData = ctx.getImageData(0, 0, width, height);
          const code = jsQR(imageData.data, imageData.width, imageData.height, {
            inversionAttempts: 'dontInvert'
          });

          if (code && code.data) {
            const parsed = parseTableQR(code.data);
            if (parsed) {
              handleSuccessfulScan(parsed);
              return; // Stop scanning loop
            }
          }
        }
      }

      animationFrameRef.current = requestAnimationFrame(scan);
    };

    animationFrameRef.current = requestAnimationFrame(scan);
  };

  const handleSuccessfulScan = (result: ParsedTableQR) => {
    stopCamera();
    setScannedResult(result);

    // Audio & haptic feedback
    try {
      playOrderChime({ type: 'ping', volume: 0.5 });
      if (typeof navigator !== 'undefined' && 'vibrate' in navigator) {
        navigator.vibrate([40, 60, 40]);
      }
    } catch (e) {
      // Ignore
    }
  };

  // Flip torch
  const toggleTorch = async () => {
    if (!streamRef.current) return;
    const track = streamRef.current.getVideoTracks()[0];
    if (track && hasTorch) {
      try {
        const nextTorch = !torchEnabled;
        await (track as any).applyConstraints({
          advanced: [{ torch: nextTorch }]
        });
        setTorchEnabled(nextTorch);
      } catch (e) {
        console.warn('Torch toggle failed:', e);
      }
    }
  };

  // Flip camera between front and back
  const flipCamera = () => {
    setCameraFacing(prev => (prev === 'environment' ? 'user' : 'environment'));
  };

  // Handle uploaded image scan fallback
  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setFileScanning(true);
    const reader = new FileReader();

    reader.onload = event => {
      const img = new Image();
      img.onload = () => {
        const canvas = document.createElement('canvas');
        canvas.width = img.width;
        canvas.height = img.height;
        const ctx = canvas.getContext('2d');
        if (ctx) {
          ctx.drawImage(img, 0, 0);
          const imageData = ctx.getImageData(0, 0, img.width, img.height);
          const code = jsQR(imageData.data, imageData.width, imageData.height, {
            inversionAttempts: 'attemptBoth'
          });

          if (code && code.data) {
            const parsed = parseTableQR(code.data);
            if (parsed) {
              handleSuccessfulScan(parsed);
              setFileScanning(false);
              return;
            }
          }
        }
        setFileScanning(false);
        alert('QR Code tidak terdeteksi pada gambar ini. Silakan coba gambar dengan pencahayaan yang lebih jelas.');
      };
      img.src = event.target?.result as string;
    };

    reader.readAsDataURL(file);
    // Reset input
    e.target.value = '';
  };

  // Apply scanned table
  const applyTableSession = (openOrdersTab = false) => {
    if (!scannedResult) return;

    setActiveTable(scannedResult.table, scannedResult.session);
    showToast(`Berhasil terhubung ke ${scannedResult.table}!`);

    if (onSuccessScan) {
      onSuccessScan(scannedResult.table, scannedResult.session);
    }

    onClose();

    if (openOrdersTab && onOpenOrders) {
      onOpenOrders();
    }
  };

  // Quick manual select
  const handleSelectManualTable = (table: string) => {
    const genSession = `SES-${table.replace(/\s+/g, '')}-${Date.now().toString(36).substring(2, 7).toUpperCase()}`;
    handleSuccessfulScan({ table, session: genSession, rawText: table });
  };

  // Mount/Unmount effects
  useEffect(() => {
    if (isOpen && activeTab === 'camera' && !scannedResult) {
      startCamera();
    } else {
      stopCamera();
    }

    return () => {
      stopCamera();
    };
  }, [isOpen, activeTab, cameraFacing]);

  if (!isOpen) return null;

  // Check if there are active orders at this table
  const activeOrdersForScannedTable = scannedResult
    ? orders.filter(o => o.tableNumber === scannedResult.table && o.status !== 'Completed' && o.status !== 'Void')
    : [];

  return (
    <div className="fixed inset-0 bg-black/75 z-50 flex items-center justify-center p-3 sm:p-4 backdrop-blur-sm animate-in fade-in duration-200">
      <div className="bg-white rounded-3xl max-w-md w-full overflow-hidden flex flex-col shadow-2xl border border-gray-100 relative">
        {/* Modal Top Header */}
        <div className="p-4 bg-gradient-to-r from-purple-600 via-purple-700 to-indigo-700 text-white flex justify-between items-center">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-white/20 flex items-center justify-center shadow-inner">
              <QrCode className="w-5 h-5 text-white" />
            </div>
            <div>
              <h2 className="font-bold text-base leading-tight">Pindai QR Meja</h2>
              <p className="text-xs text-purple-200">Buka menu meja atau gabung sesi pesanan</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-full hover:bg-white/20 transition-colors text-white cursor-pointer"
            title="Tutup"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Tab Toggle (Kamera vs Input Manual) */}
        {!scannedResult && (
          <div className="flex border-b border-gray-100 bg-gray-50/80 p-1.5 gap-1.5 text-xs font-bold">
            <button
              type="button"
              onClick={() => {
                setActiveTab('camera');
                setCameraError(null);
              }}
              className={`flex-1 py-2 rounded-xl flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
                activeTab === 'camera'
                  ? 'bg-white text-purple-700 shadow-2xs'
                  : 'text-gray-500 hover:text-gray-800'
              }`}
            >
              <Camera className="w-3.5 h-3.5" />
              <span>Kamera Pindai</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setActiveTab('manual');
                stopCamera();
              }}
              className={`flex-1 py-2 rounded-xl flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
                activeTab === 'manual'
                  ? 'bg-white text-purple-700 shadow-2xs'
                  : 'text-gray-500 hover:text-gray-800'
              }`}
            >
              <MapPin className="w-3.5 h-3.5" />
              <span>Pilih Meja Manual</span>
            </button>
          </div>
        )}

        {/* Body Content */}
        <div className="p-4 space-y-4 max-h-[75vh] overflow-y-auto">
          {/* SUCCESS RESULT VIEW */}
          {scannedResult ? (
            <div className="space-y-4 py-2 animate-in zoom-in-95 duration-200">
              <div className="text-center space-y-2">
                <div className="w-16 h-16 bg-emerald-100 text-emerald-600 rounded-full flex items-center justify-center mx-auto shadow-sm">
                  <CheckCircle2 className="w-9 h-9 stroke-[2.5]" />
                </div>
                <div>
                  <div className="text-xs font-bold uppercase tracking-wider text-emerald-700">
                    QR Meja Terdeteksi!
                  </div>
                  <h3 className="text-2xl font-black text-gray-900 tracking-tight mt-0.5">
                    {scannedResult.table}
                  </h3>
                  {scannedResult.session && (
                    <div className="inline-flex items-center gap-1 text-xs font-mono text-purple-700 bg-purple-50 px-2.5 py-0.5 rounded-full border border-purple-200 mt-1 font-bold">
                      <span>Token: #{scannedResult.session}</span>
                    </div>
                  )}
                </div>
              </div>

              {/* Existing Orders Status at this Table */}
              {activeOrdersForScannedTable.length > 0 ? (
                <div className="bg-amber-50 border border-amber-200 rounded-2xl p-3 text-xs text-amber-900 space-y-1">
                  <div className="font-bold flex items-center gap-1.5 text-amber-800">
                    <Clock className="w-4 h-4" />
                    <span>Ditemukan {activeOrdersForScannedTable.length} Pesanan Berjalan di Meja Ini:</span>
                  </div>
                  <div className="space-y-1 pt-1">
                    {activeOrdersForScannedTable.slice(0, 2).map(o => (
                      <div key={o.id} className="flex justify-between items-center text-[11px] bg-white/70 p-1.5 rounded-lg">
                        <span className="font-mono font-bold">#{o.id} ({o.customerName || 'Pelanggan'})</span>
                        <span className="font-bold text-amber-700">
                          {o.status === 'Cooking' ? 'Sedang Dimasak' : 'Menunggu Konfirmasi'}
                        </span>
                      </div>
                    ))}
                  </div>
                  <p className="text-[10px] text-amber-700/80 pt-1">
                    Anda dapat memesan tambahan minuman atau memantau status pesanan bersama.
                  </p>
                </div>
              ) : (
                <div className="bg-purple-50/70 border border-purple-100 rounded-2xl p-3 text-xs text-purple-900 text-center">
                  <span className="font-medium">
                    Meja siap digunakan! Semua pesanan yang Anda buat akan langsung diantar ke{' '}
                    <strong className="font-bold">{scannedResult.table}</strong>.
                  </span>
                </div>
              )}

              {/* Action Buttons */}
              <div className="space-y-2 pt-2">
                <button
                  type="button"
                  onClick={() => applyTableSession(false)}
                  className="w-full py-3 px-4 rounded-2xl bg-gradient-to-r from-purple-600 to-indigo-600 hover:from-purple-700 hover:to-indigo-700 text-white font-bold text-sm shadow-md shadow-purple-600/25 flex items-center justify-center gap-2 transition-all cursor-pointer"
                >
                  <span>Buka Menu & Mulai Pesan</span>
                  <ArrowRight className="w-4 h-4" />
                </button>

                {activeOrdersForScannedTable.length > 0 && (
                  <button
                    type="button"
                    onClick={() => applyTableSession(true)}
                    className="w-full py-2.5 px-4 rounded-2xl bg-amber-100 hover:bg-amber-200 text-amber-900 font-bold text-xs flex items-center justify-center gap-2 transition-colors cursor-pointer border border-amber-200"
                  >
                    <Clock className="w-4 h-4 text-amber-700" />
                    <span>Gabung & Pantau Pesanan Meja Ini</span>
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => {
                    setScannedResult(null);
                    if (activeTab === 'camera') startCamera();
                  }}
                  className="w-full py-2 text-xs font-bold text-gray-500 hover:text-gray-800 transition-colors cursor-pointer"
                >
                  Pindai Ulang Meja Lain
                </button>
              </div>
            </div>
          ) : activeTab === 'camera' ? (
            /* CAMERA SCANNER VIEW */
            <div className="space-y-3">
              {cameraError ? (
                <div className="p-4 rounded-2xl bg-rose-50 border border-rose-200 text-rose-800 text-xs space-y-3">
                  <div className="flex items-start gap-2">
                    <AlertCircle className="w-5 h-5 text-rose-600 shrink-0 mt-0.5" />
                    <div>
                      <div className="font-bold text-rose-950">Akses Kamera Terkendala</div>
                      <div className="text-rose-700 mt-0.5">{cameraError}</div>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() => startCamera()}
                      className="py-2 px-3 bg-white hover:bg-rose-100 text-rose-800 font-bold rounded-xl border border-rose-200 flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      <RefreshCw className="w-3.5 h-3.5" />
                      <span>Coba Lagi</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => fileInputRef.current?.click()}
                      className="py-2 px-3 bg-purple-600 hover:bg-purple-700 text-white font-bold rounded-xl flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      <Upload className="w-3.5 h-3.5" />
                      <span>Unggah Gambar</span>
                    </button>
                  </div>
                </div>
              ) : (
                /* LIVE VIDEO CONTAINER */
                <div className="relative aspect-square w-full rounded-2xl overflow-hidden bg-black shadow-inner flex items-center justify-center">
                  <video
                    ref={videoRef}
                    className="w-full h-full object-cover"
                    playsInline
                    muted
                  />
                  <canvas ref={canvasRef} className="hidden" />

                  {/* Scanner Viewfinder Box & Laser Overlay */}
                  <div className="absolute inset-0 pointer-events-none flex items-center justify-center">
                    {/* Darkened corner mask */}
                    <div className="w-60 h-60 border-2 border-white/80 rounded-3xl relative shadow-[0_0_0_9999px_rgba(0,0,0,0.45)]">
                      {/* Four Corner Accents */}
                      <div className="absolute -top-1 -left-1 w-6 h-6 border-t-4 border-l-4 border-amber-400 rounded-tl-xl" />
                      <div className="absolute -top-1 -right-1 w-6 h-6 border-t-4 border-r-4 border-amber-400 rounded-tr-xl" />
                      <div className="absolute -bottom-1 -left-1 w-6 h-6 border-b-4 border-l-4 border-amber-400 rounded-bl-xl" />
                      <div className="absolute -bottom-1 -right-1 w-6 h-6 border-b-4 border-r-4 border-amber-400 rounded-br-xl" />

                      {/* Moving laser scan beam */}
                      {isScanning && (
                        <div className="w-full h-0.5 bg-gradient-to-r from-transparent via-amber-400 to-transparent shadow-[0_0_8px_#f59e0b] animate-[bounce_2s_infinite] absolute top-1/2 -translate-y-1/2" />
                      )}
                    </div>
                  </div>

                  {/* Camera Control Overlays (Torch & Flip) */}
                  <div className="absolute top-3 right-3 flex items-center gap-2 z-10">
                    {hasTorch && (
                      <button
                        type="button"
                        onClick={toggleTorch}
                        className={`p-2.5 rounded-full backdrop-blur-md transition-colors cursor-pointer ${
                          torchEnabled ? 'bg-amber-400 text-gray-900 shadow-md' : 'bg-black/50 text-white hover:bg-black/70'
                        }`}
                        title="Senter"
                      >
                        <Flashlight className="w-4 h-4" />
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={flipCamera}
                      className="p-2.5 rounded-full bg-black/50 hover:bg-black/70 text-white backdrop-blur-md transition-colors cursor-pointer"
                      title="Ganti Kamera Depan/Belakang"
                    >
                      <FlipHorizontal className="w-4 h-4" />
                    </button>
                  </div>

                  {/* Instruction pill at bottom */}
                  <div className="absolute bottom-3 left-1/2 -translate-x-1/2 px-3 py-1.5 rounded-full bg-black/60 backdrop-blur-md text-white text-[11px] font-medium whitespace-nowrap">
                    Arahkan kamera ke QR Code Meja
                  </div>
                </div>
              )}

              {/* Upload QR Image Fallback */}
              <div className="flex items-center justify-between pt-1">
                <button
                  type="button"
                  disabled={fileScanning}
                  onClick={() => fileInputRef.current?.click()}
                  className="w-full py-2 px-3 rounded-xl bg-gray-100 hover:bg-gray-200 text-gray-700 text-xs font-bold transition-colors cursor-pointer flex items-center justify-center gap-1.5"
                >
                  <Upload className="w-3.5 h-3.5 text-gray-500" />
                  <span>{fileScanning ? 'Memindai Gambar...' : 'Unggah Foto QR dari Galeri'}</span>
                </button>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/*"
                  onChange={handleFileUpload}
                  className="hidden"
                />
              </div>

              {/* Quick Test Demo Bar for instant evaluation */}
              <div className="bg-purple-50/70 border border-purple-200/70 rounded-2xl p-3 space-y-2">
                <div className="flex items-center justify-between">
                  <div className="text-[11px] font-bold text-purple-950 flex items-center gap-1">
                    <Sparkles className="w-3.5 h-3.5 text-purple-600" />
                    <span>Uji Coba Cepat (Simulasi Scan Meja)</span>
                  </div>
                  <span className="text-[10px] text-purple-600 font-semibold">1-Klik Test</span>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {QUICK_TEST_TABLES.map(t => (
                    <button
                      key={t.table}
                      type="button"
                      onClick={() => handleSuccessfulScan({ table: t.table, session: t.session, rawText: t.table })}
                      className="px-2.5 py-1 rounded-lg bg-white hover:bg-purple-600 hover:text-white text-purple-900 border border-purple-200 text-xs font-bold transition-all shadow-2xs cursor-pointer"
                    >
                      {t.table}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          ) : (
            /* MANUAL SELECT TABLE VIEW */
            <div className="space-y-3">
              <div className="text-xs text-gray-500 flex items-center gap-1.5">
                <Info className="w-4 h-4 text-purple-600 shrink-0" />
                <span>Pilih nomor meja tempat Anda duduk untuk menghubungkan pesanan langsung:</span>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                {AVAILABLE_MANUAL_TABLES.map(table => (
                  <button
                    key={table}
                    type="button"
                    onClick={() => handleSelectManualTable(table)}
                    className={`p-3 rounded-xl border text-xs font-bold transition-all flex items-center justify-between cursor-pointer ${
                      activeTable === table
                        ? 'bg-purple-100 border-purple-400 text-purple-950 shadow-2xs'
                        : 'bg-white hover:bg-purple-50 hover:border-purple-300 text-gray-800 border-gray-200'
                    }`}
                  >
                    <span>{table}</span>
                    <ChevronRight className="w-3.5 h-3.5 text-purple-500" />
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="p-3 border-t border-gray-100 bg-gray-50 flex items-center justify-between text-xs text-gray-500">
          <span className="truncate">
            {activeTable ? `Meja aktif: ${activeTable}` : 'Belum ada meja terhubung'}
          </span>
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-1.5 rounded-xl bg-gray-200 hover:bg-gray-300 text-gray-800 font-bold transition-colors cursor-pointer shrink-0"
          >
            Tutup
          </button>
        </div>
      </div>
    </div>
  );
}
