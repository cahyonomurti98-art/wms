import React, { useMemo, useState } from 'react';
import { Download, Search } from 'lucide-react';
import { InboundLog } from '../types/wms';

interface InboundLogsViewProps {
  logs: InboundLog[];
}

export const InboundLogsView: React.FC<InboundLogsViewProps> = ({ logs }) => {
  const [search, setSearch] = useState('');
  const [jenisFilter, setJenisFilter] = useState('Semua');

  const filtered = useMemo(() => {
    const q = search.toLowerCase().trim();
    return logs.filter((l) => {
      if (jenisFilter !== 'Semua' && l.jenis !== jenisFilter) return false;
      if (
        q &&
        !l.kodeSku.toLowerCase().includes(q) &&
        !l.namaBarang.toLowerCase().includes(q) &&
        !l.noPoSuratJalan.toLowerCase().includes(q) &&
        !l.lot.toLowerCase().includes(q) &&
        !l.lokasi.toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [logs, jenisFilter, search]);

  const exportCsv = () => {
    const headers = [
      'Tanggal Masuk',
      'Kode SKU',
      'Nama Barang',
      'Grade',
      'Jumlah Zak',
      'Jumlah Kg',
      'Lot',
      'Asal Pemasok',
      'No PO/Surat Jalan',
      'Lokasi',
      'Checker',
      'Timbangan (Kg)',
      'Jenis',
      'Catatan',
    ];
    const rows = filtered.map((l) => [
      l.tanggalMasuk,
      l.kodeSku,
      `"${l.namaBarang.replace(/"/g, '""')}"`,
      l.grade,
      l.jumlahZak,
      l.jumlahKg,
      l.lot,
      `"${l.asalPemasok.replace(/"/g, '""')}"`,
      l.noPoSuratJalan,
      l.lokasi,
      l.checker,
      l.timbangan,
      l.jenis,
      `"${l.catatan.replace(/"/g, '""')}"`,
    ]);
    const csv = [headers.join(','), ...rows.map((r) => r.join(','))].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `barang-masuk-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-4">
      <div className="bg-white border border-slate-200 rounded-xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2.5">
          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Cari SKU, barang, lot, PO, lokasi..."
              className="pl-9 pr-3 py-2 text-xs border border-slate-200 rounded-lg focus:outline-none focus:border-emerald-600 w-64"
            />
          </div>
          <select
            value={jenisFilter}
            onChange={(e) => setJenisFilter(e.target.value)}
            className="px-3 py-2 text-xs border border-slate-200 rounded-lg bg-white"
          >
            <option value="Semua">Semua Jenis</option>
            <option value="Bukit">Bukit</option>
            <option value="Alokasi">Alokasi</option>
            <option value="Tokoplas">Tokoplas</option>
          </select>
        </div>

        <button
          type="button"
          onClick={exportCsv}
          className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold bg-emerald-700 hover:bg-emerald-800 text-white whitespace-nowrap"
        >
          <Download className="w-3.5 h-3.5" />
          Export CSV
        </button>
      </div>

      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-emerald-50/70 text-emerald-950 border-b border-slate-200">
              <tr>
                <th className="py-3 px-4 font-semibold">Tgl Masuk</th>
                <th className="py-3 px-4 font-semibold">Kode SKU &amp; Barang</th>
                <th className="py-3 px-4 font-semibold text-right">Zak / Kg</th>
                <th className="py-3 px-4 font-semibold">Lot</th>
                <th className="py-3 px-4 font-semibold">Pemasok &amp; No PO/SJ</th>
                <th className="py-3 px-4 font-semibold">Lokasi</th>
                <th className="py-3 px-4 font-semibold">Checker</th>
                <th className="py-3 px-4 font-semibold text-right">Timbangan</th>
                <th className="py-3 px-4 font-semibold">Jenis &amp; Catatan</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={9} className="py-10 text-center text-slate-500">
                    Belum ada riwayat barang masuk. Proses Jadwal Bongkar untuk mencatat barang masuk.
                  </td>
                </tr>
              ) : (
                filtered.map((l) => (
                  <tr key={l.id} className="hover:bg-emerald-50/30">
                    <td className="py-2.5 px-4 font-mono tabular-nums text-slate-700">{l.tanggalMasuk}</td>
                    <td className="py-2.5 px-4">
                      <div className="font-mono font-semibold text-emerald-900">{l.kodeSku}</div>
                      <div className="text-slate-800">
                        {l.namaBarang} · {l.grade}
                      </div>
                    </td>
                    <td className="py-2.5 px-4 text-right font-mono tabular-nums">
                      <div className="font-bold text-slate-900">{l.jumlahZak.toLocaleString('id-ID')} zak</div>
                      <div className="text-[11px] text-slate-500">{l.jumlahKg.toLocaleString('id-ID')} kg</div>
                    </td>
                    <td className="py-2.5 px-4 font-mono text-slate-700">{l.lot}</td>
                    <td className="py-2.5 px-4">
                      <div className="text-slate-800">{l.asalPemasok}</div>
                      <div className="text-[11px] font-mono text-slate-500">{l.noPoSuratJalan}</div>
                    </td>
                    <td className="py-2.5 px-4 font-mono font-bold text-emerald-800">{l.lokasi}</td>
                    <td className="py-2.5 px-4 text-slate-700">{l.checker}</td>
                    <td className="py-2.5 px-4 font-mono tabular-nums text-right text-slate-700">
                      {l.timbangan.toLocaleString('id-ID')} kg
                    </td>
                    <td className="py-2.5 px-4">
                      <div className="font-medium text-slate-800">{l.jenis}</div>
                      {l.catatan && <div className="text-[11px] text-slate-500 max-w-xs truncate">{l.catatan}</div>}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
