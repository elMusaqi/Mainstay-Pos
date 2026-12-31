import React, { useState } from 'react';
import { useStore } from '../store';
import { useDataStore } from '../dataStore';
import { X, Lock, ShieldCheck, UserCheck, Delete } from 'lucide-react';
import { logStaffActivity } from '../lib/activityLogger';

interface PinLoginModalProps {
  isOpen: boolean;
  onClose: () => void;
  targetRole?: 'any' | 'owner' | 'staff';
  onSuccess?: () => void;
}

export default function PinLoginModal({ isOpen, onClose, targetRole = 'any', onSuccess }: PinLoginModalProps) {
  const { setCurrentUser, setView, settings, showToast } = useStore();
  const { staff } = useDataStore();
  const [pin, setPin] = useState('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  if (!isOpen) return null;

  const handleDigit = (digit: string) => {
    if (pin.length < 6) {
      const nextPin = pin + digit;
      setPin(nextPin);
      setErrorMsg(null);
      if (nextPin.length === 6) {
        verifyPin(nextPin);
      }
    }
  };

  const handleBackspace = () => {
    setPin(prev => prev.slice(0, -1));
    setErrorMsg(null);
  };

  const handleClear = () => {
    setPin('');
    setErrorMsg(null);
  };

  const verifyPin = (enteredPin: string) => {
    // 1. Check Owner Master PIN or Emergency PIN
    const masterPin = settings?.masterPin || '888888';
    const emergencyPin = settings?.emergencyPin;

    if (enteredPin === masterPin || (emergencyPin && enteredPin === emergencyPin)) {
      if (targetRole === 'staff') {
        setErrorMsg('PIN ini adalah PIN Owner. Silakan gunakan PIN Staff.');
        return;
      }
      setCurrentUser('owner');
      setView('owner');
      logStaffActivity({
        staffId: 'owner',
        staffName: 'Owner (Master)',
        role: 'Owner',
        type: 'login',
        details: 'Login ke Dashboard Owner via Master PIN'
      });
      showToast('Login berhasil sebagai Owner');
      onClose();
      if (onSuccess) onSuccess();
      return;
    }

    // 2. Check Staff PIN
    const matchedStaff = staff.find(s => s.pin === enteredPin);
    if (matchedStaff) {
      if (targetRole === 'owner') {
        setErrorMsg('PIN Staff tidak memiliki izin akses Owner Panel.');
        return;
      }
      setCurrentUser(matchedStaff);
      setView('kasir');
      logStaffActivity({
        staffId: matchedStaff.id,
        staffName: matchedStaff.name,
        role: matchedStaff.role || 'Staff / Barista',
        type: 'login',
        details: `Login ke POS Kasir via PIN Staff (${matchedStaff.shiftHours || 'Shift Normal'})`
      });
      showToast(`Selamat bekerja, ${matchedStaff.name}!`);
      onClose();
      if (onSuccess) onSuccess();
      return;
    }

    setErrorMsg('PIN salah. Silakan coba lagi.');
    setPin('');
  };

  return (
    <div className="fixed inset-0 bg-black/60 z-50 flex items-center justify-center p-4 backdrop-blur-xs">
      <div className="bg-white rounded-3xl max-w-sm w-full p-6 shadow-2xl border border-gray-100 relative animate-in fade-in zoom-in-95 duration-200">
        <button
          onClick={onClose}
          className="absolute top-4 right-4 p-2 text-gray-400 hover:text-gray-700 rounded-full hover:bg-gray-100 transition-colors"
        >
          <X className="w-5 h-5" />
        </button>

        <div className="text-center mb-6">
          <div className="w-14 h-14 bg-amber-100 text-amber-600 rounded-2xl flex items-center justify-center mx-auto mb-3 shadow-inner">
            <Lock className="w-7 h-7" />
          </div>
          <h2 className="text-xl font-bold text-gray-900 tracking-tight">Otentikasi PIN</h2>
          <p className="text-xs text-gray-500 mt-1">
            Masukkan PIN 6 Digit (Staff atau Master Owner)
          </p>
        </div>

        {/* PIN Indicators */}
        <div className="flex justify-center gap-3 mb-6">
          {[0, 1, 2, 3, 4, 5].map(idx => (
            <div
              key={idx}
              className={`w-4 h-4 rounded-full border-2 transition-all ${
                idx < pin.length
                  ? 'bg-amber-500 border-amber-500 scale-110 shadow-xs'
                  : 'border-gray-300 bg-gray-50'
              }`}
            />
          ))}
        </div>

        {errorMsg && (
          <div className="mb-4 text-center text-xs font-semibold text-rose-600 bg-rose-50 border border-rose-200 p-2.5 rounded-xl">
            {errorMsg}
          </div>
        )}

        {/* Keypad */}
        <div className="grid grid-cols-3 gap-3">
          {['1', '2', '3', '4', '5', '6', '7', '8', '9'].map(d => (
            <button
              key={d}
              type="button"
              onClick={() => handleDigit(d)}
              className="h-14 rounded-2xl bg-gray-50 hover:bg-amber-50 hover:text-amber-700 active:scale-95 text-xl font-bold text-gray-800 border border-gray-100 transition-all flex items-center justify-center shadow-2xs cursor-pointer"
            >
              {d}
            </button>
          ))}
          <button
            type="button"
            onClick={handleClear}
            className="h-14 rounded-2xl bg-gray-50 hover:bg-gray-100 text-xs font-bold text-gray-500 border border-gray-100 transition-all flex items-center justify-center cursor-pointer"
          >
            HAPUS
          </button>
          <button
            type="button"
            onClick={() => handleDigit('0')}
            className="h-14 rounded-2xl bg-gray-50 hover:bg-amber-50 hover:text-amber-700 active:scale-95 text-xl font-bold text-gray-800 border border-gray-100 transition-all flex items-center justify-center shadow-2xs cursor-pointer"
          >
            0
          </button>
          <button
            type="button"
            onClick={handleBackspace}
            className="h-14 rounded-2xl bg-gray-50 hover:bg-gray-100 active:scale-95 text-gray-600 border border-gray-100 transition-all flex items-center justify-center cursor-pointer"
          >
            <Delete className="w-5 h-5" />
          </button>
        </div>

        <div className="mt-5 text-center text-[11px] text-gray-400">
          Mainstay Drink POS • Sistem Kasir & Manajemen Terpadu
        </div>
      </div>
    </div>
  );
}
