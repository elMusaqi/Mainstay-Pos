import React, { useState } from 'react';
import {
  Bell,
  Volume2,
  VolumeX,
  X,
  Play,
  Check,
  Smartphone,
  MapPin,
  Sparkles,
  Info
} from 'lucide-react';
import { playOrderChime, ChimeToneType, resumeAudioContext } from '../../lib/audio';
import { generateOrderId, setRecordWithId } from '../../lib/db';
import { Order } from '../../types';
import { useStore } from '../../store';

interface NotificationSettingsModalProps {
  isOpen: boolean;
  onClose: () => void;
  audioEnabled: boolean;
  onToggleAudio: () => void;
  chimeType: ChimeToneType;
  onChangeChimeType: (type: ChimeToneType) => void;
  chimeVolume: number;
  onChangeVolume: (vol: number) => void;
  chimeRepeat?: number;
  onChangeRepeat?: (repeat: number) => void;
}

export default function NotificationSettingsModal({
  isOpen,
  onClose,
  audioEnabled,
  onToggleAudio,
  chimeType,
  onChangeChimeType,
  chimeVolume,
  onChangeVolume,
  chimeRepeat = 1,
  onChangeRepeat
}: NotificationSettingsModalProps) {
  const { showToast } = useStore();
  const [simulating, setSimulating] = useState(false);
  const [testingCurrentSound, setTestingCurrentSound] = useState(false);

  if (!isOpen) return null;

  const handleTestSound = (typeToTest = chimeType) => {
    setTestingCurrentSound(true);
    resumeAudioContext();
    playOrderChime({ type: typeToTest, volume: chimeVolume, repeat: chimeRepeat });
    showToast(`Memutar preview bunyi: ${typeToTest.toUpperCase()}`);
    setTimeout(() => setTestingCurrentSound(false), 1200);
  };

  const handleSimulateOrder = async (tableNumber = 'Meja 03') => {
    setSimulating(true);
    try {
      resumeAudioContext();
      const testId = generateOrderId('CSH');
      const sampleNames = ['Rian Adiputra', 'Siti Rahma', 'Dimas Prasetyo', 'Nadia Putri'];
      const randomName = sampleNames[Math.floor(Math.random() * sampleNames.length)];

      const testOrder: Order = {
        id: testId,
        type: 'Walk-in',
        status: 'Pending',
        items: [
          {
            id: 'item-sim-1',
            menuId: 'sim-1',
            name: 'Kopi Susu Gula Aren',
            price: 20000,
            quantity: 2,
            size: { name: 'Regular', price: 0 },
            iceLevel: { name: 'Normal Ice', price: 0 },
            sugarLevel: { name: 'Normal (100%)', price: 0 }
          },
          {
            id: 'item-sim-2',
            menuId: 'sim-2',
            name: 'Matcha Latte Ice',
            price: 24000,
            quantity: 1,
            size: { name: 'Large', price: 4000 }
          }
        ],
        subtotal: 44000,
        discount: 0,
        tax: 0,
        grandTotal: 44000,
        paymentMethod: 'QRIS',
        customerName: randomName,
        customerWA: '081298765432',
        createdAt: Date.now(),
        tableNumber: tableNumber,
        tableSessionId: 'SES-' + Math.floor(1000 + Math.random() * 9000),
        source: 'customer_device'
      };

      // Save to Firebase
      await setRecordWithId('orders', testId, testOrder);

      // Broadcast event for local immediate pickup
      if (typeof window !== 'undefined') {
        window.dispatchEvent(new CustomEvent('mainstay_customer_order', { detail: testOrder }));
        if ('BroadcastChannel' in window) {
          const bc = new BroadcastChannel('mainstay_orders_channel');
          bc.postMessage({ type: 'NEW_CUSTOMER_ORDER', order: testOrder });
          bc.close();
        }
      }

      showToast(`Simulasi pesanan ${testId} dari ${tableNumber} berhasil dikirim!`);
      onClose();
    } catch (err: any) {
      alert('Gagal membuat simulasi pesanan: ' + err.message);
    } finally {
      setSimulating(false);
    }
  };

  const tones: { id: ChimeToneType; name: string; desc: string; icon: string }[] = [
    {
      id: 'bell',
      name: 'Classic Counter Bell (Ding-Dong)',
      desc: 'Lonceng meja kasir kafe 2-nada (C6 & E6) jernih dengan resonansi kuningan.',
      icon: '🔔'
    },
    {
      id: 'chime',
      name: 'Cafe Chime Harmonic (3 Nada)',
      desc: 'Arpeggio harmonis 3-nada (F5-A5-C6) bernada hangat & elegan.',
      icon: '✨'
    },
    {
      id: 'ping',
      name: 'Modern POS Ping',
      desc: 'Dua nada harmonis cepat & minimalis (A5 + E6).',
      icon: '⚡'
    },
    {
      id: 'marimba',
      name: 'Cafe Marimba (4 Nada)',
      desc: 'Melodi marimba ceria 4-nada naik (C5-E5-G5-C6) yang menyenangkan.',
      icon: '🥁'
    },
    {
      id: 'urgent',
      name: 'Double Bell (Tegas)',
      desc: 'Lonceng ganda ding-ding-dong untuk suasana kafe ramai.',
      icon: '🚨'
    },
    {
      id: 'subtle',
      name: 'Soft Triad (Paling Lembut)',
      desc: 'Triad nada lembut dengan peredaman halus agar tidak mengagetkan tamu.',
      icon: '🎵'
    }
  ];

  return (
    <div className="fixed inset-0 bg-black/60 z-50 flex items-center justify-center p-3 sm:p-4 backdrop-blur-xs">
      <div className="bg-white rounded-3xl max-w-md w-full overflow-hidden flex flex-col shadow-2xl border border-gray-100 animate-in fade-in zoom-in-95">
        {/* Header */}
        <div className="p-4 bg-amber-500 text-white flex justify-between items-center">
          <div className="flex items-center gap-2">
            <div className="w-9 h-9 rounded-xl bg-white/20 flex items-center justify-center">
              <Bell className="w-5 h-5 text-white" />
            </div>
            <div>
              <h2 className="font-bold text-base leading-tight">Pengaturan Notifikasi & Bunyi</h2>
              <p className="text-xs text-amber-100">Pesanan masuk dari perangkat pelanggan</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-full hover:bg-white/20 transition-colors text-white cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Content Body */}
        <div className="p-5 space-y-5 overflow-y-auto max-h-[80vh]">
          {/* Master Toggle */}
          <div className="flex items-center justify-between p-3.5 rounded-2xl bg-gray-50 border border-gray-200">
            <div className="flex items-center gap-3">
              <div
                className={`w-10 h-10 rounded-xl flex items-center justify-center font-bold ${
                  audioEnabled ? 'bg-amber-100 text-amber-800' : 'bg-gray-200 text-gray-500'
                }`}
              >
                {audioEnabled ? <Volume2 className="w-5 h-5" /> : <VolumeX className="w-5 h-5" />}
              </div>
              <div>
                <div className="font-bold text-sm text-gray-900">Bunyi Notifikasi Pesanan</div>
                <div className="text-xs text-gray-500">
                  {audioEnabled ? 'Bunyi aktif saat pelanggan memesan' : 'Senyap (hanya visual alert)'}
                </div>
              </div>
            </div>

            <button
              type="button"
              onClick={() => {
                resumeAudioContext();
                onToggleAudio();
              }}
              className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors cursor-pointer ${
                audioEnabled ? 'bg-amber-500' : 'bg-gray-300'
              }`}
            >
              <span
                className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${
                  audioEnabled ? 'translate-x-6' : 'translate-x-1'
                }`}
              />
            </button>
          </div>

          {/* Tone Selector */}
          <div className="space-y-2">
            <label className="text-xs font-bold text-gray-800 uppercase tracking-wider block">
              Pilihan Nada Bunyi (Chime Tone)
            </label>
            <div className="space-y-2">
              {tones.map(t => (
                <div
                  key={t.id}
                  onClick={() => {
                    resumeAudioContext();
                    onChangeChimeType(t.id);
                  }}
                  className={`p-3 rounded-xl border text-xs cursor-pointer transition-all flex items-center justify-between gap-2 ${
                    chimeType === t.id
                      ? 'bg-amber-50 border-amber-400 text-amber-950 shadow-2xs'
                      : 'bg-white border-gray-200 hover:bg-gray-50 text-gray-700'
                  }`}
                >
                  <div className="flex items-start gap-2.5">
                    <div
                      className={`w-4 h-4 rounded-full border flex items-center justify-center shrink-0 mt-0.5 ${
                        chimeType === t.id
                          ? 'border-amber-600 bg-amber-500 text-white'
                          : 'border-gray-300 bg-white'
                      }`}
                    >
                      {chimeType === t.id && <Check className="w-3 h-3 stroke-[3]" />}
                    </div>
                    <div>
                      <div className="font-bold text-gray-900 flex items-center gap-1.5">
                        <span>{t.icon}</span>
                        <span>{t.name}</span>
                      </div>
                      <div className="text-[11px] text-gray-500 mt-0.5">{t.desc}</div>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={e => {
                      e.stopPropagation();
                      handleTestSound(t.id);
                    }}
                    className="p-1.5 rounded-lg bg-amber-100 hover:bg-amber-200 text-amber-900 transition-colors shrink-0 flex items-center gap-1 font-bold text-[11px] cursor-pointer"
                    title="Putar Sampel Bunyi"
                  >
                    <Play className="w-3.5 h-3.5 fill-current" />
                    <span>Dengar</span>
                  </button>
                </div>
              ))}
            </div>
          </div>

          {/* Volume Slider */}
          <div className="space-y-2">
            <div className="flex justify-between items-center text-xs font-bold text-gray-800">
              <span className="uppercase tracking-wider">Volume Bunyi</span>
              <span className="text-amber-700 font-mono">{Math.round(chimeVolume * 100)}%</span>
            </div>
            <input
              type="range"
              min="0.1"
              max="1.0"
              step="0.05"
              value={chimeVolume}
              onChange={e => {
                resumeAudioContext();
                onChangeVolume(parseFloat(e.target.value));
              }}
              className="w-full accent-amber-500 cursor-pointer"
            />
            <div className="flex justify-between text-[10px] text-gray-400 font-medium">
              <span>Lembut (10%)</span>
              <span>Sedang (50%)</span>
              <span>Kencang (100%)</span>
            </div>
          </div>

          {/* Repeat Option */}
          {onChangeRepeat && (
            <div className="space-y-2">
              <div className="flex justify-between items-center text-xs font-bold text-gray-800">
                <span className="uppercase tracking-wider">Pengulangan Bunyi</span>
                <span className="text-amber-700 font-mono">{chimeRepeat}x Chime</span>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => onChangeRepeat(1)}
                  className={`py-2 px-3 rounded-xl border text-xs font-bold transition-all cursor-pointer ${
                    chimeRepeat === 1
                      ? 'bg-amber-500 border-amber-500 text-white shadow-xs'
                      : 'bg-white border-gray-200 text-gray-700 hover:bg-gray-50'
                  }`}
                >
                  1x Bunyi (Standar)
                </button>
                <button
                  type="button"
                  onClick={() => onChangeRepeat(2)}
                  className={`py-2 px-3 rounded-xl border text-xs font-bold transition-all cursor-pointer ${
                    chimeRepeat === 2
                      ? 'bg-amber-500 border-amber-500 text-white shadow-xs'
                      : 'bg-white border-gray-200 text-gray-700 hover:bg-gray-50'
                  }`}
                >
                  2x Bunyi (Kafe Ramai)
                </button>
              </div>
            </div>
          )}

          {/* Test Sound Button */}
          <button
            type="button"
            onClick={() => handleTestSound(chimeType)}
            className="w-full py-2.5 px-4 rounded-xl bg-amber-50 hover:bg-amber-100 border border-amber-300 text-amber-900 font-bold text-xs flex items-center justify-center gap-2 transition-all cursor-pointer shadow-2xs"
          >
            <Volume2 className={`w-4 h-4 ${testingCurrentSound ? 'animate-bounce text-amber-600' : ''}`} />
            <span>{testingCurrentSound ? 'Memutar Bunyi...' : 'Uji Coba Bunyi Terpilih'}</span>
          </button>

          {/* Simulation / Testing Card */}
          <div className="bg-gradient-to-r from-purple-50 to-amber-50 border border-purple-200 rounded-2xl p-3.5 space-y-2.5">
            <div className="flex items-center gap-2">
              <div className="w-6 h-6 rounded-lg bg-purple-600 text-white flex items-center justify-center font-bold text-xs">
                <Sparkles className="w-3.5 h-3.5" />
              </div>
              <div className="font-black text-xs text-purple-950">
                Uji Coba Notifikasi Real-Time
              </div>
            </div>
            <p className="text-[11px] text-purple-900/80 leading-relaxed">
              Klik tombol di bawah untuk menyimulasikan pesanan masuk seolah-olah pelanggan baru saja
              memesan dari Meja 03 melalui ponsel mereka.
            </p>

            <div className="grid grid-cols-2 gap-2 pt-1">
              <button
                type="button"
                disabled={simulating}
                onClick={() => handleSimulateOrder('Meja 03')}
                className="w-full py-2 px-3 rounded-xl bg-purple-600 hover:bg-purple-700 disabled:opacity-50 text-white text-xs font-bold transition-all shadow-xs flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <MapPin className="w-3.5 h-3.5" />
                <span>Simulasi Meja 03</span>
              </button>

              <button
                type="button"
                disabled={simulating}
                onClick={() => handleSimulateOrder('Meja 07')}
                className="w-full py-2 px-3 rounded-xl bg-amber-500 hover:bg-amber-600 disabled:opacity-50 text-white text-xs font-bold transition-all shadow-xs flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Smartphone className="w-3.5 h-3.5" />
                <span>Simulasi Meja 07</span>
              </button>
            </div>
          </div>

          {/* Audio Autoplay Browser Tip */}
          <div className="flex items-start gap-2 text-[11px] text-gray-500 bg-gray-50 p-2.5 rounded-xl border border-gray-100">
            <Info className="w-4 h-4 text-gray-400 shrink-0 mt-0.5" />
            <span>
              Peramban (browser) membutuhkan minimal 1 kali interaksi/klik di layar agar suara otomatis dapat
              berbunyi di latar belakang.
            </span>
          </div>
        </div>

        {/* Footer */}
        <div className="p-4 border-t border-gray-100 bg-gray-50 flex justify-end">
          <button
            type="button"
            onClick={onClose}
            className="px-5 py-2 rounded-xl bg-gray-900 hover:bg-gray-800 text-white font-bold text-xs transition-colors cursor-pointer"
          >
            Selesai
          </button>
        </div>
      </div>
    </div>
  );
}
