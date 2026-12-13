import React, { useMemo, useState } from 'react';
import { Download, Printer } from 'lucide-react';
import { WmsDataset } from '../services/wmsService';
import { InspectionCategory, KG_PER_ZAK } from '../types/wms';

interface MonthlyReportViewProps {
  data: WmsDataset;
}

export const MonthlyReportView: React.FC<MonthlyReportViewProps> = ({ data }) => {
  const [selectedMonth, setSelectedMonth] = useState(() => new Date().toISOString().slice(0, 7));

  const skuMonthlySummary = useMemo(() => {
    const map = new Map<
      string,
      {
        kodeSku: string;
        namaBarang: string;
        grade: string;
        masukZak: number;
        keluarZak: number;
        stokAkhirZak: number;
        bukitZak: number;
        alokasiZak: number;
        tokoplasZak: number;
      }
    >();

    for (const sku of data.skus) {
      map.set(sku.kodeSku, {
        kodeSku: sku.kodeSku,
        namaBarang: sku.namaBarang,
        grade: sku.grade,
        masukZak: 0,
        keluarZak: 0,
        stokAkhirZak: 0,
        bukitZak: 0,
        alokasiZak: 0,
        tokoplasZak: 0,
      });
    }

    for (const log of data.inboundLogs) {
      if (!log.tanggalMasuk.startsWith(selectedMonth)) continue;
      const entry = map.get(log.kodeSku) ?? {
        kodeSku: log.kodeSku,
        namaBarang: log.namaBarang,
        grade: log.grade,
        masukZak: 0,
        keluarZak: 0,
        stokAkhirZak: 0,
        bukitZak: 0,
        alokasiZak: 0,
        tokoplasZak: 0,
      };
      entry.masukZak += log.jumlahZak;
      map.set(log.kodeSku, entry);
    }

    for (const log of data.outboundLogs) {
      if (!log.tanggalKeluar.startsWith(selectedMonth)) continue;
      const entry = map.get(log.kodeSku) ?? {
        kodeSku: log.kodeSku,
        namaBarang: log.namaBarang,
        grade: '-',
        masukZak: 0,
        keluarZak: 0,
        stokAkhirZak: 0,
        bukitZak: 0,
        alokasiZak: 0,
        tokoplasZak: 0,
      };
      entry.keluarZak += log.jumlahZak;
      map.set(log.kodeSku, entry);
    }

    for (const b of data.stockBatches) {
      if (b.sisaZak <= 0 || b.status === 'Habis') continue;
      const entry = map.get(b.kodeSku) ?? {
        kodeSku: b.kodeSku,
        namaBarang: b.namaBarang,
        grade: b.grade,
        masukZak: 0,
        keluarZak: 0,
        stokAkhirZak: 0,
        bukitZak: 0,
        alokasiZak: 0,
        tokoplasZak: 0,
      };
      entry.stokAkhirZak += b.sisaZak;
      if (b.jenis === 'Bukit') entry.bukitZak += b.sisaZak;
      if (b.jenis === 'Alokasi') entry.alokasiZak += b.sisaZak;
      if (b.jenis === 'Tokoplas') entry.tokoplasZak += b.sisaZak;
      map.set(b.kodeSku, entry);
    }

    return Array.from(map.values()).sort((a, b) => a.kodeSku.localeCompare(b.kodeSku));
  }, [data, selectedMonth]);

  const totals = useMemo(() => {
    return skuMonthlySummary.reduce(
      (acc, r) => {
        acc.masuk += r.masukZak;
        acc.keluar += r.keluarZak;
        acc.akhir += r.stokAkhirZak;
        return acc;
      },
      { masuk: 0, keluar: 0, akhir: 0 },
    );
  }, [skuMonthlySummary]);

  const queueMonthly = useMemo(() => {
    const items = data.dockQueues.filter((q) => q.tanggal.startsWith(selectedMonth));
    return {
      total: items.length,
      bongkar: items.filter((i) => i.tipe === 'Bongkar').length,
      muat: items.filter((i) => i.tipe === 'Muat').length,
      selesai: items.filter((i) => i.status === 'Selesai').length,
    };
  }, [data.dockQueues, selectedMonth]);

  const inspectionSummary = useMemo(() => {
    const cats: Array<{ key: InspectionCategory; label: string }> = [
      { key: 'APAR', label: 'APAR' },
      { key: 'FORKLIFT', label: 'Forklift' },
      { key: 'GENSET', label: 'Genset' },
      { key: 'BANGUNAN', label: 'Kelayakan Bangunan' },
      { key: 'KEBERSIHAN', label: 'Kebersihan Area' },
    ];
    return cats.map((c) => {
      const assets = data.inspectionAssets.filter((a) => a.kategori === c.key);
      const checkedInMonth = data.inspectionLogs.filter(
        (l) => l.kategori === c.key && l.tanggalCek.startsWith(selectedMonth),
      ).length;
      const layak = assets.filter((a) => a.statusKondisi === 'Layak').length;
      const bermasalah = assets.filter(
        (a) => a.statusKondisi === 'Perlu Perbaikan' || a.statusKondisi === 'Tidak Layak',
      ).length;
      return {
        label: c.label,
        totalUnit: assets.length,
        checkedInMonth,
        layak,
        bermasalah,
      };
    });
  }, [data.inspectionAssets, data.inspectionLogs, selectedMonth]);

  const exportCsv = () => {
    const headers = [
      'Bulan',
      'Kode SKU',
      'Nama Barang',
      'Grade',
      'Masuk (Zak)',
      'Masuk (Kg)',
      'Keluar (Zak)',
      'Keluar (Kg)',
      'Stok Aktif (Zak)',
      'Stok Aktif (Kg)',
      'Bukit (Zak)',
      'Alokasi (Zak)',
      'Tokoplas (Zak)',
    ];
    const rows = skuMonthlySummary.map((r) => [
      selectedMonth,
      r.kodeSku,
      `"${r.namaBarang.replace(/"/g, '""')}"`,
      r.grade,
      r.masukZak,
      r.masukZak * KG_PER_ZAK,
      r.keluarZak,
      r.keluarZak * KG_PER_ZAK,
      r.stokAkhirZak,
      r.stokAkhirZak * KG_PER_ZAK,
      r.bukitZak,
      r.alokasiZak,
      r.tokoplasZak,
    ]);
    const csv = [headers.join(','), ...rows.map((r) => r.join(','))].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `laporan-bulanan-wms-${selectedMonth}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-5">
      <div className="bg-white border border-slate-200 rounded-xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 no-print">
        <div className="flex items-center gap-3">
          <label className="text-xs font-semibold text-slate-700">Periode Laporan (Bulan):</label>
          <input
            type="month"
            value={selectedMonth}
            onChange={(e) => setSelectedMonth(e.target.value)}
            className="px-3 py-2 text-xs border border-slate-300 rounded-lg font-mono"
          />
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-medium border border-slate-200 text-slate-700 hover:bg-slate-50"
          >
            <Printer className="w-3.5 h-3.5" />
            Cetak Laporan
          </button>
          <button
            type="button"
            onClick={exportCsv}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-semibold bg-emerald-700 hover:bg-emerald-800 text-white"
          >
            <Download className="w-3.5 h-3.5" />
            Export CSV Bulanan
          </button>
        </div>
      </div>

      {/* Ringkasan KPI Bulanan */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <div className="text-xs text-slate-500">Barang Masuk ({selectedMonth})</div>
          <div className="text-xl font-bold font-mono tabular-nums text-emerald-800 mt-1">
            {totals.masuk.toLocaleString('id-ID')} zak
          </div>
          <div className="text-xs text-slate-500 font-mono tabular-nums">
            {(totals.masuk * KG_PER_ZAK).toLocaleString('id-ID')} kg
          </div>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <div className="text-xs text-slate-500">Barang Keluar ({selectedMonth})</div>
          <div className="text-xl font-bold font-mono tabular-nums text-amber-700 mt-1">
            {totals.keluar.toLocaleString('id-ID')} zak
          </div>
          <div className="text-xs text-slate-500 font-mono tabular-nums">
            {(totals.keluar * KG_PER_ZAK).toLocaleString('id-ID')} kg
          </div>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <div className="text-xs text-slate-500">Stok Akhir Aktif Saat Ini</div>
          <div className="text-xl font-bold font-mono tabular-nums text-slate-900 mt-1">
            {totals.akhir.toLocaleString('id-ID')} zak
          </div>
          <div className="text-xs text-slate-500 font-mono tabular-nums">
            {(totals.akhir * KG_PER_ZAK).toLocaleString('id-ID')} kg
          </div>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <div className="text-xs text-slate-500">Aktivitas Bongkar Muat ({selectedMonth})</div>
          <div className="text-xl font-bold font-mono tabular-nums text-slate-900 mt-1">
            {queueMonthly.total} armada
          </div>
          <div className="text-xs text-slate-500">
            {queueMonthly.bongkar} Bongkar · {queueMonthly.muat} Muat ({queueMonthly.selesai} selesai)
          </div>
        </div>
      </div>

      {/* Tabel Rekap Stok Bulanan */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-5 py-3.5 border-b border-slate-200 bg-[#0F3D24] text-white">
          <h3 className="text-sm font-semibold">Rekapitulasi Pergerakan Stok Bulanan per SKU ({selectedMonth})</h3>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-emerald-50/70 text-emerald-950 border-b border-slate-200">
              <tr>
                <th className="py-3 px-4 font-semibold">Kode SKU</th>
                <th className="py-3 px-4 font-semibold">Nama Barang</th>
                <th className="py-3 px-4 font-semibold text-right">Masuk (Zak / Kg)</th>
                <th className="py-3 px-4 font-semibold text-right">Keluar (Zak / Kg)</th>
                <th className="py-3 px-4 font-semibold text-right">Stok Aktif (Zak / Kg)</th>
                <th className="py-3 px-4 font-semibold text-right">Bukit / Alokasi / Tokoplas</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {skuMonthlySummary.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-8 text-center text-slate-500">
                    Belum ada data SKU untuk laporan bulan ini.
                  </td>
                </tr>
              ) : (
                skuMonthlySummary.map((r) => (
                  <tr key={r.kodeSku} className="hover:bg-emerald-50/30">
                    <td className="py-2.5 px-4 font-mono font-bold text-emerald-900">{r.kodeSku}</td>
                    <td className="py-2.5 px-4">
                      <div className="font-medium text-slate-900">{r.namaBarang}</div>
                      <div className="text-[11px] text-slate-500">{r.grade}</div>
                    </td>
                    <td className="py-2.5 px-4 text-right font-mono tabular-nums text-emerald-800">
                      <div className="font-semibold">{r.masukZak.toLocaleString('id-ID')} zak</div>
                      <div className="text-[11px] text-slate-500">
                        {(r.masukZak * KG_PER_ZAK).toLocaleString('id-ID')} kg
                      </div>
                    </td>
                    <td className="py-2.5 px-4 text-right font-mono tabular-nums text-amber-800">
                      <div className="font-semibold">{r.keluarZak.toLocaleString('id-ID')} zak</div>
                      <div className="text-[11px] text-slate-500">
                        {(r.keluarZak * KG_PER_ZAK).toLocaleString('id-ID')} kg
                      </div>
                    </td>
                    <td className="py-2.5 px-4 text-right font-mono tabular-nums text-slate-900">
                      <div className="font-bold">{r.stokAkhirZak.toLocaleString('id-ID')} zak</div>
                      <div className="text-[11px] text-slate-500">
                        {(r.stokAkhirZak * KG_PER_ZAK).toLocaleString('id-ID')} kg
                      </div>
                    </td>
                    <td className="py-2.5 px-4 text-right font-mono tabular-nums text-slate-700">
                      {r.bukitZak} / {r.alokasiZak} / {r.tokoplasZak}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Tabel Rekap Inspeksi Fasilitas & Kebersihan */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-5 py-3.5 border-b border-slate-200">
          <h3 className="text-sm font-semibold text-slate-900">
            Rekapitulasi Kepatuhan Inspeksi &amp; Kebersihan ({selectedMonth})
          </h3>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-emerald-50/70 text-emerald-950 border-b border-slate-200">
              <tr>
                <th className="py-3 px-4 font-semibold">Modul Pemeriksaan</th>
                <th className="py-3 px-4 font-semibold text-right">Total Unit/Area</th>
                <th className="py-3 px-4 font-semibold text-right">Pemeriksaan Bulan Ini</th>
                <th className="py-3 px-4 font-semibold text-right">Kondisi Layak</th>
                <th className="py-3 px-4 font-semibold text-right">Perlu Tindakan</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {inspectionSummary.map((row) => (
                <tr key={row.label} className="hover:bg-emerald-50/30">
                  <td className="py-2.5 px-4 font-medium text-slate-900">{row.label}</td>
                  <td className="py-2.5 px-4 text-right font-mono tabular-nums text-slate-700">{row.totalUnit}</td>
                  <td className="py-2.5 px-4 text-right font-mono tabular-nums text-emerald-800 font-semibold">
                    {row.checkedInMonth}
                  </td>
                  <td className="py-2.5 px-4 text-right font-mono tabular-nums text-emerald-700">{row.layak}</td>
                  <td className="py-2.5 px-4 text-right font-mono tabular-nums font-semibold">
                    <span className={row.bermasalah > 0 ? 'text-red-700' : 'text-slate-500'}>
                      {row.bermasalah}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
