import React from 'react';
import {
  Boxes,
  Building2,
  CalendarArrowDown,
  CalendarArrowUp,
  ClipboardCheck,
  FileSpreadsheet,
  Flame,
  LayoutDashboard,
  MapPin,
  PackageMinus,
  PackagePlus,
  Tag,
  Truck,
  Warehouse,
  Wrench,
  X,
  Zap,
} from 'lucide-react';

export type MenuId =
  | 'dashboard'
  | 'stok-fifo'
  | 'antrian-bongkar-muat'
  | 'jadwal-bongkar'
  | 'barang-masuk'
  | 'jadwal-muatan'
  | 'barang-keluar'
  | 'master-sku'
  | 'master-lokasi'
  | 'cek-apar'
  | 'cek-forklift'
  | 'cek-genset'
  | 'cek-bangunan'
  | 'cek-kebersihan'
  | 'laporan-bulanan';

interface NavGroup {
  label: string;
  items: Array<{
    id: MenuId;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
    count?: number;
  }>;
}

interface SidebarProps {
  activeMenu: MenuId;
  onSelectMenu: (menu: MenuId) => void;
  counts: {
    activeQueue: number;
    pendingUnload: number;
    pendingLoad: number;
    aparCount: number;
    forkliftCount: number;
    gensetCount: number;
    buildingCount: number;
    cleaningCount: number;
  };
  mobileOpen: boolean;
  onCloseMobile: () => void;
}

export const Sidebar: React.FC<SidebarProps> = ({
  activeMenu,
  onSelectMenu,
  counts,
  mobileOpen,
  onCloseMobile,
}) => {
  const groups: NavGroup[] = [
    {
      label: 'Ringkasan & Stok',
      items: [
        { id: 'dashboard', label: 'Dasbor Utama', icon: LayoutDashboard },
        { id: 'stok-fifo', label: 'Manajemen Stok FIFO', icon: Boxes },
        { id: 'laporan-bulanan', label: 'Laporan Bulanan', icon: FileSpreadsheet },
      ],
    },
    {
      label: 'Operasional Bongkar Muat',
      items: [
        { id: 'antrian-bongkar-muat', label: 'Antrian Bongkar Muat', icon: Truck, count: counts.activeQueue },
        { id: 'jadwal-bongkar', label: 'Jadwal Bongkar', icon: CalendarArrowDown, count: counts.pendingUnload },
        { id: 'barang-masuk', label: 'Barang Masuk', icon: PackagePlus },
        { id: 'jadwal-muatan', label: 'Jadwal Muatan (FIFO)', icon: CalendarArrowUp, count: counts.pendingLoad },
        { id: 'barang-keluar', label: 'Barang Keluar', icon: PackageMinus },
      ],
    },
    {
      label: 'Master Data',
      items: [
        { id: 'master-sku', label: 'Master SKU', icon: Tag },
        { id: 'master-lokasi', label: 'Master Lokasi', icon: MapPin },
      ],
    },
    {
      label: 'Inspeksi & Kebersihan',
      items: [
        { id: 'cek-apar', label: 'Cek APAR', icon: Flame, count: counts.aparCount },
        { id: 'cek-forklift', label: 'Cek Forklift', icon: Wrench, count: counts.forkliftCount },
        { id: 'cek-genset', label: 'Cek Genset', icon: Zap, count: counts.gensetCount },
        { id: 'cek-bangunan', label: 'Kelayakan Bangunan', icon: Building2, count: counts.buildingCount },
        { id: 'cek-kebersihan', label: 'Cek Kebersihan', icon: ClipboardCheck, count: counts.cleaningCount },
      ],
    },
  ];

  const handleNav = (id: MenuId) => {
    onSelectMenu(id);
    onCloseMobile();
  };

  return (
    <>
      {mobileOpen && (
        <div
          className="fixed inset-0 z-40 bg-slate-900/50 lg:hidden"
          onClick={onCloseMobile}
          aria-hidden="true"
        />
      )}
      <aside
        className={`fixed lg:static inset-y-0 left-0 z-50 w-64 shrink-0 bg-[#0F3D24] text-emerald-50 flex flex-col border-r border-emerald-950 transition-transform duration-200 ${
          mobileOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'
        }`}
      >
        <div className="h-16 px-4 flex items-center justify-between border-b border-emerald-800/70">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-lg bg-amber-400 text-[#0F3D24] flex items-center justify-center shrink-0">
              <Warehouse className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <div className="font-display font-bold text-base text-white truncate">GudangPrima</div>
              <div className="text-[11px] text-amber-300 font-medium truncate">WMS Sistem FIFO</div>
            </div>
          </div>
          <button
            type="button"
            onClick={onCloseMobile}
            className="lg:hidden p-1.5 rounded-md text-emerald-200 hover:bg-emerald-800"
            aria-label="Tutup menu"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-5">
          {groups.map((group) => (
            <div key={group.label}>
              <div className="px-2.5 mb-1.5 text-[11px] font-semibold tracking-wide text-emerald-300/80">
                {group.label}
              </div>
              <ul className="space-y-0.5">
                {group.items.map((item) => {
                  const Icon = item.icon;
                  const isActive = activeMenu === item.id;
                  return (
                    <li key={item.id}>
                      <button
                        type="button"
                        onClick={() => handleNav(item.id)}
                        className={`w-full flex items-center justify-between gap-2 px-2.5 py-2 rounded-lg text-sm transition-colors ${
                          isActive
                            ? 'bg-amber-400 text-[#0F3D24] font-semibold'
                            : 'text-emerald-100 hover:bg-emerald-800/60 hover:text-white font-medium'
                        }`}
                      >
                        <span className="flex items-center gap-2.5 min-w-0">
                          <Icon
                            className={`w-4 h-4 shrink-0 ${
                              isActive ? 'text-[#0F3D24]' : 'text-amber-300/90'
                            }`}
                          />
                          <span className="truncate">{item.label}</span>
                        </span>
                        {typeof item.count === 'number' && item.count > 0 && (
                          <span
                            className={`text-xs font-mono tabular-nums shrink-0 ${
                              isActive ? 'text-[#0F3D24]' : 'text-amber-300'
                            }`}
                          >
                            {item.count}
                          </span>
                        )}
                      </button>
                    </li>
                  );
                })}
              </ul>
            </div>
          ))}
        </nav>

        <div className="px-4 py-3 border-t border-emerald-800/70 bg-[#0B2E1B] text-[11px] text-emerald-200">
          <div className="font-semibold text-white">Gudang Utama · 1 Zak = 25 Kg</div>
          <div className="text-emerald-300/80 mt-0.5">Sistem FIFO &amp; Inspeksi Terpadu</div>
        </div>
      </aside>
    </>
  );
};
