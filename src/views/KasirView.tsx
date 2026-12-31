import React, { useState, useEffect, useRef } from 'react';
import { useStore } from '../store';
import { useDataStore } from '../dataStore';
import {
  Camera,
  Check,
  Clock,
  Edit3,
  FileText,
  Printer,
  Trash2,
  X,
  Search,
  Volume2,
  VolumeX,
  Wallet,
  Calendar,
  Phone,
  AlertTriangle,
  ShoppingBag,
  RotateCcw,
  Sparkles,
  UserCheck,
  Share2,
  Package,
  QrCode,
  Bell,
  SlidersHorizontal,
  Maximize2,
  Minimize2,
  Flame,
  Play,
  ChevronDown,
  ChevronUp,
  UtensilsCrossed,
  AlertCircle
} from 'lucide-react';
import { addRecord, updateRecord, deleteRecord, setRecordWithId, generateOrderId } from '../lib/db';
import { Order, CartItem, HeldBill, Staff } from '../types';
import { DrinkVisual } from '../components/DrinkPlaceholder';
import ThermalReceiptModal from '../components/ThermalReceiptModal';
import ShiftClosingModal from '../components/ShiftClosingModal';
import AttendanceModal from '../components/AttendanceModal';
import KasirInventoryTab from '../components/kasir/KasirInventoryTab';
import KasirOrderHistoryTab from '../components/kasir/KasirOrderHistoryTab';
import { logStaffActivity } from '../lib/activityLogger';
import TableQRGeneratorModal from '../components/TableQRGeneratorModal';
import KasirTableQRTab from '../components/kasir/KasirTableQRTab';
import IncomingOrderAlert from '../components/kasir/IncomingOrderAlert';
import NotificationSettingsModal from '../components/kasir/NotificationSettingsModal';
import TimeSinceOrderBadge from '../components/kasir/TimeSinceOrderBadge';
import OrderVisualTimer from '../components/kasir/OrderVisualTimer';
import KitchenWorkflowTab from '../components/kasir/KitchenWorkflowTab';
import { KitchenStatus } from '../components/kasir/KitchenStatusFilter';
import OrderTagSelector from '../components/kasir/OrderTagSelector';
import {
  playOrderChime,
  playSubtleOrderAlert,
  resumeAudioContext,
  isAudioContextUnlocked,
  ChimeToneType,
  CHIME_TONE_LABELS
} from '../lib/audio';

