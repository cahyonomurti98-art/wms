import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { DashboardView } from './components/DashboardView';
import { DockQueueView } from './components/DockQueueView';
import { ErrorBoundary } from './components/ErrorBoundary';
import { InboundLogsView } from './components/InboundLogsView';
import { InspectionModuleView } from './components/InspectionModuleView';
import { LoadScheduleFifoView } from './components/LoadScheduleFifoView';
import { MasterLocationView } from './components/MasterLocationView';
import { MasterSkuView } from './components/MasterSkuView';
import { MonthlyReportView } from './components/MonthlyReportView';
import { OutboundLogsView } from './components/OutboundLogsView';
import { MenuId, Sidebar } from './components/Sidebar';
import { StockFifoView } from './components/StockFifoView';
import { TopBar } from './components/TopBar';
import { UnloadScheduleView } from './components/UnloadScheduleView';
import { generateWmsNotifications } from './lib/notifications';
import { loadAllWmsData, WmsDataset } from './services/wmsService';

const MENU_META: Record<MenuId, { title: string; subtitle: string }> = {
  dashboard: {
    title: 'Dasbor Operasional WMS FIFO',
    subtitle: 'Ringkasan stok gudang, utilisasi kapasitas A–H, antrian bongkar muat, dan notifikasi otomatis.',
  },
  'stok-fifo': {
    title: 'Manajemen Stok Sistem FIFO',
    subtitle: 'Urutan prioritas pengeluaran barang berdasarkan tanggal masuk tertua (1 zak = 25 kg).',
  },
  'antrian-bongkar-muat': {
    title: 'Antrian Bongkar Muat & Pos Satpam',
    subtitle: 'Integrasi otomatis dari Jadwal Bongkar dan Jadwal Muatan dengan jam masuk/keluar dan satpam.',
  },
  'jadwal-bongkar': {
    title: 'Jadwal Bongkar (Inbound)',
    subtitle: 'Penjadwalan kedatangan barang dari pemasok untuk diproses masuk ke stok FIFO.',
  },
  'barang-masuk': {
    title: 'Catatan Barang Masuk',
    subtitle: 'Riwayat penerimaan barang, nomor lot, timbangan, checker, dan lokasi penyimpanan.',
  },
  'jadwal-muatan': {
    title: 'Jadwal Muatan & Rekomendasi FIFO',
    subtitle: 'Proses DO keluar dengan pemecahan lokasi pengambilan otomatis berdasarkan stok tertua.',
  },
  'barang-keluar': {
    title: 'Catatan Barang Keluar',
    subtitle: 'Riwayat pengeluaran barang per lokasi pengambilan, DO, customer, dan checker.',
  },
  'master-sku': {
    title: 'Master Data SKU Barang',
    subtitle: 'Kelola kode SKU, nama barang, grade, dan asal pemasok.',
  },
  'master-lokasi': {
    title: 'Master Lokasi Gudang',
    subtitle: 'Kelola kode area dan kapasitas maksimal zak (Gudang A–H, Perbaikan PB01–05, Karantina KR01–05).',
  },
  'cek-apar': {
    title: 'Inspeksi Unit APAR',
    subtitle: 'Pemeriksaan rutin tekanan, segel, selang, dan masa berlaku unit APAR.',
  },
  'cek-forklift': {
    title: 'Inspeksi Unit Forklift',
    subtitle: 'Pemeriksaan kelayakan rem, garpu, hidrolik, dan baterai/oli forklift.',
  },
  'cek-genset': {
    title: 'Inspeksi Unit Genset',
    subtitle: 'Pemeriksaan rutin BBM, oli mesin, radiator, aki, dan uji nyala genset.',
  },
  'cek-bangunan': {
    title: 'Cek Kelayakan Bangunan',
    subtitle: 'Inspeksi kondisi fisik atap, lantai, dinding, ventilasi, dan drainase Gudang A–H & Kantor.',
  },
  'cek-kebersihan': {
    title: 'Cek Kebersihan Semua Area',
    subtitle: 'Kontrol kebersihan lantai, kerapihan pallet, bebas hama, dan sanitasi area kerja.',
  },
  'laporan-bulanan': {
    title: 'Laporan Bulanan WMS',
    subtitle: 'Rekapitulasi stok masuk/keluar per SKU, antrian bongkar muat, dan kepatuhan inspeksi.',
  },
};

const EMPTY_DATASET: WmsDataset = {
  workspace: null,
  skus: [],
  locations: [],
  stockBatches: [],
  unloadSchedules: [],
  loadSchedules: [],
  dockQueues: [],
  inboundLogs: [],
  outboundLogs: [],
  inspectionAssets: [],
  inspectionLogs: [],
};

const WORKSPACE_UID = 'default';

