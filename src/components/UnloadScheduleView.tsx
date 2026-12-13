import React, { useMemo, useState } from 'react';
import { PackageCheck, Plus, Search, Trash2, X } from 'lucide-react';
import {
  createUnloadScheduleWithQueue,
  deleteUnloadScheduleWithQueue,
  processUnloadToInbound,
} from '../services/wmsService';
import {
  KG_PER_ZAK,
  MasterLocation,
  MasterSku,
  StockBatch,
  StockJenis,
  UnloadSchedule,
} from '../types/wms';

interface UnloadScheduleViewProps {
  uid: string;
  schedules: UnloadSchedule[];
  skus: MasterSku[];
  locations: MasterLocation[];
  batches: StockBatch[];
  onReload: () => Promise<void>;
}

export const UnloadScheduleView: React.FC<UnloadScheduleViewProps> = ({
  uid,
  schedules,
  skus,
  locations,
  batches,
  onReload,
}) => {
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'Semua' | 'Aktif' | 'Selesai'>('Aktif');
  const [createOpen, setCreateOpen] = useState(false);
  const [processing, setProcessing] = useState<UnloadSchedule | null>(null);
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  // Form Jadwal Bongkar
  const todayStr = new Date().toISOString().slice(0, 10);
  const [tanggal, setTanggal] = useState(todayStr);
  const [selectedSkuId, setSelectedSkuId] = useState('');
  const [jumlahZak, setJumlahZak] = useState<number>(100);
  const [noPoSuratJalan, setNoPoSuratJalan] = useState('');
  const [jenis, setJenis] = useState<StockJenis>('Bukit');
  const [transporter, setTransporter] = useState('');
  const [noMobil, setNoMobil] = useState('');
  const [namaSopir, setNamaSopir] = useState('');
  const [catatan, setCatatan] = useState('');

  // Form Proses Barang Masuk
  const [tanggalMasuk, setTanggalMasuk] = useState(todayStr);
  const [actualZak, setActualZak] = useState<number>(100);
  const [lot, setLot] = useState('');
  const [lokasiKode, setLokasiKode] = useState('');
  const [checker, setChecker] = useState('');
  const [timbangan, setTimbangan] = useState<number>(2500);
  const [inJenis, setInJenis] = useState<StockJenis>('Bukit');
  const [inCatatan, setInCatatan] = useState('');

  const usedCapacityMap = useMemo(() => {
    const map = new Map<string, number>();
    for (const b of batches) {
      if (b.sisaZak > 0 && b.status === 'Tersedia') {
        map.set(b.lokasiKode, (map.get(b.lokasiKode) ?? 0) + b.sisaZak);
      }
    }
    return map;
  }, [batches]);

  const filtered = useMemo(() => {
    const q = search.toLowerCase().trim();
    return schedules.filter((s) => {
      if (statusFilter === 'Aktif' && s.status === 'Selesai') return false;
      if (statusFilter === 'Selesai' && s.status !== 'Selesai') return false;
      if (
        q &&
        !s.noPoSuratJalan.toLowerCase().includes(q) &&
        !s.kodeSku.toLowerCase().includes(q) &&
        !s.namaBarang.toLowerCase().includes(q) &&
        !s.asalPemasok.toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [schedules, statusFilter, search]);

  const openCreateModal = () => {
    setTanggal(todayStr);
    setSelectedSkuId(skus[0]?.id ?? '');
    setJumlahZak(100);
    setNoPoSuratJalan('');
    setJenis('Bukit');
    setTransporter('');
    setNoMobil('');
    setNamaSopir('');
    setCatatan('');
    setErrorMsg('');
    setCreateOpen(true);
  };

  const openProcessModal = (item: UnloadSchedule) => {
    setProcessing(item);
    setTanggalMasuk(todayStr);
    setActualZak(item.jumlahZak);
    setLot(`LOT-${todayStr.replace(/-/g, '').slice(2)}-${item.kodeSku.slice(-3)}`);
    const firstAvailable = locations.find((l) => !l.area.includes('Perbaikan') && !l.area.includes('Karantina'));
    setLokasiKode(firstAvailable?.kodeArea ?? locations[0]?.kodeArea ?? 'A01');
    setChecker('');
    setTimbangan(item.jumlahZak * KG_PER_ZAK);
    setInJenis(item.jenis);
    setInCatatan(item.catatan);
    setErrorMsg('');
  };

  const handleCreateSchedule = async (e: React.FormEvent) => {
    e.preventDefault();
    const sku = skus.find((s) => s.id === selectedSkuId);
    if (!sku) {
      setErrorMsg('Pilih Master SKU terlebih dahulu.');
      return;
    }
    if (!noPoSuratJalan.trim() || jumlahZak <= 0) {
      setErrorMsg('No PO / Surat Jalan dan jumlah zak (> 0) wajib diisi.');
      return;
    }
    setSaving(true);
    setErrorMsg('');
    try {
      await createUnloadScheduleWithQueue(uid, {
        tanggal,
        kodeSku: sku.kodeSku,
        namaBarang: sku.namaBarang,
        grade: sku.grade,
        asalPemasok: sku.asalPemasok,
        jumlahZak: Math.floor(jumlahZak),
        noPoSuratJalan: noPoSuratJalan.trim(),
        jenis,
        transporter: transporter.trim(),
        noMobil: noMobil.trim(),
        namaSopir: namaSopir.trim(),
        catatan: catatan.trim(),
      });
      await onReload();
      setCreateOpen(false);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal membuat jadwal bongkar.');
    } finally {
      setSaving(false);
    }
  };

  const handleProcessInbound = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!processing) return;
    const targetLoc = locations.find((l) => l.kodeArea === lokasiKode);
    if (!targetLoc) {
      setErrorMsg('Pilih lokasi penyimpanan yang valid.');
      return;
    }
    if (!lot.trim() || !checker.trim() || actualZak <= 0) {
      setErrorMsg('No Lot, Checker, dan Jumlah Zak (> 0) wajib diisi.');
      return;
    }

    const used = usedCapacityMap.get(targetLoc.kodeArea) ?? 0;
    if (used + actualZak > targetLoc.kapasitasMaksimalZak) {
      setErrorMsg(
        `Kapasitas lokasi ${targetLoc.kodeArea} (${targetLoc.kapasitasMaksimalZak} zak) tidak cukup. Terisi ${used} zak, sisa ruang ${Math.max(0, targetLoc.kapasitasMaksimalZak - used)} zak.`,
      );
      return;
    }

    setSaving(true);
    setErrorMsg('');
    try {
      await processUnloadToInbound(uid, processing, {
        tanggalMasuk,
        jumlahZak: Math.floor(actualZak),
        lot: lot.trim(),
        lokasiKode: targetLoc.kodeArea,
        lokasiArea: targetLoc.area,
        checker: checker.trim(),
        timbangan: Number(timbangan) || actualZak * KG_PER_ZAK,
        jenis: inJenis,
        catatan: inCatatan.trim(),
      });
      await onReload();
      setProcessing(null);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal memproses barang masuk.');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (item: UnloadSchedule) => {
    setSaving(true);
    try {
      await deleteUnloadScheduleWithQueue(item);
      await onReload();
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-4">
      <div className="bg-white border border-slate-200 rounded-xl p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2.5">
          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Cari No PO/SJ, SKU, pemasok..."
              className="pl-9 pr-3 py-2 text-xs border border-slate-200 rounded-lg focus:outline-none focus:border-emerald-600 w-64"
            />
          </div>

          <div className="flex items-center p-1 bg-slate-100 rounded-lg">
            {(['Aktif', 'Selesai', 'Semua'] as const).map((st) => (
              <button
                key={st}
                type="button"
                onClick={() => setStatusFilter(st)}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                  statusFilter === st ? 'bg-white text-emerald-900 shadow-sm' : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {st}
              </button>
            ))}
          </div>
        </div>

        <button
          type="button"
          onClick={openCreateModal}
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-semibold bg-emerald-700 hover:bg-emerald-800 text-white transition-colors whitespace-nowrap"
        >
          <Plus className="w-4 h-4" />
          Buat Jadwal Bongkar
        </button>
      </div>

      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-emerald-50/70 text-emerald-950 border-b border-slate-200">
              <tr>
                <th className="py-3 px-4 font-semibold">Tanggal</th>
                <th className="py-3 px-4 font-semibold">No PO / Surat Jalan</th>
                <th className="py-3 px-4 font-semibold">Kode SKU &amp; Barang</th>
                <th className="py-3 px-4 font-semibold">Pemasok</th>
                <th className="py-3 px-4 font-semibold">Jenis</th>
                <th className="py-3 px-4 font-semibold text-right">Rencana Zak / Kg</th>
                <th className="py-3 px-4 font-semibold">Status</th>
                <th className="py-3 px-4 font-semibold text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={8} className="py-10 text-center text-slate-500">
                    Belum ada jadwal bongkar pada filter ini.
                  </td>
                </tr>
              ) : (
                filtered.map((item) => (
                  <tr key={item.id} className="hover:bg-emerald-50/30">
                    <td className="py-2.5 px-4 font-mono tabular-nums text-slate-700">{item.tanggal}</td>
                    <td className="py-2.5 px-4 font-mono font-semibold text-slate-900">{item.noPoSuratJalan}</td>
                    <td className="py-2.5 px-4">
                      <div className="font-mono font-semibold text-emerald-900">{item.kodeSku}</div>
                      <div className="text-slate-700">
                        {item.namaBarang} · {item.grade}
                      </div>
                    </td>
                    <td className="py-2.5 px-4 text-slate-700">{item.asalPemasok}</td>
                    <td className="py-2.5 px-4 font-medium text-slate-800">{item.jenis}</td>
                    <td className="py-2.5 px-4 text-right font-mono tabular-nums">
                      <div className="font-bold text-slate-900">{item.jumlahZak.toLocaleString('id-ID')} zak</div>
                      <div className="text-[11px] text-slate-500">{item.jumlahKg.toLocaleString('id-ID')} kg</div>
                    </td>
                    <td className="py-2.5 px-4 font-semibold">
                      <span className={item.status === 'Selesai' ? 'text-emerald-700' : 'text-amber-700'}>
                        {item.status}
                      </span>
                    </td>
                    <td className="py-2.5 px-4 text-right">
                      {item.status !== 'Selesai' ? (
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => openProcessModal(item)}
                            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-semibold bg-emerald-700 hover:bg-emerald-800 text-white whitespace-nowrap"
                          >
                            <PackageCheck className="w-3.5 h-3.5" />
                            Proses Masuk
                          </button>
                          <button
                            type="button"
                            onClick={() => void handleDelete(item)}
                            disabled={saving}
                            className="p-1.5 rounded-md text-slate-500 hover:bg-red-50 hover:text-red-700"
                            title="Hapus Jadwal"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      ) : (
                        <span className="text-[11px] text-slate-400">Sudah Masuk Stok</span>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Modal Buat Jadwal Bongkar */}
      {createOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
          <div className="bg-white border border-slate-200 rounded-xl w-full max-w-lg overflow-hidden shadow-xl max-h-[90vh] flex flex-col">
            <div className="px-5 py-3.5 bg-[#0F3D24] text-white flex items-center justify-between shrink-0">
              <div>
                <h3 className="text-sm font-semibold">Buat Jadwal Bongkar Baru</h3>
                <p className="text-[11px] text-emerald-200">Otomatis masuk ke Antrian Bongkar Muat.</p>
              </div>
              <button
                type="button"
                onClick={() => setCreateOpen(false)}
                className="p-1 rounded text-emerald-200 hover:bg-emerald-800"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={(e) => void handleCreateSchedule(e)} className="p-5 space-y-3.5 overflow-y-auto">
              {errorMsg && (
                <div className="p-2.5 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700">
                  {errorMsg}
                </div>
              )}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Tanggal Jadwal</label>
                  <input
                    type="date"
                    value={tanggal}
                    onChange={(e) => setTanggal(e.target.value)}
                    className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg font-mono"
                    required
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">No PO / Surat Jalan</label>
                  <input
                    type="text"
                    value={noPoSuratJalan}
                    onChange={(e) => setNoPoSuratJalan(e.target.value)}
                    maxLength={80}
                    placeholder="Contoh: PO-2026-0412"
                    className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg font-mono"
                    required
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Pilih Barang (Master SKU)</label>
                <select
                  value={selectedSkuId}
                  onChange={(e) => setSelectedSkuId(e.target.value)}
                  className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg bg-white"
                  required
                >
                  <option value="">-- Pilih SKU --</option>
                  {skus.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.kodeSku} — {s.namaBarang} ({s.grade} · {s.asalPemasok})
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Jumlah Zak</label>
                  <input
                    type="number"
                    min={1}
                    value={jumlahZak}
                    onChange={(e) => setJumlahZak(Number(e.target.value))}
                    className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg font-mono"
                    required
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Berat Otomatis (Kg)</label>
                  <input
                    type="text"
                    readOnly
                    value={`${((jumlahZak || 0) * KG_PER_ZAK).toLocaleString('id-ID')} kg`}
                    className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg bg-slate-50 font-mono text-slate-700"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Jenis</label>
                  <select
                    value={jenis}
                    onChange={(e) => setJenis(e.target.value as StockJenis)}
                    className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg bg-white"
                  >
                    <option value="Bukit">Bukit</option>
                    <option value="Alokasi">Alokasi</option>
                    <option value="Tokoplas">Tokoplas</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Transporter</label>
                  <input
                    type="text"
                    value={transporter}
                    onChange={(e) => setTransporter(e.target.value)}
                    maxLength={100}
                    placeholder="Opsional"
                    className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">No Mobil</label>
                  <input
                    type="text"
                    value={noMobil}
                    onChange={(e) => setNoMobil(e.target.value)}
                    maxLength={30}
                    placeholder="Opsional"
                    className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg font-mono"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Nama Sopir</label>
                  <input
                    type="text"
                    value={namaSopir}
                    onChange={(e) => setNamaSopir(e.target.value)}
                    maxLength={80}
                    placeholder="Opsional"
                    className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Catatan</label>
                <input
                  type="text"
                  value={catatan}
                  onChange={(e) => setCatatan(e.target.value)}
                  maxLength={300}
                  placeholder="Catatan tambahan..."
                  className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg"
                />
              </div>

              <div className="pt-2 flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setCreateOpen(false)}
                  className="px-4 py-2 rounded-lg text-xs font-medium border border-slate-200 text-slate-700 hover:bg-slate-50"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-4 py-2 rounded-lg text-xs font-semibold bg-emerald-700 hover:bg-emerald-800 text-white disabled:opacity-60"
                >
                  {saving ? 'Menyimpan...' : 'Simpan Jadwal Bongkar'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal Proses ke Barang Masuk */}
      {processing && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
          <div className="bg-white border border-slate-200 rounded-xl w-full max-w-lg overflow-hidden shadow-xl max-h-[90vh] flex flex-col">
            <div className="px-5 py-3.5 bg-[#0F3D24] text-white flex items-center justify-between shrink-0">
              <div>
                <h3 className="text-sm font-semibold">Proses Realisasi Barang Masuk</h3>
                <p className="text-[11px] text-emerald-200">
                  {processing.kodeSku} · {processing.namaBarang} ({processing.noPoSuratJalan})
                </p>
              </div>
              <button
                type="button"
                onClick={() => setProcessing(null)}
                className="p-1 rounded text-emerald-200 hover:bg-emerald-800"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={(e) => void handleProcessInbound(e)} className="p-5 space-y-3.5 overflow-y-auto">
              {errorMsg && (
                <div className="p-2.5 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700">
                  {errorMsg}
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Tanggal Masuk (FIFO)</label>
                  <input
                    type="date"
                    value={tanggalMasuk}
                    onChange={(e) => setTanggalMasuk(e.target.value)}
                    className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg font-mono"
                    required
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Nomor Lot</label>
                  <input
                    type="text"
                    value={lot}
                    onChange={(e) => setLot(e.target.value)}
                    maxLength={60}
                    className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg font-mono"
                    required
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Jumlah Zak Masuk</label>
                  <input
                    type="number"
                    min={1}
                    value={actualZak}
                    onChange={(e) => {
                      const z = Number(e.target.value);
                      setActualZak(z);
                      setTimbangan(z * KG_PER_ZAK);
                    }}
                    className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg font-mono"
                    required
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Total Kg (25kg/zak)</label>
                  <input
                    type="text"
                    readOnly
                    value={`${((actualZak || 0) * KG_PER_ZAK).toLocaleString('id-ID')} kg`}
                    className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg bg-slate-50 font-mono"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Timbangan Aktual (Kg)</label>
                  <input
                    type="number"
                    min={0}
                    step="0.1"
                    value={timbangan}
                    onChange={(e) => setTimbangan(Number(e.target.value))}
                    className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg font-mono"
                    required
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Lokasi Penyimpanan</label>
                  <select
                    value={lokasiKode}
                    onChange={(e) => setLokasiKode(e.target.value)}
                    className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg bg-white font-mono"
                    required
                  >
                    {locations.map((loc) => {
                      const used = usedCapacityMap.get(loc.kodeArea) ?? 0;
                      const free = Math.max(0, loc.kapasitasMaksimalZak - used);
                      const statusTag =
                        used === 0 ? 'Hijau/Kosong' : free === 0 ? 'Merah/Penuh' : 'Kuning/Terisi';
                      return (
                        <option key={loc.id} value={loc.kodeArea}>
                          {loc.kodeArea} ({loc.area}) [{statusTag}] — Sisa {free} zak
                        </option>
                      );
                    })}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Jenis</label>
                  <select
                    value={inJenis}
                    onChange={(e) => setInJenis(e.target.value as StockJenis)}
                    className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg bg-white"
                  >
                    <option value="Bukit">Bukit</option>
                    <option value="Alokasi">Alokasi</option>
                    <option value="Tokoplas">Tokoplas</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Nama Checker</label>
                  <input
                    type="text"
                    value={checker}
                    onChange={(e) => setChecker(e.target.value)}
                    maxLength={80}
                    placeholder="Petugas checker gudang"
                    className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg"
                    required
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Catatan</label>
                  <input
                    type="text"
                    value={inCatatan}
                    onChange={(e) => setInCatatan(e.target.value)}
                    maxLength={300}
                    placeholder="Kondisi kemasan, pallet, dll"
                    className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg"
                  />
                </div>
              </div>

              <div className="pt-2 flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setProcessing(null)}
                  className="px-4 py-2 rounded-lg text-xs font-medium border border-slate-200 text-slate-700 hover:bg-slate-50"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-4 py-2 rounded-lg text-xs font-semibold bg-emerald-700 hover:bg-emerald-800 text-white disabled:opacity-60"
                >
                  {saving ? 'Memproses...' : 'Simpan ke Barang Masuk & Stok FIFO'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
