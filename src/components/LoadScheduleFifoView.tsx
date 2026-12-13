import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  PackageMinus,
  Plus,
  Search,
  SlidersHorizontal,
  Trash2,
  X,
} from 'lucide-react';
import { FifoRecommendResult } from '../lib/fifoEngine';
import {
  createLoadScheduleWithQueue,
  deleteLoadScheduleWithQueue,
  fetchFifoRecommendation,
  processLoadWithFifo,
} from '../services/wmsService';
import {
  KG_PER_ZAK,
  LoadSchedule,
  MasterSku,
  StockBatch,
  StockJenis,
} from '../types/wms';

interface LoadScheduleFifoViewProps {
  uid: string;
  schedules: LoadSchedule[];
  skus: MasterSku[];
  batches: StockBatch[];
  onReload: () => Promise<void>;
}

export const LoadScheduleFifoView: React.FC<LoadScheduleFifoViewProps> = ({
  uid,
  schedules,
  skus,
  batches,
  onReload,
}) => {
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'Semua' | 'Aktif' | 'Selesai'>('Aktif');
  const [createOpen, setCreateOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  // Form Jadwal Muatan
  const todayStr = new Date().toISOString().slice(0, 10);
  const [tanggal, setTanggal] = useState(todayStr);
  const [noDo, setNoDo] = useState('');
  const [selectedSkuId, setSelectedSkuId] = useState('');
  const [namaCustomer, setNamaCustomer] = useState('');
  const [jumlahZak, setJumlahZak] = useState<number>(300);
  const [jenis, setJenis] = useState<StockJenis>('Bukit');
  const [transporter, setTransporter] = useState('');
  const [noMobil, setNoMobil] = useState('');
  const [namaSopir, setNamaSopir] = useState('');
  const [catatan, setCatatan] = useState('');

  // State Modal Proses FIFO
  const [processing, setProcessing] = useState<LoadSchedule | null>(null);
  const [fifoMode, setFifoMode] = useState<'fifo' | 'manual'>('fifo');
  const [filterJenis, setFilterJenis] = useState<StockJenis | 'Semua'>('Semua');
  const [includeRestricted, setIncludeRestricted] = useState(false);
  const [manualOverrides, setManualOverrides] = useState<Record<string, number>>({});
  const [recommendation, setRecommendation] = useState<FifoRecommendResult | null>(null);
  const [loadingFifo, setLoadingFifo] = useState(false);
  const [tanggalKeluar, setTanggalKeluar] = useState(todayStr);
  const [checker, setChecker] = useState('');

  const filtered = useMemo(() => {
    const q = search.toLowerCase().trim();
    return schedules.filter((s) => {
      if (statusFilter === 'Aktif' && s.status === 'Selesai') return false;
      if (statusFilter === 'Selesai' && s.status !== 'Selesai') return false;
      if (
        q &&
        !s.noDo.toLowerCase().includes(q) &&
        !s.kodeSku.toLowerCase().includes(q) &&
        !s.namaBarang.toLowerCase().includes(q) &&
        !s.namaCustomer.toLowerCase().includes(q) &&
        !s.transporter.toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [schedules, statusFilter, search]);

  // Hitung ulang rekomendasi FIFO via endpoint backend setiap parameter berubah saat modal terbuka
  useEffect(() => {
    if (!processing) return;
    let cancelled = false;
    setLoadingFifo(true);

    void fetchFifoRecommendation({
      batches,
      kodeSku: processing.kodeSku,
      requestedZak: processing.jumlahZak,
      mode: fifoMode,
      preferJenis: filterJenis,
      includeRestrictedAreas: includeRestricted,
      manualOverrides,
    }).then((res) => {
      if (!cancelled) {
        setRecommendation(res);
        setLoadingFifo(false);
      }
    });

    return () => {
      cancelled = true;
    };
  }, [processing, batches, fifoMode, filterJenis, includeRestricted, manualOverrides]);

  const openCreateModal = () => {
    setTanggal(todayStr);
    setNoDo('');
    setSelectedSkuId(skus[0]?.id ?? '');
    setNamaCustomer('');
    setJumlahZak(300);
    setJenis('Bukit');
    setTransporter('');
    setNoMobil('');
    setNamaSopir('');
    setCatatan('');
    setErrorMsg('');
    setCreateOpen(true);
  };

  const openFifoProcessModal = (item: LoadSchedule) => {
    setProcessing(item);
    setFifoMode('fifo');
    setFilterJenis('Semua');
    setIncludeRestricted(false);
    setManualOverrides({});
    setTanggalKeluar(todayStr);
    setChecker('');
    setErrorMsg('');
  };

  const switchToManualWithCurrent = () => {
    if (recommendation) {
      const next: Record<string, number> = {};
      for (const a of recommendation.allocations) {
        if (a.ambilZak > 0) next[a.batchId] = a.ambilZak;
      }
      setManualOverrides(next);
    }
    setFifoMode('manual');
  };

  const handleCreateSchedule = async (e: React.FormEvent) => {
    e.preventDefault();
    const sku = skus.find((s) => s.id === selectedSkuId);
    if (!sku) {
      setErrorMsg('Pilih Master SKU terlebih dahulu.');
      return;
    }
    if (!noDo.trim() || !namaCustomer.trim() || !transporter.trim() || jumlahZak <= 0) {
      setErrorMsg('No DO, Nama Customer, Transporter, dan Jumlah Zak (> 0) wajib diisi.');
      return;
    }

    setSaving(true);
    setErrorMsg('');
    try {
      await createLoadScheduleWithQueue(uid, {
        tanggal,
        noDo: noDo.trim(),
        kodeSku: sku.kodeSku,
        namaBarang: sku.namaBarang,
        namaCustomer: namaCustomer.trim(),
        jumlahZak: Math.floor(jumlahZak),
        jenis,
        transporter: transporter.trim(),
        noMobil: noMobil.trim(),
        namaSopir: namaSopir.trim(),
        catatan: catatan.trim(),
      });
      await onReload();
      setCreateOpen(false);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal membuat jadwal muatan.');
    } finally {
      setSaving(false);
    }
  };

  const handleConfirmFifoOutbound = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!processing || !recommendation) return;
    if (!checker.trim()) {
      setErrorMsg('Nama Checker wajib diisi.');
      return;
    }
    if (recommendation.totalAllocatedZak <= 0) {
      setErrorMsg('Total pengambilan harus lebih dari 0 zak.');
      return;
    }
    if (recommendation.totalAllocatedZak > processing.jumlahZak) {
      setErrorMsg(
        `Total alokasi (${recommendation.totalAllocatedZak} zak) melebihi permintaan DO (${processing.jumlahZak} zak).`,
      );
      return;
    }

    setSaving(true);
    setErrorMsg('');
    try {
      await processLoadWithFifo(uid, processing, recommendation.allocations, {
        tanggalKeluar,
        checker: checker.trim(),
        metodePengambilan: fifoMode === 'fifo' ? 'FIFO Otomatis' : 'Request Lokasi',
      });
      await onReload();
      setProcessing(null);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal memproses barang keluar FIFO.');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (item: LoadSchedule) => {
    setSaving(true);
    try {
      await deleteLoadScheduleWithQueue(item);
      await onReload();
    } finally {
      setSaving(false);
    }
  };

  const activePickSummary = useMemo(
    () => (recommendation ? recommendation.allocations.filter((a) => a.ambilZak > 0) : []),
    [recommendation],
  );

  return (
    <div className="space-y-4">
      <div className="bg-amber-50 border border-amber-200 rounded-xl px-4 py-3 text-xs text-amber-950">
        <strong>Alur Muatan FIFO:</strong> Jadwal Muatan otomatis masuk ke <strong>Antrian Bongkar Muat</strong>.
        Klik tombol <strong>Proses FIFO</strong> pada DO untuk melihat rekomendasi pemecahan lokasi berdasarkan
        tanggal masuk tertua (atau mode Request Lokasi), lalu konfirmasi ke <strong>Barang Keluar</strong>.
      </div>

      <div className="bg-white border border-slate-200 rounded-xl p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2.5">
          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Cari No DO, customer, barang, transporter..."
              className="pl-9 pr-3 py-2 text-xs border border-slate-200 rounded-lg focus:outline-none focus:border-emerald-600 w-64 sm:w-72"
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
          Buat Jadwal Muatan
        </button>
      </div>

      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-emerald-50/70 text-emerald-950 border-b border-slate-200">
              <tr>
                <th className="py-3 px-4 font-semibold">Tanggal</th>
                <th className="py-3 px-4 font-semibold">No DO</th>
                <th className="py-3 px-4 font-semibold">Kode SKU &amp; Barang</th>
                <th className="py-3 px-4 font-semibold">Customer</th>
                <th className="py-3 px-4 font-semibold text-right">Permintaan</th>
                <th className="py-3 px-4 font-semibold">Jenis</th>
                <th className="py-3 px-4 font-semibold">Transporter / Mobil / Sopir</th>
                <th className="py-3 px-4 font-semibold">Status</th>
                <th className="py-3 px-4 font-semibold text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={9} className="py-10 text-center text-slate-500">
                    Tidak ada jadwal muatan pada filter ini.
                  </td>
                </tr>
              ) : (
                filtered.map((item) => (
                  <tr key={item.id} className="hover:bg-emerald-50/30">
                    <td className="py-2.5 px-4 font-mono tabular-nums text-slate-700">{item.tanggal}</td>
                    <td className="py-2.5 px-4 font-mono font-bold text-slate-900">{item.noDo}</td>
                    <td className="py-2.5 px-4">
                      <div className="font-mono font-semibold text-emerald-900">{item.kodeSku}</div>
                      <div className="text-slate-800">{item.namaBarang}</div>
                    </td>
                    <td className="py-2.5 px-4 font-medium text-slate-800">{item.namaCustomer}</td>
                    <td className="py-2.5 px-4 text-right font-mono tabular-nums">
                      <div className="font-bold text-slate-900">{item.jumlahZak.toLocaleString('id-ID')} zak</div>
                      <div className="text-[11px] text-slate-500">{item.jumlahKg.toLocaleString('id-ID')} kg</div>
                    </td>
                    <td className="py-2.5 px-4 font-medium text-slate-800">{item.jenis}</td>
                    <td className="py-2.5 px-4">
                      <div className="text-slate-800">{item.transporter}</div>
                      <div className="text-[11px] text-slate-500 font-mono">
                        {item.noMobil || 'Mobil blm diketahui'} · {item.namaSopir || 'Sopir blm diketahui'}
                      </div>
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
                            onClick={() => openFifoProcessModal(item)}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold bg-amber-400 hover:bg-amber-300 text-[#0F3D24] whitespace-nowrap transition-colors"
                          >
                            <PackageMinus className="w-3.5 h-3.5" />
                            Proses FIFO
                          </button>
                          <button
                            type="button"
                            onClick={() => void handleDelete(item)}
                            disabled={saving}
                            className="p-1.5 rounded-md text-slate-500 hover:bg-red-50 hover:text-red-700"
                            title="Hapus Jadwal Muatan"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      ) : (
                        <span className="text-[11px] text-slate-400">Sudah Keluar</span>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Modal Buat Jadwal Muatan */}
      {createOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
          <div className="bg-white border border-slate-200 rounded-xl w-full max-w-lg overflow-hidden shadow-xl max-h-[90vh] flex flex-col">
            <div className="px-5 py-3.5 bg-[#0F3D24] text-white flex items-center justify-between shrink-0">
              <div>
                <h3 className="text-sm font-semibold">Buat Jadwal Muatan (DO Keluar)</h3>
                <p className="text-[11px] text-emerald-200">
                  No Mobil &amp; Sopir dapat dikosongkan dan diisi nanti di Antrian Bongkar Muat.
                </p>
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
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Tanggal</label>
                  <input
                    type="date"
                    value={tanggal}
                    onChange={(e) => setTanggal(e.target.value)}
                    className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg font-mono"
                    required
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Nomor DO</label>
                  <input
                    type="text"
                    value={noDo}
                    onChange={(e) => setNoDo(e.target.value)}
                    maxLength={80}
                    placeholder="Contoh: DO-2026-0915"
                    className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg font-mono"
                    required
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Nama Barang (Master SKU)</label>
                <select
                  value={selectedSkuId}
                  onChange={(e) => setSelectedSkuId(e.target.value)}
                  className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg bg-white"
                  required
                >
                  <option value="">-- Pilih SKU --</option>
                  {skus.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.kodeSku} — {s.namaBarang} ({s.grade})
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Nama Customer</label>
                  <input
                    type="text"
                    value={namaCustomer}
                    onChange={(e) => setNamaCustomer(e.target.value)}
                    maxLength={120}
                    placeholder="Contoh: PT Maju Sentosa"
                    className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg"
                    required
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Transporter</label>
                  <input
                    type="text"
                    value={transporter}
                    onChange={(e) => setTransporter(e.target.value)}
                    maxLength={100}
                    placeholder="Contoh: PT Samudera Logistik"
                    className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg"
                    required
                  />
                </div>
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
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Berat (25 kg/zak)</label>
                  <input
                    type="text"
                    readOnly
                    value={`${((jumlahZak || 0) * KG_PER_ZAK).toLocaleString('id-ID')} kg`}
                    className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg bg-slate-50 font-mono"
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

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    No Mobil (Belum diketahui boleh kosong)
                  </label>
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
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Nama Sopir (Belum diketahui boleh kosong)
                  </label>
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
                  {saving ? 'Menyimpan...' : 'Simpan Jadwal Muatan'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal Cerdas Rekomendasi Pengambilan FIFO */}
      {processing && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 flex items-center justify-center p-4">
          <div className="bg-white border border-slate-200 rounded-xl w-full max-w-4xl overflow-hidden shadow-2xl max-h-[92vh] flex flex-col">
            {/* Modal Header */}
            <div className="px-5 py-4 bg-[#0F3D24] text-white flex items-center justify-between shrink-0">
              <div>
                <h3 className="text-base font-bold">
                  Rekomendasi Pengambilan Barang FIFO · {processing.noDo}
                </h3>
                <p className="text-xs text-emerald-200 mt-0.5">
                  {processing.kodeSku} — {processing.namaBarang} · Customer: {processing.namaCustomer} · Target:{' '}
                  <span className="font-mono font-bold text-amber-300">
                    {processing.jumlahZak.toLocaleString('id-ID')} zak ({processing.jumlahKg.toLocaleString('id-ID')} kg)
                  </span>
                </p>
              </div>
              <button
                type="button"
                onClick={() => setProcessing(null)}
                className="p-1.5 rounded-lg text-emerald-200 hover:bg-emerald-800"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={(e) => void handleConfirmFifoOutbound(e)} className="flex-1 overflow-y-auto p-5 space-y-4">
              {errorMsg && (
                <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700 font-medium">
                  {errorMsg}
                </div>
              )}

              {/* Mode Switcher & Filter */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-200">
                <div className="flex items-center p-1 bg-slate-100 rounded-lg w-fit">
                  <button
                    type="button"
                    onClick={() => setFifoMode('fifo')}
                    className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap ${
                      fifoMode === 'fifo'
                        ? 'bg-emerald-700 text-white shadow-sm'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    Rekomendasi FIFO Otomatis
                  </button>
                  <button
                    type="button"
                    onClick={switchToManualWithCurrent}
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap ${
                      fifoMode === 'manual'
                        ? 'bg-amber-400 text-[#0F3D24] shadow-sm'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    <SlidersHorizontal className="w-3.5 h-3.5" />
                    Request Lokasi (Manual)
                  </button>
                </div>

                <div className="flex flex-wrap items-center gap-2.5 text-xs">
                  <select
                    value={filterJenis}
                    onChange={(e) => setFilterJenis(e.target.value as StockJenis | 'Semua')}
                    className="px-2.5 py-1.5 border border-slate-300 rounded-lg bg-white text-xs"
                  >
                    <option value="Semua">Semua Jenis Stok</option>
                    <option value="Bukit">Hanya Bukit</option>
                    <option value="Alokasi">Hanya Alokasi</option>
                    <option value="Tokoplas">Hanya Tokoplas</option>
                  </select>

                  <label className="inline-flex items-center gap-1.5 text-xs text-slate-700 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={includeRestricted}
                      onChange={(e) => setIncludeRestricted(e.target.checked)}
                      className="rounded border-slate-300 text-emerald-700 focus:ring-emerald-600"
                    />
                    Tampilkan area Perbaikan/Karantina
                  </label>
                </div>
              </div>

              {/* Status Audit FIFO & Ringkasan Pemecahan Lokasi */}
              {recommendation && (
                <div
                  className={`p-3.5 rounded-xl border text-xs ${
                    !recommendation.isFifoCompliant || !recommendation.isFulfilled
                      ? 'bg-amber-50 border-amber-300 text-amber-950'
                      : 'bg-emerald-50 border-emerald-200 text-emerald-950'
                  }`}
                >
                  <div className="flex items-start gap-2.5">
                    {!recommendation.isFifoCompliant || !recommendation.isFulfilled ? (
                      <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                    ) : (
                      <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0 mt-0.5" />
                    )}
                    <div className="flex-1">
                      <div className="font-semibold">{recommendation.fifoAuditMessage}</div>
                      {activePickSummary.length > 0 && (
                        <div className="mt-2 flex flex-wrap items-center gap-2">
                          <span className="font-medium text-slate-700">Rincian Lokasi Pengambilan:</span>
                          {activePickSummary.map((item, idx) => (
                            <span
                              key={item.batchId}
                              className="inline-flex items-center gap-1 font-mono bg-white border border-emerald-300 px-2 py-0.5 rounded text-[11px] font-semibold text-emerald-950"
                            >
                              {item.lokasiKode}: {item.ambilZak} zak
                              {idx < activePickSummary.length - 1 && (
                                <ArrowRight className="w-3 h-3 text-slate-400 ml-0.5" />
                              )}
                            </span>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              )}

              {/* Tabel Batch Stok diurutkan FIFO */}
              <div className="border border-slate-200 rounded-xl overflow-hidden">
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-emerald-50/70 text-emerald-950 border-b border-slate-200">
                      <tr>
                        <th className="py-2.5 px-3 font-semibold">Urutan FIFO</th>
                        <th className="py-2.5 px-3 font-semibold">Tgl Masuk</th>
                        <th className="py-2.5 px-3 font-semibold">Lokasi</th>
                        <th className="py-2.5 px-3 font-semibold">Lot</th>
                        <th className="py-2.5 px-3 font-semibold">Jenis</th>
                        <th className="py-2.5 px-3 font-semibold text-right">Stok Tersedia</th>
                        <th className="py-2.5 px-3 font-semibold text-right">Ambil (Zak)</th>
                        <th className="py-2.5 px-3 font-semibold text-right">Berat (Kg)</th>
                        <th className="py-2.5 px-3 font-semibold text-right">Sisa Setelah</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {loadingFifo && !recommendation ? (
                        <tr>
                          <td colSpan={9} className="py-6 text-center text-slate-500">
                            Menghitung rekomendasi lokasi FIFO...
                          </td>
                        </tr>
                      ) : !recommendation || recommendation.allocations.length === 0 ? (
                        <tr>
                          <td colSpan={9} className="py-8 text-center text-slate-500">
                            Tidak ada stok tersedia untuk SKU {processing.kodeSku}.
                          </td>
                        </tr>
                      ) : (
                        recommendation.allocations.map((row) => {
                          const isPicked = row.ambilZak > 0;
                          return (
                            <tr
                              key={row.batchId}
                              className={isPicked ? 'bg-emerald-50/50' : 'hover:bg-slate-50'}
                            >
                              <td className="py-2.5 px-3 font-mono tabular-nums font-bold text-amber-700">
                                #{row.urutanFifo}
                              </td>
                              <td className="py-2.5 px-3 font-mono tabular-nums text-slate-700">
                                {row.tanggalMasuk}
                              </td>
                              <td className="py-2.5 px-3">
                                <span className="font-mono font-bold text-emerald-900">{row.lokasiKode}</span>
                                <span className="text-slate-500"> · {row.lokasiArea}</span>
                              </td>
                              <td className="py-2.5 px-3 font-mono text-slate-600">{row.lot}</td>
                              <td className="py-2.5 px-3 text-slate-700">{row.jenis}</td>
                              <td className="py-2.5 px-3 font-mono tabular-nums text-right text-slate-800">
                                {row.sisaTersediaZak.toLocaleString('id-ID')}
                              </td>
                              <td className="py-2.5 px-3 text-right">
                                {fifoMode === 'fifo' ? (
                                  <span
                                    className={`font-mono tabular-nums font-bold ${
                                      isPicked ? 'text-emerald-800' : 'text-slate-400'
                                    }`}
                                  >
                                    {row.ambilZak.toLocaleString('id-ID')}
                                  </span>
                                ) : (
                                  <div className="inline-flex items-center gap-1 justify-end">
                                    <input
                                      type="number"
                                      min={0}
                                      max={row.sisaTersediaZak}
                                      value={manualOverrides[row.batchId] ?? 0}
                                      onChange={(e) => {
                                        const val = Math.max(
                                          0,
                                          Math.min(row.sisaTersediaZak, Math.floor(Number(e.target.value) || 0)),
                                        );
                                        setManualOverrides((prev) => ({
                                          ...prev,
                                          [row.batchId]: val,
                                        }));
                                      }}
                                      className="w-20 px-2 py-1 text-right font-mono text-xs border border-slate-300 rounded focus:outline-none focus:border-emerald-600"
                                    />
                                    <button
                                      type="button"
                                      onClick={() => {
                                        const currentOther = Object.entries(manualOverrides).reduce(
                                          (sum, [k, v]) => (k === row.batchId ? sum : sum + (Number(v) || 0)),
                                          0,
                                        );
                                        const needed = Math.max(0, processing.jumlahZak - currentOther);
                                        const fill = Math.min(row.sisaTersediaZak, needed);
                                        setManualOverrides((prev) => ({
                                          ...prev,
                                          [row.batchId]: fill,
                                        }));
                                      }}
                                      className="px-1.5 py-1 text-[10px] font-medium bg-emerald-100 text-emerald-900 rounded hover:bg-emerald-200"
                                    >
                                      Maks
                                    </button>
                                  </div>
                                )}
                              </td>
                              <td className="py-2.5 px-3 font-mono tabular-nums text-right text-slate-600">
                                {row.ambilKg.toLocaleString('id-ID')}
                              </td>
                              <td className="py-2.5 px-3 font-mono tabular-nums text-right text-slate-600">
                                {row.sisaSetelahAmbilZak.toLocaleString('id-ID')}
                              </td>
                            </tr>
                          );
                        })
                      )}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* Detail Eksekusi Barang Keluar */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 bg-slate-50 border border-slate-200 rounded-xl p-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Tanggal Keluar</label>
                  <input
                    type="date"
                    value={tanggalKeluar}
                    onChange={(e) => setTanggalKeluar(e.target.value)}
                    className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg bg-white font-mono"
                    required
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Nama Checker</label>
                  <input
                    type="text"
                    value={checker}
                    onChange={(e) => setChecker(e.target.value)}
                    maxLength={80}
                    placeholder="Petugas checker muatan"
                    className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg bg-white"
                    required
                  />
                </div>
                <div className="flex flex-col justify-center">
                  <div className="text-xs text-slate-500">Total Dipilih vs Permintaan DO</div>
                  <div className="text-sm font-mono tabular-nums font-bold text-emerald-900 mt-0.5">
                    {recommendation?.totalAllocatedZak.toLocaleString('id-ID') ?? 0} /{' '}
                    {processing.jumlahZak.toLocaleString('id-ID')} zak (
                    {recommendation?.totalAllocatedKg.toLocaleString('id-ID') ?? 0} kg)
                  </div>
                </div>
              </div>

              <div className="pt-1 flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setProcessing(null)}
                  className="px-4 py-2 rounded-lg text-xs font-medium border border-slate-200 text-slate-700 hover:bg-slate-50"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={saving || !recommendation || recommendation.totalAllocatedZak <= 0}
                  className="px-5 py-2 rounded-lg text-xs font-bold bg-emerald-700 hover:bg-emerald-800 text-white disabled:opacity-50"
                >
                  {saving ? 'Menyimpan...' : 'Proses & Catat ke Barang Keluar'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