export default function KasirView() {
  const { currentUser, settings, showToast } = useStore();
  const { orders, heldBills, staff, inventory } = useDataStore();

  const [activeTab, setActiveTab] = useState<'pos' | 'tab1' | 'tab2' | 'tab3' | 'history' | 'po' | 'inventory' | 'tables'>('pos');
  const [kitchenStatusFilter, setKitchenStatusFilter] = useState<KitchenStatus>('Pending');
  
  // Persistent sound notification states
  const [audioEnabled, setAudioEnabled] = useState<boolean>(() => {
    if (typeof window !== 'undefined') {
      const saved = localStorage.getItem('kasir_audio_enabled');
      if (saved !== null) return saved === 'true';
    }
    return true;
  });
  const [chimeType, setChimeType] = useState<ChimeToneType>(() => {
    if (typeof window !== 'undefined') {
      const saved = localStorage.getItem('kasir_chime_type');
      if (saved) return saved as ChimeToneType;
    }
    return 'bell';
  });
  const [chimeVolume, setChimeVolume] = useState<number>(() => {
    if (typeof window !== 'undefined') {
      const saved = localStorage.getItem('kasir_chime_volume');
      if (saved) return parseFloat(saved);
    }
    return 0.70;
  });
  const [chimeRepeat, setChimeRepeat] = useState<number>(() => {
    if (typeof window !== 'undefined') {
      const saved = localStorage.getItem('kasir_chime_repeat');
      if (saved) return parseInt(saved, 10);
    }
    return 1;
  });

  const [isAudioUnlocked, setIsAudioUnlocked] = useState(false);
  const [isPlayingSoundAnim, setIsPlayingSoundAnim] = useState(false);
  const [dismissedAudioBanner, setDismissedAudioBanner] = useState(false);

  const [showShiftClosing, setShowShiftClosing] = useState(false);
  const [showAttendanceModal, setShowAttendanceModal] = useState(false);
  const [showTableQRModal, setShowTableQRModal] = useState(false);
  const [showNotificationSettings, setShowNotificationSettings] = useState(false);

  // Real-time notification system states
  const [incomingAlertOrders, setIncomingAlertOrders] = useState<Order[]>([]);
  const [highlightedOrderId, setHighlightedOrderId] = useState<string | null>(null);

  // Full Screen / KDS Mode state
  const [isFullScreen, setIsFullScreen] = useState(false);

  // Selected order for thermal receipt printing
  const [selectedReceiptOrder, setSelectedReceiptOrder] = useState<Order | null>(null);
  const [receiptMode, setReceiptMode] = useState<'customer' | 'kitchen'>('customer');

  // Track known orders to detect newly arrived customer orders
  const isInitialMountRef = useRef(true);
  const processedOrderIdsRef = useRef<Set<string>>(new Set());

  // Unlock / resume Web Audio API and monitor browser permission
  useEffect(() => {
    const updateUnlockedStatus = () => {
      setIsAudioUnlocked(isAudioContextUnlocked());
    };
    updateUnlockedStatus();

    const handleFirstGesture = () => {
      resumeAudioContext().then(() => {
        setIsAudioUnlocked(isAudioContextUnlocked());
      });
    };

    window.addEventListener('click', handleFirstGesture, { capture: true, passive: true });
    window.addEventListener('touchstart', handleFirstGesture, { capture: true, passive: true });
    window.addEventListener('keydown', handleFirstGesture, { capture: true, passive: true });

    return () => {
      window.removeEventListener('click', handleFirstGesture);
      window.removeEventListener('touchstart', handleFirstGesture);
      window.removeEventListener('keydown', handleFirstGesture);
    };
  }, []);

  // Persist sound notification preferences
  useEffect(() => {
    if (typeof window !== 'undefined') {
      localStorage.setItem('kasir_audio_enabled', String(audioEnabled));
    }
  }, [audioEnabled]);

  useEffect(() => {
    if (typeof window !== 'undefined') {
      localStorage.setItem('kasir_chime_type', chimeType);
    }
  }, [chimeType]);

  useEffect(() => {
    if (typeof window !== 'undefined') {
      localStorage.setItem('kasir_chime_volume', String(chimeVolume));
    }
  }, [chimeVolume]);

  useEffect(() => {
    if (typeof window !== 'undefined') {
      localStorage.setItem('kasir_chime_repeat', String(chimeRepeat));
    }
  }, [chimeRepeat]);

  const handleUnlockAndTestAudio = () => {
    resumeAudioContext().then(() => {
      setIsAudioUnlocked(true);
      setIsPlayingSoundAnim(true);
      playOrderChime({ type: chimeType, volume: chimeVolume, repeat: chimeRepeat });
      showToast(`🔊 Bunyi notifikasi (${CHIME_TONE_LABELS[chimeType]?.label}) aktif & siap berbunyi!`);
      setTimeout(() => setIsPlayingSoundAnim(false), 1400);
    });
  };

  const handleTestChimeSound = () => {
    setIsPlayingSoundAnim(true);
    resumeAudioContext().then(() => {
      setIsAudioUnlocked(true);
      playOrderChime({ type: chimeType, volume: chimeVolume, repeat: chimeRepeat });
      showToast(`🔊 Memutar tes nada: ${CHIME_TONE_LABELS[chimeType]?.label || chimeType}`);
      setTimeout(() => setIsPlayingSoundAnim(false), 1400);
    });
  };

  const pendingCount = orders.filter(o => o.status === 'Pending').length;
  const cookingCount = orders.filter(o => o.status === 'Cooking').length;
  const readyCount = orders.filter(o => o.status === 'Ready').length;
  const completedCount = orders.filter(o => o.status === 'Completed').length;
  const allActiveCount = pendingCount + cookingCount + readyCount;
  const poCount = orders.filter(o => o.type === 'Pre-Order' && o.status !== 'Completed' && o.status !== 'Void').length;
  const lowStockIngredientCount = inventory.filter(item => item.quantity <= (item.minThreshold || 5)).length;

  // Trigger sound and UI notification for incoming customer order
  const triggerIncomingOrderNotification = (order: Order) => {
    // Add to alert queue (prevent duplicates)
    setIncomingAlertOrders(prev => {
      if (prev.some(o => o.id === order.id)) return prev;
      return [order, ...prev];
    });

    if (audioEnabled) {
      setIsPlayingSoundAnim(true);
      resumeAudioContext()
        .then(() => {
          setIsAudioUnlocked(true);
          playOrderChime({ type: chimeType, volume: chimeVolume, repeat: chimeRepeat });
        })
        .catch(() => {
          playOrderChime({ type: chimeType, volume: chimeVolume, repeat: chimeRepeat });
        })
        .finally(() => {
          setTimeout(() => setIsPlayingSoundAnim(false), 1500);
        });
    }

    const originText = order.tableNumber
      ? `Meja ${order.tableNumber}`
      : order.customerName
      ? `dari ${order.customerName}`
      : 'Perangkat Pelanggan';

    showToast(`🔔 Pesanan baru masuk (${originText}) #${order.id}`);
  };

  // 1. Firebase synchronized orders watcher
  useEffect(() => {
    if (orders.length === 0) return;

    if (isInitialMountRef.current) {
      // First load: memorize all existing order IDs so we never alert for past orders
      orders.forEach(o => processedOrderIdsRef.current.add(o.id));
      isInitialMountRef.current = false;
      return;
    }

    // Find any new pending orders that arrived
    const newIncoming = orders.filter(o => {
      if (processedOrderIdsRef.current.has(o.id)) return false;
      // Mark as seen so we don't notify twice
      processedOrderIdsRef.current.add(o.id);

      // Only notify for pending status (incoming customer / QR / self orders)
      if (o.status !== 'Pending') return false;

      return true;
    });

    if (newIncoming.length > 0) {
      newIncoming.forEach(order => {
        triggerIncomingOrderNotification(order);
      });
    }
  }, [orders, audioEnabled, chimeType, chimeVolume]);

  // 2. Listen for local and cross-tab real-time broadcast events
  useEffect(() => {
    const handleCustomOrder = (e: any) => {
      const order = e.detail as Order;
      if (order && !processedOrderIdsRef.current.has(order.id)) {
        processedOrderIdsRef.current.add(order.id);
        triggerIncomingOrderNotification(order);
      }
    };

    window.addEventListener('mainstay_customer_order', handleCustomOrder);

    let bc: BroadcastChannel | null = null;
    try {
      if (typeof window !== 'undefined' && 'BroadcastChannel' in window) {
        bc = new BroadcastChannel('mainstay_orders_channel');
        bc.onmessage = (event) => {
          if (event.data?.type === 'NEW_CUSTOMER_ORDER' && event.data?.order) {
            const order = event.data.order as Order;
            if (!processedOrderIdsRef.current.has(order.id)) {
              processedOrderIdsRef.current.add(order.id);
              triggerIncomingOrderNotification(order);
            }
          }
        };
      }
    } catch (bcErr) {
      console.warn('BroadcastChannel error:', bcErr);
    }

    return () => {
      window.removeEventListener('mainstay_customer_order', handleCustomOrder);
      if (bc) bc.close();
    };
  }, [audioEnabled, chimeType, chimeVolume]);

  const handleViewIncomingOrder = (orderId: string) => {
    setActiveTab('tab1');
    setKitchenStatusFilter('Pending');
    setHighlightedOrderId(orderId);
    setIncomingAlertOrders(prev => prev.filter(o => o.id !== orderId));
    // Clear highlight after 7 seconds
    setTimeout(() => {
      setHighlightedOrderId(null);
    }, 7000);
  };

  const handleDismissAlert = (orderId?: string) => {
    if (orderId) {
      setIncomingAlertOrders(prev => prev.filter(o => o.id !== orderId));
    } else {
      setIncomingAlertOrders([]);
    }
  };

  // Full Screen Mode Toggler (for tablets & kitchen display)
  const toggleFullScreen = async () => {
    const next = !isFullScreen;
    setIsFullScreen(next);
    if (next) {
      // If on non-order tab when entering fullscreen, switch to Kitchen view
      if (activeTab === 'inventory' || activeTab === 'tables' || activeTab === 'po') {
        setActiveTab('tab1');
        setKitchenStatusFilter('Pending');
      }
      try {
        if (document.documentElement.requestFullscreen) {
          await document.documentElement.requestFullscreen().catch(() => {});
        }
      } catch {
        // graceful fallback in restricted iframe
      }
      showToast('Mode Layar Penuh Dapur Aktif (Fokus Pesanan)');
    } else {
      try {
        if (document.fullscreenElement && document.exitFullscreen) {
          await document.exitFullscreen().catch(() => {});
        }
      } catch {
        // graceful fallback
      }
      showToast('Keluar dari Mode Layar Penuh');
    }
  };

  // Sync with native fullscreen changes (e.g. user pressed ESC or exited via browser UI)
  useEffect(() => {
    const handleFullscreenChange = () => {
      if (!document.fullscreenElement && isFullScreen) {
        setIsFullScreen(false);
      }
    };
    document.addEventListener('fullscreenchange', handleFullscreenChange);
    return () => {
      document.removeEventListener('fullscreenchange', handleFullscreenChange);
    };
  }, [isFullScreen]);

  // Keyboard shortcut: Press 'F' to toggle Full Screen (when not typing in an input field)
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement;
      const isInput = target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.tagName === 'SELECT');
      if (isInput) return;

      if (e.key === 'f' || e.key === 'F') {
        e.preventDefault();
        toggleFullScreen();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isFullScreen, activeTab]);

  const currentStaffObj = typeof currentUser === 'object' && currentUser !== null ? (currentUser as Staff) : null;

  return (
    <div
      id="kasir-view-container"
      className={`flex flex-col bg-gray-100 transition-all duration-200 ${
        isFullScreen
          ? 'fixed inset-0 z-50 h-screen w-screen overflow-hidden'
          : 'h-[calc(100vh-4rem)]'
      }`}
    >
      {/* Top Kasir Header Bar */}
      {isFullScreen ? (
        /* Streamlined Kitchen / KDS Full Screen Bar (Hiding non-essential menus) */
        <div
          id="kasir-fullscreen-header"
          className="bg-gray-900 text-white px-3 sm:px-4 py-2 flex items-center justify-between gap-3 shadow-md border-b border-gray-800 shrink-0 select-none"
        >
          {/* Left: KDS Indicator + Status Navigation */}
          <div className="flex items-center gap-2 sm:gap-3 overflow-x-auto no-scrollbar">
            <div className="flex items-center gap-2 pr-2.5 border-r border-gray-700/80 shrink-0">
              <div className="w-2.5 h-2.5 rounded-full bg-emerald-400 animate-pulse" />
              <span className="font-black text-xs sm:text-sm tracking-wide text-amber-400 uppercase flex items-center gap-1.5">
                <Flame className="w-4 h-4 text-amber-400 fill-amber-400/30" />
                <span>KDS Dapur</span>
              </span>
            </div>

            {/* Quick Status Buttons */}
            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                id="kds-filter-pending-btn"
                onClick={() => {
                  setActiveTab('tab1');
                  setKitchenStatusFilter('Pending');
                }}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer ${
                  (activeTab === 'tab1' || activeTab === 'tab2' || activeTab === 'tab3') && kitchenStatusFilter === 'Pending'
                    ? 'bg-amber-500 text-white shadow-xs ring-1 ring-amber-300'
                    : 'bg-gray-800 text-gray-300 hover:bg-gray-700'
                }`}
              >
                <span>Menunggu</span>
                <span
                  className={`text-[10px] px-1.5 py-0.2 rounded-full font-black ${
                    kitchenStatusFilter === 'Pending' ? 'bg-white text-amber-800' : 'bg-gray-700 text-amber-300'
                  } ${pendingCount > 0 ? 'animate-pulse' : ''}`}
                >
                  {pendingCount}
                </span>
              </button>

              <button
                type="button"
                id="kds-filter-preparing-btn"
                onClick={() => {
                  setActiveTab('tab2');
                  setKitchenStatusFilter('Preparing');
                }}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer ${
                  (activeTab === 'tab1' || activeTab === 'tab2' || activeTab === 'tab3') && kitchenStatusFilter === 'Preparing'
                    ? 'bg-blue-600 text-white shadow-xs ring-1 ring-blue-300'
                    : 'bg-gray-800 text-gray-300 hover:bg-gray-700'
                }`}
              >
                <span>Dimasak</span>
                <span
                  className={`text-[10px] px-1.5 py-0.2 rounded-full font-black ${
                    kitchenStatusFilter === 'Preparing' ? 'bg-white text-blue-800' : 'bg-gray-700 text-blue-300'
                  }`}
                >
                  {cookingCount}
                </span>
              </button>

              <button
                type="button"
                id="kds-filter-ready-btn"
                onClick={() => {
                  setActiveTab('tab2');
                  setKitchenStatusFilter('Ready');
                }}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer ${
                  (activeTab === 'tab1' || activeTab === 'tab2' || activeTab === 'tab3') && kitchenStatusFilter === 'Ready'
                    ? 'bg-teal-600 text-white shadow-xs ring-1 ring-teal-300'
                    : 'bg-gray-800 text-gray-300 hover:bg-gray-700'
                }`}
              >
                <span>Siap Saji</span>
                <span
                  className={`text-[10px] px-1.5 py-0.2 rounded-full font-black ${
                    kitchenStatusFilter === 'Ready' ? 'bg-white text-teal-900' : 'bg-gray-700 text-teal-300'
                  } ${readyCount > 0 ? 'animate-bounce' : ''}`}
                >
                  {readyCount}
                </span>
              </button>

              <button
                type="button"
                id="kds-filter-completed-btn"
                onClick={() => {
                  setActiveTab('tab3');
                  setKitchenStatusFilter('Completed');
                }}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer ${
                  (activeTab === 'tab1' || activeTab === 'tab2' || activeTab === 'tab3') && kitchenStatusFilter === 'Completed'
                    ? 'bg-emerald-600 text-white shadow-xs ring-1 ring-emerald-300'
                    : 'bg-gray-800 text-gray-300 hover:bg-gray-700'
                }`}
              >
                <span>Selesai</span>
                <span
                  className={`text-[10px] px-1.5 py-0.2 rounded-full font-black ${
                    kitchenStatusFilter === 'Completed' ? 'bg-white text-emerald-800' : 'bg-gray-700 text-emerald-300'
                  }`}
                >
                  {completedCount}
                </span>
              </button>

              <button
                type="button"
                id="kds-filter-all-active-btn"
                onClick={() => {
                  setActiveTab('tab1');
                  setKitchenStatusFilter('AllActive');
                }}
                className={`px-2.5 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                  (activeTab === 'tab1' || activeTab === 'tab2' || activeTab === 'tab3') && kitchenStatusFilter === 'AllActive'
                    ? 'bg-amber-600 text-white ring-1 ring-amber-400'
                    : 'bg-gray-800 text-amber-200 hover:bg-gray-700'
                }`}
                title="Semua pesanan aktif (Menunggu + Dimasak + Siap Saji)"
              >
                Semua Aktif ({allActiveCount})
              </button>

              <button
                type="button"
                id="kds-filter-all-btn"
                onClick={() => {
                  setActiveTab('tab1');
                  setKitchenStatusFilter('All');
                }}
                className={`px-2.5 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                  (activeTab === 'tab1' || activeTab === 'tab2' || activeTab === 'tab3') && kitchenStatusFilter === 'All'
                    ? 'bg-gray-700 text-white ring-1 ring-gray-500'
                    : 'bg-gray-800 text-gray-400 hover:bg-gray-700'
                }`}
              >
                Semua
              </button>

              <button
                type="button"
                id="kds-tab-pos-btn"
                onClick={() => setActiveTab('pos')}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer ml-1 ${
                  activeTab === 'pos'
                    ? 'bg-amber-600 text-white ring-1 ring-amber-400'
                    : 'bg-gray-800 text-gray-400 hover:bg-gray-700'
                }`}
              >
                POS
              </button>
            </div>
          </div>

          {/* Right: Audio Control & Exit Full Screen Button */}
          <div className="flex items-center gap-2 shrink-0">
            {/* Audible Alert System Controls in KDS */}
            <div className="flex items-center gap-1 p-1 bg-gray-800/90 rounded-2xl border border-gray-700">
              <button
                type="button"
                onClick={() => {
                  resumeAudioContext();
                  const next = !audioEnabled;
                  setAudioEnabled(next);
                  if (next) {
                    handleTestChimeSound();
                  } else {
                    showToast('Bunyi notifikasi dinonaktifkan (senyap)');
                  }
                }}
                title={audioEnabled ? `Bunyi Notifikasi Aktif (${CHIME_TONE_LABELS[chimeType]?.label}) - Klik untuk senyap` : 'Bunyi Senyap - Klik untuk aktifkan'}
                className={`flex items-center gap-1.5 px-2.5 py-1 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                  audioEnabled
                    ? 'bg-amber-500 text-white shadow-xs'
                    : 'bg-gray-700 text-gray-400'
                }`}
              >
                {audioEnabled ? (
                  <>
                    <Volume2 className={`w-3.5 h-3.5 ${isPlayingSoundAnim ? 'animate-bounce text-yellow-200' : ''}`} />
                    <span className="hidden sm:inline font-mono">{Math.round(chimeVolume * 100)}%</span>
                  </>
                ) : (
                  <>
                    <VolumeX className="w-3.5 h-3.5 text-gray-400" />
                    <span className="hidden sm:inline">Senyap</span>
                  </>
                )}
              </button>

              {audioEnabled && (
                <button
                  type="button"
                  onClick={handleTestChimeSound}
                  className="px-2 py-1 rounded-xl text-[11px] font-bold text-amber-300 hover:bg-gray-700 transition-colors flex items-center gap-1 cursor-pointer"
                  title="Tes Bunyi Sekarang"
                >
                  <Play className="w-3 h-3 fill-current text-amber-400" />
                  <span>Tes</span>
                </button>
              )}

              <button
                type="button"
                onClick={() => {
                  resumeAudioContext();
                  setShowNotificationSettings(true);
                }}
                className="relative p-1.5 rounded-xl text-amber-400 hover:bg-gray-700 transition-colors cursor-pointer"
                title="Pengaturan Nada & Simulasi Pesanan"
              >
                <Bell className="w-3.5 h-3.5" />
                {incomingAlertOrders.length > 0 && (
                  <span className="absolute -top-1 -right-1 bg-rose-500 text-white text-[9px] w-3.5 h-3.5 rounded-full flex items-center justify-center font-black animate-pulse">
                    {incomingAlertOrders.length}
                  </span>
                )}
              </button>
            </div>

            {/* Exit Full Screen */}
            <button
              type="button"
              id="exit-fullscreen-btn"
              onClick={toggleFullScreen}
              className="flex items-center gap-1.5 px-3 py-1.5 bg-rose-600 hover:bg-rose-500 text-white rounded-xl text-xs font-bold transition-all shadow-xs cursor-pointer active:scale-95"
              title="Keluar dari Layar Penuh (ESC / Tekan F)"
            >
              <Minimize2 className="w-4 h-4" />
              <span className="hidden sm:inline">Keluar Layar Penuh</span>
            </button>
          </div>
        </div>
      ) : (
        /* Standard Header Bar */
        <div
          id="kasir-standard-header"
          className="bg-white border-b border-gray-200 px-3 sm:px-4 py-2.5 flex items-center justify-between gap-2 overflow-x-auto no-scrollbar shadow-2xs"
        >
          {/* Navigation Tabs */}
          <div className="flex items-center gap-1.5 shrink-0">
            <button
              onClick={() => setActiveTab('pos')}
              className={`px-3.5 py-2 rounded-xl font-bold text-xs sm:text-sm whitespace-nowrap transition-all cursor-pointer ${
                activeTab === 'pos'
                  ? 'bg-amber-500 text-white shadow-xs'
                  : 'bg-gray-50 text-gray-700 hover:bg-gray-100 border border-gray-200'
              }`}
            >
              POS / Kasir
            </button>

            <button
              onClick={() => {
                setActiveTab('tab1');
                setKitchenStatusFilter('Pending');
              }}
              className={`px-3.5 py-2 rounded-xl font-bold text-xs sm:text-sm whitespace-nowrap transition-all flex items-center gap-1.5 cursor-pointer ${
                (activeTab === 'tab1' || activeTab === 'tab2' || activeTab === 'tab3') && kitchenStatusFilter === 'Pending'
                  ? 'bg-amber-500 text-white shadow-xs'
                  : 'bg-gray-50 text-gray-700 hover:bg-gray-100 border border-gray-200'
              }`}
            >
              <span>Tab 1 (Konfirmasi)</span>
              {pendingCount > 0 && (
                <span className="bg-rose-500 text-white text-[10px] px-1.5 py-0.5 rounded-full font-black animate-pulse">
                  {pendingCount}
                </span>
              )}
            </button>

            <button
              onClick={() => {
                setActiveTab('tab2');
                setKitchenStatusFilter('Preparing');
              }}
              className={`px-3.5 py-2 rounded-xl font-bold text-xs sm:text-sm whitespace-nowrap transition-all flex items-center gap-1.5 cursor-pointer ${
                (activeTab === 'tab1' || activeTab === 'tab2' || activeTab === 'tab3') && kitchenStatusFilter === 'Preparing'
                  ? 'bg-amber-500 text-white shadow-xs'
                  : 'bg-gray-50 text-gray-700 hover:bg-gray-100 border border-gray-200'
              }`}
            >
              <span>Tab 2 (Dimasak)</span>
              {cookingCount > 0 && (
                <span className="bg-blue-600 text-white text-[10px] px-1.5 py-0.5 rounded-full font-black">
                  {cookingCount}
                </span>
              )}
            </button>

            <button
              onClick={() => {
                setActiveTab('tab2');
                setKitchenStatusFilter('Ready');
              }}
              className={`px-3.5 py-2 rounded-xl font-bold text-xs sm:text-sm whitespace-nowrap transition-all flex items-center gap-1.5 cursor-pointer ${
                (activeTab === 'tab1' || activeTab === 'tab2' || activeTab === 'tab3') && kitchenStatusFilter === 'Ready'
                  ? 'bg-teal-600 text-white shadow-xs'
                  : 'bg-gray-50 text-gray-700 hover:bg-gray-100 border border-gray-200'
              }`}
            >
              <span>Siap Saji</span>
              {readyCount > 0 && (
                <span className="bg-teal-600 text-white text-[10px] px-1.5 py-0.5 rounded-full font-black animate-bounce">
                  {readyCount}
                </span>
              )}
            </button>

            <button
              onClick={() => setActiveTab('history')}
              className={`px-3.5 py-2 rounded-xl font-bold text-xs sm:text-sm whitespace-nowrap transition-all flex items-center gap-1.5 cursor-pointer ${
                activeTab === 'history' || activeTab === 'tab3'
                  ? 'bg-amber-500 text-white shadow-xs'
                  : 'bg-gray-50 text-gray-700 hover:bg-gray-100 border border-gray-200'
              }`}
            >
              <Clock className="w-3.5 h-3.5 text-amber-600" />
              <span>Order History</span>
              {completedCount > 0 && (
                <span
                  className={`text-[10px] px-1.5 py-0.5 rounded-full font-black ${
                    activeTab === 'history' || activeTab === 'tab3'
                      ? 'bg-white/30 text-white'
                      : 'bg-emerald-100 text-emerald-800'
                  }`}
                >
                  {completedCount}
                </span>
              )}
            </button>

            <button
              onClick={() => setActiveTab('po')}
              className={`px-3.5 py-2 rounded-xl font-bold text-xs sm:text-sm whitespace-nowrap transition-all flex items-center gap-1.5 cursor-pointer ${
                activeTab === 'po'
                  ? 'bg-amber-500 text-white shadow-xs'
                  : 'bg-gray-50 text-gray-700 hover:bg-gray-100 border border-gray-200'
              }`}
            >
              <Calendar className="w-3.5 h-3.5 text-amber-600" />
              <span>Jadwal PO</span>
              {poCount > 0 && (
                <span className="bg-amber-600 text-white text-[10px] px-1.5 py-0.5 rounded-full font-black">
                  {poCount}
                </span>
              )}
            </button>

            <button
              onClick={() => setActiveTab('inventory')}
              className={`px-3.5 py-2 rounded-xl font-bold text-xs sm:text-sm whitespace-nowrap transition-all flex items-center gap-1.5 cursor-pointer ${
                activeTab === 'inventory'
                  ? 'bg-amber-500 text-white shadow-xs'
                  : 'bg-gray-50 text-gray-700 hover:bg-gray-100 border border-gray-200'
              }`}
            >
              <Package className="w-3.5 h-3.5 text-amber-600" />
              <span>Stok Bahan</span>
              {lowStockIngredientCount > 0 && (
                <span className="bg-rose-500 text-white text-[10px] px-1.5 py-0.5 rounded-full font-black animate-pulse">
                  {lowStockIngredientCount}
                </span>
              )}
            </button>

            <button
              onClick={() => setActiveTab('tables')}
              className={`px-3.5 py-2 rounded-xl font-bold text-xs sm:text-sm whitespace-nowrap transition-all flex items-center gap-1.5 cursor-pointer ${
                activeTab === 'tables'
                  ? 'bg-amber-500 text-white shadow-xs'
                  : 'bg-gray-50 text-gray-700 hover:bg-gray-100 border border-gray-200'
              }`}
            >
              <QrCode className="w-3.5 h-3.5 text-amber-600" />
              <span>QR Meja</span>
            </button>
          </div>

          {/* Quick Utility Actions */}
          <div className="flex items-center gap-1.5 shrink-0">
            {/* Full Screen Mode Toggle Button */}
            <button
              type="button"
              id="kasir-fullscreen-toggle-btn"
              onClick={toggleFullScreen}
              title="Mode Layar Penuh Dapur (Sembunyikan Menu Non-Esensial)"
              className="flex items-center gap-1.5 px-3 py-2 bg-amber-50 hover:bg-amber-100 text-amber-900 border border-amber-300 rounded-xl text-xs font-bold transition-all shadow-2xs cursor-pointer active:scale-95"
            >
              <Maximize2 className="w-4 h-4 text-amber-700" />
              <span className="hidden md:inline">Layar Penuh</span>
            </button>

            {/* Audible Alert System Control Widget */}
            <div className="flex items-center gap-1.5 p-1 rounded-2xl bg-amber-50/80 border border-amber-200/80 shadow-2xs">
              {/* Sound Toggle Button */}
              <button
                type="button"
                id="kasir-sound-toggle-btn"
                onClick={() => {
                  resumeAudioContext();
                  const next = !audioEnabled;
                  setAudioEnabled(next);
                  if (next) {
                    handleTestChimeSound();
                  } else {
                    showToast('Bunyi notifikasi pesanan dinonaktifkan (senyap)');
                  }
                }}
                className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                  audioEnabled
                    ? 'bg-amber-500 text-white shadow-2xs hover:bg-amber-600'
                    : 'bg-gray-100 text-gray-500 hover:bg-gray-200'
                }`}
                title={audioEnabled ? `Bunyi Aktif: ${CHIME_TONE_LABELS[chimeType]?.label} (${Math.round(chimeVolume * 100)}%) - Klik untuk senyap` : 'Bunyi Senyap - Klik untuk mengaktifkan'}
              >
                {audioEnabled ? (
                  <>
                    <Volume2 className={`w-3.5 h-3.5 ${isPlayingSoundAnim ? 'animate-bounce' : ''}`} />
                    <span className="hidden md:inline font-semibold">
                      {CHIME_TONE_LABELS[chimeType]?.icon} {CHIME_TONE_LABELS[chimeType]?.label.split('(')[0].trim()}
                    </span>
                  </>
                ) : (
                  <>
                    <VolumeX className="w-3.5 h-3.5 text-gray-400" />
                    <span className="hidden md:inline font-semibold">Senyap</span>
                  </>
                )}
              </button>

              {/* Quick Test Chime Button */}
              {audioEnabled && (
                <button
                  type="button"
                  id="kasir-quick-test-chime-btn"
                  onClick={handleTestChimeSound}
                  className="px-2 py-1.5 rounded-xl text-xs font-bold text-amber-900 hover:bg-amber-100 transition-colors cursor-pointer flex items-center gap-1"
                  title="Tes Bunyi Notifikasi Sekarang"
                >
                  <Play className="w-3 h-3 fill-current text-amber-700" />
                  <span className="hidden lg:inline text-[11px]">Tes</span>
                </button>
              )}

              {/* Settings Modal Button with Alert Badge */}
              <button
                type="button"
                id="kasir-notif-settings-btn"
                onClick={() => {
                  resumeAudioContext();
                  setShowNotificationSettings(true);
                }}
                className={`relative p-1.5 rounded-xl transition-colors cursor-pointer ${
                  incomingAlertOrders.length > 0
                    ? 'bg-amber-600 text-white animate-bounce'
                    : 'text-amber-900 hover:bg-amber-100'
                }`}
                title="Buka Pengaturan Bunyi & Simulasi Pesanan Pelanggan"
              >
                <Bell className="w-4 h-4" />
                {incomingAlertOrders.length > 0 && (
                  <span className="absolute -top-1 -right-1 bg-rose-600 text-white text-[9px] w-4 h-4 rounded-full flex items-center justify-center font-black animate-pulse">
                    {incomingAlertOrders.length}
                  </span>
                )}
              </button>
            </div>

            {/* Attendance Button */}
            <button
              onClick={() => setShowAttendanceModal(true)}
              className="flex items-center gap-1.5 px-3 py-2 bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-200 rounded-xl text-xs font-bold transition-colors cursor-pointer"
            >
              <UserCheck className="w-4 h-4 text-emerald-600" />
              <span className="hidden sm:inline">Presensi Staff</span>
            </button>

            {/* Table QR Generator Button */}
            <button
              onClick={() => setShowTableQRModal(true)}
              className="flex items-center gap-1.5 px-3 py-2 bg-purple-50 hover:bg-purple-100 text-purple-800 border border-purple-200 rounded-xl text-xs font-bold transition-colors cursor-pointer"
              title="Generate & Cetak QR Code Meja"
            >
              <QrCode className="w-4 h-4 text-purple-600" />
              <span className="hidden sm:inline">QR Meja</span>
            </button>

            {/* Shift Closing / Z-Report Button */}
            <button
              onClick={() => setShowShiftClosing(true)}
              className="flex items-center gap-1.5 px-3 py-2 bg-blue-50 hover:bg-blue-100 text-blue-800 border border-blue-200 rounded-xl text-xs font-bold transition-colors cursor-pointer"
            >
              <Wallet className="w-4 h-4 text-blue-600" />
              <span className="hidden sm:inline">Tutup Kasir / Z-Report</span>
            </button>
          </div>
        </div>
      )}

      {/* Audio Autoplay Permission Banner if Browser Has Suspended AudioContext */}
      {audioEnabled && !isAudioUnlocked && !dismissedAudioBanner && (
        <div className="bg-gradient-to-r from-amber-600 to-amber-500 text-white px-4 py-2.5 flex items-center justify-between gap-3 text-xs shadow-xs border-b border-amber-600 animate-in fade-in shrink-0">
          <div className="flex items-center gap-2">
            <Volume2 className="w-4 h-4 shrink-0 animate-pulse" />
            <span className="font-medium">
              <strong>Sistem Bunyi Pesanan Pelanggan Aktif:</strong> Peramban memerlukan 1 interaksi klik untuk mengizinkan pemutaran bunyi otomatis saat ada pesanan masuk.
            </span>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={handleUnlockAndTestAudio}
              className="px-3 py-1 bg-white text-amber-900 rounded-lg font-black text-xs hover:bg-amber-50 transition-colors cursor-pointer shadow-2xs flex items-center gap-1.5"
            >
              <Play className="w-3 h-3 fill-current text-amber-700" />
              <span>Aktifkan & Tes Bunyi</span>
            </button>
            <button
              type="button"
              onClick={() => setDismissedAudioBanner(true)}
              className="p-1 hover:bg-white/20 rounded-lg transition-colors cursor-pointer text-white/80 hover:text-white"
              title="Tutup pesan ini"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      {/* Main Content Viewport */}
      <div className={`flex-1 overflow-y-auto ${isFullScreen ? 'p-2 sm:p-3' : 'p-3 sm:p-4'}`}>
        {activeTab === 'pos' && (
          <KasirPOS
            onOpenInventory={() => setActiveTab('inventory')}
            onOpenHistory={() => setActiveTab('history')}
            onOrderCreated={(orderId) => processedOrderIdsRef.current.add(orderId)}
          />
        )}
        {(activeTab === 'tab1' || activeTab === 'tab2' || activeTab === 'tab3') && (
          <KitchenWorkflowTab
            statusFilter={kitchenStatusFilter}
            onStatusFilterChange={(newStatus) => {
              setKitchenStatusFilter(newStatus);
              if (newStatus === 'Pending') setActiveTab('tab1');
              else if (newStatus === 'Preparing') setActiveTab('tab2');
              else if (newStatus === 'Ready') setActiveTab('tab2');
              else if (newStatus === 'Completed') setActiveTab('tab3');
            }}
            onPrint={(order, mode) => {
              setSelectedReceiptOrder(order);
              setReceiptMode(mode);
            }}
            highlightedOrderId={highlightedOrderId}
            isFullScreen={isFullScreen}
            onToggleFullScreen={toggleFullScreen}
          />
        )}
        {activeTab === 'history' && (
          <KasirOrderHistoryTab
            onPrint={(order, mode) => {
              setSelectedReceiptOrder(order);
              setReceiptMode(mode);
            }}
          />
        )}
        {activeTab === 'po' && (
          <TabPreOrder
            onPrint={(order, mode) => {
              setSelectedReceiptOrder(order);
              setReceiptMode(mode);
            }}
          />
        )}
        {activeTab === 'inventory' && <KasirInventoryTab />}
        {activeTab === 'tables' && (
          <KasirTableQRTab onOpenAdvancedModal={() => setShowTableQRModal(true)} />
        )}
      </div>

      {/* Thermal Receipt Modal */}
      {selectedReceiptOrder && (
        <ThermalReceiptModal
          order={selectedReceiptOrder}
          settings={settings}
          defaultMode={receiptMode}
          onClose={() => setSelectedReceiptOrder(null)}
        />
      )}

      {/* Shift Closing / Z-Report Modal */}
      <ShiftClosingModal
        isOpen={showShiftClosing}
        onClose={() => setShowShiftClosing(false)}
      />

      {/* Staff Attendance Modal */}
      <AttendanceModal
        staffMember={currentStaffObj}
        isOpen={showAttendanceModal}
        onClose={() => setShowAttendanceModal(false)}
      />

      {/* Table QR Generator & Standee Modal */}
      <TableQRGeneratorModal
        isOpen={showTableQRModal}
        onClose={() => setShowTableQRModal(false)}
      />

      {/* Floating Real-time Incoming Order Alert */}
      <IncomingOrderAlert
        orders={incomingAlertOrders}
        onDismiss={handleDismissAlert}
        onViewOrder={handleViewIncomingOrder}
        audioEnabled={audioEnabled}
        onToggleAudio={() => {
          resumeAudioContext();
          setAudioEnabled(!audioEnabled);
        }}
        chimeType={chimeType}
        chimeVolume={chimeVolume}
        chimeRepeat={chimeRepeat}
      />

      {/* Notification & Sound Settings Modal */}
      <NotificationSettingsModal
        isOpen={showNotificationSettings}
        onClose={() => setShowNotificationSettings(false)}
        audioEnabled={audioEnabled}
        onToggleAudio={() => {
          resumeAudioContext();
          setAudioEnabled(!audioEnabled);
        }}
        chimeType={chimeType}
        onChangeChimeType={setChimeType}
        chimeVolume={chimeVolume}
        onChangeVolume={setChimeVolume}
        chimeRepeat={chimeRepeat}
        onChangeRepeat={setChimeRepeat}
      />
    </div>
  );
}

