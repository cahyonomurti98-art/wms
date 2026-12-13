import React, { useMemo, useState } from 'react';
import {
  CheckCircle2,
  ClipboardCheck,
  Download,
  Pencil,
  Plus,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import {
  recordInspectionCheck,
  removeInspectionAsset,
  saveInspectionAsset,
} from '../services/wmsService';
import {
  InspectionAsset,
  InspectionCategory,
  InspectionLog,
  InspectionResultStatus,
} from '../types/wms';

interface InspectionModuleViewProps {
  uid: string;
  kategori: InspectionCategory;
  assets: InspectionAsset[];
  logs: InspectionLog[];
  onReload: () => Promise<void>;
}

const CATEGORY_META: Record<
  InspectionCategory,
  {
    title: string;
    unitLabel: string;
    checklistItems: string[];
    hasExpiry: boolean;
  }
> = {
  APAR: {
    title: 'Inspeksi Unit APAR',
    unitLabel: 'Unit APAR',
    checklistItems: [
      'Tekanan jarum di zona hijau',
      'Pin pengaman & segel utuh',
      'Selang & nozzle tidak retak/tersumbat',
      'Tabung bersih & bebas karat',
      'Akses penempatan tidak terhalang',
    ],
    hasExpiry: true,
  },
  FORKLIFT: {
    title: 'Inspeksi Unit Forklift',
    unitLabel: 'Unit Forklift',
    checklistItems: [
      'Rem kaki & rem parkir berfungsi baik',
      'Kondisi ban & baut roda aman',
      'Garpu (fork), tiang mast & rantai normal',
      'Selang & silinder hidrolik tidak bocor',
      'Oli mesin, air radiator / baterai & klakson normal',
    ],
    hasExpiry: false,
  },
  GENSET: {
    title: 'Inspeksi Unit Genset',
    unitLabel: 'Unit Genset',
    checklistItems: [
      'Level BBM (solar) mencukupi',
      'Level oli mesin & air radiator normal',
      'Tegangan baterai / aki starter normal',
      'Tidak ada kebocoran bahan bakar / oli',
      'Uji nyala (running test) & panel stabil',
    ],
    hasExpiry: false,
  },
  BANGUNAN: {
    title: 'Cek Kelayakan Bangunan (Gudang A–H & Kantor)',
    unitLabel: 'Area Bangunan',
    checklistItems: [
      'Atap & talang air bebas bocor',
      'Lantai rata, tidak retak & bebas genangan',
      'Dinding, kolom struktur & pintu rolling door aman',
      'Pencahayaan & ventilasi udara memadai',
      'Saluran drainase lancar',
    ],
    hasExpiry: false,
  },
  KEBERSIHAN: {
    title: 'Cek Kebersihan Semua Area',
    unitLabel: 'Area Kebersihan',
    checklistItems: [
      'Lantai bersih bebas debu & tumpahan material',
      'Area bebas hama, sarang laba-laba & bau',
      'Pallet dan barang tersusun rapi sesuai garis batas',
      'Tempat sampah kosong & area sekitar bersih',
    ],
    hasExpiry: false,
  },
};

export const InspectionModuleView: React.FC<InspectionModuleViewProps> = ({
  uid,
  kategori,
  assets,
  logs,
  onReload,
}) => {
  const meta = CATEGORY_META[kategori];
  const [tab, setTab] = useState<'unit' | 'riwayat'>('unit');
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('Semua');
  const [saving, setSaving] = useState(false);

  // Modal Tambah/Edit Unit
  const [unitModalOpen, setUnitModalOpen] = useState(false);
  const [editingAsset, setEditingAsset] = useState<InspectionAsset | null>(null);
  const [kodeUnit, setKodeUnit] = useState('');
  const [namaUnit, setNamaUnit] = useState('');
  const [lokasi, setLokasi] = useState('');
  const [spesifikasi, setSpesifikasi] = useState('');
  const [tanggalKadaluarsa, setTanggalKadaluarsa] = useState('');

  // Modal Input Hasil Cek
  const [checkingAsset, setCheckingAsset] = useState<InspectionAsset | null>(null);
  const [tanggalCek, setTanggalCek] = useState(new Date().toISOString().slice(0, 10));
  const [petugas, setPetugas] = useState('');
  const [checkedItems, setCheckedItems] = useState<Record<string, boolean>>({});
  const [statusKondisi, setStatusKondisi] = useState<InspectionResultStatus>('Layak');
  const [catatan, setCatatan] = useState('');

  const categoryAssets = useMemo(
    () => assets.filter((a) => a.kategori === kategori),
    [assets, kategori],
  );

  const categoryLogs = useMemo(
    () => logs.filter((l) => l.kategori === kategori),
    [logs, kategori],
  );

  const filteredAssets = useMemo(() => {
    const q = search.toLowerCase().trim();
    return categoryAssets.filter((a) => {
      if (statusFilter !== 'Semua' && a.statusKondisi !== statusFilter) return false;
      if (
        q &&
        !a.kodeUnit.toLowerCase().includes(q) &&
        !a.namaUnit.toLowerCase().includes(q) &&
        !a.lokasi.toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [categoryAssets, statusFilter, search]);

  const stats = useMemo(() => {
    return {
      total: categoryAssets.length,
      layak: categoryAssets.filter((a) => a.statusKondisi === 'Layak').length,
      perluPerbaikan: categoryAssets.filter((a) => a.statusKondisi === 'Perlu Perbaikan').length,
      tidakLayak: categoryAssets.filter((a) => a.statusKondisi === 'Tidak Layak').length,
      belumDicek: categoryAssets.filter((a) => a.statusKondisi === 'Belum Dicek').length,
    };
  }, [categoryAssets]);

  const openCreateUnit = () => {
    setEditingAsset(null);
    setKodeUnit('');
    setNamaUnit('');
    setLokasi('');
    setSpesifikasi('');
    setTanggalKadaluarsa(meta.hasExpiry ? '2027-12-31' : '');
    setUnitModalOpen(true);
  };

  const openEditUnit = (asset: InspectionAsset) => {
    setEditingAsset(asset);
    setKodeUnit(asset.kodeUnit);
    setNamaUnit(asset.namaUnit);
    setLokasi(asset.lokasi);
    setSpesifikasi(asset.spesifikasi);
    setTanggalKadaluarsa(asset.tanggalKadaluarsa);
    setUnitModalOpen(true);
  };

  const handleSaveUnit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!kodeUnit.trim() || !namaUnit.trim() || !lokasi.trim()) return;
    setSaving(true);
    try {
      await saveInspectionAsset(
        uid,
        {
          kategori,
          kodeUnit: kodeUnit.trim(),
          namaUnit: namaUnit.trim(),
          lokasi: lokasi.trim(),
          spesifikasi: spesifikasi.trim(),
          tanggalKadaluarsa: meta.hasExpiry ? tanggalKadaluarsa : '',
        },
        editingAsset?.id,
      );
      await onReload();
      setUnitModalOpen(false);
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteUnit = async (asset: InspectionAsset) => {
    setSaving(true);
    try {
      await removeInspectionAsset(asset.id);
      await onReload();
    } finally {
      setSaving(false);
    }
  };

  const openCheckModal = (asset: InspectionAsset) => {
    setCheckingAsset(asset);
    setTanggalCek(new Date().toISOString().slice(0, 10));
    setPetugas(asset.petugasTerakhir || '');
    const initMap: Record<string, boolean> = {};
    meta.checklistItems.forEach((item) => {
      initMap[item] = true;
    });
    setCheckedItems(initMap);
    setStatusKondisi('Layak');
    setCatatan('');
  };

  const handleSaveCheck = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!checkingAsset || !petugas.trim()) return;
    const passed = meta.checklistItems.filter((i) => checkedItems[i]);
    const summary = `${passed.length}/${meta.checklistItems.length} item OK (${passed.join('; ')})`.slice(0, 500);
    setSaving(true);
    try {
      await recordInspectionCheck(uid, checkingAsset, {
        tanggalCek,
        petugas: petugas.trim(),
        hasilChecklist: summary,
        statusKondisi,
        catatan: catatan.trim(),
      });
      await onReload();
      setCheckingAsset(null);
    } finally {
      setSaving(false);
    }
  };

  const exportCsv = () => {
    const headers = [
      'Kode Unit',
      'Nama Unit/Area',
      'Lokasi',
      'Spesifikasi',
      'Kadaluarsa',
      'Status Terakhir',
      'Tgl Cek Terakhir',
      'Petugas',
      'Catatan',
    ];
    const rows = filteredAssets.map((a) => [
      a.kodeUnit,
      `"${a.namaUnit.replace(/"/g, '""')}"`,
      `"${a.lokasi.replace(/"/g, '""')}"`,
      `"${a.spesifikasi.replace(/"/g, '""')}"`,
      a.tanggalKadaluarsa || '-',
      a.statusKondisi,
      a.tanggalCekTerakhir || '-',
      a.petugasTerakhir || '-',
      `"${a.catatanTerakhir.replace(/"/g, '""')}"`,
    ]);
    const csv = [headers.join(','), ...rows.map((r) => r.join(','))].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `inspeksi-${kategori.toLowerCase()}-${new Date().toISOString().slice(0, 10)}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-4">
      {/* KPI Ringkas Kategori */}
      <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
        <div className="bg-white border border-slate-200 rounded-xl p-3.5">
          <div className="text-[11px] text-slate-500">Total {meta.unitLabel}</div>
          <div className="text-xl font-bold font-mono tabular-nums text-slate-900 mt-1">{stats.total}</div>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-3.5">
          <div className="text-[11px] text-emerald-700 font-medium">Layak / Bersih</div>
          <div className="text-xl font-bold font-mono tabular-nums text-emerald-800 mt-1">{stats.layak}</div>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-3.5">
          <div className="text-[11px] text-amber-700 font-medium">Perlu Perbaikan</div>
          <div className="text-xl font-bold font-mono tabular-nums text-amber-700 mt-1">{stats.perluPerbaikan}</div>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-3.5">
          <div className="text-[11px] text-red-700 font-medium">Tidak Layak</div>
          <div className="text-xl font-bold font-mono tabular-nums text-red-700 mt-1">{stats.tidakLayak}</div>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-3.5">
          <div className="text-[11px] text-slate-500">Belum Dicek</div>
          <div className="text-xl font-bold font-mono tabular-nums text-slate-700 mt-1">{stats.belumDicek}</div>
        </div>
      </div>

      {/* Toolbar */}
      <div className="bg-white border border-slate-200 rounded-xl p-4 flex flex-col xl:flex-row xl:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2.5">
          <div className="flex items-center p-1 bg-slate-100 rounded-lg">
            <button
              type="button"
              onClick={() => setTab('unit')}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                tab === 'unit' ? 'bg-white text-emerald-900 shadow-sm' : 'text-slate-600'
              }`}
            >
              Daftar Unit ({categoryAssets.length})
            </button>
            <button
              type="button"
              onClick={() => setTab('riwayat')}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                tab === 'riwayat' ? 'bg-white text-emerald-900 shadow-sm' : 'text-slate-600'
              }`}
            >
              Riwayat Cek ({categoryLogs.length})
            </button>
          </div>

          {tab === 'unit' && (
            <>
              <div className="relative">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Cari kode, nama unit, lokasi..."
                  className="pl-9 pr-3 py-2 text-xs border border-slate-200 rounded-lg focus:outline-none focus:border-emerald-600 w-56"
                />
              </div>

              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                className="px-3 py-2 text-xs border border-slate-200 rounded-lg bg-white"
              >
                <option value="Semua">Semua Status</option>
                <option value="Layak">Layak</option>
                <option value="Perlu Perbaikan">Perlu Perbaikan</option>
                <option value="Tidak Layak">Tidak Layak</option>
                <option value="Belum Dicek">Belum Dicek</option>
              </select>
            </>
          )}
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={exportCsv}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-medium border border-slate-200 text-slate-700 hover:bg-emerald-50 whitespace-nowrap"
          >
            <Download className="w-3.5 h-3.5" />
            Export CSV
          </button>
          <button
            type="button"
            onClick={openCreateUnit}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-semibold bg-emerald-700 hover:bg-emerald-800 text-white whitespace-nowrap"
          >
            <Plus className="w-4 h-4" />
            Tambah {meta.unitLabel}
          </button>
        </div>
      </div>

      {/* Table */}
      {tab === 'unit' ? (
        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-emerald-50/70 text-emerald-950 border-b border-slate-200">
                <tr>
                  <th className="py-3 px-4 font-semibold">Kode Unit</th>
                  <th className="py-3 px-4 font-semibold">Nama Unit / Area</th>
                  <th className="py-3 px-4 font-semibold">Lokasi</th>
                  <th className="py-3 px-4 font-semibold">Spesifikasi</th>
                  {meta.hasExpiry && <th className="py-3 px-4 font-semibold">Kadaluarsa</th>}
                  <th className="py-3 px-4 font-semibold">Status Kondisi</th>
                  <th className="py-3 px-4 font-semibold">Cek Terakhir &amp; Petugas</th>
                  <th className="py-3 px-4 font-semibold text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredAssets.length === 0 ? (
                  <tr>
                    <td colSpan={meta.hasExpiry ? 8 : 7} className="py-10 text-center text-slate-500">
                      Tidak ada {meta.unitLabel.toLowerCase()} pada filter saat ini.
                    </td>
                  </tr>
                ) : (
                  filteredAssets.map((asset) => (
                    <tr key={asset.id} className="hover:bg-emerald-50/30">
                      <td className="py-2.5 px-4 font-mono font-bold text-emerald-900">{asset.kodeUnit}</td>
                      <td className="py-2.5 px-4 font-medium text-slate-900">{asset.namaUnit}</td>
                      <td className="py-2.5 px-4 text-slate-700">{asset.lokasi}</td>
                      <td className="py-2.5 px-4 text-slate-600">{asset.spesifikasi || '-'}</td>
                      {meta.hasExpiry && (
                        <td className="py-2.5 px-4 font-mono tabular-nums text-slate-700">
                          {asset.tanggalKadaluarsa || '-'}
                        </td>
                      )}
                      <td className="py-2.5 px-4 font-semibold">
                        <span
                          className={
                            asset.statusKondisi === 'Layak'
                              ? 'text-emerald-700'
                              : asset.statusKondisi === 'Perlu Perbaikan'
                                ? 'text-amber-700'
                                : asset.statusKondisi === 'Tidak Layak'
                                  ? 'text-red-700'
                                  : 'text-slate-500'
                          }
                        >
                          {asset.statusKondisi}
                        </span>
                      </td>
                      <td className="py-2.5 px-4">
                        {asset.tanggalCekTerakhir ? (
                          <div>
                            <div className="font-mono tabular-nums text-slate-800">{asset.tanggalCekTerakhir}</div>
                            <div className="text-[11px] text-slate-500">{asset.petugasTerakhir}</div>
                          </div>
                        ) : (
                          <span className="text-slate-400">Belum pernah dicek</span>
                        )}
                      </td>
                      <td className="py-2.5 px-4 text-right">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => openCheckModal(asset)}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold bg-amber-400 hover:bg-amber-300 text-[#0F3D24] whitespace-nowrap"
                          >
                            <ClipboardCheck className="w-3.5 h-3.5" />
                            Cek
                          </button>
                          <button
                            type="button"
                            onClick={() => openEditUnit(asset)}
                            className="p-1.5 rounded-md text-slate-600 hover:bg-amber-50 hover:text-amber-700"
                            title="Edit Unit"
                          >
                            <Pencil className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => void handleDeleteUnit(asset)}
                            disabled={saving}
                            className="p-1.5 rounded-md text-slate-600 hover:bg-red-50 hover:text-red-700"
                            title="Hapus Unit"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      ) : (
        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-emerald-50/70 text-emerald-950 border-b border-slate-200">
                <tr>
                  <th className="py-3 px-4 font-semibold">Tanggal Cek</th>
                  <th className="py-3 px-4 font-semibold">Unit / Area</th>
                  <th className="py-3 px-4 font-semibold">Petugas</th>
                  <th className="py-3 px-4 font-semibold">Status</th>
                  <th className="py-3 px-4 font-semibold">Ringkasan Checklist &amp; Catatan</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {categoryLogs.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="py-10 text-center text-slate-500">
                      Belum ada riwayat pemeriksaan untuk kategori ini.
                    </td>
                  </tr>
                ) : (
                  categoryLogs.map((log) => (
                    <tr key={log.id} className="hover:bg-emerald-50/30">
                      <td className="py-2.5 px-4 font-mono tabular-nums text-slate-700">{log.tanggalCek}</td>
                      <td className="py-2.5 px-4">
                        <span className="font-mono font-bold text-emerald-900">{log.kodeUnit}</span> ·{' '}
                        <span className="text-slate-800">{log.namaUnit}</span>
                      </td>
                      <td className="py-2.5 px-4 text-slate-800">{log.petugas}</td>
                      <td className="py-2.5 px-4 font-semibold">
                        <span
                          className={
                            log.statusKondisi === 'Layak'
                              ? 'text-emerald-700'
                              : log.statusKondisi === 'Perlu Perbaikan'
                                ? 'text-amber-700'
                                : 'text-red-700'
                          }
                        >
                          {log.statusKondisi}
                        </span>
                      </td>
                      <td className="py-2.5 px-4">
                        <div className="text-slate-700">{log.hasilChecklist}</div>
                        {log.catatan && <div className="text-[11px] text-slate-500 mt-0.5">Catatan: {log.catatan}</div>}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Modal Tambah / Edit Unit */}
      {unitModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
          <div className="bg-white border border-slate-200 rounded-xl w-full max-w-md overflow-hidden shadow-xl">
            <div className="px-5 py-3.5 bg-[#0F3D24] text-white flex items-center justify-between">
              <h3 className="text-sm font-semibold">
                {editingAsset ? `Edit ${meta.unitLabel}` : `Tambah ${meta.unitLabel}`}
              </h3>
              <button
                type="button"
                onClick={() => setUnitModalOpen(false)}
                className="p-1 rounded text-emerald-200 hover:bg-emerald-800"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={(e) => void handleSaveUnit(e)} className="p-5 space-y-3.5">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Kode Unit / Area</label>
                <input
                  type="text"
                  value={kodeUnit}
                  onChange={(e) => setKodeUnit(e.target.value)}
                  maxLength={30}
                  placeholder="Contoh: APAR-47 / FL-04 / BGN-I"
                  className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg font-mono"
                  required
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Nama Unit / Area</label>
                <input
                  type="text"
                  value={namaUnit}
                  onChange={(e) => setNamaUnit(e.target.value)}
                  maxLength={100}
                  className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg"
                  required
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Lokasi Penempatan</label>
                <input
                  type="text"
                  value={lokasi}
                  onChange={(e) => setLokasi(e.target.value)}
                  maxLength={80}
                  className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg"
                  required
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Spesifikasi / Keterangan</label>
                <input
                  type="text"
                  value={spesifikasi}
                  onChange={(e) => setSpesifikasi(e.target.value)}
                  maxLength={120}
                  className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg"
                />
              </div>
              {meta.hasExpiry && (
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Tanggal Kadaluarsa</label>
                  <input
                    type="date"
                    value={tanggalKadaluarsa}
                    onChange={(e) => setTanggalKadaluarsa(e.target.value)}
                    className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg font-mono"
                  />
                </div>
              )}
              <div className="pt-2 flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setUnitModalOpen(false)}
                  className="px-4 py-2 rounded-lg text-xs font-medium border border-slate-200 text-slate-700 hover:bg-slate-50"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-4 py-2 rounded-lg text-xs font-semibold bg-emerald-700 hover:bg-emerald-800 text-white disabled:opacity-60"
                >
                  {saving ? 'Menyimpan...' : 'Simpan'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal Input Cek Inspeksi */}
      {checkingAsset && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
          <div className="bg-white border border-slate-200 rounded-xl w-full max-w-lg overflow-hidden shadow-xl max-h-[90vh] flex flex-col">
            <div className="px-5 py-3.5 bg-[#0F3D24] text-white flex items-center justify-between shrink-0">
              <div>
                <h3 className="text-sm font-semibold">Form Pemeriksaan: {checkingAsset.kodeUnit}</h3>
                <p className="text-[11px] text-emerald-200">
                  {checkingAsset.namaUnit} · {checkingAsset.lokasi}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setCheckingAsset(null)}
                className="p-1 rounded text-emerald-200 hover:bg-emerald-800"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={(e) => void handleSaveCheck(e)} className="p-5 space-y-4 overflow-y-auto">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Tanggal Pemeriksaan</label>
                  <input
                    type="date"
                    value={tanggalCek}
                    onChange={(e) => setTanggalCek(e.target.value)}
                    className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg font-mono"
                    required
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Nama Petugas Pemeriksa</label>
                  <input
                    type="text"
                    value={petugas}
                    onChange={(e) => setPetugas(e.target.value)}
                    maxLength={80}
                    placeholder="Nama petugas HSE / GA"
                    className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg"
                    required
                  />
                </div>
              </div>

              <div>
                <div className="text-xs font-semibold text-slate-700 mb-2">Item Pemeriksaan</div>
                <div className="space-y-2 bg-slate-50 border border-slate-200 rounded-lg p-3">
                  {meta.checklistItems.map((item) => (
                    <label key={item} className="flex items-center gap-2.5 text-xs text-slate-800 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={Boolean(checkedItems[item])}
                        onChange={(e) =>
                          setCheckedItems((prev) => ({
                            ...prev,
                            [item]: e.target.checked,
                          }))
                        }
                        className="rounded border-slate-300 text-emerald-700 focus:ring-emerald-600"
                      />
                      <span>{item}</span>
                    </label>
                  ))}
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Kesimpulan Status</label>
                <select
                  value={statusKondisi}
                  onChange={(e) => setStatusKondisi(e.target.value as InspectionResultStatus)}
                  className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg bg-white"
                >
                  <option value="Layak">Layak / Normal / Bersih</option>
                  <option value="Perlu Perbaikan">Perlu Perbaikan / Pembersihan</option>
                  <option value="Tidak Layak">Tidak Layak / Rusak</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Catatan Temuan</label>
                <textarea
                  value={catatan}
                  onChange={(e) => setCatatan(e.target.value)}
                  maxLength={300}
                  rows={2}
                  placeholder="Tuliskan temuan atau tindak lanjut jika ada..."
                  className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg"
                />
              </div>

              <div className="pt-2 flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setCheckingAsset(null)}
                  className="px-4 py-2 rounded-lg text-xs font-medium border border-slate-200 text-slate-700 hover:bg-slate-50"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-semibold bg-emerald-700 hover:bg-emerald-800 text-white disabled:opacity-60"
                >
                  <CheckCircle2 className="w-4 h-4" />
                  {saving ? 'Menyimpan...' : 'Simpan Hasil Cek'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
