import { useStore } from '../store';
import { LogIn, LogOut, Clock, Shield, Store, Coffee } from 'lucide-react';
import { useEffect, useState } from 'react';
import PinLoginModal from './PinLoginModal';
import { logStaffActivity } from '../lib/activityLogger';

export default function GlobalHeader() {
  const { view, currentUser, setView, setCurrentUser, settings } = useStore();
  const [time, setTime] = useState(new Date());
  const [showPinModal, setShowPinModal] = useState(false);
  const [isScrolled, setIsScrolled] = useState(false);
  
  useEffect(() => {
    const timer = setInterval(() => setTime(new Date()), 1000);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    const handleScroll = () => {
      setIsScrolled(window.scrollY > 8);
    };
    handleScroll();
    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  const handleAuthClick = () => {
    if (currentUser) {
      if (currentUser === 'owner') {
        logStaffActivity({
          staffId: 'owner',
          staffName: 'Owner (Master)',
          role: 'Owner',
          type: 'logout',
          details: 'Logout dari sesi Owner'
        });
      } else {
        logStaffActivity({
          staffId: currentUser.id,
          staffName: currentUser.name,
          role: currentUser.role || 'Staff',
          type: 'logout',
          details: 'Logout dari sesi POS Kasir'
        });
      }
      setCurrentUser(null);
      setView('customer');
    } else {
      setShowPinModal(true);
    }
  };

  const storeTitle = settings?.name || 'Mainstay Drink Shop';

  return (
    <>
      <header
        className={`sticky top-0 z-40 transition-all duration-200 pt-[env(safe-area-inset-top)] ${
          isScrolled
            ? 'bg-[#FCF6EE]/88 backdrop-blur-xl shadow-[0_2px_16px_rgba(35,23,16,0.06)] border-b border-[#EADACA]/70'
            : 'bg-transparent border-b border-transparent'
        }`}
      >
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-14 sm:h-16 flex items-center justify-between gap-2">
          {/* Circular dark espresso emblem & brand name (matching reference video) */}
          <div 
            onClick={() => setView('customer')} 
            className="flex items-center gap-2.5 cursor-pointer select-none group min-w-0"
          >
            <div className="w-9 h-9 rounded-full overflow-hidden shadow-xs bg-[#231710] flex items-center justify-center shrink-0 ring-2 ring-[#FFFDF9]/80">
              <img 
                src="/logo-192.png" 
                alt="Mainstay Logo" 
                className="w-full h-full object-cover" 
                onError={(e) => { (e.target as HTMLImageElement).src = '/logo-512.png' }}
              />
            </div>
            <div className="min-w-0">
              <h1 className="font-extrabold text-sm sm:text-base text-[#231710] tracking-tight leading-none truncate group-hover:text-[#C46331] transition-colors">
                {storeTitle}
              </h1>
              {view !== 'customer' && (
                <span className="text-[10px] text-[#7A6B5F] font-semibold truncate block mt-0.5">
                  {view === 'kasir' ? 'Terminal Kasir' : 'Panel Owner'}
                </span>
              )}
            </div>
          </div>
          
          {/* Right Header Navigation & Actions */}
          <div className="flex items-center gap-2 sm:gap-2.5">
            {currentUser && (
              <div className="hidden md:flex items-center bg-[#F1E5D8]/90 p-1 rounded-full text-xs font-bold text-[#5D4D42]">
                <button
                  onClick={() => setView('customer')}
                  className={`px-3.5 py-1.5 rounded-full transition-colors flex items-center gap-1.5 cursor-pointer ${
                    view === 'customer' ? 'bg-[#231710] text-white shadow-xs' : 'hover:text-[#231710]'
                  }`}
                >
                  <Store className="w-3.5 h-3.5" /> Katalog
                </button>
                <button
                  onClick={() => setView('kasir')}
                  className={`px-3.5 py-1.5 rounded-full transition-colors flex items-center gap-1.5 cursor-pointer ${
                    view === 'kasir' ? 'bg-[#231710] text-white shadow-xs' : 'hover:text-[#231710]'
                  }`}
                >
                  <Coffee className="w-3.5 h-3.5" /> Kasir
                </button>
                {currentUser === 'owner' && (
                  <button
                    onClick={() => setView('owner')}
                    className={`px-3.5 py-1.5 rounded-full transition-colors flex items-center gap-1.5 cursor-pointer ${
                      view === 'owner' ? 'bg-[#231710] text-white shadow-xs' : 'hover:text-[#231710]'
                    }`}
                  >
                    <Shield className="w-3.5 h-3.5" /> Owner
                  </button>
                )}
              </div>
            )}

            {/* Global Real-Time Clock (desktop/tablet) */}
            <div className="hidden sm:flex items-center gap-1.5 text-xs text-[#3B2A20] bg-[#FFFDF9]/85 backdrop-blur-md px-3 py-1.5 rounded-full border border-[#EADACA] shadow-2xs">
              <Clock className="w-3.5 h-3.5 text-[#C46331] shrink-0" />
              <time className="font-bold text-[#231710] tabular-nums">
                {time.toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' })}
              </time>
              <span className="opacity-30">•</span>
              <time className="font-medium text-[#7A6B5F] capitalize">
                {time.toLocaleDateString('id-ID', { weekday: 'short', day: 'numeric', month: 'short' })}
              </time>
            </div>
            
            {/* Staff / Owner Login/Logout button */}
            <button 
              onClick={handleAuthClick}
              className={`flex items-center gap-1.5 px-3.5 sm:px-4 py-2 rounded-full font-bold transition-all text-xs cursor-pointer shadow-2xs active:scale-95 ${
                currentUser
                  ? 'bg-[#FCECE8] text-[#B43E29] hover:bg-[#F9DDD6] border border-[#F0C8BE]'
                  : 'bg-[#FFFDF9]/90 hover:bg-[#231710] text-[#231710] hover:text-white border border-[#EADACA]'
              }`}
            >
              {currentUser ? (
                <>
                  <LogOut className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">
                    Keluar ({currentUser === 'owner' ? 'Owner' : (currentUser as any).name})
                  </span>
                  <span className="sm:hidden">Keluar</span>
                </>
              ) : (
                <>
                  <LogIn className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">Login Staff</span>
                  <span className="sm:hidden">Staff</span>
                </>
              )}
            </button>
          </div>
        </div>
      </header>

      <PinLoginModal
        isOpen={showPinModal}
        onClose={() => setShowPinModal(false)}
      />
    </>
  );
}
