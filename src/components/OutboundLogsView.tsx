import React, { useMemo, useState } from 'react';
import { Download, Search } from 'lucide-react';
import { OutboundLog } from '../types/wms';

interface OutboundLogsViewProps {
  logs: OutboundLog[];
}

export const OutboundLogsView: React.FC<OutboundLogsViewProps> = ({ logs }) => {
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
        !l.noDo.toLowerCase().includes(q) &&
        !l.namaCustomer.toLowerCase().includes(q) &&
        !l.lokasi.toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [logs, jenisFilter, search]);

  const exportCsv = () => {
    const headers = [
      'Tanggal Keluar',
      'No DO',
      'Kode SKU',
      'Nama Barang',
      'Jumlah Zak',
      'Jumlah Kg',
      'Nama Customer',
      'Lokasi',
      'Lot',
      'Checker',
      'Jenis',
      'Metode Pengambilan',
    ];
    const rows = filtered.map((l) => [
      l.tanggalKeluar,
      l.noDo,
      l.kodeSku,
      `"${l.namaBarang.replace(/"/g, '""')}"`,
      l.jumlahZak,
      l.jumlahKg,
      `"${l.namaCustomer.replace(/"/g, '""')}"`,
      l.lokasi,
      l.lot,
      l.checker,
      l.jenis,
      l.metodePengambilan,
    ]);
    const csv = [headers.join(','), ...rows.map((r) => r.join(','))].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `barang-keluar-${new Date().toISOString().slice(0, 10)}.csv`;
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
              placeholder="Cari No DO, SKU, customer, lokasi..."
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
                <th className="py-3 px-4 font-semibold">Tgl Keluar</th>
                <th className="py-3 px-4 font-semibold">No DO</th>
                <th className="py-3 px-4 font-semibold">Kode SKU &amp; Barang</th>
                <th className="py-3 px-4 font-semibold">Nama Customer</th>
                <th className="py-3 px-4 font-semibold">Lokasi &amp; Lot</th>
                <th className="py-3 px-4 font-semibold text-right">Jumlah Zak</th>
                <th className="py-3 px-4 font-semibold text-right">Jumlah Kg</th>
                <th className="py-3 px-4 font-semibold">Checker</th>
                <th className="py-3 px-4 font-semibold">Metode &amp; Jenis</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={9} className="py-10 text-center text-slate-500">
                    Belum ada riwayat barang keluar. Proses Jadwal Muatan dengan FIFO untuk mencatat barang keluar.
                  </td>
                </tr>
              ) : (
                filtered.map((l) => (
                  <tr key={l.id} className="hover:bg-emerald-50/30">
                    <td className="py-2.5 px-4 font-mono tabular-nums text-slate-700">{l.tanggalKeluar}</td>
                    <td className="py-2.5 px-4 font-mono font-semibold text-slate-900">{l.noDo}</td>
                    <td className="py-2.5 px-4">
                      <div className="font-mono font-semibold text-emerald-900">{l.kodeSku}</div>
                      <div className="text-slate-800">{l.namaBarang}</div>
                    </td>
                    <td className="py-2.5 px-4 font-medium text-slate-800">{l.namaCustomer}</td>
                    <td className="py-2.5 px-4">
                      <span className="font-mono font-bold text-emerald-800">{l.lokasi}</span>
                      <div className="text-[11px] font-mono text-slate-500">{l.lot}</div>
                    </td>
                    <td className="py-2.5 px-4 font-mono tabular-nums text-right font-bold text-slate-900">
                      {l.jumlahZak.toLocaleString('id-ID')}
                    </td>
                    <td className="py-2.5 px-4 font-mono tabular-nums text-right text-slate-600">
                      {l.jumlahKg.toLocaleString('id-ID')}
                    </td>
                    <td className="py-2.5 px-4 text-slate-700">{l.checker}</td>
                    <td className="py-2.5 px-4">
                      <div className="font-medium text-emerald-800">{l.metodePengambilan}</div>
                      <div className="text-[11px] text-slate-500">{l.jenis}</div>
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
