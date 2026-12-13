import { KG_PER_ZAK, StockBatch, StockJenis } from '../types/wms';

export interface FifoAllocationItem {
  batchId: string;
  lokasiKode: string;
  lokasiArea: string;
  lot: string;
  tanggalMasuk: string;
  urutanMasuk: number;
  urutanFifo: number;
  jenis: StockJenis;
  sisaTersediaZak: number;
  ambilZak: number;
  ambilKg: number;
  sisaSetelahAmbilZak: number;
  isNonStandardArea: boolean;
}

export interface FifoRecommendInput {
  batches: StockBatch[];
  kodeSku: string;
  requestedZak: number;
  mode: 'fifo' | 'manual';
  preferJenis?: StockJenis | 'Semua';
  includeRestrictedAreas?: boolean;
  manualOverrides?: Record<string, number>;
}

export interface FifoRecommendResult {
  kodeSku: string;
  mode: 'fifo' | 'manual';
  requestedZak: number;
  requestedKg: number;
  totalAvailableZak: number;
  totalAllocatedZak: number;
  totalAllocatedKg: number;
  shortfallZak: number;
  isFulfilled: boolean;
  isFifoCompliant: boolean;
  fifoAuditMessage: string;
  allocations: FifoAllocationItem[];
  skippedOlderBatches: Array<{
    batchId: string;
    lokasiKode: string;
    tanggalMasuk: string;
    sisaZak: number;
  }>;
}

const RESTRICTED_AREAS = new Set(['Perbaikan', 'Karantina']);

/**
 * Mengurutkan batch stok berdasarkan urutan FIFO ketat:
 * 1. tanggalMasuk paling lama (ascending YYYY-MM-DD)
 * 2. urutanMasuk paling awal (ascending epoch/sequence)
 * 3. lokasiKode alfabetis (ascending)
 */
export function sortBatchesFifo(batches: StockBatch[]): StockBatch[] {
  return [...batches].sort((a, b) => {
    const dateCompare = a.tanggalMasuk.localeCompare(b.tanggalMasuk);
    if (dateCompare !== 0) return dateCompare;
    if (a.urutanMasuk !== b.urutanMasuk) return a.urutanMasuk - b.urutanMasuk;
    return a.lokasiKode.localeCompare(b.lokasiKode, undefined, { numeric: true });
  });
}

/**
 * Mesin rekomendasi pengambilan barang FIFO:
 * Memecah kebutuhan jumlah zak dari satu DO ke beberapa lokasi penyimpanan
 * berdasarkan tanggal masuk tertua (First-In, First-Out).
 */
