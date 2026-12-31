import React, { useState, useRef, useEffect } from 'react';
import { Staff, AttendanceRecord } from '../types';
import { addRecord } from '../lib/db';
import { useDataStore } from '../dataStore';
import { Camera, CheckCircle2, Clock, X, AlertTriangle, UserCheck } from 'lucide-react';
import { logStaffActivity } from '../lib/activityLogger';

interface AttendanceModalProps {
  staffMember: Staff | null;
  isOpen: boolean;
  onClose: () => void;
  onSuccess?: () => void;
}

export default function AttendanceModal({ staffMember, isOpen, onClose, onSuccess }: AttendanceModalProps) {
  const { attendance } = useDataStore();
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  const [stream, setStream] = useState<MediaStream | null>(null);
  const [photoData, setPhotoData] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [cameraError, setCameraError] = useState<string | null>(null);

  // Determine last attendance record for this staff member to enforce strict sequence: Masuk -> Pulang
  const staffAttendance = attendance
    .filter(a => a.staffId === staffMember?.id)
    .sort((a, b) => b.timestamp - a.timestamp);
  
  const lastRecord = staffAttendance[0];
  const nextType: 'Masuk' | 'Pulang' = !lastRecord || lastRecord.type === 'Pulang' ? 'Masuk' : 'Pulang';

  useEffect(() => {
    if (isOpen) {
      startCamera();
    } else {
      stopCamera();
      setPhotoData(null);
      setErrorMsg(null);
    }
    return () => {
      stopCamera();
    };
  }, [isOpen]);

  const startCamera = async () => {
    setCameraError(null);
    try {
      const mediaStream = await navigator.mediaDevices.getUserMedia({
        video: { width: 480, height: 480, facingMode: 'user' },
        audio: false
      });
      setStream(mediaStream);
      if (videoRef.current) {
        videoRef.current.srcObject = mediaStream;
      }
    } catch (err: any) {
      console.warn('Camera access issue:', err);
      setCameraError('Kamera tidak dapat diakses atau diblokir. Pastikan izin kamera aktif.');
    }
  };

  const stopCamera = () => {
    if (stream) {
      stream.getTracks().forEach(track => track.stop());
      setStream(null);
    }
  };

  const takeSnapshot = () => {
    if (videoRef.current && canvasRef.current) {
      const video = videoRef.current;
      const canvas = canvasRef.current;
      canvas.width = video.videoWidth || 320;
      canvas.height = video.videoHeight || 320;
      const ctx = canvas.getContext('2d');
      if (ctx) {
        ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
        const dataUrl = canvas.toDataURL('image/jpeg', 0.7);
        setPhotoData(dataUrl);
      }
    }
  };

  const retakePhoto = () => {
    setPhotoData(null);
    if (!stream) {
      startCamera();
    }
  };

  const calculateTardiness = () => {
    if (nextType === 'Pulang') return 0;
    // Default shift start 08:00 if not specified in staff shiftHours
    let scheduledHour = 8;
    let scheduledMinute = 0;
    if (staffMember?.shiftHours) {
      const parts = staffMember.shiftHours.split('-');
      if (parts[0]) {
        const [h, m] = parts[0].trim().split(':');
        if (h) scheduledHour = parseInt(h, 10);
        if (m) scheduledMinute = parseInt(m, 10);
      }
    }

    const now = new Date();
    const scheduledTime = new Date(now);
    scheduledTime.setHours(scheduledHour, scheduledMinute, 0, 0);

    const diffMinutes = Math.floor((now.getTime() - scheduledTime.getTime()) / (1000 * 60));
    return diffMinutes > 0 ? diffMinutes : 0;
  };

  const handleSubmit = async () => {
    if (!staffMember) {
      setErrorMsg('Pilih profil staff terlebih dahulu.');
      return;
    }
    if (!photoData) {
      setErrorMsg('Foto selfie kehadiran wajib diambil!');
      return;
    }

    setSubmitting(true);
    setErrorMsg(null);
    try {
      const tardiness = calculateTardiness();
      const newAttendance: Omit<AttendanceRecord, 'id'> = {
        staffId: staffMember.id,
        staffName: staffMember.name,
        type: nextType,
        timestamp: Date.now(),
        photo: photoData,
        tardinessMinutes: tardiness,
        shiftScheduledStart: staffMember.shiftHours || '08:00 - 16:00',
        isLocked: true
      };

      await addRecord<AttendanceRecord>('attendance', newAttendance);
      logStaffActivity({
        staffId: staffMember.id,
        staffName: staffMember.name,
        role: staffMember.role || 'Staff',
        type: nextType === 'Masuk' ? 'attendance_checkin' : 'attendance_checkout',
        details: nextType === 'Masuk'
          ? `Presensi Masuk Shift (${newAttendance.shiftScheduledStart || 'Normal'}, Terlambat: ${tardiness} mnt)`
          : `Presensi Pulang Shift (${staffMember.name})`
      });
      stopCamera();
      onClose();
      if (onSuccess) onSuccess();
    } catch (err: any) {
      setErrorMsg(err.message || 'Gagal menyimpan absensi');
    } finally {
      setSubmitting(false);
    }
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 bg-black/60 z-50 flex items-center justify-center p-3 sm:p-4 backdrop-blur-xs">
      <div className="bg-white rounded-3xl max-w-md w-full p-6 shadow-2xl border border-gray-100 relative animate-in fade-in zoom-in-95">
        <button
          onClick={onClose}
          className="absolute top-4 right-4 p-2 text-gray-400 hover:text-gray-700 rounded-full hover:bg-gray-100 transition-colors"
        >
          <X className="w-5 h-5" />
        </button>

        <div className="text-center mb-5">
          <div className="w-12 h-12 bg-amber-100 text-amber-600 rounded-2xl flex items-center justify-center mx-auto mb-2 shadow-inner">
            <Clock className="w-6 h-6" />
          </div>
          <h2 className="text-xl font-bold text-gray-900 tracking-tight">Presensi Kehadiran Staff</h2>
          <p className="text-xs text-gray-500 mt-0.5">
            {staffMember ? `${staffMember.name} • Shift: ${staffMember.shiftHours || 'Normal'}` : 'Verifikasi Wajah & Jam Kerja'}
          </p>
        </div>

        {/* Action Type Badge: Masuk or Pulang */}
        <div className="mb-4 flex items-center justify-center">
          <span className={`px-4 py-1.5 rounded-full text-xs font-bold uppercase tracking-wider flex items-center gap-1.5 ${
            nextType === 'Masuk'
              ? 'bg-emerald-100 text-emerald-800 border border-emerald-300'
              : 'bg-rose-100 text-rose-800 border border-rose-300'
          }`}>
            <UserCheck className="w-4 h-4" />
            Absen {nextType} (Urutan Otomatis)
          </span>
        </div>

        {/* Camera Viewport & Capture */}
        <div className="relative aspect-square max-w-[280px] mx-auto rounded-3xl overflow-hidden bg-gray-900 border-2 border-amber-300 shadow-inner flex items-center justify-center mb-4">
          {!photoData ? (
            <>
              <video
                ref={videoRef}
                autoPlay
                playsInline
                muted
                className="w-full h-full object-cover"
              />
              {cameraError && (
                <div className="absolute inset-0 bg-black/80 p-4 flex flex-col items-center justify-center text-center text-white text-xs">
                  <AlertTriangle className="w-8 h-8 text-amber-400 mb-2" />
                  <p>{cameraError}</p>
                </div>
              )}
            </>
          ) : (
            <img src={photoData} alt="Selfie Absensi" className="w-full h-full object-cover" />
          )}
          <canvas ref={canvasRef} className="hidden" />
        </div>

        {/* Camera Capture / Retake Controls */}
        <div className="flex justify-center gap-3 mb-5">
          {!photoData ? (
            <button
              type="button"
              onClick={takeSnapshot}
              className="flex items-center gap-2 bg-amber-500 hover:bg-amber-600 text-white font-bold px-6 py-2.5 rounded-2xl text-xs transition-colors shadow-md shadow-amber-500/20 cursor-pointer"
            >
              <Camera className="w-4 h-4" />
              <span>Ambil Foto Selfie</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={retakePhoto}
              className="flex items-center gap-1.5 bg-gray-100 hover:bg-gray-200 text-gray-700 font-bold px-4 py-2 rounded-xl text-xs transition-colors cursor-pointer"
            >
              Foto Ulang
            </button>
          )}
        </div>

        {errorMsg && (
          <div className="mb-4 text-center text-xs font-semibold text-rose-600 bg-rose-50 border border-rose-200 p-2.5 rounded-xl">
            {errorMsg}
          </div>
        )}

        {/* Confirmation Submit */}
        <button
          type="button"
          onClick={handleSubmit}
          disabled={!photoData || submitting}
          className={`w-full py-3.5 rounded-2xl font-bold text-sm transition-all shadow-md cursor-pointer flex items-center justify-center gap-2 ${
            !photoData || submitting
              ? 'bg-gray-200 text-gray-400 cursor-not-allowed'
              : 'bg-amber-500 hover:bg-amber-600 text-white shadow-amber-500/25 active:scale-98'
          }`}
        >
          <CheckCircle2 className="w-5 h-5" />
          <span>{submitting ? 'Menyimpan Absensi...' : `Kirim Absensi ${nextType}`}</span>
        </button>
      </div>
    </div>
  );
}
