import 'dotenv/config';
import express from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { allocateFifoStock, FifoAllocationItem } from './src/lib/fifoEngine.ts';
import {
  DEFAULT_INSPECTION_ASSETS_TEMPLATE,
  DEFAULT_LOCATIONS_TEMPLATE,
  DEFAULT_SKUS_TEMPLATE,
  DockQueue,
  InboundLog,
  InspectionAsset,
  InspectionCategory,
  InspectionLog,
  InspectionResultStatus,
  KG_PER_ZAK,
  LoadSchedule,
  MasterLocation,
  MasterSku,
  OutboundLog,
  StockBatch,
  StockJenis,
  UnloadSchedule,
  WorkspaceDoc,
} from './src/types/wms.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const DB_DIR = path.resolve(__dirname, 'data');
const DB_FILE = path.join(DB_DIR, 'wms-db.json');

export interface WmsStore {
  workspace: WorkspaceDoc;
  skus: MasterSku[];
  locations: MasterLocation[];
  stockBatches: StockBatch[];
  unloadSchedules: UnloadSchedule[];
  loadSchedules: LoadSchedule[];
  dockQueues: DockQueue[];
  inboundLogs: InboundLog[];
  outboundLogs: OutboundLog[];
  inspectionAssets: InspectionAsset[];
  inspectionLogs: InspectionLog[];
}

function makeId(prefix: string): string {
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
}