export function allocateFifoStock(input: FifoRecommendInput): FifoRecommendResult {
  const {
    batches,
    kodeSku,
    requestedZak,
    mode,
    preferJenis = 'Semua',
    includeRestrictedAreas = false,
    manualOverrides = {},
  } = input;

  const safeRequested = Math.max(0, Math.floor(Number(requestedZak) || 0));

  // Filter batch aktif untuk SKU terkait
  const activeBatches = batches.filter((b) => {
    if (b.kodeSku !== kodeSku) return false;
    if (b.sisaZak <= 0 || b.status === 'Habis') return false;
    if (!includeRestrictedAreas && RESTRICTED_AREAS.has(b.lokasiArea)) return false;
    if (preferJenis !== 'Semua' && b.jenis !== preferJenis) return false;
    return true;
  });

  const sorted = sortBatchesFifo(activeBatches);
  const totalAvailableZak = sorted.reduce((sum, b) => sum + b.sisaZak, 0);

  let remainingNeeded = safeRequested;
  const allocations: FifoAllocationItem[] = [];

  if (mode === 'fifo') {
    sorted.forEach((batch, idx) => {
      let take = 0;
      if (remainingNeeded > 0) {
        take = Math.min(batch.sisaZak, remainingNeeded);
        remainingNeeded -= take;
      }
      allocations.push({
        batchId: batch.id,
        lokasiKode: batch.lokasiKode,
        lokasiArea: batch.lokasiArea,
        lot: batch.lot,
        tanggalMasuk: batch.tanggalMasuk,
        urutanMasuk: batch.urutanMasuk,
        urutanFifo: idx + 1,
        jenis: batch.jenis,
        sisaTersediaZak: batch.sisaZak,
        ambilZak: take,
        ambilKg: take * KG_PER_ZAK,
        sisaSetelahAmbilZak: batch.sisaZak - take,
        isNonStandardArea: RESTRICTED_AREAS.has(batch.lokasiArea),
      });
    });
  } else {
    // Mode Request Lokasi (manual), tetap tampil dalam urutan FIFO agar operator melihat batch tertua
    sorted.forEach((batch, idx) => {
      const rawManual = Math.floor(Number(manualOverrides[batch.id]) || 0);
      const take = Math.max(0, Math.min(batch.sisaZak, rawManual));
      allocations.push({
        batchId: batch.id,
        lokasiKode: batch.lokasiKode,
        lokasiArea: batch.lokasiArea,
        lot: batch.lot,
        tanggalMasuk: batch.tanggalMasuk,
        urutanMasuk: batch.urutanMasuk,
        urutanFifo: idx + 1,
        jenis: batch.jenis,
        sisaTersediaZak: batch.sisaZak,
        ambilZak: take,
        ambilKg: take * KG_PER_ZAK,
        sisaSetelahAmbilZak: batch.sisaZak - take,
        isNonStandardArea: RESTRICTED_AREAS.has(batch.lokasiArea),
      });
    });
  }

  const totalAllocatedZak = allocations.reduce((sum, a) => sum + a.ambilZak, 0);
  const totalAllocatedKg = totalAllocatedZak * KG_PER_ZAK;
  const shortfallZak = Math.max(0, safeRequested - totalAllocatedZak);
  const isFulfilled = totalAllocatedZak === safeRequested && safeRequested > 0;

  // Audit kepatuhan FIFO: cek apakah ada batch lebih lama yang masih tersisa sementara batch lebih baru sudah diambil
  const pickedAllocations = allocations.filter((a) => a.ambilZak > 0);
  const skippedOlderBatches: FifoRecommendResult['skippedOlderBatches'] = [];

  if (pickedAllocations.length > 0) {
    const latestPickedIndex = Math.max(...pickedAllocations.map((p) => p.urutanFifo));
    for (const item of allocations) {
      if (item.urutanFifo < latestPickedIndex && item.sisaSetelahAmbilZak > 0) {
        skippedOlderBatches.push({
          batchId: item.batchId,
          lokasiKode: item.lokasiKode,
          tanggalMasuk: item.tanggalMasuk,
          sisaZak: item.sisaSetelahAmbilZak,
        });
      }
    }
  }

  const isFifoCompliant = skippedOlderBatches.length === 0;
  let fifoAuditMessage = '';
  if (totalAvailableZak === 0) {
    fifoAuditMessage = `Stok tersedia untuk SKU ${kodeSku} kosong (0 zak).`;
  } else if (mode === 'fifo') {
    fifoAuditMessage = isFulfilled
      ? `Rekomendasi FIFO membagi ${totalAllocatedZak.toLocaleString('id-ID')} zak ke ${pickedAllocations.length} lokasi berdasarkan tanggal masuk tertua.`
      : `Stok hanya mencukupi ${totalAllocatedZak.toLocaleString('id-ID')} zak dari ${safeRequested.toLocaleString('id-ID')} zak yang diminta (kurang ${shortfallZak.toLocaleString('id-ID')} zak).`;
  } else if (!isFifoCompliant) {
    const skippedLabels = skippedOlderBatches.map((s) => `${s.lokasiKode} (${s.tanggalMasuk})`).join(', ');
    fifoAuditMessage = `Peringatan FIFO: Anda melewati stok lebih lama di ${skippedLabels}. Pastikan ini sesuai instruksi Request Lokasi.`;
  } else if (totalAllocatedZak !== safeRequested) {
    fifoAuditMessage = `Total pengambilan manual saat ini ${totalAllocatedZak.toLocaleString('id-ID')} zak (target DO: ${safeRequested.toLocaleString('id-ID')} zak).`;
  } else {
    fifoAuditMessage = `Pengambilan manual tetap mematuhi urutan FIFO tertua untuk ${totalAllocatedZak.toLocaleString('id-ID')} zak.`;
  }

  return {
    kodeSku,
    mode,
    requestedZak: safeRequested,
    requestedKg: safeRequested * KG_PER_ZAK,
    totalAvailableZak,
    totalAllocatedZak,
    totalAllocatedKg,
    shortfallZak,
    isFulfilled,
    isFifoCompliant,
    fifoAuditMessage,
    allocations,
    skippedOlderBatches,
  };
}