function WmsWorkspace() {
  const [data, setData] = useState<WmsDataset>(EMPTY_DATASET);
  const [loadingData, setLoadingData] = useState(true);
  const [activeMenu, setActiveMenu] = useState<MenuId>('dashboard');
  const [stockAreaFilter, setStockAreaFilter] = useState<string>('Semua');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const reloadData = useCallback(async () => {
    setLoadingData(true);
    try {
      const next = await loadAllWmsData(WORKSPACE_UID);
      setData(next);
    } finally {
      setLoadingData(false);
    }
  }, []);

  useEffect(() => {
    void reloadData();
  }, [reloadData]);

  const notifications = useMemo(() => generateWmsNotifications(data), [data]);

  const counts = useMemo(
    () => ({
      activeQueue: data.dockQueues.filter((q) => q.status !== 'Selesai').length,
      pendingUnload: data.unloadSchedules.filter((u) => u.status !== 'Selesai').length,
      pendingLoad: data.loadSchedules.filter((l) => l.status !== 'Selesai').length,
      aparCount: data.inspectionAssets.filter((a) => a.kategori === 'APAR').length,
      forkliftCount: data.inspectionAssets.filter((a) => a.kategori === 'FORKLIFT').length,
      gensetCount: data.inspectionAssets.filter((a) => a.kategori === 'GENSET').length,
      buildingCount: data.inspectionAssets.filter((a) => a.kategori === 'BANGUNAN').length,
      cleaningCount: data.inspectionAssets.filter((a) => a.kategori === 'KEBERSIHAN').length,
    }),
    [data],
  );

  const handleNavigate = (menu: MenuId, areaFilter?: string) => {
    if (menu === 'stok-fifo' && areaFilter) {
      setStockAreaFilter(areaFilter);
    } else if (menu === 'stok-fifo') {
      setStockAreaFilter('Semua');
    }
    setActiveMenu(menu);
  };

  const meta = MENU_META[activeMenu];

  return (
    <div className="min-h-screen flex bg-[#F6F8F6] text-slate-900">
      <Sidebar
        activeMenu={activeMenu}
        onSelectMenu={(m) => handleNavigate(m)}
        counts={counts}
        mobileOpen={mobileMenuOpen}
        onCloseMobile={() => setMobileMenuOpen(false)}
      />

      <div className="flex-1 flex flex-col min-w-0">
        <TopBar
          title={meta.title}
          subtitle={meta.subtitle}
          notifications={notifications}
          onNavigate={(m) => handleNavigate(m)}
          onRefresh={() => void reloadData()}
          isRefreshing={loadingData}
          onOpenMobileMenu={() => setMobileMenuOpen(true)}
        />

        <main className="flex-1 p-4 lg:p-6 overflow-y-auto">
          {loadingData && data.locations.length === 0 ? (
            <div className="bg-white border border-slate-200 rounded-xl p-8 text-center text-sm text-slate-500">
              Memuat data GudangPrima WMS FIFO...
            </div>
          ) : (
            <>
              {activeMenu === 'dashboard' && (
                <DashboardView
                  data={data}
                  notifications={notifications}
                  onNavigate={handleNavigate}
                />
              )}
              {activeMenu === 'stok-fifo' && (
                <StockFifoView
                  batches={data.stockBatches}
                  locations={data.locations}
                  initialAreaFilter={stockAreaFilter}
                />
              )}
              {activeMenu === 'antrian-bongkar-muat' && (
                <DockQueueView
                  queues={data.dockQueues}
                  onReload={reloadData}
                  onNavigate={(m) => handleNavigate(m)}
                />
              )}
              {activeMenu === 'jadwal-bongkar' && (
                <UnloadScheduleView
                  uid={WORKSPACE_UID}
                  schedules={data.unloadSchedules}
                  skus={data.skus}
                  locations={data.locations}
                  batches={data.stockBatches}
                  onReload={reloadData}
                />
              )}
              {activeMenu === 'barang-masuk' && <InboundLogsView logs={data.inboundLogs} />}
              {activeMenu === 'jadwal-muatan' && (
                <LoadScheduleFifoView
                  uid={WORKSPACE_UID}
                  schedules={data.loadSchedules}
                  skus={data.skus}
                  batches={data.stockBatches}
                  onReload={reloadData}
                />
              )}
              {activeMenu === 'barang-keluar' && <OutboundLogsView logs={data.outboundLogs} />}
              {activeMenu === 'master-sku' && (
                <MasterSkuView
                  uid={WORKSPACE_UID}
                  skus={data.skus}
                  onReload={reloadData}
                />
              )}
              {activeMenu === 'master-lokasi' && (
                <MasterLocationView
                  uid={WORKSPACE_UID}
                  locations={data.locations}
                  batches={data.stockBatches}
                  onReload={reloadData}
                />
              )}
              {activeMenu === 'cek-apar' && (
                <InspectionModuleView
                  uid={WORKSPACE_UID}
                  kategori="APAR"
                  assets={data.inspectionAssets}
                  logs={data.inspectionLogs}
                  onReload={reloadData}
                />
              )}
              {activeMenu === 'cek-forklift' && (
                <InspectionModuleView
                  uid={WORKSPACE_UID}
                  kategori="FORKLIFT"
                  assets={data.inspectionAssets}
                  logs={data.inspectionLogs}
                  onReload={reloadData}
                />
              )}
              {activeMenu === 'cek-genset' && (
                <InspectionModuleView
                  uid={WORKSPACE_UID}
                  kategori="GENSET"
                  assets={data.inspectionAssets}
                  logs={data.inspectionLogs}
                  onReload={reloadData}
                />
              )}
              {activeMenu === 'cek-bangunan' && (
                <InspectionModuleView
                  uid={WORKSPACE_UID}
                  kategori="BANGUNAN"
                  assets={data.inspectionAssets}
                  logs={data.inspectionLogs}
                  onReload={reloadData}
                />
              )}
              {activeMenu === 'cek-kebersihan' && (
                <InspectionModuleView
                  uid={WORKSPACE_UID}
                  kategori="KEBERSIHAN"
                  assets={data.inspectionAssets}
                  logs={data.inspectionLogs}
                  onReload={reloadData}
                />
              )}
              {activeMenu === 'laporan-bulanan' && <MonthlyReportView data={data} />}
            </>
          )}
        </main>
      </div>
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <WmsWorkspace />
    </ErrorBoundary>
  );
}
