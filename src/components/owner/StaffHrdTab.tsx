import React, { useState } from 'react';
import { useDataStore } from '../../dataStore';
import { useStore } from '../../store';
import { addRecord, updateRecord, deleteRecord } from '../../lib/db';
import { Staff, Attendance } from '../../types';
import {
  Users,
  UserCheck,
  DollarSign,
  Plus,
  Phone,
  Clock,
  AlertTriangle,
  Camera,
  Trash2,
  Edit2,
  X,
  Search,
  ExternalLink
} from 'lucide-react';

export default function StaffHrdTab() {
  const { staff, attendance } = useDataStore();
  const { showToast } = useStore();

  const [subTab, setSubTab] = useState<'staff' | 'attendance' | 'payroll'>('staff');
  const [showAddStaffModal, setShowAddStaffModal] = useState(false);
  const [editingStaff, setEditingStaff] = useState<Staff | null>(null);
  const [selectedSelfiePhoto, setSelectedSelfiePhoto] = useState<string | null>(null);

  const handleDeleteStaff = async (id: string, name: string) => {
    if (confirm(`Hapus data pegawai "${name}"?`)) {
      try {
        await deleteRecord('staff', id);
        showToast(`Data pegawai "${name}" telah dihapus`);
      } catch (err: any) {
        alert('Gagal menghapus pegawai: ' + err.message);
      }
    }
  };

  const handleOpenWhatsApp = (phone: string, name: string) => {
    const cleanPhone = phone.replace(/\D/g, '');
    const formatted = cleanPhone.startsWith('0') ? '62' + cleanPhone.slice(1) : cleanPhone;
    const msg = encodeURIComponent(`Halo ${name}, ada informasi operasional dari Mainstay Drink.`);
    window.open(`https://api.whatsapp.com/send?phone=${formatted}&text=${msg}`, '_blank');
  };

  return (
    <div className="space-y-6">
      {/* Header & Sub-Tab Switcher */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white p-5 rounded-3xl border border-gray-100 shadow-xs">
        <div>
          <h2 className="text-xl font-bold text-gray-900 tracking-tight">Staff & Manajemen HRD</h2>
          <p className="text-xs text-gray-500 mt-0.5">
            Kelola profil pegawai, audit presensi selfie harian, dan estimasi penggajian otomatis.
          </p>
        </div>

        {/* Sub-Tabs */}
        <div className="flex bg-gray-100 p-1.5 rounded-2xl text-xs font-bold shrink-0 overflow-x-auto no-scrollbar">
          <button
            onClick={() => setSubTab('staff')}
            className={`flex items-center gap-1.5 px-4 py-2 rounded-xl transition-all cursor-pointer ${
              subTab === 'staff'
                ? 'bg-white text-amber-700 shadow-xs'
                : 'text-gray-600 hover:text-gray-900'
            }`}
          >
            <Users className="w-4 h-4" />
            <span>Daftar Pegawai ({staff.length})</span>
          </button>

          <button
            onClick={() => setSubTab('attendance')}
            className={`flex items-center gap-1.5 px-4 py-2 rounded-xl transition-all cursor-pointer ${
              subTab === 'attendance'
                ? 'bg-white text-amber-700 shadow-xs'
                : 'text-gray-600 hover:text-gray-900'
            }`}
          >
            <UserCheck className="w-4 h-4" />
            <span>Audit Presensi ({attendance.length})</span>
          </button>

          <button
            onClick={() => setSubTab('payroll')}
            className={`flex items-center gap-1.5 px-4 py-2 rounded-xl transition-all cursor-pointer ${
              subTab === 'payroll'
                ? 'bg-white text-amber-700 shadow-xs'
                : 'text-gray-600 hover:text-gray-900'
            }`}
          >
            <DollarSign className="w-4 h-4" />
            <span>Estimasi Payroll</span>
          </button>
        </div>
      </div>

      {/* SUB-TAB 1: DAFTAR PEGAWAI */}
      {subTab === 'staff' && (
        <div className="space-y-4">
          <div className="flex justify-end">
            <button
              onClick={() => setShowAddStaffModal(true)}
              className="flex items-center gap-1.5 px-4 py-2.5 bg-amber-500 hover:bg-amber-600 text-white rounded-2xl text-xs font-bold transition-colors shadow-sm shadow-amber-500/20 cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>Tambah Pegawai Baru</span>
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
            {staff.map(s => (
              <div key={s.id} className="bg-white p-5 rounded-3xl border border-gray-100 shadow-xs flex flex-col justify-between">
                <div>
                  <div className="flex justify-between items-start mb-3">
                    <div>
                      <h3 className="font-bold text-gray-900 text-base">{s.name}</h3>
                      <span className="inline-block mt-0.5 px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-50 text-amber-800 border border-amber-200">
                        {s.role || 'Kasir / Barista'}
                      </span>
                    </div>
                    <span className="text-xs font-mono font-bold bg-gray-100 px-2 py-1 rounded-lg text-gray-700">
                      PIN: {s.pin}
                    </span>
                  </div>

                  <div className="space-y-1.5 text-xs text-gray-600 my-3">
                    <div className="flex justify-between">
                      <span className="text-gray-400">Status Kontrak:</span>
                      <span className="font-semibold text-gray-800">{s.status || 'Pegawai Tetap'}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-gray-400">Gaji Pokok:</span>
                      <span className="font-bold text-gray-900">
                        Rp {(s.hourlyRate || s.salary || 0).toLocaleString('id-ID')} / {s.payrollInterval || 'Bulan'}
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-gray-400">Jam Shift:</span>
                      <span className="font-medium text-gray-800">{s.shiftStart || '08:00'} - {s.shiftEnd || '17:00'}</span>
                    </div>
                    {s.bankAccount && (
                      <div className="flex justify-between">
                        <span className="text-gray-400">Rekening:</span>
                        <span className="font-medium text-gray-800">{s.bankAccount}</span>
                      </div>
                    )}
                  </div>
                </div>

                <div className="pt-3 border-t border-gray-100 flex items-center justify-between gap-2 mt-2">
                  {s.phone ? (
                    <button
                      onClick={() => handleOpenWhatsApp(s.phone, s.name)}
                      className="flex items-center gap-1.5 px-3 py-1.5 bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-200 rounded-xl text-xs font-bold transition-colors cursor-pointer"
                    >
                      <Phone className="w-3.5 h-3.5 text-emerald-600" />
                      <span>Chat WhatsApp</span>
                    </button>
                  ) : (
                    <div />
                  )}

                  <div className="flex items-center gap-1">
                    <button
                      onClick={() => setEditingStaff(s)}
                      className="p-1.5 rounded-lg text-gray-500 hover:text-amber-600 hover:bg-amber-50 transition-colors"
                    >
                      <Edit2 className="w-4 h-4" />
                    </button>
                    <button
                      onClick={() => handleDeleteStaff(s.id, s.name)}
                      className="p-1.5 rounded-lg text-gray-500 hover:text-rose-600 hover:bg-rose-50 transition-colors"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              </div>
            ))}
            {staff.length === 0 && (
              <div className="col-span-full py-16 text-center text-gray-400 text-xs">
                Belum ada data pegawai terdaftar.
              </div>
            )}
          </div>
        </div>
      )}

      {/* SUB-TAB 2: AUDIT PRESENSI & SELFIE */}
      {subTab === 'attendance' && (
        <div className="bg-white rounded-3xl border border-gray-100 shadow-xs overflow-hidden">
          <div className="p-4 border-b border-gray-100 flex items-center justify-between">
            <h3 className="font-bold text-gray-900 text-sm">Riwayat Presensi & Log Keterlambatan</h3>
            <span className="text-xs text-gray-500">{attendance.length} Catatan Presensi</span>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-gray-50 border-b border-gray-100 text-gray-500 uppercase tracking-wider font-bold">
                <tr>
                  <th className="py-3 px-4">Foto Selfie</th>
                  <th className="py-3 px-4">Nama Pegawai</th>
                  <th className="py-3 px-4">Tanggal & Waktu Masuk</th>
                  <th className="py-3 px-4 text-center">Jadwal Shift</th>
                  <th className="py-3 px-4 text-center">Status Keterlambatan</th>
                  <th className="py-3 px-4">Catatan</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {attendance
                  .sort((a, b) => b.timestamp - a.timestamp)
                  .map(att => {
                    const dateStr = new Date(att.timestamp).toLocaleString('id-ID', {
                      dateStyle: 'medium',
                      timeStyle: 'short'
                    });
                    const isLate = (att.tardinessMinutes || 0) > 0;

                    return (
                      <tr key={att.id} className="hover:bg-amber-50/20 transition-colors">
                        <td className="py-3 px-4">
                          {att.selfiePhoto ? (
                            <img
                              src={att.selfiePhoto}
                              alt="Selfie"
                              onClick={() => setSelectedSelfiePhoto(att.selfiePhoto || null)}
                              className="w-10 h-10 rounded-xl object-cover border border-gray-200 cursor-pointer hover:scale-105 transition-transform"
                            />
                          ) : (
                            <div className="w-10 h-10 rounded-xl bg-gray-100 flex items-center justify-center text-gray-400">
                              <Camera className="w-4 h-4" />
                            </div>
                          )}
                        </td>
                        <td className="py-3 px-4 font-bold text-gray-900">{att.staffName}</td>
                        <td className="py-3 px-4 text-gray-600 font-medium">{dateStr}</td>
                        <td className="py-3 px-4 text-center text-gray-600">
                          {att.shiftStart || '08:00'}
                        </td>
                        <td className="py-3 px-4 text-center">
                          {isLate ? (
                            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10px] font-bold bg-rose-100 text-rose-700 border border-rose-200">
                              <AlertTriangle className="w-3 h-3" />
                              Terlambat {att.tardinessMinutes} Menit
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
                              Tepat Waktu
                            </span>
                          )}
                        </td>
                        <td className="py-3 px-4 text-gray-500 italic max-w-xs truncate">
                          {att.notes || '-'}
                        </td>
                      </tr>
                    );
                  })}
                {attendance.length === 0 && (
                  <tr>
                    <td colSpan={6} className="text-center py-16 text-gray-400">
                      Belum ada rekaman presensi.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* SUB-TAB 3: ESTIMASI PAYROLL */}
      {subTab === 'payroll' && (
        <div className="bg-white rounded-3xl border border-gray-100 shadow-xs p-6 space-y-6">
          <div className="flex justify-between items-center">
            <div>
              <h3 className="font-bold text-gray-900 text-base">Estimasi Payroll & Penggajian Pegawai</h3>
              <p className="text-xs text-gray-500">
                Kalkulasi otomatis berdasarkan jumlah kehadiran aktual di log presensi.
              </p>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-gray-50 border-b border-gray-100 text-gray-500 uppercase tracking-wider font-bold">
                <tr>
                  <th className="py-3 px-4">Nama Pegawai</th>
                  <th className="py-3 px-4">Tipe Penggajian</th>
                  <th className="py-3 px-4">Tarif Nominal</th>
                  <th className="py-3 px-4 text-center">Total Kehadiran</th>
                  <th className="py-3 px-4 text-center">Total Keterlambatan</th>
                  <th className="py-3 px-4 text-right">Estimasi Gaji Berjalan</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {staff.map(s => {
                  const staffAtts = attendance.filter(a => a.staffId === s.id);
                  const totalLateMinutes = staffAtts.reduce((sum, a) => sum + (a.tardinessMinutes || 0), 0);
                  const rate = s.hourlyRate || s.salary || 0;
                  
                  // Simple wage estimate formula
                  let estimatedWage = 0;
                  if (s.payrollInterval === 'Per Hari') {
                    estimatedWage = staffAtts.length * rate;
                  } else if (s.payrollInterval === 'Per Jam') {
                    estimatedWage = staffAtts.length * 8 * rate; // Assumed 8 hours per shift
                  } else {
                    estimatedWage = rate;
                  }

                  return (
                    <tr key={s.id} className="hover:bg-amber-50/20 transition-colors">
                      <td className="py-3 px-4 font-bold text-gray-900">{s.name}</td>
                      <td className="py-3 px-4 text-gray-600">{s.payrollInterval || 'Per Bulan'}</td>
                      <td className="py-3 px-4 font-semibold text-gray-800">
                        Rp {(rate || 0).toLocaleString('id-ID')}
                      </td>
                      <td className="py-3 px-4 text-center font-bold text-gray-900">
                        {staffAtts.length} Hari Hadir
                      </td>
                      <td className="py-3 px-4 text-center text-rose-600 font-medium">
                        {totalLateMinutes} Menit
                      </td>
                      <td className="py-3 px-4 text-right font-black text-amber-700 text-sm">
                        Rp {(estimatedWage || 0).toLocaleString('id-ID')}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Selfie Preview Modal */}
      {selectedSelfiePhoto && (
        <div
          onClick={() => setSelectedSelfiePhoto(null)}
          className="fixed inset-0 bg-black/80 z-50 flex items-center justify-center p-4 backdrop-blur-xs cursor-pointer"
        >
          <div className="relative max-w-sm w-full bg-white rounded-3xl overflow-hidden p-2 shadow-2xl">
            <img src={selectedSelfiePhoto} alt="Selfie" className="w-full h-auto rounded-2xl" />
            <button
              onClick={() => setSelectedSelfiePhoto(null)}
              className="absolute top-4 right-4 p-2 bg-black/60 hover:bg-black text-white rounded-full"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>
      )}

      {/* Add / Edit Staff Modal */}
      {(showAddStaffModal || editingStaff) && (
        <StaffFormModal
          initialData={editingStaff}
          onClose={() => {
            setShowAddStaffModal(false);
            setEditingStaff(null);
          }}
        />
      )}
    </div>
  );
}

// -------------------------------------------------------------
// STAFF FORM MODAL
// -------------------------------------------------------------
function StaffFormModal({
  initialData,
  onClose
}: {
  initialData: Staff | null;
  onClose: () => void;
}) {
  const { showToast } = useStore();
  const [name, setName] = useState(initialData?.name || '');
  const [role, setRole] = useState(initialData?.role || 'Kasir / Barista');
  const [pin, setPin] = useState(initialData?.pin || '');
  const [phone, setPhone] = useState(initialData?.phone || '');
  const [status, setStatus] = useState(initialData?.status || 'Pegawai Tetap');
  const [payrollInterval, setPayrollInterval] = useState(initialData?.payrollInterval || 'Per Bulan');
  const [rate, setRate] = useState(initialData?.hourlyRate || initialData?.salary || 2500000);
  const [shiftStart, setShiftStart] = useState(initialData?.shiftStart || '08:00');
  const [shiftEnd, setShiftEnd] = useState(initialData?.shiftEnd || '17:00');
  const [bankAccount, setBankAccount] = useState(initialData?.bankAccount || '');
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || pin.length < 4) {
      alert('Nama wajib diisi dan PIN minimal 4-6 digit.');
      return;
    }

    setSubmitting(true);
    try {
      if (initialData) {
        await updateRecord<Staff>('staff', initialData.id, {
          name,
          role,
          pin,
          phone,
          status,
          payrollInterval,
          salary: rate,
          hourlyRate: rate,
          shiftStart,
          shiftEnd,
          bankAccount
        });
        showToast(`Profil pegawai "${name}" diperbarui`);
      } else {
        await addRecord<Staff>('staff', {
          name,
          role,
          pin,
          phone,
          status,
          payrollInterval,
          salary: rate,
          hourlyRate: rate,
          shiftStart,
          shiftEnd,
          bankAccount,
          active: true
        });
        showToast(`Pegawai baru "${name}" berhasil didaftarkan`);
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
      <div className="bg-white rounded-3xl max-w-md w-full p-6 shadow-2xl border border-gray-100 animate-in fade-in zoom-in-95 max-h-[92vh] overflow-y-auto">
        <div className="flex justify-between items-center mb-4 pb-3 border-b border-gray-100">
          <h3 className="font-bold text-gray-900 text-base">
            {initialData ? 'Edit Data Pegawai' : 'Tambah Pegawai Baru'}
          </h3>
          <button onClick={onClose} className="p-2 hover:bg-gray-100 rounded-full text-gray-500">
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4 text-xs">
          <div>
            <label className="font-bold text-gray-800 block mb-1">Nama Lengkap Pegawai</label>
            <input
              type="text"
              required
              placeholder="Contoh: Siti Aisyah"
              value={name}
              onChange={e => setName(e.target.value)}
              className="w-full bg-gray-50 border border-gray-200 rounded-xl px-3.5 py-2.5 focus:ring-2 focus:ring-amber-500 focus:outline-hidden"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="font-bold text-gray-800 block mb-1">Jabatan / Peran</label>
              <input
                type="text"
                placeholder="Kasir, Barista, Kitchen"
                value={role}
                onChange={e => setRole(e.target.value)}
                className="w-full bg-gray-50 border border-gray-200 rounded-xl px-3.5 py-2.5 focus:ring-2 focus:ring-amber-500 focus:outline-hidden"
              />
            </div>
            <div>
              <label className="font-bold text-gray-800 block mb-1">PIN Login (4-6 Digit)</label>
              <input
                type="password"
                maxLength={6}
                required
                placeholder="1234"
                value={pin}
                onChange={e => setPin(e.target.value)}
                className="w-full bg-gray-50 border border-gray-200 rounded-xl px-3.5 py-2.5 font-mono tracking-widest focus:ring-2 focus:ring-amber-500 focus:outline-hidden"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="font-bold text-gray-800 block mb-1">No. WhatsApp</label>
              <input
                type="tel"
                placeholder="08xxxxxxxxxx"
                value={phone}
                onChange={e => setPhone(e.target.value)}
                className="w-full bg-gray-50 border border-gray-200 rounded-xl px-3.5 py-2.5 focus:ring-2 focus:ring-amber-500 focus:outline-hidden"
              />
            </div>
            <div>
              <label className="font-bold text-gray-800 block mb-1">Status Kontrak</label>
              <select
                value={status}
                onChange={e => setStatus(e.target.value)}
                className="w-full bg-gray-50 border border-gray-200 rounded-xl px-3.5 py-2.5 focus:ring-2 focus:ring-amber-500 focus:outline-hidden"
              >
                <option value="Pegawai Tetap">Pegawai Tetap</option>
                <option value="Kontrak">Kontrak</option>
                <option value="Part-Time">Part-Time</option>
                <option value="Magang">Magang</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="font-bold text-gray-800 block mb-1">Interval Penggajian</label>
              <select
                value={payrollInterval}
                onChange={e => setPayrollInterval(e.target.value)}
                className="w-full bg-gray-50 border border-gray-200 rounded-xl px-3.5 py-2.5 focus:ring-2 focus:ring-amber-500 focus:outline-hidden"
              >
                <option value="Per Bulan">Per Bulan</option>
                <option value="Per Hari">Per Hari</option>
                <option value="Per Jam">Per Jam</option>
              </select>
            </div>
            <div>
              <label className="font-bold text-gray-800 block mb-1">Nominal Gaji / Tarif (Rp)</label>
              <input
                type="number"
                value={rate}
                onChange={e => setRate(parseFloat(e.target.value) || 0)}
                className="w-full bg-gray-50 border border-gray-200 rounded-xl px-3.5 py-2.5 focus:ring-2 focus:ring-amber-500 focus:outline-hidden"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="font-bold text-gray-800 block mb-1">Jam Mulai Shift</label>
              <input
                type="time"
                value={shiftStart}
                onChange={e => setShiftStart(e.target.value)}
                className="w-full bg-gray-50 border border-gray-200 rounded-xl px-3.5 py-2.5 focus:ring-2 focus:ring-amber-500 focus:outline-hidden"
              />
            </div>
            <div>
              <label className="font-bold text-gray-800 block mb-1">Jam Selesai Shift</label>
              <input
                type="time"
                value={shiftEnd}
                onChange={e => setShiftEnd(e.target.value)}
                className="w-full bg-gray-50 border border-gray-200 rounded-xl px-3.5 py-2.5 focus:ring-2 focus:ring-amber-500 focus:outline-hidden"
              />
            </div>
          </div>

          <div>
            <label className="font-bold text-gray-800 block mb-1">Info Rekening Bank</label>
            <input
              type="text"
              placeholder="Contoh: BCA 1234567890 a/n Siti Aisyah"
              value={bankAccount}
              onChange={e => setBankAccount(e.target.value)}
              className="w-full bg-gray-50 border border-gray-200 rounded-xl px-3.5 py-2.5 focus:ring-2 focus:ring-amber-500 focus:outline-hidden"
            />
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
              {submitting ? 'Menyimpan...' : 'Simpan Pegawai'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
