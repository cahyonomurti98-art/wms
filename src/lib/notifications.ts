import { WmsDataset } from '../services/wmsService';

export type NotificationSeverity = 'kritis' | 'peringatan' | 'info';

export interface WmsNotification {
  id: string;
  severity: NotificationSeverity;
  kategori: 'FIFO Stok' | 'Kapasitas Gudang' | 'Bongkar Muat' | 'Inspeksi Fasilitas';
  judul: string;
  pesan: string;
  targetMenu: string;
}

export function generateWmsNotifications(data: WmsDataset): WmsNotification[] {
  const alerts: WmsNotification[] = [];
  const today = new Date();
  const todayStr = today.toISOString().slice(0, 10);
  const currentMonth = todayStr.slice(0, 7);

  // 1. Peringatan Umur Stok FIFO (> 30 hari di gudang)
  const agingBatches = data.stockBatches.filter((b) => {
    if (b.sisaZak <= 0 || b.status === 'Habis') return false;
    const entry = new Date(b.tanggalMasuk);
    const diffDays = Math.floor((today.getTime() - entry.getTime()) / (1000 * 60 * 60 * 24));
    return diffDays >= 25;
  });

  if (agingBatches.length > 0) {
    const oldest = [...agingBatches].sort((a, b) => a.tanggalMasuk.localeCompare(b.tanggalMasuk))[0];
    alerts.push({
      id: 'fifo-aging',
      severity: 'peringatan',
      kategori: 'FIFO Stok',
      judul: `${agingBatches.length} Batch Stok Menua (>= 25 Hari)`,
      pesan: `Prioritaskan pengeluaran batch tertua ${oldest.kodeSku} di lokasi ${oldest.lokasiKode} (masuk ${oldest.tanggalMasuk}, sisa ${oldest.sisaZak} zak).`,
      targetMenu: 'stok-fifo',
    });
  }

  // 2. Peringatan Kapasitas Lokasi Hampir Penuh (>= 85%)
  const occupiedMap = new Map<string, number>();
  for (const b of data.stockBatches) {
    if (b.sisaZak > 0 && b.status === 'Tersedia') {
      occupiedMap.set(b.lokasiKode, (occupiedMap.get(b.lokasiKode) ?? 0) + b.sisaZak);
    }
  }
  const nearFullLocs = data.locations.filter((loc) => {
    const used = occupiedMap.get(loc.kodeArea) ?? 0;
    return loc.kapasitasMaksimalZak > 0 && used / loc.kapasitasMaksimalZak >= 0.85;
  });

  if (nearFullLocs.length > 0) {
    alerts.push({
      id: 'capacity-high',
      severity: 'peringatan',
      kategori: 'Kapasitas Gudang',
      judul: `${nearFullLocs.length} Lokasi Kapasitas >= 85%`,
      pesan: `Lokasi ${nearFullLocs.slice(0, 4).map((l) => l.kodeArea).join(', ')} mendekati kapasitas maksimal.`,
      targetMenu: 'master-lokasi',
    });
  }

  // 3. Antrian Bongkar Muat & Jadwal Menunggu Proses
  const activeQueues = data.dockQueues.filter((q) => q.status !== 'Selesai');
  if (activeQueues.length > 0) {
    const waitingGate = activeQueues.filter((q) => !q.jamMasuk || !q.petugasSatpam);
    alerts.push({
      id: 'dock-queue-pending',
      severity: 'info',
      kategori: 'Bongkar Muat',
      judul: `${activeQueues.length} Antrian Bongkar Muat Aktif`,
      pesan:
        waitingGate.length > 0
          ? `${waitingGate.length} kendaraan belum tercatat jam masuk/satpam di pos keamanan.`
          : 'Semua kendaraan dalam antrian sudah tercatat petugas satpam, siap diproses checker.',
      targetMenu: 'antrian-bongkar-muat',
    });
  }

  // 4. Inspeksi Fasilitas (APAR Kadaluarsa / Kondisi Bermasalah / Belum Dicek Bulan Ini)
  const problematicAssets = data.inspectionAssets.filter(
    (a) => a.statusKondisi === 'Tidak Layak' || a.statusKondisi === 'Perlu Perbaikan',
  );
  if (problematicAssets.length > 0) {
    alerts.push({
      id: 'asset-issue',
      severity: 'kritis',
      kategori: 'Inspeksi Fasilitas',
      judul: `${problematicAssets.length} Unit Fasilitas Memerlukan Tindakan`,
      pesan: `${problematicAssets.slice(0, 3).map((a) => `${a.kodeUnit} (${a.statusKondisi})`).join(', ')} segera butuh tindak lanjut.`,
      targetMenu:
        problematicAssets[0].kategori === 'APAR'
          ? 'cek-apar'
          : problematicAssets[0].kategori === 'FORKLIFT'
            ? 'cek-forklift'
            : problematicAssets[0].kategori === 'GENSET'
              ? 'cek-genset'
              : problematicAssets[0].kategori === 'BANGUNAN'
                ? 'cek-bangunan'
                : 'cek-kebersihan',
    });
  }

  const expiringApar = data.inspectionAssets.filter((a) => {
    if (a.kategori !== 'APAR' || !a.tanggalKadaluarsa) return false;
    const exp = new Date(a.tanggalKadaluarsa);
    const diffDays = Math.floor((exp.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));
    return diffDays <= 45;
  });
  if (expiringApar.length > 0) {
    alerts.push({
      id: 'apar-expiring',
      severity: 'kritis',
      kategori: 'Inspeksi Fasilitas',
      judul: `${expiringApar.length} Unit APAR Mendekati / Lewat Kadaluarsa`,
      pesan: `Segera isi ulang unit ${expiringApar.slice(0, 3).map((a) => a.kodeUnit).join(', ')}.`,
      targetMenu: 'cek-apar',
    });
  }

  const uncheckedThisMonth = data.inspectionAssets.filter(
    (a) => !a.tanggalCekTerakhir || !a.tanggalCekTerakhir.startsWith(currentMonth),
  );
  if (uncheckedThisMonth.length > 0) {
    alerts.push({
      id: 'inspection-monthly-due',
      severity: 'info',
      kategori: 'Inspeksi Fasilitas',
      judul: `${uncheckedThisMonth.length} Unit/Area Belum Dicek Bulan Ini`,
      pesan: `Lengkapi pemeriksaan rutin bulan ${currentMonth} untuk APAR, Forklift, Genset, Bangunan & Kebersihan.`,
      targetMenu: 'cek-apar',
    });
  }

  return alerts;
}