function createInitialStore(): WmsStore {
  const ownerId = 'default';
  const today = new Date().toISOString().slice(0, 10);

  const locations: MasterLocation[] = DEFAULT_LOCATIONS_TEMPLATE.map((loc, idx) => ({
    id: `loc_${idx + 1}`,
    ownerId,
    kodeArea: loc.kodeArea,
    area: loc.area,
    kapasitasMaksimalZak: loc.kapasitasMaksimalZak,
  }));

  const skus: MasterSku[] = DEFAULT_SKUS_TEMPLATE.map((sku, idx) => ({
    id: `sku_${idx + 1}`,
    ownerId,
    ...sku,
  }));

  const inspectionAssets: InspectionAsset[] = DEFAULT_INSPECTION_ASSETS_TEMPLATE.map((asset, idx) => ({
    id: `asset_${idx + 1}`,
    ownerId,
    kategori: asset.kategori,
    kodeUnit: asset.kodeUnit,
    namaUnit: asset.namaUnit,
    lokasi: asset.lokasi,
    spesifikasi: asset.spesifikasi,
    tanggalKadaluarsa: asset.tanggalKadaluarsa,
    statusKondisi: 'Belum Dicek',
    tanggalCekTerakhir: '',
    petugasTerakhir: '',
    catatanTerakhir: '',
  }));

  const stockBatches: StockBatch[] = [
    {
      id: 'batch_1',
      ownerId,
      tanggalMasuk: '2026-11-20',
      urutanMasuk: 1,
      kodeSku: 'SKU-PP-HI10',
      namaBarang: 'Polipropilena Homopolimer HI10',
      grade: 'Prime A',
      jumlahZakAwal: 200,
      sisaZak: 200,
      sisaKg: 200 * KG_PER_ZAK,
      lot: 'LOT-261120-A',
      asalPemasok: 'PT Chandra Asri',
      noPoSuratJalan: 'SJ-2026-1101',
      lokasiKode: 'A01',
      lokasiArea: 'Gudang A',
      checker: 'Budi Santoso',
      timbanganKg: 200 * KG_PER_ZAK,
      jenis: 'Bukit',
      catatan: 'Stok awal FIFO',
      status: 'Tersedia',
    },
    {
      id: 'batch_2',
      ownerId,
      tanggalMasuk: '2026-11-25',
      urutanMasuk: 2,
      kodeSku: 'SKU-PP-HI10',
      namaBarang: 'Polipropilena Homopolimer HI10',
      grade: 'Prime A',
      jumlahZakAwal: 50,
      sisaZak: 50,
      sisaKg: 50 * KG_PER_ZAK,
      lot: 'LOT-261125-B',
      asalPemasok: 'PT Chandra Asri',
      noPoSuratJalan: 'SJ-2026-1114',
      lokasiKode: 'A03',
      lokasiArea: 'Gudang A',
      checker: 'Budi Santoso',
      timbanganKg: 50 * KG_PER_ZAK,
      jenis: 'Alokasi',
      catatan: 'Stok awal FIFO',
      status: 'Tersedia',
    },
    {
      id: 'batch_3',
      ownerId,
      tanggalMasuk: '2026-12-01',
      urutanMasuk: 3,
      kodeSku: 'SKU-PP-HI10',
      namaBarang: 'Polipropilena Homopolimer HI10',
      grade: 'Prime A',
      jumlahZakAwal: 120,
      sisaZak: 120,
      sisaKg: 120 * KG_PER_ZAK,
      lot: 'LOT-261201-C',
      asalPemasok: 'PT Chandra Asri',
      noPoSuratJalan: 'SJ-2026-1202',
      lokasiKode: 'A06',
      lokasiArea: 'Gudang A',
      checker: 'Budi Santoso',
      timbanganKg: 120 * KG_PER_ZAK,
      jenis: 'Bukit',
      catatan: 'Stok awal FIFO',
      status: 'Tersedia',
    },
    {
      id: 'batch_4',
      ownerId,
      tanggalMasuk: '2026-12-04',
      urutanMasuk: 4,
      kodeSku: 'SKU-PE-HD52',
      namaBarang: 'HDPE Injection Molding HD52',
      grade: 'Prime A',
      jumlahZakAwal: 160,
      sisaZak: 160,
      sisaKg: 160 * KG_PER_ZAK,
      lot: 'LOT-261204-D',
      asalPemasok: 'PT Lotte Chemical',
      noPoSuratJalan: 'SJ-2026-1208',
      lokasiKode: 'B01',
      lokasiArea: 'Gudang B',
      checker: 'Budi Santoso',
      timbanganKg: 160 * KG_PER_ZAK,
      jenis: 'Tokoplas',
      catatan: 'Stok awal FIFO',
      status: 'Tersedia',
    },
    {
      id: 'batch_5',
      ownerId,
      tanggalMasuk: '2026-12-06',
      urutanMasuk: 5,
      kodeSku: 'SKU-LLDPE-18',
      namaBarang: 'LLDPE Film Grade 18',
      grade: 'Standard',
      jumlahZakAwal: 300,
      sisaZak: 300,
      sisaKg: 300 * KG_PER_ZAK,
      lot: 'LOT-261206-E',
      asalPemasok: 'PT Bukit Makmur',
      noPoSuratJalan: 'SJ-2026-1215',
      lokasiKode: 'G01',
      lokasiArea: 'Gudang G',
      checker: 'Andi Wijaya',
      timbanganKg: 300 * KG_PER_ZAK,
      jenis: 'Bukit',
      catatan: 'Kapasitas penuh (300/300 zak)',
      status: 'Tersedia',
    },
  ];

  const loadId = 'load_1';
  const queueId = 'queue_1';

  const dockQueues: DockQueue[] = [
    {
      id: queueId,
      ownerId,
      tipe: 'Muat',
      referensiId: loadId,
      noDokumen: 'DO-2026-0891',
      tanggal: today,
      kodeSku: 'SKU-PP-HI10',
      namaBarang: 'Polipropilena Homopolimer HI10',
      pihakTerkait: 'PT Sinar Plastik Jaya',
      jumlahZak: 300,
      jumlahKg: 300 * KG_PER_ZAK,
      jenis: 'Bukit',
      transporter: 'PT Samudera Logistik',
      noMobil: '',
      namaSopir: '',
      jamMasuk: '',
      jamKeluar: '',
      petugasSatpam: '',
      status: 'Menunggu',
    },
  ];

  const loadSchedules: LoadSchedule[] = [
    {
      id: loadId,
      ownerId,
      tanggal: today,
      noDo: 'DO-2026-0891',
      kodeSku: 'SKU-PP-HI10',
      namaBarang: 'Polipropilena Homopolimer HI10',
      namaCustomer: 'PT Sinar Plastik Jaya',
      jumlahZak: 300,
      jumlahKg: 300 * KG_PER_ZAK,
      jenis: 'Bukit',
      transporter: 'PT Samudera Logistik',
      noMobil: '',
      namaSopir: '',
      catatan: 'Pengiriman reguler 300 zak (uji pemecahan lokasi FIFO)',
      status: 'Dalam Antrian',
      queueId,
    },
  ];

  return {
    workspace: {
      id: 'default',
      ownerId,
      name: 'Gudang Utama FIFO',
      seeded: true,
    },
    skus,
    locations,
    stockBatches,
    unloadSchedules: [],
    loadSchedules,
    dockQueues,
    inboundLogs: [],
    outboundLogs: [],
    inspectionAssets,
    inspectionLogs: [],
  };
}

