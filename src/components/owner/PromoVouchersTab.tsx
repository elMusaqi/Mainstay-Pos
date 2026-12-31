import React, { useState } from 'react';
import { useDataStore } from '../../dataStore';
import { useStore } from '../../store';
import { addRecord, updateRecord, deleteRecord } from '../../lib/db';
import { Voucher, Member, LoyaltyReward } from '../../types';
import {
  Tag,
  Users,
  Gift,
  Plus,
  Send,
  Trash2,
  Edit2,
  CheckSquare,
  Square,
  X,
  Phone,
  Sparkles,
  Award
} from 'lucide-react';

export default function PromoVouchersTab() {
  const { vouchers, members, orders, loyaltyRewards } = useDataStore();
  const { showToast } = useStore();

  const [subTab, setSubTab] = useState<'vouchers' | 'customers' | 'rewards'>('vouchers');

  // Customer sub-selection
  const [selectedPhones, setSelectedPhones] = useState<string[]>([]);
  const [selectedVoucherForBroadcast, setSelectedVoucherForBroadcast] = useState<string>('');

  // Modals
  const [showAddVoucherModal, setShowAddVoucherModal] = useState(false);
  const [editingVoucher, setEditingVoucher] = useState<Voucher | null>(null);

  const [showAddRewardModal, setShowAddRewardModal] = useState(false);
  const [editingReward, setEditingReward] = useState<LoyaltyReward | null>(null);

  // Extract non-member customer phones from orders
  const nonMemberMap = new Map<string, { phone: string; name: string; orderCount: number; lastOrder: number }>();
  orders.forEach(o => {
    if (o.customerWA && !members.some(m => m.phone === o.customerWA)) {
      const existing = nonMemberMap.get(o.customerWA) || {
        phone: o.customerWA,
        name: o.customerName || 'Pelanggan',
        orderCount: 0,
        lastOrder: 0
      };
      existing.orderCount += 1;
      existing.lastOrder = Math.max(existing.lastOrder, o.createdAt);
      nonMemberMap.set(o.customerWA, existing);
    }
  });
  const nonMembers = Array.from(nonMemberMap.values());

  const handleToggleSelectPhone = (phone: string) => {
    setSelectedPhones(prev =>
      prev.includes(phone) ? prev.filter(p => p !== phone) : [...prev, phone]
    );
  };

  const handleSelectAllMembers = () => {
    if (selectedPhones.length === members.length) {
      setSelectedPhones([]);
    } else {
      setSelectedPhones(members.map(m => m.phone));
    }
  };

  const handleDispatchBroadcast = () => {
    if (selectedPhones.length === 0) {
      alert('Pilih setidaknya satu nomor pelanggan.');
      return;
    }
    const chosenVoucher = vouchers.find(v => v.code === selectedVoucherForBroadcast);
    const voucherMsg = chosenVoucher
      ? `Gunakan kode voucher *${chosenVoucher.code}* untuk mendapatkan diskon ${
          chosenVoucher.type === 'percentage'
            ? (chosenVoucher.value || 0) + '%'
            : 'Rp ' + (chosenVoucher.value || 0).toLocaleString('id-ID')
        }!`
      : 'Nikmati promo spesial dari Mainstay Drink hari ini!';

    const firstPhone = selectedPhones[0].replace(/\D/g, '');
    const formatted = firstPhone.startsWith('0') ? '62' + firstPhone.slice(1) : firstPhone;
    const msg = encodeURIComponent(
      `Halo Kak! Promo Spesial Mainstay Drink: ${voucherMsg} Kunjungi kami sekarang atau pesan via aplikasi self-order.`
    );

    window.open(`https://api.whatsapp.com/send?phone=${formatted}&text=${msg}`, '_blank');
    showToast(`Membuka WhatsApp untuk broadcast ke ${selectedPhones.length} pelanggan`);
  };

  const handleDeleteVoucher = async (id: string, code: string) => {
    if (confirm(`Hapus voucher "${code}"?`)) {
      try {
        await deleteRecord('vouchers', id);
        showToast(`Voucher "${code}" dihapus`);
      } catch (err: any) {
        alert('Gagal menghapus: ' + err.message);
      }
    }
  };

  const handleDeleteReward = async (id: string, title: string) => {
    if (confirm(`Hapus reward "${title}"?`)) {
      try {
        await deleteRecord('loyalty_rewards', id);
        showToast(`Reward "${title}" dihapus`);
      } catch (err: any) {
        alert('Gagal menghapus: ' + err.message);
      }
    }
  };

  return (
    <div className="space-y-6">
      {/* Top Header & Sub-Tab Switcher */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white p-5 rounded-3xl border border-gray-100 shadow-xs">
        <div>
          <h2 className="text-xl font-bold text-gray-900 tracking-tight">Voucher, Pelanggan & Loyalty</h2>
          <p className="text-xs text-gray-500 mt-0.5">
            Manajemen kode diskon, kartu stempel loyalty member, dan broadcast promosi via WhatsApp.
          </p>
        </div>

        {/* Sub-Tabs */}
        <div className="flex bg-gray-100 p-1.5 rounded-2xl text-xs font-bold shrink-0">
          <button
            onClick={() => setSubTab('vouchers')}
            className={`flex items-center gap-1.5 px-4 py-2 rounded-xl transition-all cursor-pointer ${
              subTab === 'vouchers'
                ? 'bg-white text-amber-700 shadow-xs'
                : 'text-gray-600 hover:text-gray-900'
            }`}
          >
            <Tag className="w-4 h-4" />
            <span>Kode Voucher ({vouchers.length})</span>
          </button>

          <button
            onClick={() => setSubTab('customers')}
            className={`flex items-center gap-1.5 px-4 py-2 rounded-xl transition-all cursor-pointer ${
              subTab === 'customers'
                ? 'bg-white text-amber-700 shadow-xs'
                : 'text-gray-600 hover:text-gray-900'
            }`}
          >
            <Users className="w-4 h-4" />
            <span>Database Pelanggan</span>
          </button>

          <button
            onClick={() => setSubTab('rewards')}
            className={`flex items-center gap-1.5 px-4 py-2 rounded-xl transition-all cursor-pointer ${
              subTab === 'rewards'
                ? 'bg-white text-amber-700 shadow-xs'
                : 'text-gray-600 hover:text-gray-900'
            }`}
          >
            <Gift className="w-4 h-4" />
            <span>Katalog Hadiah Stempel</span>
          </button>
        </div>
      </div>

      {/* SUB-TAB 1: KODE VOUCHER */}
      {subTab === 'vouchers' && (
        <div className="space-y-4">
          <div className="flex justify-end">
            <button
              onClick={() => setShowAddVoucherModal(true)}
              className="flex items-center gap-1.5 px-4 py-2.5 bg-amber-500 hover:bg-amber-600 text-white rounded-2xl text-xs font-bold transition-colors shadow-sm shadow-amber-500/20 cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>Buat Kode Voucher Baru</span>
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
            {vouchers.map(v => (
              <div key={v.id} className="bg-white p-5 rounded-3xl border border-gray-100 shadow-xs flex flex-col justify-between">
                <div>
                  <div className="flex justify-between items-start mb-2">
                    <div className="font-mono font-black text-amber-600 text-lg tracking-wider bg-amber-50 px-3 py-1 rounded-xl border border-amber-200">
                      {v.code}
                    </div>
                    <span
                      className={`px-2.5 py-1 rounded-full text-[10px] font-bold ${
                        v.active
                          ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                          : 'bg-gray-100 text-gray-500'
                      }`}
                    >
                      {v.active ? 'Aktif' : 'Non-Aktif'}
                    </span>
                  </div>

                  <div className="space-y-1.5 text-xs text-gray-600 my-3">
                    <div className="flex justify-between">
                      <span className="text-gray-400">Besar Diskon:</span>
                      <span className="font-bold text-gray-900">
                        {v.type === 'percentage'
                          ? `${v.value || 0}%`
                          : `Rp ${(v.value || 0).toLocaleString('id-ID')}`}
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-gray-400">Min. Pembelian:</span>
                      <span className="font-medium text-gray-800">
                        Rp {(v.minOrder || 0).toLocaleString('id-ID')}
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-gray-400">Target Pelanggan:</span>
                      <span className="font-medium text-gray-800 uppercase text-[11px]">
                        {v.targetAudience || 'Semua Pelanggan'}
                      </span>
                    </div>
                    {v.validUntil && (
                      <div className="flex justify-between">
                        <span className="text-gray-400">Berlaku Hingga:</span>
                        <span className="font-medium text-gray-800">
                          {new Date(v.validUntil).toLocaleDateString('id-ID')}
                        </span>
                      </div>
                    )}
                  </div>
                </div>

                <div className="pt-3 border-t border-gray-100 flex items-center justify-between mt-2">
                  <span className="text-[11px] text-gray-400">
                    Digunakan: {v.usedCount || 0}x
                  </span>
                  <div className="flex items-center gap-1">
                    <button
                      onClick={() => setEditingVoucher(v)}
                      className="p-1.5 rounded-lg text-gray-500 hover:text-amber-600 hover:bg-amber-50 transition-colors"
                    >
                      <Edit2 className="w-4 h-4" />
                    </button>
                    <button
                      onClick={() => handleDeleteVoucher(v.id, v.code)}
                      className="p-1.5 rounded-lg text-gray-500 hover:text-rose-600 hover:bg-rose-50 transition-colors"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              </div>
            ))}
            {vouchers.length === 0 && (
              <div className="col-span-full py-16 text-center text-gray-400 text-xs">
                Belum ada voucher aktif. Klik tombol di atas untuk membuat.
              </div>
            )}
          </div>
        </div>
      )}

      {/* SUB-TAB 2: DATABASE PELANGGAN & BROADCAST WA */}
      {subTab === 'customers' && (
        <div className="space-y-6">
          {/* WhatsApp Broadcast Dispatch Bar */}
          <div className="bg-amber-50 p-4 rounded-3xl border border-amber-200 flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 shadow-2xs">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-2xl bg-amber-500 text-white flex items-center justify-center shrink-0">
                <Send className="w-5 h-5" />
              </div>
              <div>
                <h4 className="font-bold text-amber-900 text-xs sm:text-sm">Broadcast Promo via WhatsApp</h4>
                <p className="text-[11px] text-amber-700">
                  {selectedPhones.length} nomor terpilih untuk pengiriman pesan.
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <select
                value={selectedVoucherForBroadcast}
                onChange={e => setSelectedVoucherForBroadcast(e.target.value)}
                className="bg-white border border-amber-300 rounded-xl px-3 py-2 text-xs font-bold text-gray-800 focus:outline-hidden"
              >
                <option value="">Pilih Voucher Diskon...</option>
                {vouchers.map(v => (
                  <option key={v.id} value={v.code}>
                    {v.code} ({v.type === 'percentage' ? v.value + '%' : 'Rp ' + v.value})
                  </option>
                ))}
              </select>

              <button
                onClick={handleDispatchBroadcast}
                disabled={selectedPhones.length === 0}
                className="flex items-center gap-1.5 px-4 py-2 bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white rounded-xl text-xs font-bold transition-all shadow-xs cursor-pointer"
              >
                <Phone className="w-3.5 h-3.5" />
                <span>Kirim WA</span>
              </button>
            </div>
          </div>

          {/* Members Table */}
          <div className="bg-white rounded-3xl border border-gray-100 shadow-xs overflow-hidden">
            <div className="p-4 border-b border-gray-100 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <button
                  onClick={handleSelectAllMembers}
                  className="text-amber-600 hover:text-amber-700"
                >
                  {selectedPhones.length === members.length && members.length > 0 ? (
                    <CheckSquare className="w-4 h-4" />
                  ) : (
                    <Square className="w-4 h-4" />
                  )}
                </button>
                <h3 className="font-bold text-gray-900 text-sm">Member Terdaftar ({members.length})</h3>
              </div>
              <span className="text-xs text-gray-500">Loyalty Stamps: 1 Sesi = 5 Stempel</span>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-gray-50 border-b border-gray-100 text-gray-500 uppercase tracking-wider font-bold">
                  <tr>
                    <th className="py-3 px-4 w-10 text-center">Pilih</th>
                    <th className="py-3 px-4">Nama Pelanggan</th>
                    <th className="py-3 px-4">No. WhatsApp</th>
                    <th className="py-3 px-4 text-center">Kartu Stempel</th>
                    <th className="py-3 px-4 text-center">Total Sesi Selesai</th>
                    <th className="py-3 px-4 text-center">Grup Broadcast</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {members.map(m => {
                    const isSelected = selectedPhones.includes(m.phone);
                    return (
                      <tr key={m.id} className="hover:bg-amber-50/20 transition-colors">
                        <td className="py-3 px-4 text-center">
                          <input
                            type="checkbox"
                            checked={isSelected}
                            onChange={() => handleToggleSelectPhone(m.phone)}
                            className="rounded-sm text-amber-600 focus:ring-amber-500 cursor-pointer"
                          />
                        </td>
                        <td className="py-3 px-4 font-bold text-gray-900">{m.name}</td>
                        <td className="py-3 px-4 text-gray-600 font-mono">{m.phone}</td>
                        <td className="py-3 px-4 text-center">
                          <div className="inline-flex items-center gap-1 bg-amber-50 border border-amber-200 px-2.5 py-1 rounded-full text-amber-800 font-black">
                            <Sparkles className="w-3.5 h-3.5 text-amber-600" />
                            <span>{m.stamps}/5 Stempel</span>
                          </div>
                        </td>
                        <td className="py-3 px-4 text-center font-bold text-gray-800">
                          {m.sessionsCompleted || 0} Sesi
                        </td>
                        <td className="py-3 px-4 text-center">
                          {m.joinedGroup ? (
                            <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
                              Tergabung
                            </span>
                          ) : (
                            <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-gray-100 text-gray-500">
                              Belum
                            </span>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                  {members.length === 0 && (
                    <tr>
                      <td colSpan={6} className="text-center py-12 text-gray-400">
                        Belum ada member terdaftar.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>

          {/* Non-Members Quick List */}
          {nonMembers.length > 0 && (
            <div className="bg-white rounded-3xl border border-gray-100 shadow-xs overflow-hidden">
              <div className="p-4 border-b border-gray-100">
                <h3 className="font-bold text-gray-900 text-sm">
                  Pelanggan Non-Member Teridentifikasi ({nonMembers.length})
                </h3>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-gray-50 border-b border-gray-100 text-gray-500 uppercase tracking-wider font-bold">
                    <tr>
                      <th className="py-3 px-4 w-10 text-center">Pilih</th>
                      <th className="py-3 px-4">Nama</th>
                      <th className="py-3 px-4">No. WhatsApp</th>
                      <th className="py-3 px-4 text-center">Total Order</th>
                      <th className="py-3 px-4 text-right">Terakhir Order</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-100">
                    {nonMembers.map((nm, idx) => {
                      const isSelected = selectedPhones.includes(nm.phone);
                      return (
                        <tr key={idx} className="hover:bg-amber-50/20">
                          <td className="py-3 px-4 text-center">
                            <input
                              type="checkbox"
                              checked={isSelected}
                              onChange={() => handleToggleSelectPhone(nm.phone)}
                              className="rounded-sm text-amber-600 focus:ring-amber-500 cursor-pointer"
                            />
                          </td>
                          <td className="py-3 px-4 font-bold text-gray-900">{nm.name}</td>
                          <td className="py-3 px-4 text-gray-600 font-mono">{nm.phone}</td>
                          <td className="py-3 px-4 text-center font-bold text-gray-800">{nm.orderCount}x</td>
                          <td className="py-3 px-4 text-right text-gray-500">
                            {new Date(nm.lastOrder).toLocaleDateString('id-ID')}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      )}

      {/* SUB-TAB 3: KATALOG REWARDS STAMPS */}
      {subTab === 'rewards' && (
        <div className="space-y-4">
          <div className="flex justify-end">
            <button
              onClick={() => setShowAddRewardModal(true)}
              className="flex items-center gap-1.5 px-4 py-2.5 bg-amber-500 hover:bg-amber-600 text-white rounded-2xl text-xs font-bold transition-colors shadow-sm shadow-amber-500/20 cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>Tambah Hadiah Loyalty Baru</span>
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
            {loyaltyRewards.map(rew => (
              <div key={rew.id} className="bg-white p-5 rounded-3xl border border-gray-100 shadow-xs flex flex-col justify-between">
                <div>
                  <div className="flex justify-between items-start mb-2">
                    <h4 className="font-bold text-gray-900 text-base">{rew.title}</h4>
                    <span
                      className={`px-2.5 py-1 rounded-full text-[10px] font-bold ${
                        rew.active
                          ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                          : 'bg-gray-100 text-gray-500'
                      }`}
                    >
                      {rew.active ? 'Aktif' : 'Non-Aktif'}
                    </span>
                  </div>

                  <div className="space-y-2 text-xs text-gray-600 my-3">
                    <div className="flex justify-between">
                      <span className="text-gray-400">Target Sesi Selesai:</span>
                      <span className="font-bold text-amber-700">
                        {rew.requiredSessions} Sesi (Total {rew.requiredSessions * 5} Stempel)
                      </span>
                    </div>
                    {rew.rewardDrink && (
                      <div className="flex justify-between">
                        <span className="text-gray-400">Item Minuman Gratis:</span>
                        <span className="font-bold text-gray-900">{rew.rewardDrink}</span>
                      </div>
                    )}
                    {rew.description && (
                      <p className="text-[11px] text-gray-500 italic mt-1">{rew.description}</p>
                    )}
                  </div>
                </div>

                <div className="pt-3 border-t border-gray-100 flex justify-end gap-1">
                  <button
                    onClick={() => setEditingReward(rew)}
                    className="p-1.5 rounded-lg text-gray-500 hover:text-amber-600 hover:bg-amber-50 transition-colors"
                  >
                    <Edit2 className="w-4 h-4" />
                  </button>
                  <button
                    onClick={() => handleDeleteReward(rew.id, rew.title)}
                    className="p-1.5 rounded-lg text-gray-500 hover:text-rose-600 hover:bg-rose-50 transition-colors"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ))}
            {loyaltyRewards.length === 0 && (
              <div className="col-span-full py-16 text-center text-gray-400 text-xs">
                Belum ada hadiah loyalty tier.
              </div>
            )}
          </div>
        </div>
      )}

      {/* Add / Edit Voucher Modal */}
      {(showAddVoucherModal || editingVoucher) && (
        <VoucherModal
          initialData={editingVoucher}
          onClose={() => {
            setShowAddVoucherModal(false);
            setEditingVoucher(null);
          }}
        />
      )}

      {/* Add / Edit Reward Modal */}
      {(showAddRewardModal || editingReward) && (
        <RewardModal
          initialData={editingReward}
          onClose={() => {
            setShowAddRewardModal(false);
            setEditingReward(null);
          }}
        />
      )}
    </div>
  );
}

// -------------------------------------------------------------
// VOUCHER MODAL
// -------------------------------------------------------------
function VoucherModal({
  initialData,
  onClose
}: {
  initialData: Voucher | null;
  onClose: () => void;
}) {
  const { showToast } = useStore();
  const [code, setCode] = useState(initialData?.code || '');
  const [type, setType] = useState<'percentage' | 'fixed'>(initialData?.type || 'fixed');
  const [value, setValue] = useState(initialData?.value || 5000);
  const [minOrder, setMinOrder] = useState(initialData?.minOrder || 25000);
  const [validUntil, setValidUntil] = useState(
    initialData?.validUntil
      ? new Date(initialData.validUntil).toISOString().split('T')[0]
      : ''
  );
  const [targetAudience, setTargetAudience] = useState<'all' | 'members' | 'custom'>(
    initialData?.targetAudience || 'all'
  );
  const [active, setActive] = useState(initialData ? initialData.active : true);
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!code.trim()) return;

    setSubmitting(true);
    try {
      const payload: Partial<Voucher> = {
        code: code.trim().toUpperCase(),
        type,
        value: Number(value),
        minOrder: Number(minOrder),
        validUntil: validUntil ? new Date(validUntil).getTime() : undefined,
        targetAudience,
        active
      };

      if (initialData) {
        await updateRecord<Voucher>('vouchers', initialData.id, payload);
        showToast(`Voucher "${code}" diperbarui`);
      } else {
        await addRecord<Voucher>('vouchers', {
          ...payload,
          usedCount: 0
        } as any);
        showToast(`Voucher "${code}" berhasil dibuat`);
      }
      onClose();
    } catch (err: any) {
      alert('Gagal menyimpan voucher: ' + err.message);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 bg-black/60 z-50 flex items-center justify-center p-3 sm:p-4 backdrop-blur-xs">
      <div className="bg-white rounded-3xl max-w-md w-full p-6 shadow-2xl border border-gray-100 animate-in fade-in zoom-in-95 text-xs">
        <div className="flex justify-between items-center mb-4 pb-3 border-b border-gray-100">
          <h3 className="font-bold text-gray-900 text-base">
            {initialData ? 'Edit Voucher' : 'Buat Kode Voucher Baru'}
          </h3>
          <button onClick={onClose} className="p-2 hover:bg-gray-100 rounded-full text-gray-500">
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="font-bold text-gray-800 block mb-1">Kode Voucher (Kapital)</label>
            <input
              type="text"
              required
              placeholder="MAINSTAY5K, JUMATBERKAH"
              value={code}
              onChange={e => setCode(e.target.value)}
              className="w-full bg-gray-50 border border-gray-200 rounded-xl px-3.5 py-2.5 uppercase font-mono font-bold tracking-wider focus:outline-hidden focus:ring-2 focus:ring-amber-500"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="font-bold text-gray-800 block mb-1">Tipe Diskon</label>
              <select
                value={type}
                onChange={e => setType(e.target.value as any)}
                className="w-full bg-gray-50 border border-gray-200 rounded-xl px-3 py-2.5 font-medium focus:outline-hidden"
              >
                <option value="fixed">Nominal Tetap (Rp)</option>
                <option value="percentage">Persentase (%)</option>
              </select>
            </div>
            <div>
              <label className="font-bold text-gray-800 block mb-1">Besar Diskon</label>
              <input
                type="number"
                required
                value={value}
                onChange={e => setValue(parseFloat(e.target.value) || 0)}
                className="w-full bg-gray-50 border border-gray-200 rounded-xl px-3.5 py-2.5 font-bold focus:outline-hidden"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="font-bold text-gray-800 block mb-1">Min. Pembelian (Rp)</label>
              <input
                type="number"
                value={minOrder}
                onChange={e => setMinOrder(parseFloat(e.target.value) || 0)}
                className="w-full bg-gray-50 border border-gray-200 rounded-xl px-3.5 py-2.5 focus:outline-hidden"
              />
            </div>
            <div>
              <label className="font-bold text-gray-800 block mb-1">Berlaku Sampai</label>
              <input
                type="date"
                value={validUntil}
                onChange={e => setValidUntil(e.target.value)}
                className="w-full bg-gray-50 border border-gray-200 rounded-xl px-3.5 py-2.5 focus:outline-hidden"
              />
            </div>
          </div>

          <div>
            <label className="font-bold text-gray-800 block mb-1">Sasaran Pengguna</label>
            <select
              value={targetAudience}
              onChange={e => setTargetAudience(e.target.value as any)}
              className="w-full bg-gray-50 border border-gray-200 rounded-xl px-3 py-2.5 font-medium focus:outline-hidden"
            >
              <option value="all">Semua Pelanggan</option>
              <option value="members">Khusus Member Terdaftar</option>
              <option value="custom">Nomor Tertentu</option>
            </select>
          </div>

          <div className="flex items-center gap-2 pt-1">
            <input
              type="checkbox"
              id="activeVoucher"
              checked={active}
              onChange={e => setActive(e.target.checked)}
              className="rounded-sm text-amber-600 focus:ring-amber-500 cursor-pointer"
            />
            <label htmlFor="activeVoucher" className="font-bold text-gray-800 cursor-pointer">
              Voucher Aktif dan Dapat Digunakan
            </label>
          </div>

          <div className="flex justify-end gap-2 pt-3">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2.5 rounded-xl bg-gray-100 hover:bg-gray-200 text-gray-700 font-bold"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="px-5 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-600 text-white font-bold shadow-xs"
            >
              {submitting ? 'Menyimpan...' : 'Simpan Voucher'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

// -------------------------------------------------------------
// REWARD MODAL (Loyalty Stempel)
// -------------------------------------------------------------
function RewardModal({
  initialData,
  onClose
}: {
  initialData: LoyaltyReward | null;
  onClose: () => void;
}) {
  const { showToast } = useStore();
  const [title, setTitle] = useState(initialData?.title || '');
  const [requiredSessions, setRequiredSessions] = useState(initialData?.requiredSessions || 1);
  const [rewardDrink, setRewardDrink] = useState(initialData?.rewardDrink || '');
  const [description, setDescription] = useState(initialData?.description || '');
  const [active, setActive] = useState(initialData ? initialData.active : true);
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;

    setSubmitting(true);
    try {
      if (initialData) {
        await updateRecord<LoyaltyReward>('loyalty_rewards', initialData.id, {
          title,
          requiredSessions: Number(requiredSessions),
          rewardDrink,
          description,
          active
        });
        showToast(`Reward "${title}" diperbarui`);
      } else {
        await addRecord<LoyaltyReward>('loyalty_rewards', {
          title,
          requiredSessions: Number(requiredSessions),
          rewardDrink,
          description,
          active
        });
        showToast(`Reward "${title}" berhasil ditambahkan`);
      }
      onClose();
    } catch (err: any) {
      alert('Gagal menyimpan: ' + err.message);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 bg-black/60 z-50 flex items-center justify-center p-3 sm:p-4 backdrop-blur-xs">
      <div className="bg-white rounded-3xl max-w-md w-full p-6 shadow-2xl border border-gray-100 animate-in fade-in zoom-in-95 text-xs">
        <div className="flex justify-between items-center mb-4 pb-3 border-b border-gray-100">
          <h3 className="font-bold text-gray-900 text-base">
            {initialData ? 'Edit Hadiah Loyalty' : 'Tambah Hadiah Loyalty Baru'}
          </h3>
          <button onClick={onClose} className="p-2 hover:bg-gray-100 rounded-full text-gray-500">
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="font-bold text-gray-800 block mb-1">Nama Hadiah / Reward</label>
            <input
              type="text"
              required
              placeholder="Contoh: Gratis 1 Cup Signature Boba Milk Tea"
              value={title}
              onChange={e => setTitle(e.target.value)}
              className="w-full bg-gray-50 border border-gray-200 rounded-xl px-3.5 py-2.5 focus:ring-2 focus:ring-amber-500 focus:outline-hidden"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="font-bold text-gray-800 block mb-1">Target Sesi Selesai (1 Sesi = 5 Stempel)</label>
              <input
                type="number"
                min={1}
                required
                value={requiredSessions}
                onChange={e => setRequiredSessions(parseInt(e.target.value) || 1)}
                className="w-full bg-gray-50 border border-gray-200 rounded-xl px-3.5 py-2.5 font-bold focus:outline-hidden"
              />
            </div>
            <div>
              <label className="font-bold text-gray-800 block mb-1">Minuman Yang Diberikan</label>
              <input
                type="text"
                placeholder="Boba Milk Tea"
                value={rewardDrink}
                onChange={e => setRewardDrink(e.target.value)}
                className="w-full bg-gray-50 border border-gray-200 rounded-xl px-3.5 py-2.5 focus:outline-hidden"
              />
            </div>
          </div>

          <div>
            <label className="font-bold text-gray-800 block mb-1">Keterangan Syarat & Ketentuan</label>
            <textarea
              rows={2}
              placeholder="Berlaku untuk ukuran reguler, tidak dapat digabungkan dengan promo lain."
              value={description}
              onChange={e => setDescription(e.target.value)}
              className="w-full bg-gray-50 border border-gray-200 rounded-xl px-3.5 py-2.5 focus:outline-hidden"
            />
          </div>

          <div className="flex items-center gap-2 pt-1">
            <input
              type="checkbox"
              id="activeReward"
              checked={active}
              onChange={e => setActive(e.target.checked)}
              className="rounded-sm text-amber-600 focus:ring-amber-500 cursor-pointer"
            />
            <label htmlFor="activeReward" className="font-bold text-gray-800 cursor-pointer">
              Hadiah Aktif
            </label>
          </div>

          <div className="flex justify-end gap-2 pt-3">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2.5 rounded-xl bg-gray-100 hover:bg-gray-200 text-gray-700 font-bold"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="px-5 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-600 text-white font-bold shadow-xs"
            >
              {submitting ? 'Menyimpan...' : 'Simpan Hadiah'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
