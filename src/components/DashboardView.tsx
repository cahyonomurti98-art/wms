import React, { useMemo, useState } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  ArrowRight,
  Boxes,
  CalendarArrowDown,
  CalendarArrowUp,
  CheckCircle2,
  Flame,
  Info,
  MapPin,
  ShieldCheck,
  Truck,
  X,
} from 'lucide-react';
import { WmsNotification } from '../lib/notifications';
import { sortBatchesFifo } from '../lib/fifoEngine';
import { WmsDataset } from '../services/wmsService';
import { KG_PER_ZAK, MasterLocation, StockBatch, WAREHOUSE_AREAS } from '../types/wms';
import { MenuId } from './Sidebar';

interface DashboardViewProps {
  data: WmsDataset;
  notifications: WmsNotification[];
  onNavigate: (menu: MenuId, areaFilter?: string) => void;
}

export const DashboardView: React.FC<DashboardViewProps> = ({ data, notifications, onNavigate }) => {
  const [mapFilter, setMapFilter] = useState<'Semua' | 'Kosong' | 'Terisi' | 'Penuh'>('Semua');
  const [selectedLoc, setSelectedLoc] = useState<MasterLocation | null>(null);

  const activeBatches = useMemo(
    () => sortBatchesFifo(data.stockBatches.filter((b) => b.sisaZak > 0 && b.status === 'Tersedia')),
    [data.stockBatches],
  );

  const totalZak = useMemo(() => activeBatches.reduce((sum, b) => sum + b.sisaZak, 0), [activeBatches]);
  const totalKg = totalZak * KG_PER_ZAK;

  const totalCapacityZak = useMemo(
    () => data.locations.reduce((sum, l) => sum + l.kapasitasMaksimalZak, 0),
    [data.locations],
  );
  const utilizationPct = totalCapacityZak > 0 ? Math.round((totalZak / totalCapacityZak) * 100) : 0;

  const activeQueues = useMemo(
    () => data.dockQueues.filter((q) => q.status !== 'Selesai'),
    [data.dockQueues],
  );

  const inspectionStats = useMemo(() => {
    const total = data.inspectionAssets.length;
    const layak = data.inspectionAssets.filter((a) => a.statusKondisi === 'Layak').length;
    const warning = data.inspectionAssets.filter(
      (a) => a.statusKondisi === 'Perlu Perbaikan' || a.statusKondisi === 'Tidak Layak',
    ).length;
    return { total, layak, warning };
  }, [data.inspectionAssets]);

  const locationUsageMap = useMemo(() => {
    const map = new Map<string, { usedZak: number; batches: StockBatch[] }>();
    for (const b of activeBatches) {
      const entry = map.get(b.lokasiKode) ?? { usedZak: 0, batches: [] };
      entry.usedZak += b.sisaZak;
      entry.batches.push(b);
      map.set(b.lokasiKode, entry);
    }
    return map;
  }, [activeBatches]);

  const occupancyCounts = useMemo(() => {
    let kosong = 0;
    let terisi = 0;
    let penuh = 0;
    for (const loc of data.locations) {
      const used = locationUsageMap.get(loc.kodeArea)?.usedZak ?? 0;
      if (used === 0) kosong++;
      else if (used >= loc.kapasitasMaksimalZak && loc.kapasitasMaksimalZak > 0) penuh++;
      else terisi++;
    }
    return { kosong, terisi, penuh };
  }, [data.locations, locationUsageMap]);

  const groupedLocations = useMemo(() => {
    const areaOrder: string[] = [...WAREHOUSE_AREAS];
    const groups = new Map<string, MasterLocation[]>();
    for (const area of areaOrder) {
      groups.set(area, []);
    }
    for (const loc of data.locations) {
      const used = locationUsageMap.get(loc.kodeArea)?.usedZak ?? 0;
      const isFull = used >= loc.kapasitasMaksimalZak && loc.kapasitasMaksimalZak > 0;
      const isPartial = used > 0 && !isFull;

      if (mapFilter === 'Kosong' && used !== 0) continue;
      if (mapFilter === 'Terisi' && !isPartial) continue;
      if (mapFilter === 'Penuh' && !isFull) continue;

      if (!groups.has(loc.area)) {
        groups.set(loc.area, []);
      }
      groups.get(loc.area)!.push(loc);
    }
    return Array.from(groups.entries()).filter(([, locs]) => locs.length > 0);
  }, [data.locations, locationUsageMap, mapFilter]);

  const jenisBreakdown = useMemo(() => {
    const counts = { Bukit: 0, Alokasi: 0, Tokoplas: 0 };
    for (const b of activeBatches) {
      counts[b.jenis] = (counts[b.jenis] ?? 0) + b.sisaZak;
    }
    return counts;
  }, [activeBatches]);

  const topOldestBatches = activeBatches.slice(0, 6);

  const selectedLocUsage = selectedLoc ? locationUsageMap.get(selectedLoc.kodeArea) : undefined;

  return (
    <div className="space-y-6">
      {/* KPI Summary Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>Total Stok Gudang</span>
            <Boxes className="w-4 h-4 text-emerald-700" />
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="text-2xl font-bold text-slate-900 font-mono tabular-nums">
              {totalZak.toLocaleString('id-ID')}
            </span>
            <span className="text-sm font-medium text-emerald-800">Zak</span>
          </div>
          <div className="mt-1 text-xs text-slate-500 font-mono tabular-nums">
            {totalKg.toLocaleString('id-ID')} kg (1 zak = 25 kg)
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>Utilisasi Kapasitas</span>
            <MapPin className="w-4 h-4 text-amber-600" />
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="text-2xl font-bold text-slate-900 font-mono tabular-nums">
              {utilizationPct}%
            </span>
            <span className="text-xs text-slate-500 font-mono tabular-nums">
              / {totalCapacityZak.toLocaleString('id-ID')} zak
            </span>
          </div>
          <div className="mt-2.5 h-2 w-full bg-slate-100 rounded-full overflow-hidden">
            <div
              className="h-full bg-emerald-700 rounded-full transition-all"
              style={{ width: `${Math.min(100, utilizationPct)}%` }}
            />
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>Antrian Bongkar Muat</span>
            <Truck className="w-4 h-4 text-emerald-700" />
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="text-2xl font-bold text-slate-900 font-mono tabular-nums">
              {activeQueues.length}
            </span>
            <span className="text-sm font-medium text-slate-700">Kendaraan Aktif</span>
          </div>
          <div className="mt-1 text-xs text-slate-500">
            {activeQueues.filter((q) => q.tipe === 'Bongkar').length} Bongkar ·{' '}
            {activeQueues.filter((q) => q.tipe === 'Muat').length} Muat
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>Kesiapan Inspeksi Fasilitas</span>
            <ShieldCheck className="w-4 h-4 text-amber-600" />
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="text-2xl font-bold text-slate-900 font-mono tabular-nums">
              {inspectionStats.layak}
            </span>
            <span className="text-xs text-slate-500 font-mono tabular-nums">
              / {inspectionStats.total} unit layak
            </span>
          </div>
          <div className="mt-1 text-xs text-slate-600">
            {inspectionStats.warning > 0 ? (
              <span className="text-red-700 font-medium">{inspectionStats.warning} unit perlu tindakan</span>
            ) : (
              <span className="text-emerald-700">APAR, Forklift, Genset &amp; Area terpantau</span>
            )}
          </div>
        </div>
      </div>

      {/* Quick Action Bar */}
      <div className="bg-[#0F3D24] text-white rounded-xl p-4 sm:p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <h2 className="text-base font-semibold text-white">Aksi Cepat Operasional Gudang</h2>
          <p className="text-xs text-emerald-200 mt-0.5">
            Kelola jadwal masuk, proses DO keluar dengan pemecahan lokasi FIFO otomatis, atau catat jam gerbang satpam.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={() => onNavigate('jadwal-bongkar')}
            className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg bg-emerald-800 hover:bg-emerald-700 text-white text-xs font-medium border border-emerald-600/60 transition-colors whitespace-nowrap"
          >
            <CalendarArrowDown className="w-4 h-4 text-amber-300" />
            Buat Jadwal Bongkar
          </button>
          <button
            type="button"
            onClick={() => onNavigate('jadwal-muatan')}
            className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg bg-amber-400 hover:bg-amber-300 text-[#0F3D24] text-xs font-bold transition-colors whitespace-nowrap"
          >
            <CalendarArrowUp className="w-4 h-4" />
            Proses Muatan FIFO
          </button>
          <button
            type="button"
            onClick={() => onNavigate('antrian-bongkar-muat')}
            className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg bg-emerald-800 hover:bg-emerald-700 text-white text-xs font-medium border border-emerald-600/60 transition-colors whitespace-nowrap"
          >
            <Truck className="w-4 h-4 text-amber-300" />
            Pos Satpam &amp; Antrian
          </button>
          <button
            type="button"
            onClick={() => onNavigate('cek-apar')}
            className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg bg-emerald-800 hover:bg-emerald-700 text-white text-xs font-medium border border-emerald-600/60 transition-colors whitespace-nowrap"
          >
            <Flame className="w-4 h-4 text-amber-300" />
            Inspeksi APAR
          </button>
        </div>
      </div>

      {/* Main Split: Denah Semua Lokasi + Notifikasi */}
      <div className="grid grid-cols-1 xl:grid-cols-4 gap-6 items-start">
        {/* Denah Semua Lokasi Gudang */}
        <div className="xl:col-span-3 bg-white border border-slate-200 rounded-xl p-5 space-y-4">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
            <div>
              <h3 className="text-base font-semibold text-slate-900">
                Denah Semua Lokasi Gudang ({data.locations.length} Titik)
              </h3>
              <p className="text-xs text-slate-500">
                Klik petak lokasi untuk melihat detail barang dan batch FIFO di dalamnya.
              </p>
            </div>
            <div className="text-xs text-slate-600 font-mono tabular-nums">
              Bukit: {jenisBreakdown.Bukit} · Alokasi: {jenisBreakdown.Alokasi} · Tokoplas: {jenisBreakdown.Tokoplas} zak
            </div>
          </div>

          {/* Legenda & Filter Status Warna */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-200">
            <div className="flex flex-wrap items-center gap-4 text-xs">
              <span className="inline-flex items-center gap-1.5 font-medium text-emerald-900">
                <span className="w-3 h-3 rounded bg-emerald-500 border border-emerald-700 inline-block" />
                Hijau: Kosong ({occupancyCounts.kosong})
              </span>
              <span className="inline-flex items-center gap-1.5 font-medium text-amber-900">
                <span className="w-3 h-3 rounded bg-amber-400 border border-amber-600 inline-block" />
                Kuning: Terisi Belum Penuh ({occupancyCounts.terisi})
              </span>
              <span className="inline-flex items-center gap-1.5 font-medium text-red-900">
                <span className="w-3 h-3 rounded bg-red-600 border border-red-800 inline-block" />
                Merah: Penuh / Full ({occupancyCounts.penuh})
              </span>
            </div>

            <div className="flex items-center p-1 bg-slate-100 rounded-lg w-fit">
              {(['Semua', 'Kosong', 'Terisi', 'Penuh'] as const).map((st) => (
                <button
                  key={st}
                  type="button"
                  onClick={() => setMapFilter(st)}
                  className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                    mapFilter === st ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {st}
                </button>
              ))}
            </div>
          </div>

          {/* Grid Denah Per Zona */}
          {groupedLocations.length === 0 ? (
            <div className="py-10 text-center text-xs text-slate-500">
              Tidak ada lokasi yang sesuai dengan filter status saat ini.
            </div>
          ) : (
            <div className="max-h-[480px] overflow-y-auto pr-1.5 space-y-4">
              {groupedLocations.map(([areaName, locs]) => (
                <div key={areaName} className="border border-slate-200 rounded-lg p-3 bg-slate-50/50">
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-xs font-bold text-slate-900">{areaName}</span>
                    <span className="text-[11px] font-mono tabular-nums text-slate-500">
                      {locs.length} lokasi
                    </span>
                  </div>
                  <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-2">
                    {locs.map((loc) => {
                      const usage = locationUsageMap.get(loc.kodeArea);
                      const used = usage?.usedZak ?? 0;
                      const isFull = used >= loc.kapasitasMaksimalZak && loc.kapasitasMaksimalZak > 0;
                      const isPartial = used > 0 && !isFull;

                      const tileClass = isFull
                        ? 'bg-red-100 border-red-500 text-red-950 hover:bg-red-200'
                        : isPartial
                          ? 'bg-amber-100 border-amber-400 text-amber-950 hover:bg-amber-200'
                          : 'bg-emerald-100 border-emerald-400 text-emerald-950 hover:bg-emerald-200';

                      const itemNames = usage
                        ? Array.from(new Set(usage.batches.map((b) => b.namaBarang)))
                        : [];
                      const itemLabel =
                        itemNames.length > 0 ? itemNames.join(', ') : 'Kosong';

                      return (
                        <button
                          key={loc.id}
                          type="button"
                          onClick={() => setSelectedLoc(loc)}
                          title={`${loc.kodeArea} (${loc.area}) — ${itemLabel} — ${used}/${loc.kapasitasMaksimalZak} zak`}
                          className={`border rounded-lg p-2 text-left transition-colors flex flex-col justify-between min-h-[76px] ${tileClass}`}
                        >
                          <div className="flex items-center justify-between gap-1 w-full">
                            <span className="font-mono font-bold text-xs">{loc.kodeArea}</span>
                            <span className="font-mono tabular-nums text-[11px] font-bold">
                              {used.toLocaleString('id-ID')} zak
                            </span>
                          </div>
                          <div
                            className={`text-[11px] leading-snug line-clamp-2 mt-1 ${
                              itemNames.length > 0 ? 'font-medium' : 'opacity-75'
                            }`}
                          >
                            {itemLabel}
                          </div>
                          <div className="text-[10px] font-mono tabular-nums opacity-75 mt-1">
                            Kapasitas: {used}/{loc.kapasitasMaksimalZak} zak
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Auto Notifications Panel */}
        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <div className="flex items-center justify-between mb-3">
            <h3 className="text-base font-semibold text-slate-900">Peringatan &amp; Notifikasi</h3>
            <span className="text-xs font-mono tabular-nums text-amber-700 font-semibold">
              {notifications.length} Aktif
            </span>
          </div>
          {notifications.length === 0 ? (
            <div className="py-8 text-center text-sm text-slate-500">
              <CheckCircle2 className="w-8 h-8 text-emerald-600 mx-auto mb-2" />
              Semua operasional berjalan normal.
            </div>
          ) : (
            <div className="divide-y divide-slate-100">
              {notifications.slice(0, 6).map((n) => (
                <button
                  key={n.id}
                  type="button"
                  onClick={() => onNavigate(n.targetMenu as MenuId)}
                  className="w-full text-left py-3 first:pt-1 last:pb-1 hover:bg-emerald-50/50 rounded-lg px-2 -mx-2 transition-colors flex items-start gap-2.5"
                >
                  <span className="mt-0.5 shrink-0">
                    {n.severity === 'kritis' ? (
                      <AlertCircle className="w-4 h-4 text-red-600" />
                    ) : n.severity === 'peringatan' ? (
                      <AlertTriangle className="w-4 h-4 text-amber-600" />
                    ) : (
                      <Info className="w-4 h-4 text-emerald-700" />
                    )}
                  </span>
                  <span className="flex-1 min-w-0">
                    <span className="block text-xs font-semibold text-slate-900">{n.judul}</span>
                    <span className="block text-xs text-slate-600 mt-0.5">{n.pesan}</span>
                  </span>
                </button>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Priority FIFO Queue Table */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <h3 className="text-base font-semibold text-slate-900">Antrian Prioritas Pengeluaran FIFO (Batch Tertua)</h3>
            <p className="text-xs text-slate-500">
              Urutan batch barang berdasarkan tanggal masuk paling awal yang menjadi prioritas pengambilan DO.
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('stok-fifo')}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-800 hover:text-emerald-950 whitespace-nowrap shrink-0"
          >
            Lihat Semua Stok FIFO
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-emerald-50/70 text-emerald-950 border-b border-slate-200">
              <tr>
                <th className="py-2.5 px-4 font-semibold">Prioritas</th>
                <th className="py-2.5 px-4 font-semibold">Tgl Masuk</th>
                <th className="py-2.5 px-4 font-semibold">Kode SKU</th>
                <th className="py-2.5 px-4 font-semibold">Nama Barang</th>
                <th className="py-2.5 px-4 font-semibold">Lokasi</th>
                <th className="py-2.5 px-4 font-semibold">Lot</th>
                <th className="py-2.5 px-4 font-semibold">Jenis</th>
                <th className="py-2.5 px-4 font-semibold text-right">Sisa Zak</th>
                <th className="py-2.5 px-4 font-semibold text-right">Sisa Kg</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {topOldestBatches.length === 0 ? (
                <tr>
                  <td colSpan={9} className="py-8 text-center text-slate-500">
                    Belum ada stok aktif. Catat barang masuk melalui menu Jadwal Bongkar.
                  </td>
                </tr>
              ) : (
                topOldestBatches.map((batch, idx) => (
                  <tr key={batch.id} className="hover:bg-emerald-50/30">
                    <td className="py-2.5 px-4 font-mono tabular-nums font-semibold text-amber-700">
                      #{idx + 1}
                    </td>
                    <td className="py-2.5 px-4 font-mono tabular-nums text-slate-700">{batch.tanggalMasuk}</td>
                    <td className="py-2.5 px-4 font-mono font-medium text-slate-900">{batch.kodeSku}</td>
                    <td className="py-2.5 px-4 text-slate-800">{batch.namaBarang}</td>
                    <td className="py-2.5 px-4 font-mono font-semibold text-emerald-800">
                      {batch.lokasiKode} · {batch.lokasiArea}
                    </td>
                    <td className="py-2.5 px-4 font-mono text-slate-600">{batch.lot}</td>
                    <td className="py-2.5 px-4 text-slate-700">{batch.jenis}</td>
                    <td className="py-2.5 px-4 font-mono tabular-nums text-right font-semibold text-slate-900">
                      {batch.sisaZak.toLocaleString('id-ID')}
                    </td>
                    <td className="py-2.5 px-4 font-mono tabular-nums text-right text-slate-600">
                      {batch.sisaKg.toLocaleString('id-ID')}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Modal Detail Lokasi Ketika Petak Denah Diklik */}
      {selectedLoc && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
          <div className="bg-white border border-slate-200 rounded-xl w-full max-w-lg overflow-hidden shadow-xl">
            <div className="px-5 py-3.5 bg-[#0F3D24] text-white flex items-center justify-between">
              <div>
                <h3 className="text-sm font-semibold">
                  Detail Lokasi {selectedLoc.kodeArea} · {selectedLoc.area}
                </h3>
                <p className="text-[11px] text-emerald-200 font-mono tabular-nums">
                  Terisi {selectedLocUsage?.usedZak ?? 0} / {selectedLoc.kapasitasMaksimalZak} zak (
                  {((selectedLocUsage?.usedZak ?? 0) * KG_PER_ZAK).toLocaleString('id-ID')} kg)
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedLoc(null)}
                className="p-1 rounded text-emerald-200 hover:bg-emerald-800"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-5 space-y-3">
              {!selectedLocUsage || selectedLocUsage.batches.length === 0 ? (
                <div className="py-6 text-center text-xs text-emerald-800 bg-emerald-50 border border-emerald-200 rounded-lg">
                  Lokasi {selectedLoc.kodeArea} saat ini <strong>Kosong</strong> (kapasitas tersedia{' '}
                  {selectedLoc.kapasitasMaksimalZak} zak).
                </div>
              ) : (
                <div className="divide-y divide-slate-100 border border-slate-200 rounded-lg overflow-hidden">
                  {selectedLocUsage.batches.map((b) => (
                    <div key={b.id} className="p-3 bg-white text-xs flex items-center justify-between gap-3">
                      <div>
                        <div className="font-mono font-bold text-emerald-900">
                          {b.kodeSku} · {b.lot}
                        </div>
                        <div className="text-slate-800">{b.namaBarang}</div>
                        <div className="text-[11px] text-slate-500 font-mono mt-0.5">
                          Masuk: {b.tanggalMasuk} · {b.jenis}
                        </div>
                      </div>
                      <div className="text-right font-mono tabular-nums shrink-0">
                        <div className="font-bold text-slate-900">{b.sisaZak} zak</div>
                        <div className="text-[11px] text-slate-500">{b.sisaKg.toLocaleString('id-ID')} kg</div>
                      </div>
                    </div>
                  ))}
                </div>
              )}

              <div className="flex items-center justify-end gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setSelectedLoc(null)}
                  className="px-4 py-2 rounded-lg text-xs font-medium border border-slate-200 text-slate-700 hover:bg-slate-50"
                >
                  Tutup
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const area = selectedLoc.area;
                    setSelectedLoc(null);
                    onNavigate('stok-fifo', area);
                  }}
                  className="px-4 py-2 rounded-lg text-xs font-semibold bg-emerald-700 hover:bg-emerald-800 text-white"
                >
                  Lihat di Stok FIFO
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