function readStore(): WmsStore {
  if (!fs.existsSync(DB_DIR)) {
    fs.mkdirSync(DB_DIR, { recursive: true });
  }
  if (!fs.existsSync(DB_FILE)) {
    const initial = createInitialStore();
    fs.writeFileSync(DB_FILE, JSON.stringify(initial, null, 2), 'utf-8');
    return initial;
  }
  try {
    const raw = fs.readFileSync(DB_FILE, 'utf-8');
    return JSON.parse(raw) as WmsStore;
  } catch {
    const initial = createInitialStore();
    fs.writeFileSync(DB_FILE, JSON.stringify(initial, null, 2), 'utf-8');
    return initial;
  }
}

function writeStore(store: WmsStore): void {
  if (!fs.existsSync(DB_DIR)) {
    fs.mkdirSync(DB_DIR, { recursive: true });
  }
  const tmpFile = `${DB_FILE}.tmp`;
  fs.writeFileSync(tmpFile, JSON.stringify(store, null, 2), 'utf-8');
  fs.renameSync(tmpFile, DB_FILE);
}

function sortStore(store: WmsStore): WmsStore {
  return {
    ...store,
    skus: [...store.skus].sort((a, b) => a.kodeSku.localeCompare(b.kodeSku)),
    locations: [...store.locations].sort((a, b) =>
      a.kodeArea.localeCompare(b.kodeArea, undefined, { numeric: true }),
    ),
    unloadSchedules: [...store.unloadSchedules].sort((a, b) => b.tanggal.localeCompare(a.tanggal)),
    loadSchedules: [...store.loadSchedules].sort((a, b) => b.tanggal.localeCompare(a.tanggal)),
    dockQueues: [...store.dockQueues].sort((a, b) => b.tanggal.localeCompare(a.tanggal)),
    inboundLogs: [...store.inboundLogs].sort((a, b) => b.tanggalMasuk.localeCompare(a.tanggalMasuk)),
    outboundLogs: [...store.outboundLogs].sort((a, b) => b.tanggalKeluar.localeCompare(a.tanggalKeluar)),
    inspectionAssets: [...store.inspectionAssets].sort((a, b) =>
      a.kodeUnit.localeCompare(b.kodeUnit, undefined, { numeric: true }),
    ),
    inspectionLogs: [...store.inspectionLogs].sort((a, b) => b.tanggalCek.localeCompare(a.tanggalCek)),
  };
}