// -------------------------------------------------------------
// POS COMPONENT: Catalog, Search, Ojol Markups, Cart & Held Bills
// -------------------------------------------------------------
function KasirPOS({
  onOpenInventory,
  onOpenHistory,
  onOrderCreated
}: {
  onOpenInventory?: () => void;
  onOpenHistory?: () => void;
  onOrderCreated?: (orderId: string) => void;
}) {
  const { menus, categories, heldBills, inventory, orders } = useDataStore();
  const { cart, addToCart, clearCart, currentUser, showToast } = useStore();
  
  const [activeCategory, setActiveCategory] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [channelMode, setChannelMode] = useState<'Walk-in' | 'GrabFood' | 'GoFood' | 'ShopeeFood'>('Walk-in');
  const [showCheckoutModal, setShowCheckoutModal] = useState(false);

  const lowStockCount = inventory.filter(i => i.quantity <= (i.minThreshold || 5)).length;

  // Dynamic Ojol markup formula (+20% for GrabFood, GoFood, ShopeeFood)
  const getMarkupPrice = (basePrice: number) => {
    if (channelMode === 'Walk-in') return basePrice;
    return Math.round((basePrice * 1.2) / 500) * 500; // Rounded to nearest 500
  };

  const filteredMenus = menus.filter(m => {
    const matchesCategory = activeCategory === 'all' || m.categoryId === activeCategory;
    const matchesSearch = !searchQuery.trim() || m.name.toLowerCase().includes(searchQuery.toLowerCase());
    return matchesCategory && matchesSearch;
  });

  const subtotal = cart.reduce((sum, item) => sum + item.price * item.quantity, 0);

  const handleHoldBill = async () => {
    if (cart.length === 0) return;
    const billName = prompt('Nama Pelanggan atau Meja untuk Tahan Bill:');
    if (!billName) return;

    try {
      const newHeld: Omit<HeldBill, 'id'> = {
        name: billName,
        items: cart,
        timestamp: Date.now(),
        orderType: channelMode
      };
      await addRecord<HeldBill>('held_bills', newHeld);
      clearCart();
      showToast(`Bill "${billName}" berhasil ditahan`);
    } catch (err: any) {
      alert('Gagal menahan bill: ' + err.message);
    }
  };

  const handleRestoreBill = async (bill: HeldBill) => {
    clearCart();
    bill.items.forEach(item => addToCart(item));
    try {
      await deleteRecord('held_bills', bill.id);
      showToast(`Bill "${bill.name}" dilanjutkan ke keranjang`);
    } catch (err) {
      console.warn('Failed to delete held bill', err);
    }
  };

  return (
    <div className="flex flex-col lg:flex-row h-full gap-4">
      {/* Left: Search, Channels, Categories & Catalog */}
      <div className="flex-1 flex flex-col min-h-0 bg-white rounded-3xl border border-gray-200/80 shadow-xs overflow-hidden">
        
        {/* Top Control Bar: Search & Channel Mode */}
        <div className="p-3.5 sm:p-4 border-b border-gray-100 flex flex-col sm:flex-row gap-3 items-stretch sm:items-center justify-between bg-amber-50/30">
          <div className="flex flex-wrap items-center gap-2">
            {/* Channel Selector: Walk-in, Grab, Gojek, Shopee */}
            <div className="flex bg-white rounded-2xl p-1 border border-gray-200 shadow-2xs text-xs font-bold">
              {(['Walk-in', 'GrabFood', 'GoFood', 'ShopeeFood'] as const).map(ch => (
                <button
                  key={ch}
                  type="button"
                  onClick={() => setChannelMode(ch)}
                  className={`px-3 py-1.5 rounded-xl transition-all cursor-pointer ${
                    channelMode === ch
                      ? 'bg-amber-500 text-white shadow-xs'
                      : 'text-gray-600 hover:text-gray-900'
                  }`}
                >
                  {ch} {ch !== 'Walk-in' && <span className="text-[10px] opacity-80">(+20%)</span>}
                </button>
              ))}
            </div>

            {lowStockCount > 0 && onOpenInventory && (
              <button
                type="button"
                onClick={onOpenInventory}
                className="flex items-center gap-1.5 px-3 py-1.5 bg-rose-50 hover:bg-rose-100 border border-rose-200 text-rose-800 rounded-xl text-xs font-bold transition-all cursor-pointer shadow-2xs"
                title="Buka Tab Inventaris Bahan"
              >
                <AlertTriangle className="w-3.5 h-3.5 text-rose-600 animate-pulse" />
                <span>{lowStockCount} Bahan Menipis</span>
              </button>
            )}

            {onOpenHistory && (
              <button
                type="button"
                onClick={onOpenHistory}
                className="flex items-center gap-1.5 px-3 py-1.5 bg-amber-50 hover:bg-amber-100 border border-amber-200 text-amber-900 rounded-xl text-xs font-bold transition-all cursor-pointer shadow-2xs"
                title="Buka Order History"
              >
                <Clock className="w-3.5 h-3.5 text-amber-600" />
                <span>Order History ({orders.filter(o => o.status === 'Completed').length})</span>
              </button>
            )}
          </div>

          {/* Search Box */}
          <div className="relative flex-1 sm:max-w-xs">
            <Search className="w-4 h-4 text-gray-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              placeholder="Cari minuman..."
              value={searchQuery}
              onChange={e => setSearchQuery(e.target.value)}
              className="w-full pl-9 pr-3.5 py-2 text-xs bg-white border border-gray-200 rounded-xl focus:outline-hidden focus:ring-2 focus:ring-amber-500 shadow-2xs"
            />
            {searchQuery && (
              <button
                onClick={() => setSearchQuery('')}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        </div>

        {/* Categories Bar */}
        <div className="flex overflow-x-auto gap-2 px-4 py-2.5 border-b border-gray-100 no-scrollbar bg-white">
          <button
            key="kasir-cat-all"
            onClick={() => setActiveCategory('all')}
            className={`px-3.5 py-1.5 rounded-xl whitespace-nowrap text-xs font-bold transition-all cursor-pointer ${
              activeCategory === 'all'
                ? 'bg-amber-500 text-white shadow-2xs'
                : 'bg-gray-50 text-gray-600 hover:bg-gray-100 border border-gray-200'
            }`}
          >
            Semua Menu
          </button>
          {categories.map((cat, idx) => (
            <button
              key={cat.id ? `kasir-cat-${cat.id}` : `kasir-cat-${cat.name || idx}`}
              onClick={() => setActiveCategory(cat.id)}
              className={`px-3.5 py-1.5 rounded-xl whitespace-nowrap text-xs font-bold transition-all cursor-pointer ${
                activeCategory === cat.id
                  ? 'bg-amber-500 text-white shadow-2xs'
                  : 'bg-gray-50 text-gray-600 hover:bg-gray-100 border border-gray-200'
              }`}
            >
              {cat.name}
            </button>
          ))}
        </div>

        {/* Catalog Grid */}
        <div className="flex-1 overflow-y-auto p-3 sm:p-4 grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-4 gap-3 sm:gap-4">
          {filteredMenus.map((menu, idx) => {
            const rawPrice = menu.promoPrice || menu.normalPrice;
            const channelPrice = getMarkupPrice(rawPrice);
            const isOutOfStock = !menu.isAvailable || (menu.portionCount !== undefined && menu.portionCount === 0);
            const uniqueMenuKey = menu.id ? `kasir-menu-${menu.id}` : `kasir-menu-${menu.name || idx}`;

            return (
              <div
                key={uniqueMenuKey}
                onClick={() => {
                  if (isOutOfStock) return;
                  addToCart({
                    id: Date.now().toString() + Math.random().toString().slice(2, 5),
                    menuId: menu.id,
                    name: menu.name,
                    price: channelPrice,
                    quantity: 1
                  });
                }}
                className={`group relative rounded-2xl p-2.5 sm:p-3 border transition-all flex flex-col justify-between ${
                  !isOutOfStock
                    ? 'bg-white hover:border-amber-400 hover:shadow-md border-gray-200 cursor-pointer active:scale-98'
                    : 'bg-gray-50 border-gray-200 opacity-60 cursor-not-allowed'
                }`}
              >
                <div className="aspect-square bg-gray-100 rounded-xl mb-2 relative overflow-hidden">
                  <DrinkVisual
                    image={menu.image}
                    name={menu.name}
                    categoryName={categories.find(c => c.id === menu.categoryId)?.name}
                    theme={menu.placeholderTheme}
                    isAvailable={!isOutOfStock}
                    isBestSeller={menu.isBestSeller}
                    showIllustration={true}
                    aspect="square"
                  />
                  {menu.portionCount !== undefined && (
                    <span
                      className={`absolute bottom-1.5 left-1.5 text-[10px] px-1.5 py-0.5 rounded-md font-bold ${
                        menu.portionCount <= 5
                          ? 'bg-rose-500 text-white'
                          : 'bg-black/60 text-white'
                      }`}
                    >
                      Stok: {menu.portionCount}
                    </span>
                  )}
                </div>

                <div>
                  <h4 className="font-bold text-gray-800 text-xs sm:text-sm line-clamp-1 group-hover:text-amber-600 transition-colors">
                    {menu.name}
                  </h4>
                  <div className="flex items-center justify-between mt-1">
                    <span className="text-amber-600 font-bold text-xs sm:text-sm">
                      Rp {(channelPrice || 0).toLocaleString('id-ID')}
                    </span>
                    {channelMode !== 'Walk-in' && (
                      <span className="text-[9px] font-semibold text-gray-400">Ojol</span>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
          {filteredMenus.length === 0 && (
            <div className="col-span-full py-16 text-center text-gray-400 text-xs sm:text-sm">
              Tidak ada menu yang sesuai dengan pencarian.
            </div>
          )}
        </div>
      </div>

      {/* Right: Held Bills & Active Cart */}
      <div className="w-full lg:w-96 flex flex-col min-h-0 gap-3">
        
        {/* Held Bills (Tahan Bill) Ribbon */}
        {heldBills.length > 0 && (
          <div className="bg-amber-50 rounded-2xl border border-amber-200 p-3 shadow-2xs">
            <div className="text-[11px] font-bold text-amber-800 mb-2 flex items-center justify-between">
              <span>Bill Yang Ditahan ({heldBills.length})</span>
              <span className="text-[10px] text-amber-600">Klik untuk lanjut</span>
            </div>
            <div className="flex gap-2 overflow-x-auto no-scrollbar">
              {heldBills.map(bill => (
                <button
                  key={bill.id}
                  onClick={() => handleRestoreBill(bill)}
                  className="bg-white hover:bg-amber-100/60 border border-amber-300 text-amber-900 px-3 py-1.5 rounded-xl text-xs font-bold shrink-0 transition-colors flex items-center gap-1.5 cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5 text-amber-600" />
                  <span>{bill.name}</span>
                  <span className="text-[10px] opacity-60">({bill.items.length})</span>
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Current Order Cart */}
        <div className="bg-white flex-1 rounded-3xl border border-gray-200/80 shadow-xs flex flex-col overflow-hidden">
          <div className="p-4 border-b border-gray-100 bg-gray-50/70 flex justify-between items-center">
            <div className="flex items-center gap-2">
              <ShoppingBag className="w-4 h-4 text-amber-600" />
              <h3 className="font-bold text-gray-800 text-sm">Pesanan Kasir</h3>
            </div>
            <span className="bg-amber-100 text-amber-800 px-2 py-0.5 rounded-full text-xs font-black">
              {cart.reduce((s, i) => s + i.quantity, 0)} Item
            </span>
          </div>

          {/* Cart Items List */}
          <div className="flex-1 overflow-y-auto p-4 space-y-3 divide-y divide-gray-100">
            {cart.map((item, idx) => (
              <div key={idx} className="pt-2.5 first:pt-0 flex justify-between items-start">
                <div className="flex-1 pr-2">
                  <div className="font-bold text-gray-800 text-xs sm:text-sm">{item.name}</div>
                  <div className="text-gray-500 text-[11px] mt-0.5">
                    {item.quantity} x Rp {(item.price || 0).toLocaleString('id-ID')}
                  </div>
                  {item.notes && (
                    <div className="text-[10px] text-amber-700 italic mt-0.5">Note: "{item.notes}"</div>
                  )}
                </div>
                <div className="font-bold text-gray-900 text-xs sm:text-sm">
                  Rp {((item.price || 0) * (item.quantity || 1)).toLocaleString('id-ID')}
                </div>
              </div>
            ))}
            {cart.length === 0 && (
              <div className="text-center text-gray-400 text-xs py-12">
                Keranjang masih kosong. Pilih menu di sebelah kiri.
              </div>
            )}
          </div>

          {/* Cart Footer & Action Buttons */}
          <div className="p-4 border-t border-gray-100 bg-gray-50/50 space-y-3">
            <div className="flex justify-between font-bold text-base text-gray-900">
              <span>Total Pesanan</span>
              <span className="text-amber-600 font-black">Rp {(subtotal || 0).toLocaleString('id-ID')}</span>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                disabled={cart.length === 0}
                onClick={handleHoldBill}
                className="bg-gray-100 hover:bg-gray-200 disabled:opacity-40 text-gray-700 py-3 rounded-2xl text-xs font-bold transition-colors cursor-pointer"
              >
                Tahan Bill
              </button>
              <button
                type="button"
                disabled={cart.length === 0}
                onClick={() => setShowCheckoutModal(true)}
                className="bg-amber-500 hover:bg-amber-600 disabled:opacity-40 text-white py-3 rounded-2xl text-xs font-bold transition-all shadow-md shadow-amber-500/20 cursor-pointer"
              >
                Bayar Sekarang
              </button>
            </div>

            {onOpenHistory && (
              <button
                type="button"
                onClick={onOpenHistory}
                className="w-full flex items-center justify-center gap-1.5 py-2.5 rounded-2xl bg-amber-50/70 hover:bg-amber-100 border border-amber-200/70 text-amber-900 text-xs font-bold transition-all cursor-pointer shadow-2xs"
              >
                <Clock className="w-3.5 h-3.5 text-amber-600" />
                <span>Lihat Order History ({orders.filter(o => o.status === 'Completed').length} Selesai)</span>
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Kasir Checkout & Split Payment Modal */}
      {showCheckoutModal && (
        <KasirCheckoutModal
          cart={cart}
          channelMode={channelMode}
          subtotal={subtotal}
          onOrderCreated={onOrderCreated}
          onClose={() => setShowCheckoutModal(false)}
          onSuccess={() => {
            clearCart();
            setShowCheckoutModal(false);
          }}
        />
      )}
    </div>
  );
}

// -------------------------------------------------------------
// KASIR CHECKOUT & SPLIT PAYMENT MODAL
// -------------------------------------------------------------
function KasirCheckoutModal({
  cart,
  channelMode,
  subtotal,
  onOrderCreated,
  onClose,
  onSuccess
}: {
  cart: CartItem[];
  channelMode: string;
  subtotal: number;
  onOrderCreated?: (orderId: string) => void;
  onClose: () => void;
  onSuccess: () => void;
}) {
  const { menus } = useDataStore();
  const { currentUser, showToast } = useStore();
  const [customerName, setCustomerName] = useState('');
  const [customerWA, setCustomerWA] = useState('');
  const [tags, setTags] = useState<string[]>(() => {
    if (channelMode === 'GrabFood' || channelMode === 'GoFood' || channelMode === 'ShopeeFood') {
      return ['Takeaway'];
    }
    return [];
  });
  const [paymentMethod, setPaymentMethod] = useState<'Cash' | 'QRIS' | 'Split' | 'Ojol-Pay'>('Cash');
  const [cashTendered, setCashTendered] = useState<number>(subtotal);
  const [splitCashAmount, setSplitCashAmount] = useState<number>(Math.floor(subtotal / 2));
  const [submitting, setSubmitting] = useState(false);

  const change = Math.max(0, cashTendered - subtotal);
  const splitQrisAmount = Math.max(0, subtotal - splitCashAmount);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const orderId = generateOrderId(channelMode);
      const staffName = currentUser === 'owner' ? 'Owner' : (currentUser as any)?.name || 'Staff';

      const newOrder: Order = {
        id: orderId,
        type: channelMode as any,
        status: 'Pending',
        items: cart,
        subtotal,
        discount: 0,
        tax: 0,
        grandTotal: subtotal,
        paymentMethod,
        cashTendered: paymentMethod === 'Cash' ? cashTendered : undefined,
        change: paymentMethod === 'Cash' ? change : undefined,
        splitCashAmount: paymentMethod === 'Split' ? splitCashAmount : undefined,
        splitQrisAmount: paymentMethod === 'Split' ? splitQrisAmount : undefined,
        customerName: customerName || (channelMode !== 'Walk-in' ? `Customer ${channelMode}` : 'Walk-in Guest'),
        customerWA,
        tags: tags.length > 0 ? tags : undefined,
        createdAt: Date.now(),
        staffId: (currentUser as any)?.id || 'owner',
        staffName
      };

      // Mark order as locally created by cashier so incoming chime doesn't self-trigger
      onOrderCreated?.(orderId);

      // Set order in Firebase
      await setRecordWithId('orders', orderId, newOrder);

      logStaffActivity({
        staffId: (currentUser as any)?.id || 'owner',
        staffName,
        role: currentUser === 'owner' ? 'Owner' : ((currentUser as any)?.role || 'Kasir'),
        type: 'order_processed',
        orderId: orderId,
        details: `Input pesanan baru #${orderId} (${cart.length} item) - Rp ${subtotal.toLocaleString('id-ID')}`
      });

      // Decrement portion counts in inventory
      for (const cartItem of cart) {
        const matchedMenu = menus.find(m => m.id === cartItem.menuId);
        if (matchedMenu && matchedMenu.portionCount !== undefined) {
          const updatedPortion = Math.max(0, matchedMenu.portionCount - cartItem.quantity);
          await updateRecord('menus', matchedMenu.id, {
            portionCount: updatedPortion,
            isAvailable: updatedPortion > 0
          });
        }
      }

      showToast(`Pesanan ${orderId} berhasil dibuat!`);
      onSuccess();
    } catch (err: any) {
      alert('Gagal membuat pesanan: ' + err.message);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 bg-black/60 z-50 flex items-center justify-center p-3 sm:p-4 backdrop-blur-xs">
      <div className="bg-white rounded-3xl max-w-md w-full max-h-[92vh] overflow-hidden flex flex-col shadow-2xl border border-gray-100 animate-in fade-in zoom-in-95">
        <div className="p-4 sm:p-5 border-b border-gray-100 flex items-center justify-between bg-amber-50/60">
          <div>
            <h2 className="font-bold text-gray-900 text-base">Pembayaran Kasir</h2>
            <p className="text-xs text-gray-500">Tipe: {channelMode} • {cart.length} Item</p>
          </div>
          <button onClick={onClose} className="p-2 hover:bg-amber-100 rounded-full text-gray-500">
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 overflow-y-auto flex-1 space-y-4">
          {/* Customer Name & WA */}
          <div className="space-y-2">
            <label className="text-xs font-bold text-gray-800">Nama Pelanggan (Opsional)</label>
            <input
              type="text"
              placeholder="Contoh: Budi"
              value={customerName}
              onChange={e => setCustomerName(e.target.value)}
              className="w-full bg-gray-50 border border-gray-200 rounded-xl px-3.5 py-2.5 text-xs focus:ring-2 focus:ring-amber-500 focus:outline-hidden"
            />
          </div>

          <div className="space-y-2">
            <label className="text-xs font-bold text-gray-800">No. WhatsApp (Untuk Kirim Struk)</label>
            <input
              type="tel"
              placeholder="08xxxxxxxxxx"
              value={customerWA}
              onChange={e => setCustomerWA(e.target.value)}
              className="w-full bg-gray-50 border border-gray-200 rounded-xl px-3.5 py-2.5 text-xs focus:ring-2 focus:ring-amber-500 focus:outline-hidden"
            />
          </div>

          {/* Order Tags (Urgent, Takeaway, VIP, etc.) */}
          <div className="bg-amber-50/40 p-3 rounded-2xl border border-amber-100">
            <OrderTagSelector
              selectedTags={tags}
              onChange={setTags}
              label="Tag Pesanan (Urgent, Takeaway, VIP, dll)"
            />
          </div>

          {/* Payment Method Selector */}
          <div className="space-y-2">
            <label className="text-xs font-bold text-gray-800">Metode Pembayaran</label>
            <div className="grid grid-cols-3 gap-2">
              {(['Cash', 'QRIS', 'Split'] as const).map(m => (
                <button
                  key={m}
                  type="button"
                  onClick={() => setPaymentMethod(m)}
                  className={`py-2 px-3 rounded-xl font-bold text-xs border transition-all ${
                    paymentMethod === m
                      ? 'bg-amber-500 text-white border-amber-500 shadow-xs'
                      : 'bg-white text-gray-600 border-gray-200 hover:bg-gray-50'
                  }`}
                >
                  {m}
                </button>
              ))}
            </div>
          </div>

          {/* Cash Tendered & Change */}
          {paymentMethod === 'Cash' && (
            <div className="space-y-3 bg-gray-50 p-3.5 rounded-2xl border border-gray-200">
              <div className="flex justify-between items-center">
                <label className="text-xs font-bold text-gray-800">Uang Diterima (Cash)</label>
                <input
                  type="number"
                  value={cashTendered}
                  onChange={e => setCashTendered(parseInt(e.target.value || '0', 10))}
                  className="w-32 bg-white border border-gray-300 rounded-xl px-3 py-1.5 text-right font-bold text-xs text-gray-900 focus:outline-hidden"
                />
              </div>

              {/* Quick Preset Buttons */}
              <div className="flex gap-1.5 flex-wrap">
                {[subtotal, 20000, 50000, 100000].map((preset, idx) => (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => setCashTendered(preset)}
                    className="px-2.5 py-1 bg-white border border-gray-200 rounded-lg text-[10px] font-bold text-gray-700 hover:bg-amber-50"
                  >
                    Rp {(preset || 0).toLocaleString('id-ID')}
                  </button>
                ))}
              </div>

              <div className="flex justify-between font-bold text-xs pt-2 border-t border-gray-200 text-gray-700">
                <span>Kembalian</span>
                <span className="text-amber-700 font-black">Rp {(change || 0).toLocaleString('id-ID')}</span>
              </div>
            </div>
          )}

          {/* Split Payment Options */}
          {paymentMethod === 'Split' && (
            <div className="space-y-2 bg-blue-50/60 p-3.5 rounded-2xl border border-blue-200 text-xs">
              <div className="font-bold text-blue-900">Pembagian Split Bill:</div>
              <div className="flex justify-between items-center">
                <span>Porsi Tunai (Cash):</span>
                <input
                  type="number"
                  value={splitCashAmount}
                  onChange={e => setSplitCashAmount(parseInt(e.target.value || '0', 10))}
                  className="w-28 bg-white border border-blue-300 rounded-xl px-2 py-1 text-right font-bold"
                />
              </div>
              <div className="flex justify-between items-center font-bold text-blue-800">
                <span>Porsi Non-Tunai (QRIS):</span>
                <span>Rp {(splitQrisAmount || 0).toLocaleString('id-ID')}</span>
              </div>
            </div>
          )}

          {/* Grand Total Bar */}
          <div className="bg-amber-50 p-3.5 rounded-2xl border border-amber-200 flex justify-between items-center font-bold text-sm">
            <span className="text-amber-900">Total Tagihan</span>
            <span className="text-amber-700 text-base font-black">Rp {(subtotal || 0).toLocaleString('id-ID')}</span>
          </div>

          <button
            type="submit"
            disabled={submitting || (paymentMethod === 'Cash' && cashTendered < subtotal)}
            className="w-full py-3.5 rounded-2xl font-bold text-sm bg-amber-500 hover:bg-amber-600 disabled:bg-gray-300 text-white transition-all shadow-md shadow-amber-500/25 cursor-pointer"
          >
            {submitting ? 'Memproses Pesanan...' : 'Konfirmasi & Selesaikan'}
          </button>
        </form>
      </div>
    </div>
  );
}

// -------------------------------------------------------------
// JADWAL PRE-ORDER (PO ARCHIVE TAB)
// -------------------------------------------------------------
function TabPreOrder({ onPrint }: { onPrint: (order: Order, mode: 'customer' | 'kitchen') => void }) {
  const { orders } = useDataStore();
  const poOrders = orders
    .filter(o => o.type === 'Pre-Order')
    .sort((a, b) => (a.poPickupDate || '').localeCompare(b.poPickupDate || ''));

  return (
    <div className="space-y-4">
      <div className="bg-amber-50 border border-amber-200 rounded-2xl p-4 text-xs text-amber-900 flex items-center justify-between">
        <div>
          <span className="font-bold">Arsip Jadwal Pre-Order (PO):</span> Menampilkan seluruh pesanan terjadwal untuk persiapan bahan baku dan batching.
        </div>
        <span className="font-black px-2 py-0.5 bg-amber-200 rounded-full text-[11px]">{poOrders.length} PO</span>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
        {poOrders.map(order => (
          <OrderCard key={order.id} order={order}>
            <div className="mt-2 bg-amber-50 p-2.5 rounded-xl border border-amber-200 text-xs text-amber-900 space-y-1">
              <div className="font-bold flex items-center gap-1">
                <Calendar className="w-3.5 h-3.5 text-amber-600" />
                <span>Pengambilan: {order.poPickupDate || '-'} ({order.poPickupTime || 'Pagi'})</span>
              </div>
              {order.customerAddress && (
                <div className="text-[11px] text-gray-600">
                  Alamat: {order.customerAddress}
                </div>
              )}
            </div>

            <div className="mt-3 pt-3 border-t border-gray-100 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => onPrint(order, 'kitchen')}
                className="flex items-center gap-1 px-3 py-1.5 rounded-lg bg-gray-100 hover:bg-gray-200 text-gray-700 font-bold text-xs cursor-pointer"
              >
                <FileText className="w-3.5 h-3.5" />
                <span>Tiket Dapur</span>
              </button>
            </div>
          </OrderCard>
        ))}
      </div>

      {poOrders.length === 0 && (
        <div className="py-24 text-center text-gray-400 text-sm">
          Tidak ada antrean Pre-Order saat ini.
        </div>
      )}
    </div>
  );
}

// -------------------------------------------------------------
// VOID ORDER MODAL WITH MASTER PIN & REASON
// -------------------------------------------------------------
function VoidOrderModal({
  order,
  onClose,
  onSuccess
}: {
  order: Order;
  onClose: () => void;
  onSuccess: () => void;
}) {
  const { settings, showToast } = useStore();
  const [pin, setPin] = useState('');
  const [reason, setReason] = useState('Salah input kasir');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const masterPin = settings?.masterPin || '888888';
  const emergencyPin = settings?.emergencyPin;

  const handleVoid = async (e: React.FormEvent) => {
    e.preventDefault();
    if (pin !== masterPin && (!emergencyPin || pin !== emergencyPin)) {
      setErrorMsg('PIN Owner salah! Otorisasi Void dibatalkan.');
      return;
    }

    setLoading(true);
    try {
      await updateRecord<Order>('orders', order.id, {
        status: 'Void',
        voidReason: reason
      });
      showToast(`Pesanan ${order.id} berhasil di-Void`);
      onSuccess();
    } catch (err: any) {
      setErrorMsg(err.message || 'Gagal membatalkan pesanan');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 bg-black/60 z-50 flex items-center justify-center p-3 sm:p-4 backdrop-blur-xs">
      <div className="bg-white rounded-3xl max-w-sm w-full p-6 shadow-2xl border border-gray-100 animate-in fade-in zoom-in-95">
        <div className="flex items-center gap-2.5 text-rose-600 mb-3">
          <AlertTriangle className="w-6 h-6" />
          <h2 className="font-bold text-gray-900 text-base">Otorisasi Void Pesanan</h2>
        </div>
        <p className="text-xs text-gray-500 mb-4">
          Membatalkan pesanan <strong>#{order.id}</strong> membutuhkan otorisasi Master PIN Owner.
        </p>

        <form onSubmit={handleVoid} className="space-y-4">
          <div>
            <label className="text-xs font-bold text-gray-800 block mb-1">Alasan Pembatalan</label>
            <select
              value={reason}
              onChange={e => setReason(e.target.value)}
              className="w-full bg-gray-50 border border-gray-200 rounded-xl px-3 py-2 text-xs font-medium focus:outline-hidden"
            >
              <option value="Salah input kasir">Salah input kasir</option>
              <option value="Pelanggan membatalkan">Pelanggan membatalkan</option>
              <option value="Bahan baku habis">Bahan baku habis</option>
              <option value="Gagal bayar">Gagal bayar</option>
              <option value="Lainnya">Lainnya</option>
            </select>
          </div>

          <div>
            <label className="text-xs font-bold text-gray-800 block mb-1">PIN Owner (6 Digit)</label>
            <input
              type="password"
              maxLength={6}
              placeholder="••••••"
              value={pin}
              onChange={e => setPin(e.target.value)}
              className="w-full bg-gray-50 border border-gray-200 rounded-xl px-3 py-2 text-center text-base tracking-widest font-bold focus:outline-hidden focus:ring-2 focus:ring-rose-500"
            />
          </div>

          {errorMsg && (
            <div className="text-rose-600 bg-rose-50 p-2 rounded-xl text-xs text-center font-bold">
              {errorMsg}
            </div>
          )}

          <div className="grid grid-cols-2 gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="py-2.5 rounded-xl bg-gray-100 hover:bg-gray-200 text-gray-700 text-xs font-bold transition-colors cursor-pointer"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={loading || pin.length !== 6}
              className="py-2.5 rounded-xl bg-rose-600 hover:bg-rose-700 disabled:opacity-50 text-white text-xs font-bold transition-colors cursor-pointer shadow-xs"
            >
              {loading ? 'Memproses...' : 'Konfirmasi Void'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

// -------------------------------------------------------------
// REUSABLE ORDER CARD COMPONENT
// -------------------------------------------------------------
function OrderCard({
  order,
  children,
  isHighlighted
}: {
  order: Order;
  children?: React.ReactNode;
  key?: string;
  isHighlighted?: boolean;
}) {
  const cardRef = useRef<HTMLDivElement>(null);
  const [isExpanded, setIsExpanded] = useState(order.status !== 'Completed');

  const totalQuantity = order.items.reduce((s, i) => s + (i.quantity || 1), 0);

  useEffect(() => {
    if (isHighlighted && cardRef.current) {
      cardRef.current.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
  }, [isHighlighted]);

  const time = new Date(order.createdAt).toLocaleTimeString('id-ID', {
    hour: '2-digit',
    minute: '2-digit'
  });

  const elapsedMinutes = Math.floor(Math.max(0, Date.now() - order.createdAt) / 60000);
  const isActive = order.status === 'Pending' || order.status === 'Cooking';
  const isUrgent = isActive && elapsedMinutes >= 20;
  const isWarning = isActive && elapsedMinutes >= 12 && elapsedMinutes < 20;

  return (
    <div
      ref={cardRef}
      id={`kasir-order-card-${order.id}`}
      className={`p-4 rounded-3xl transition-all duration-300 flex flex-col justify-between ${
        isHighlighted
          ? 'bg-amber-50/70 border-2 border-amber-500 shadow-xl ring-4 ring-amber-400/30 scale-[1.01]'
          : isUrgent
          ? 'bg-rose-50/20 border-2 border-rose-400 shadow-md ring-2 ring-rose-300/40'
          : isWarning
          ? 'bg-orange-50/15 border-2 border-orange-300 shadow-xs'
          : 'bg-white border border-gray-200/80 shadow-xs'
      }`}
    >
      <div>
        {isHighlighted && (
          <div className="mb-2.5 px-3 py-1 bg-gradient-to-r from-amber-500 to-amber-600 text-white text-[11px] font-black rounded-xl flex items-center justify-between shadow-xs animate-pulse">
            <span className="flex items-center gap-1.5">
              <span className="relative flex h-2 w-2">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-white opacity-75" />
                <span className="relative inline-flex rounded-full h-2 w-2 bg-white" />
              </span>
              <span>Pesanan Baru Masuk dari Pelanggan</span>
            </span>
            <span className="text-[10px] bg-white/20 px-2 py-0.5 rounded-md font-mono">
              Baru Saja
            </span>
          </div>
        )}

        {/* Critical wait time notification banner */}
        {isUrgent && (
          <div className="mb-2.5 px-2.5 py-1.5 rounded-xl bg-rose-100 border border-rose-300 text-rose-950 text-xs font-black flex items-center justify-between shadow-2xs animate-pulse">
            <div className="flex items-center gap-1.5">
              <Flame className="w-4 h-4 text-rose-600 shrink-0" />
              <span>Prioritas: Waktu Tunggu &gt; 20 Menit!</span>
            </div>
            <span className="text-[10px] bg-rose-200 text-rose-900 px-1.5 py-0.5 rounded-md font-mono shrink-0">
              Segera Saji
            </span>
          </div>
        )}

        {/* Top order metadata */}
        <div className="flex justify-between items-start mb-2 gap-2">
          <div>
            <div className="flex items-center gap-1.5 flex-wrap">
              <span className="font-black text-gray-900 text-sm tracking-tight">{order.id}</span>
              {order.tableNumber && (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-black bg-purple-100 text-purple-800 border border-purple-200">
                  📍 {order.tableNumber}
                </span>
              )}
            </div>
            <div className="text-[11px] font-bold text-amber-700">
              {order.type} • {order.paymentMethod}
            </div>
          </div>
          <div className="flex flex-col items-end gap-1 shrink-0">
            <div className="flex items-center gap-1 text-[11px] text-gray-500 font-mono font-semibold bg-gray-50 px-2 py-0.5 rounded-lg border border-gray-100">
              <Clock className="w-3 h-3 text-gray-400" />
              <span>{time}</span>
            </div>
          </div>
        </div>

        {/* Visual Timer: Tracks elapsed minutes & service speed */}
        <div className="mb-2.5">
          <OrderVisualTimer
            id={`order-visual-timer-${order.id}`}
            createdAt={order.createdAt}
            status={order.status}
            targetMinutes={15}
            showProgressMeter={true}
          />
        </div>

        {order.customerName && (
          <div className="mb-2 text-xs font-semibold text-gray-800 bg-amber-50/70 p-2 rounded-xl border border-amber-100/60 flex items-center justify-between">
            <span>{order.customerName}</span>
            {order.customerWA && <span className="text-gray-500 text-[10px]">{order.customerWA}</span>}
          </div>
        )}

        {/* Ordered Items Dropdown / Accordion Section */}
        <div className="my-2.5">
          {/* Accordion Toggle Header */}
          <button
            type="button"
            id={`toggle-items-${order.id}`}
            onClick={() => setIsExpanded(!isExpanded)}
            className={`w-full flex items-center justify-between p-2.5 rounded-2xl border text-xs font-bold transition-all cursor-pointer select-none ${
              isExpanded
                ? 'bg-amber-500/10 border-amber-300 text-amber-950 shadow-2xs'
                : 'bg-gray-50 hover:bg-gray-100 border-gray-200 text-gray-700'
            }`}
          >
            <div className="flex items-center gap-2 text-left">
              <span className="flex items-center justify-center min-w-[24px] h-6 px-1.5 rounded-lg bg-amber-500 text-white font-black text-[11px] shadow-2xs shrink-0">
                {totalQuantity}x
              </span>
              <div>
                <span className="font-bold text-gray-900 block leading-tight text-xs">
                  Item Pesanan ({order.items.length} Menu)
                </span>
                <span className="text-[10px] text-gray-500 font-normal">
                  Total {totalQuantity} porsi
                </span>
              </div>
            </div>

            <div className="flex items-center gap-1.5 text-amber-900 shrink-0">
              <span className="text-[11px] font-bold">
                {isExpanded ? 'Tutup' : 'Lihat Detail'}
              </span>
              <div className={`w-6 h-6 rounded-lg flex items-center justify-center transition-colors ${
                isExpanded ? 'bg-amber-200/80 text-amber-950' : 'bg-gray-200/70 text-gray-600'
              }`}>
                {isExpanded ? (
                  <ChevronUp className="w-4 h-4" />
                ) : (
                  <ChevronDown className="w-4 h-4" />
                )}
              </div>
            </div>
          </button>

          {/* Collapsed State Preview */}
          {!isExpanded && (
            <div
              onClick={() => setIsExpanded(true)}
              className="mt-1.5 px-3 py-2 bg-gray-50/90 hover:bg-amber-50/60 rounded-xl border border-dashed border-gray-200/90 text-[11px] text-gray-600 cursor-pointer transition-colors flex items-center justify-between gap-2"
              title="Klik untuk membuka detail item pesanan"
            >
              <div className="truncate flex items-center gap-1.5">
                <span className="font-bold text-gray-800 shrink-0">Ringkasan:</span>
                <span className="truncate text-gray-600">
                  {order.items.map(item => `${item.quantity}x ${item.name}`).join(', ')}
                </span>
              </div>
              <span className="text-amber-800 text-[10px] font-black shrink-0 flex items-center gap-0.5">
                Buka <ChevronDown className="w-3 h-3" />
              </span>
            </div>
          )}

          {/* Expanded Section: Clear Visibility of What Needs to be Prepared */}
          {isExpanded && (
            <div
              id={`expanded-items-${order.id}`}
              className="mt-2 rounded-2xl bg-amber-50/20 border border-amber-200/80 p-2.5 space-y-2 max-h-60 overflow-y-auto pr-1 animate-in fade-in-50 duration-150"
            >
              <div className="flex items-center justify-between pb-1.5 border-b border-amber-200/60 text-[10px] font-bold text-amber-900 uppercase tracking-wider">
                <span className="flex items-center gap-1">
                  <UtensilsCrossed className="w-3 h-3 text-amber-600" />
                  <span>Daftar Menu yang Dipesan</span>
                </span>
                <span>{totalQuantity} Total Porsi</span>
              </div>

              {order.items.map((item, idx) => (
                <div
                  key={idx}
                  className="bg-white rounded-xl p-2.5 border border-gray-200 shadow-2xs space-y-1.5"
                >
                  {/* Item Quantity & Name Header */}
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-start gap-2">
                      <span className="inline-flex items-center justify-center min-w-[28px] h-6 px-1.5 bg-amber-500 text-white font-black text-xs rounded-lg shadow-2xs shrink-0 mt-0.5">
                        {item.quantity}x
                      </span>
                      <div>
                        <span className="font-bold text-gray-900 text-xs sm:text-sm block leading-tight">
                          {item.name}
                        </span>
                        <span className="text-[10px] text-gray-400">
                          @{((item.price || 0)).toLocaleString('id-ID')}
                        </span>
                      </div>
                    </div>
                    <span className="text-xs font-bold text-gray-700 shrink-0">
                      Rp {((item.price || 0) * (item.quantity || 1)).toLocaleString('id-ID')}
                    </span>
                  </div>

                  {/* Modifier Specifications: Size, Ice, Sugar, Toppings */}
                  {(item.size ||
                    item.iceLevel ||
                    item.sugarLevel ||
                    (item.selectedToppings && item.selectedToppings.length > 0)) && (
                    <div className="flex flex-wrap gap-1 pt-0.5">
                      {item.size && (
                        <span className="inline-flex items-center px-2 py-0.5 rounded-md text-[10px] font-bold bg-blue-50 text-blue-800 border border-blue-200/80">
                          Ukuran: {item.size.name}
                        </span>
                      )}
                      {item.iceLevel && (
                        <span className="inline-flex items-center px-2 py-0.5 rounded-md text-[10px] font-bold bg-cyan-50 text-cyan-800 border border-cyan-200/80">
                          ❄️ Es: {item.iceLevel.name}
                        </span>
                      )}
                      {item.sugarLevel && (
                        <span className="inline-flex items-center px-2 py-0.5 rounded-md text-[10px] font-bold bg-amber-50 text-amber-900 border border-amber-200/80">
                          🍬 Gula: {item.sugarLevel.name}
                        </span>
                      )}
                      {item.selectedToppings?.map((t, i) => (
                        <span
                          key={i}
                          className="inline-flex items-center px-2 py-0.5 rounded-md text-[10px] font-bold bg-purple-50 text-purple-800 border border-purple-200/80"
                        >
                          🧋 {t.name}
                        </span>
                      ))}
                    </div>
                  )}

                  {/* Special Customer / Preparation Notes */}
                  {item.notes && (
                    <div className="p-2 bg-amber-100/70 border border-amber-300 rounded-xl text-[11px] font-bold text-amber-950 flex items-start gap-1.5">
                      <AlertCircle className="w-3.5 h-3.5 text-amber-700 shrink-0 mt-0.5" />
                      <div>
                        <span className="text-amber-900 block text-[10px] uppercase tracking-wide font-black">
                          Catatan Khusus:
                        </span>
                        <span>"{item.notes}"</span>
                      </div>
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Total Price Bar */}
        <div className="border-t border-dashed border-gray-200 pt-2.5 flex justify-between items-center text-xs">
          <span className="font-semibold text-gray-500">Total Transaksi</span>
          <span className="font-black text-sm text-gray-900">
            Rp {(order.grandTotal || 0).toLocaleString('id-ID')}
          </span>
        </div>
      </div>

      {children}
    </div>
  );
}
