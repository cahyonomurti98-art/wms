import React, { useMemo, useState } from 'react';
import { Boxes, Download, MapPin, Search } from 'lucide-react';
import { sortBatchesFifo } from '../lib/fifoEngine';
import { KG_PER_ZAK, MasterLocation, StockBatch, WAREHOUSE_AREAS } from '../types/wms';

interface StockFifoViewProps {
  batches: StockBatch[];
  locations: MasterLocation[];
  initialAreaFilter?: string;
}

type OccupancyFilter = 'Semua' | 'Kosong' | 'Terisi' | 'Penuh';

export const StockFifoView: React.FC<StockFifoViewProps> = ({
  batches,
  locations,
  initialAreaFilter = 'Semua',
}) => {
  const [search, setSearch] = useState('');
  const [areaFilter, setAreaFilter] = useState<string>(initialAreaFilter);
  const [jenisFilter, setJenisFilter] = useState<string>('Semua');
  const [occupancyFilter, setOccupancyFilter] = useState<OccupancyFilter>('Semua');
  const [viewMode, setViewMode] = useState<'batch' | 'peta'>('batch');

  const activeBatches = useMemo(
    () => sortBatchesFifo(batches.filter((b) => b.sisaZak > 0 && b.status === 'Tersedia')),
    [batches],
  );

  const filteredBatches = useMemo(() => {
    const q = search.toLowerCase().trim();
    return activeBatches.filter((b) => {
      if (areaFilter !== 'Semua' && b.lokasiArea !== areaFilter) return false;
      if (jenisFilter !== 'Semua' && b.jenis !== jenisFilter) return false;
      if (
        q &&
        !b.kodeSku.toLowerCase().includes(q) &&
        !b.namaBarang.toLowerCase().includes(q) &&
        !b.lokasiKode.toLowerCase().includes(q) &&
        !b.lot.toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [activeBatches, areaFilter, jenisFilter, search]);

  const totalZakFiltered = useMemo(
    () => filteredBatches.reduce((sum, b) => sum + b.sisaZak, 0),
    [filteredBatches],
  );

  const locationUsageMap = useMemo(() => {
    const map = new Map<string, { usedZak: number; items: StockBatch[] }>();
    for (const b of activeBatches) {
      const entry = map.get(b.lokasiKode) ?? { usedZak: 0, items: [] };
      entry.usedZak += b.sisaZak;
      entry.items.push(b);
      map.set(b.lokasiKode, entry);
    }
    return map;
  }, [activeBatches]);

  const occupancyCounts = useMemo(() => {
    let kosong = 0;
    let terisi = 0;
    let penuh = 0;
    for (const loc of locations) {
      if (areaFilter !== 'Semua' && loc.area !== areaFilter) continue;
      const used = locationUsageMap.get(loc.kodeArea)?.usedZak ?? 0;
      if (used === 0) kosong++;
      else if (used >= loc.kapasitasMaksimalZak) penuh++;
      else terisi++;
    }
    return { kosong, terisi, penuh };
  }, [locations, areaFilter, locationUsageMap]);

  const filteredLocations = useMemo(() => {
    return locations.filter((l) => {
      if (areaFilter !== 'Semua' && l.area !== areaFilter) return false;
      const usage = locationUsageMap.get(l.kodeArea);
      const usedZak = usage?.usedZak ?? 0;
      const isFull = usedZak >= l.kapasitasMaksimalZak && l.kapasitasMaksimalZak > 0;
      const isPartial = usedZak > 0 && !isFull;
      const isEmpty = usedZak === 0;

      if (occupancyFilter === 'Kosong' && !isEmpty) return false;
      if (occupancyFilter === 'Terisi' && !isPartial) return false;
      if (occupancyFilter === 'Penuh' && !isFull) return false;

      if (search.trim()) {
        const q = search.toLowerCase().trim();
        const matchesBatch = usage?.items.some(
          (i) => i.kodeSku.toLowerCase().includes(q) || i.namaBarang.toLowerCase().includes(q),
        );
        if (!l.kodeArea.toLowerCase().includes(q) && !matchesBatch) return false;
      }
      return true;
    });
  }, [locations, areaFilter, occupancyFilter, search, locationUsageMap]);

  const exportCsv = () => {
    const headers = [
      'Prioritas FIFO',
      'Tanggal Masuk',
      'Kode SKU',
      'Nama Barang',
      'Grade',
      'Lokasi',
      'Area',
      'Lot',
      'Jenis',
      'Pemasok',
      'No PO/SJ',
      'Sisa Zak',
      'Sisa Kg',
    ];
    const rows = filteredBatches.map((b, idx) => [
      idx + 1,
      b.tanggalMasuk,
      b.kodeSku,
      `"${b.namaBarang.replace(/"/g, '""')}"`,
      b.grade,
      b.lokasiKode,
      b.lokasiArea,
      b.lot,
      b.jenis,
      `"${b.asalPemasok.replace(/"/g, '""')}"`,
      b.noPoSuratJalan,
      b.sisaZak,
      b.sisaKg,
    ]);
    const csv = [headers.join(','), ...rows.map((r) => r.join(','))].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `stok-fifo-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-5">
      {/* Toolbar & Filters */}
      <div className="bg-white border border-slate-200 rounded-xl p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2.5">
          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Cari SKU, barang, lot, lokasi..."
              className="pl-9 pr-3 py-2 text-xs border border-slate-200 rounded-lg focus:outline-none focus:border-emerald-600 w-56 sm:w-64"
            />
          </div>

          <select
            value={areaFilter}
            onChange={(e) => setAreaFilter(e.target.value)}
            className="px-3 py-2 text-xs border border-slate-200 rounded-lg bg-white focus:outline-none focus:border-emerald-600"
          >
            <option value="Semua">Semua Area Gudang</option>
            {WAREHOUSE_AREAS.map((area) => (
              <option key={area} value={area}>
                {area}
              </option>
            ))}
          </select>

          <select
            value={jenisFilter}
            onChange={(e) => setJenisFilter(e.target.value)}
            className="px-3 py-2 text-xs border border-slate-200 rounded-lg bg-white focus:outline-none focus:border-emerald-600"
          >
            <option value="Semua">Semua Jenis</option>
            <option value="Bukit">Bukit</option>
            <option value="Alokasi">Alokasi</option>
            <option value="Tokoplas">Tokoplas</option>
          </select>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <div className="flex items-center p-1 bg-slate-100 rounded-lg">
            <button
              type="button"
              onClick={() => setViewMode('batch')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                viewMode === 'batch' ? 'bg-white text-emerald-900 shadow-sm' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Boxes className="w-3.5 h-3.5" />
              Daftar Batch FIFO
            </button>
            <button
              type="button"
              onClick={() => setViewMode('peta')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                viewMode === 'peta' ? 'bg-white text-emerald-900 shadow-sm' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <MapPin className="w-3.5 h-3.5" />
              Peta Grid Lokasi ({filteredLocations.length})
            </button>
          </div>

          <button
            type="button"
            onClick={exportCsv}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold bg-emerald-700 hover:bg-emerald-800 text-white transition-colors whitespace-nowrap"
          >
            <Download className="w-3.5 h-3.5" />
            Export CSV
          </button>
        </div>
      </div>

      {/* Summary Strip */}
      <div className="bg-emerald-50 border border-emerald-200 rounded-xl px-4 py-3 flex flex-wrap items-center justify-between gap-2 text-xs">
        <span className="font-medium text-emerald-950">
          Menampilkan <span className="font-mono font-bold tabular-nums">{filteredBatches.length}</span> batch stok aktif
          diurutkan dari tanggal masuk terlama (First-In, First-Out).
        </span>
        <span className="font-mono tabular-nums font-bold text-emerald-900">
          Total: {totalZakFiltered.toLocaleString('id-ID')} Zak ·{' '}
          {(totalZakFiltered * KG_PER_ZAK).toLocaleString('id-ID')} Kg
        </span>
      </div>

      {viewMode === 'batch' ? (
        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-emerald-50/70 text-emerald-950 border-b border-slate-200">
                <tr>
                  <th className="py-3 px-4 font-semibold">Urutan FIFO</th>
                  <th className="py-3 px-4 font-semibold">Tgl Masuk</th>
                  <th className="py-3 px-4 font-semibold">Kode SKU</th>
                  <th className="py-3 px-4 font-semibold">Nama Barang &amp; Grade</th>
                  <th className="py-3 px-4 font-semibold">Lokasi</th>
                  <th className="py-3 px-4 font-semibold">No Lot</th>
                  <th className="py-3 px-4 font-semibold">Jenis</th>
                  <th className="py-3 px-4 font-semibold">Pemasok / PO</th>
                  <th className="py-3 px-4 font-semibold text-right">Sisa Zak</th>
                  <th className="py-3 px-4 font-semibold text-right">Sisa Kg</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredBatches.length === 0 ? (
                  <tr>
                    <td colSpan={10} className="py-10 text-center text-slate-500">
                      Tidak ada batch stok aktif yang cocok dengan filter saat ini.
                    </td>
                  </tr>
                ) : (
                  filteredBatches.map((batch, idx) => (
                    <tr key={batch.id} className="hover:bg-emerald-50/30">
                      <td className="py-2.5 px-4 font-mono tabular-nums font-bold text-amber-700">
                        #{idx + 1}
                      </td>
                      <td className="py-2.5 px-4 font-mono tabular-nums text-slate-700">{batch.tanggalMasuk}</td>
                      <td className="py-2.5 px-4 font-mono font-semibold text-slate-900">{batch.kodeSku}</td>
                      <td className="py-2.5 px-4">
                        <div className="font-medium text-slate-900">{batch.namaBarang}</div>
                        <div className="text-[11px] text-slate-500">{batch.grade}</div>
                      </td>
                      <td className="py-2.5 px-4">
                        <span className="font-mono font-bold text-emerald-800">{batch.lokasiKode}</span>
                        <span className="text-slate-500"> · {batch.lokasiArea}</span>
                      </td>
                      <td className="py-2.5 px-4 font-mono text-slate-700">{batch.lot}</td>
                      <td className="py-2.5 px-4 font-medium text-slate-700">{batch.jenis}</td>
                      <td className="py-2.5 px-4">
                        <div className="text-slate-800">{batch.asalPemasok}</div>
                        <div className="text-[11px] font-mono text-slate-500">{batch.noPoSuratJalan}</div>
                      </td>
                      <td className="py-2.5 px-4 font-mono tabular-nums text-right font-bold text-slate-900">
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
      ) : (
        <div className="space-y-4">
          {/* Legenda Warna Status Lokasi & Filter Status */}
          <div className="bg-white border border-slate-200 rounded-xl p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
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
                  onClick={() => setOccupancyFilter(st)}
                  className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                    occupancyFilter === st ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {st}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 xl:grid-cols-6 gap-3">
            {filteredLocations.map((loc) => {
              const usage = locationUsageMap.get(loc.kodeArea);
              const usedZak = usage?.usedZak ?? 0;
              const isFull = usedZak >= loc.kapasitasMaksimalZak && loc.kapasitasMaksimalZak > 0;
              const isPartial = usedZak > 0 && !isFull;
              const pct =
                loc.kapasitasMaksimalZak > 0
                  ? Math.min(100, Math.round((usedZak / loc.kapasitasMaksimalZak) * 100))
                  : 0;

              const cardStyle = isFull
                ? 'bg-red-50 border-red-400 text-red-950'
                : isPartial
                  ? 'bg-amber-50 border-amber-400 text-amber-950'
                  : 'bg-emerald-50 border-emerald-300 text-emerald-950';

              const barStyle = isFull
                ? 'bg-red-600'
                : isPartial
                  ? 'bg-amber-500'
                  : 'bg-emerald-600';

              const statusText = isFull ? 'Penuh' : isPartial ? 'Terisi' : 'Kosong';
              const statusTextColor = isFull
                ? 'text-red-700'
                : isPartial
                  ? 'text-amber-800'
                  : 'text-emerald-800';

              return (
                <div key={loc.id} className={`p-3 rounded-xl border ${cardStyle}`}>
                  <div className="flex items-center justify-between gap-1">
                    <span className="font-mono font-bold text-sm">{loc.kodeArea}</span>
                    <span className={`text-[11px] font-semibold ${statusTextColor}`}>{statusText}</span>
                  </div>
                  <div className="text-[11px] opacity-80 truncate">
                    {loc.area} · <span className="font-mono tabular-nums">{pct}%</span>
                  </div>
                  <div className="mt-2 h-2 w-full bg-white/80 rounded-full overflow-hidden border border-black/5">
                    <div className={`h-full rounded-full ${barStyle}`} style={{ width: `${pct}%` }} />
                  </div>
                  <div className="mt-2 text-xs font-mono tabular-nums font-semibold">
                    {usedZak} / {loc.kapasitasMaksimalZak} zak
                  </div>
                  <div className="mt-1 text-[11px] font-medium truncate opacity-90">
                    {usage && usage.items.length > 0
                      ? Array.from(new Set(usage.items.map((i) => i.namaBarang))).join(', ')
                      : 'Kosong'}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
};
