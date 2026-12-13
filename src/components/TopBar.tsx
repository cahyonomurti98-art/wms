import React, { useState } from 'react';
import { Bell, Menu, RefreshCw, AlertTriangle, AlertCircle, Info, ChevronRight } from 'lucide-react';
import { WmsNotification } from '../lib/notifications';
import { MenuId } from './Sidebar';

interface TopBarProps {
  title: string;
  subtitle: string;
  notifications: WmsNotification[];
  onNavigate: (menu: MenuId) => void;
  onRefresh: () => void;
  isRefreshing: boolean;
  onOpenMobileMenu: () => void;
}

export const TopBar: React.FC<TopBarProps> = ({
  title,
  subtitle,
  notifications,
  onNavigate,
  onRefresh,
  isRefreshing,
  onOpenMobileMenu,
}) => {
  const [notifOpen, setNotifOpen] = useState(false);

  const criticalCount = notifications.filter((n) => n.severity === 'kritis').length;

  return (
    <header className="h-16 bg-white border-b border-slate-200 px-4 lg:px-6 flex items-center justify-between gap-4 shrink-0">
      <div className="flex items-center gap-3 min-w-0">
        <button
          type="button"
          onClick={onOpenMobileMenu}
          className="lg:hidden p-2 rounded-lg border border-slate-200 text-slate-700 hover:bg-slate-50"
          aria-label="Buka navigasi"
        >
          <Menu className="w-5 h-5" />
        </button>
        <div className="min-w-0">
          <h1 className="text-base lg:text-lg font-bold text-slate-900 truncate">{title}</h1>
          <p className="text-xs text-slate-500 truncate hidden sm:block">{subtitle}</p>
        </div>
      </div>

      <div className="flex items-center gap-2.5 shrink-0 relative">
        <button
          type="button"
          onClick={onRefresh}
          disabled={isRefreshing}
          className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-medium border border-slate-200 bg-white text-slate-700 hover:bg-emerald-50 hover:border-emerald-300 transition-colors whitespace-nowrap shrink-0 disabled:opacity-60"
        >
          <RefreshCw className={`w-3.5 h-3.5 text-emerald-700 ${isRefreshing ? 'animate-spin' : ''}`} />
          <span className="hidden sm:inline">Sinkronkan Data</span>
        </button>

        <button
          type="button"
          onClick={() => setNotifOpen((prev) => !prev)}
          className={`inline-flex items-center gap-2 px-3 py-2 rounded-lg text-xs font-semibold border transition-colors whitespace-nowrap shrink-0 ${
            criticalCount > 0
              ? 'bg-amber-50 border-amber-300 text-amber-900 hover:bg-amber-100'
              : 'bg-emerald-50 border-emerald-200 text-emerald-900 hover:bg-emerald-100'
          }`}
        >
          <Bell className="w-4 h-4 text-amber-600" />
          <span>Notifikasi</span>
          <span className="font-mono tabular-nums text-xs px-1.5 py-0.5 rounded bg-white border border-amber-200 text-slate-800">
            {notifications.length}
          </span>
        </button>

        {notifOpen && (
          <>
            <div
              className="fixed inset-0 z-30"
              onClick={() => setNotifOpen(false)}
              aria-hidden="true"
            />
            <div className="absolute right-0 top-12 z-40 w-80 sm:w-96 bg-white border border-slate-200 rounded-xl shadow-lg overflow-hidden">
              <div className="px-4 py-3 bg-[#0F3D24] text-white flex items-center justify-between">
                <span className="text-sm font-semibold">Notifikasi Otomatis WMS</span>
                <span className="text-xs text-amber-300 font-mono tabular-nums">
                  {notifications.length} item
                </span>
              </div>
              <div className="max-h-96 overflow-y-auto divide-y divide-slate-100">
                {notifications.length === 0 ? (
                  <div className="p-6 text-center text-sm text-slate-500">
                    Semua kondisi gudang, FIFO stok, dan inspeksi dalam keadaan aman.
                  </div>
                ) : (
                  notifications.map((n) => (
                    <button
                      key={n.id}
                      type="button"
                      onClick={() => {
                        onNavigate(n.targetMenu as MenuId);
                        setNotifOpen(false);
                      }}
                      className="w-full text-left px-4 py-3 hover:bg-emerald-50/70 transition-colors flex items-start gap-3"
                    >
                      <div className="mt-0.5 shrink-0">
                        {n.severity === 'kritis' ? (
                          <AlertCircle className="w-4 h-4 text-red-600" />
                        ) : n.severity === 'peringatan' ? (
                          <AlertTriangle className="w-4 h-4 text-amber-600" />
                        ) : (
                          <Info className="w-4 h-4 text-emerald-700" />
                        )}
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="text-[11px] font-medium text-slate-500">{n.kategori}</div>
                        <div className="text-xs font-semibold text-slate-900 mt-0.5">{n.judul}</div>
                        <p className="text-xs text-slate-600 mt-0.5 leading-relaxed">{n.pesan}</p>
                      </div>
                      <ChevronRight className="w-4 h-4 text-slate-400 shrink-0 mt-1" />
                    </button>
                  ))
                )}
              </div>
            </div>
          </>
        )}
      </div>
    </header>
  );
};