async function createServer() {
  const app = express();
  const port = Number(process.env.PORT) || 3000;

  app.use(express.json({ limit: '2mb' }));

  // Endpoint mengambil seluruh data WMS (tanpa login)
  app.get('/api/wms/state', (_req, res) => {
    const store = sortStore(readStore());
    res.json(store);
  });

  // Endpoint backend kalkulasi rekomendasi pengambilan barang otomatis metode FIFO
  app.post('/api/fifo/recommend', (req, res) => {
    try {
      const body = req.body as {
        batches?: StockBatch[];
        kodeSku?: string;
        requestedZak?: number;
        mode?: 'fifo' | 'manual';
        preferJenis?: StockJenis | 'Semua';
        includeRestrictedAreas?: boolean;
        manualOverrides?: Record<string, number>;
      };

      const store = readStore();
      const sourceBatches = Array.isArray(body.batches) && body.batches.length > 0 ? body.batches : store.stockBatches;

      if (typeof body.kodeSku !== 'string' || !body.kodeSku.trim()) {
        res.status(400).json({ error: 'Parameter kodeSku wajib diisi.' });
        return;
      }

      const requestedZak = Number(body.requestedZak);
      if (!Number.isFinite(requestedZak) || requestedZak <= 0) {
        res.status(400).json({ error: 'Jumlah zak yang diminta harus lebih besar dari 0.' });
        return;
      }

      const result = allocateFifoStock({
        batches: sourceBatches,
        kodeSku: body.kodeSku.trim(),
        requestedZak,
        mode: body.mode === 'manual' ? 'manual' : 'fifo',
        preferJenis: body.preferJenis ?? 'Semua',
        includeRestrictedAreas: Boolean(body.includeRestrictedAreas),
        manualOverrides: body.manualOverrides ?? {},
      });

      res.json(result);
    } catch (err) {
      console.error('FIFO recommendation error:', err);
      res.status(500).json({ error: 'Gagal menghitung rekomendasi FIFO.' });
    }
  });

  // Master SKU CRUD
  app.post('/api/wms/skus', (req, res) => {
    const store = readStore();
    const { id, kodeSku, namaBarang, grade, asalPemasok } = req.body as Partial<MasterSku>;
    if (!kodeSku || !namaBarang || !grade || !asalPemasok) {
      res.status(400).json({ error: 'Data SKU tidak lengkap.' });
      return;
    }
    if (id) {
      store.skus = store.skus.map((s) =>
        s.id === id ? { ...s, kodeSku, namaBarang, grade, asalPemasok } : s,
      );
    } else {
      store.skus.push({
        id: makeId('sku'),
        ownerId: 'default',
        kodeSku,
        namaBarang,
        grade,
        asalPemasok,
      });
    }
    writeStore(store);
    res.json({ ok: true });
  });

  app.delete('/api/wms/skus/:id', (req, res) => {
    const store = readStore();
    store.skus = store.skus.filter((s) => s.id !== req.params.id);
    writeStore(store);
    res.json({ ok: true });
  });

  // Master Lokasi CRUD
  app.post('/api/wms/locations', (req, res) => {
    const store = readStore();
    const { id, kodeArea, area, kapasitasMaksimalZak } = req.body as Partial<MasterLocation>;
    if (!kodeArea || !area || !kapasitasMaksimalZak || kapasitasMaksimalZak <= 0) {
      res.status(400).json({ error: 'Data Lokasi tidak valid.' });
      return;
    }
    if (id) {
      store.locations = store.locations.map((l) =>
        l.id === id ? { ...l, kodeArea, area, kapasitasMaksimalZak: Number(kapasitasMaksimalZak) } : l,
      );
    } else {
      store.locations.push({
        id: makeId('loc'),
        ownerId: 'default',
        kodeArea,
        area,
        kapasitasMaksimalZak: Number(kapasitasMaksimalZak),
      });
    }
    writeStore(store);
    res.json({ ok: true });
  });

  app.delete('/api/wms/locations/:id', (req, res) => {
    const store = readStore();
    store.locations = store.locations.filter((l) => l.id !== req.params.id);
    writeStore(store);
    res.json({ ok: true });
  });

  // Jadwal Bongkar -> Otomatis Masuk Antrian Bongkar Muat
  app.post('/api/wms/unload-schedules', (req, res) => {
    const store = readStore();
    const p = req.body as {
      tanggal: string;
      kodeSku: string;
      namaBarang: string;
      grade: string;
      asalPemasok: string;
      jumlahZak: number;
      noPoSuratJalan: string;
      jenis: StockJenis;
      transporter: string;
      noMobil: string;
      namaSopir: string;
      catatan: string;
    };

    const zak = Math.max(1, Math.floor(Number(p.jumlahZak) || 0));
    const kg = zak * KG_PER_ZAK;
    const scheduleId = makeId('unload');
    const queueId = makeId('queue');

    store.dockQueues.push({
      id: queueId,
      ownerId: 'default',
      tipe: 'Bongkar',
      referensiId: scheduleId,
      noDokumen: p.noPoSuratJalan,
      tanggal: p.tanggal,
      kodeSku: p.kodeSku,
      namaBarang: p.namaBarang,
      pihakTerkait: p.asalPemasok,
      jumlahZak: zak,
      jumlahKg: kg,
      jenis: p.jenis,
      transporter: p.transporter || '',
      noMobil: p.noMobil || '',
      namaSopir: p.namaSopir || '',
      jamMasuk: '',
      jamKeluar: '',
      petugasSatpam: '',
      status: 'Menunggu',
    });

    store.unloadSchedules.push({
      id: scheduleId,
      ownerId: 'default',
      tanggal: p.tanggal,
      kodeSku: p.kodeSku,
      namaBarang: p.namaBarang,
      grade: p.grade,
      asalPemasok: p.asalPemasok,
      jumlahZak: zak,
      jumlahKg: kg,
      noPoSuratJalan: p.noPoSuratJalan,
      jenis: p.jenis,
      transporter: p.transporter || '',
      noMobil: p.noMobil || '',
      namaSopir: p.namaSopir || '',
      catatan: p.catatan || '',
      status: 'Dalam Antrian',
      queueId,
    });

    writeStore(store);
    res.json({ ok: true });
  });

  app.delete('/api/wms/unload-schedules/:id', (req, res) => {
    const store = readStore();
    const target = store.unloadSchedules.find((u) => u.id === req.params.id);
    store.unloadSchedules = store.unloadSchedules.filter((u) => u.id !== req.params.id);
    if (target?.queueId) {
      store.dockQueues = store.dockQueues.filter((q) => q.id !== target.queueId);
    }
    writeStore(store);
    res.json({ ok: true });
  });

  app.post('/api/wms/unload-schedules/:id/process', (req, res) => {
    const store = readStore();
    const schedule = store.unloadSchedules.find((u) => u.id === req.params.id);
    if (!schedule) {
      res.status(404).json({ error: 'Jadwal bongkar tidak ditemukan.' });
      return;
    }
    const form = req.body as {
      tanggalMasuk: string;
      jumlahZak: number;
      lot: string;
      lokasiKode: string;
      lokasiArea: string;
      checker: string;
      timbangan: number;
      jenis: StockJenis;
      catatan: string;
    };

    const zak = Math.max(1, Math.floor(Number(form.jumlahZak) || schedule.jumlahZak));
    const kg = zak * KG_PER_ZAK;
    const batchId = makeId('batch');

    store.stockBatches.push({
      id: batchId,
      ownerId: 'default',
      tanggalMasuk: form.tanggalMasuk,
      urutanMasuk: Date.now(),
      kodeSku: schedule.kodeSku,
      namaBarang: schedule.namaBarang,
      grade: schedule.grade,
      jumlahZakAwal: zak,
      sisaZak: zak,
      sisaKg: kg,
      lot: form.lot,
      asalPemasok: schedule.asalPemasok,
      noPoSuratJalan: schedule.noPoSuratJalan,
      lokasiKode: form.lokasiKode,
      lokasiArea: form.lokasiArea,
      checker: form.checker,
      timbanganKg: Number(form.timbangan) || kg,
      jenis: form.jenis,
      catatan: form.catatan || '',
      status: 'Tersedia',
    });

    store.inboundLogs.push({
      id: makeId('in'),
      ownerId: 'default',
      tanggalMasuk: form.tanggalMasuk,
      kodeSku: schedule.kodeSku,
      namaBarang: schedule.namaBarang,
      grade: schedule.grade,
      jumlahZak: zak,
      jumlahKg: kg,
      lot: form.lot,
      asalPemasok: schedule.asalPemasok,
      noPoSuratJalan: schedule.noPoSuratJalan,
      lokasi: form.lokasiKode,
      checker: form.checker,
      timbangan: Number(form.timbangan) || kg,
      jenis: form.jenis,
      catatan: form.catatan || '',
      unloadScheduleId: schedule.id,
      batchId,
    });

    schedule.status = 'Selesai';
    if (schedule.queueId) {
      store.dockQueues = store.dockQueues.map((q) =>
        q.id === schedule.queueId ? { ...q, status: 'Selesai' } : q,
      );
    }

    writeStore(store);
    res.json({ ok: true });
  });

  // Jadwal Muatan -> Otomatis Masuk Antrian Bongkar Muat -> Proses FIFO ke Barang Keluar
  app.post('/api/wms/load-schedules', (req, res) => {
    const store = readStore();
    const p = req.body as {
      tanggal: string;
      noDo: string;
      kodeSku: string;
      namaBarang: string;
      namaCustomer: string;
      jumlahZak: number;
      jenis: StockJenis;
      transporter: string;
      noMobil: string;
      namaSopir: string;
      catatan: string;
    };

    const zak = Math.max(1, Math.floor(Number(p.jumlahZak) || 0));
    const kg = zak * KG_PER_ZAK;
    const scheduleId = makeId('load');
    const queueId = makeId('queue');

    store.dockQueues.push({
      id: queueId,
      ownerId: 'default',
      tipe: 'Muat',
      referensiId: scheduleId,
      noDokumen: p.noDo,
      tanggal: p.tanggal,
      kodeSku: p.kodeSku,
      namaBarang: p.namaBarang,
      pihakTerkait: p.namaCustomer,
      jumlahZak: zak,
      jumlahKg: kg,
      jenis: p.jenis,
      transporter: p.transporter,
      noMobil: p.noMobil || '',
      namaSopir: p.namaSopir || '',
      jamMasuk: '',
      jamKeluar: '',
      petugasSatpam: '',
      status: 'Menunggu',
    });

    store.loadSchedules.push({
      id: scheduleId,
      ownerId: 'default',
      tanggal: p.tanggal,
      noDo: p.noDo,
      kodeSku: p.kodeSku,
      namaBarang: p.namaBarang,
      namaCustomer: p.namaCustomer,
      jumlahZak: zak,
      jumlahKg: kg,
      jenis: p.jenis,
      transporter: p.transporter,
      noMobil: p.noMobil || '',
      namaSopir: p.namaSopir || '',
      catatan: p.catatan || '',
      status: 'Dalam Antrian',
      queueId,
    });

    writeStore(store);
    res.json({ ok: true });
  });

  app.delete('/api/wms/load-schedules/:id', (req, res) => {
    const store = readStore();
    const target = store.loadSchedules.find((l) => l.id === req.params.id);
    store.loadSchedules = store.loadSchedules.filter((l) => l.id !== req.params.id);
    if (target?.queueId) {
      store.dockQueues = store.dockQueues.filter((q) => q.id !== target.queueId);
    }
    writeStore(store);
    res.json({ ok: true });
  });

  app.post('/api/wms/load-schedules/:id/process', (req, res) => {
    const store = readStore();
    const schedule = store.loadSchedules.find((l) => l.id === req.params.id);
    if (!schedule) {
      res.status(404).json({ error: 'Jadwal muatan tidak ditemukan.' });
      return;
    }
    if (schedule.status === 'Selesai') {
      res.status(400).json({ error: 'Jadwal muatan ini sudah diproses sebelumnya.' });
      return;
    }

    const { allocations, tanggalKeluar, checker, metodePengambilan } = req.body as {
      allocations: FifoAllocationItem[];
      tanggalKeluar: string;
      checker: string;
      metodePengambilan: 'FIFO Otomatis' | 'Request Lokasi';
    };

    const selected = (allocations || []).filter((a) => a.ambilZak > 0);
    if (selected.length === 0) {
      res.status(400).json({ error: 'Pilih minimal 1 lokasi pengambilan dengan jumlah zak > 0.' });
      return;
    }

    // Validasi ketersediaan stok sebelum pengurangan atomik
    for (const item of selected) {
      const batch = store.stockBatches.find((b) => b.id === item.batchId);
      if (!batch || batch.sisaZak < item.ambilZak) {
        res.status(400).json({
          error: `Stok di ${item.lokasiKode} (${item.lot}) tidak mencukupi.`,
        });
        return;
      }
    }

    for (const item of selected) {
      const batch = store.stockBatches.find((b) => b.id === item.batchId)!;
      batch.sisaZak -= item.ambilZak;
      batch.sisaKg = batch.sisaZak * KG_PER_ZAK;
      batch.status = batch.sisaZak === 0 ? 'Habis' : 'Tersedia';

      store.outboundLogs.push({
        id: makeId('out'),
        ownerId: 'default',
        tanggalKeluar,
        noDo: schedule.noDo,
        kodeSku: schedule.kodeSku,
        namaBarang: schedule.namaBarang,
        jumlahZak: item.ambilZak,
        jumlahKg: item.ambilZak * KG_PER_ZAK,
        namaCustomer: schedule.namaCustomer,
        lokasi: item.lokasiKode,
        lot: item.lot,
        checker,
        jenis: item.jenis,
        metodePengambilan,
        loadScheduleId: schedule.id,
        batchId: item.batchId,
      });
    }

    schedule.status = 'Selesai';
    if (schedule.queueId) {
      store.dockQueues = store.dockQueues.map((q) =>
        q.id === schedule.queueId ? { ...q, status: 'Selesai' } : q,
      );
    }

    writeStore(store);
    res.json({ ok: true });
  });

  // Antrian Bongkar Muat (Satpam & Gerbang)
  app.put('/api/wms/dock-queues/:id', (req, res) => {
    const store = readStore();
    const queue = store.dockQueues.find((q) => q.id === req.params.id);
    if (!queue) {
      res.status(404).json({ error: 'Data antrian tidak ditemukan.' });
      return;
    }
    const p = req.body as {
      tanggal: string;
      noMobil: string;
      namaSopir: string;
      jamMasuk: string;
      jamKeluar: string;
      petugasSatpam: string;
      status: 'Menunggu' | 'Proses' | 'Selesai';
    };

    Object.assign(queue, {
      tanggal: p.tanggal,
      noMobil: p.noMobil,
      namaSopir: p.namaSopir,
      jamMasuk: p.jamMasuk,
      jamKeluar: p.jamKeluar,
      petugasSatpam: p.petugasSatpam,
      status: p.status,
    });

    if (queue.referensiId) {
      if (queue.tipe === 'Bongkar') {
        store.unloadSchedules = store.unloadSchedules.map((u) =>
          u.id === queue.referensiId ? { ...u, noMobil: p.noMobil, namaSopir: p.namaSopir } : u,
        );
      } else {
        store.loadSchedules = store.loadSchedules.map((l) =>
          l.id === queue.referensiId ? { ...l, noMobil: p.noMobil, namaSopir: p.namaSopir } : l,
        );
      }
    }

    writeStore(store);
    res.json({ ok: true });
  });

  // Inspeksi Fasilitas & Kebersihan CRUD + Log
  app.post('/api/wms/inspection-assets', (req, res) => {
    const store = readStore();
    const p = req.body as {
      id?: string;
      kategori: InspectionCategory;
      kodeUnit: string;
      namaUnit: string;
      lokasi: string;
      spesifikasi: string;
      tanggalKadaluarsa: string;
    };

    if (p.id) {
      store.inspectionAssets = store.inspectionAssets.map((a) =>
        a.id === p.id
          ? {
              ...a,
              kodeUnit: p.kodeUnit,
              namaUnit: p.namaUnit,
              lokasi: p.lokasi,
              spesifikasi: p.spesifikasi,
              tanggalKadaluarsa: p.tanggalKadaluarsa,
            }
          : a,
      );
    } else {
      store.inspectionAssets.push({
        id: makeId('asset'),
        ownerId: 'default',
        kategori: p.kategori,
        kodeUnit: p.kodeUnit,
        namaUnit: p.namaUnit,
        lokasi: p.lokasi,
        spesifikasi: p.spesifikasi,
        tanggalKadaluarsa: p.tanggalKadaluarsa,
        statusKondisi: 'Belum Dicek',
        tanggalCekTerakhir: '',
        petugasTerakhir: '',
        catatanTerakhir: '',
      });
    }
    writeStore(store);
    res.json({ ok: true });
  });

  app.delete('/api/wms/inspection-assets/:id', (req, res) => {
    const store = readStore();
    store.inspectionAssets = store.inspectionAssets.filter((a) => a.id !== req.params.id);
    writeStore(store);
    res.json({ ok: true });
  });

  app.post('/api/wms/inspection-assets/:id/check', (req, res) => {
    const store = readStore();
    const asset = store.inspectionAssets.find((a) => a.id === req.params.id);
    if (!asset) {
      res.status(404).json({ error: 'Unit inspeksi tidak ditemukan.' });
      return;
    }
    const p = req.body as {
      tanggalCek: string;
      petugas: string;
      hasilChecklist: string;
      statusKondisi: InspectionResultStatus;
      catatan: string;
    };

    asset.statusKondisi = p.statusKondisi;
    asset.tanggalCekTerakhir = p.tanggalCek;
    asset.petugasTerakhir = p.petugas;
    asset.catatanTerakhir = p.catatan;

    store.inspectionLogs.push({
      id: makeId('insp'),
      ownerId: 'default',
      assetId: asset.id,
      kategori: asset.kategori,
      kodeUnit: asset.kodeUnit,
      namaUnit: asset.namaUnit,
      tanggalCek: p.tanggalCek,
      petugas: p.petugas,
      hasilChecklist: p.hasilChecklist,
      statusKondisi: p.statusKondisi,
      catatan: p.catatan,
    });

    writeStore(store);
    res.json({ ok: true });
  });

  if (process.env.NODE_ENV === 'production') {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  } else {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  app.listen(port, '0.0.0.0', () => {
    console.log(`WMS FIFO server listening on http://0.0.0.0:${port}`);
  });
}

void createServer();
