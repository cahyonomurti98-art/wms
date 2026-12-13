import { allocateFifoStock, FifoAllocationItem, FifoRecommendResult } from '../lib/fifoEngine';
import {
  DockQueue,
  InboundLog,
  InspectionAsset,
  InspectionCategory,
  InspectionLog,
  InspectionResultStatus,
  LoadSchedule,
  MasterLocation,
  MasterSku,
  OutboundLog,
  StockBatch,
  StockJenis,
  UnloadSchedule,
  WorkspaceDoc,
} from '../types/wms';

export interface WmsDataset {
  workspace: WorkspaceDoc | null;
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

async function apiRequest<T>(url: string, options?: RequestInit): Promise<T> {
  const res = await fetch(url, {
    headers: { 'Content-Type': 'application/json' },
    ...options,
  });
  const body = (await res.json()) as T & { error?: string };
  if (!res.ok) {
    throw new Error(body.error || 'Terjadi kesalahan pada server WMS.');
  }
  return body;
}

export async function loadAllWmsData(_uid = 'default'): Promise<WmsDataset> {
  return apiRequest<WmsDataset>('/api/wms/state');
}

export async function seedStandardWmsData(_uid = 'default'): Promise<void> {
  await loadAllWmsData();
}

// --- Master SKU CRUD ---
export async function saveSku(
  _uid: string,
  payload: Omit<MasterSku, 'id' | 'ownerId'>,
  existingId?: string,
): Promise<void> {
  await apiRequest('/api/wms/skus', {
    method: 'POST',
    body: JSON.stringify({ ...payload, id: existingId }),
  });
}

export async function removeSku(skuId: string): Promise<void> {
  await apiRequest(`/api/wms/skus/${encodeURIComponent(skuId)}`, {
    method: 'DELETE',
  });
}

// --- Master Lokasi CRUD ---
export async function saveLocation(
  _uid: string,
  payload: Omit<MasterLocation, 'id' | 'ownerId'>,
  existingId?: string,
): Promise<void> {
  await apiRequest('/api/wms/locations', {
    method: 'POST',
    body: JSON.stringify({ ...payload, id: existingId }),
  });
}

export async function removeLocation(locationId: string): Promise<void> {
  await apiRequest(`/api/wms/locations/${encodeURIComponent(locationId)}`, {
    method: 'DELETE',
  });
}

// --- Jadwal Bongkar + Otomatis Masuk Antrian Bongkar Muat ---
export async function createUnloadScheduleWithQueue(
  _uid: string,
  payload: {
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
  },
): Promise<void> {
  await apiRequest('/api/wms/unload-schedules', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export async function deleteUnloadScheduleWithQueue(schedule: UnloadSchedule): Promise<void> {
  await apiRequest(`/api/wms/unload-schedules/${encodeURIComponent(schedule.id)}`, {
    method: 'DELETE',
  });
}

export async function processUnloadToInbound(
  _uid: string,
  schedule: UnloadSchedule,
  form: {
    tanggalMasuk: string;
    jumlahZak: number;
    lot: string;
    lokasiKode: string;
    lokasiArea: string;
    checker: string;
    timbangan: number;
    jenis: StockJenis;
    catatan: string;
  },
): Promise<void> {
  await apiRequest(`/api/wms/unload-schedules/${encodeURIComponent(schedule.id)}/process`, {
    method: 'POST',
    body: JSON.stringify(form),
  });
}

// --- Jadwal Muatan + FIFO ---
export async function createLoadScheduleWithQueue(
  _uid: string,
  payload: {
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
  },
): Promise<void> {
  await apiRequest('/api/wms/load-schedules', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export async function deleteLoadScheduleWithQueue(schedule: LoadSchedule): Promise<void> {
  await apiRequest(`/api/wms/load-schedules/${encodeURIComponent(schedule.id)}`, {
    method: 'DELETE',
  });
}

export async function fetchFifoRecommendation(params: {
  batches: StockBatch[];
  kodeSku: string;
  requestedZak: number;
  mode: 'fifo' | 'manual';
  preferJenis?: StockJenis | 'Semua';
  includeRestrictedAreas?: boolean;
  manualOverrides?: Record<string, number>;
}): Promise<FifoRecommendResult> {
  try {
    return await apiRequest<FifoRecommendResult>('/api/fifo/recommend', {
      method: 'POST',
      body: JSON.stringify(params),
    });
  } catch {
    return allocateFifoStock(params);
  }
}

export async function processLoadWithFifo(
  _uid: string,
  schedule: LoadSchedule,
  allocations: FifoAllocationItem[],
  details: {
    tanggalKeluar: string;
    checker: string;
    metodePengambilan: 'FIFO Otomatis' | 'Request Lokasi';
  },
): Promise<void> {
  await apiRequest(`/api/wms/load-schedules/${encodeURIComponent(schedule.id)}/process`, {
    method: 'POST',
    body: JSON.stringify({
      allocations,
      ...details,
    }),
  });
}

// --- Antrian Bongkar Muat ---
export async function updateDockQueueGate(
  queue: DockQueue,
  payload: {
    tanggal: string;
    noMobil: string;
    namaSopir: string;
    jamMasuk: string;
    jamKeluar: string;
    petugasSatpam: string;
    status: 'Menunggu' | 'Proses' | 'Selesai';
  },
): Promise<void> {
  await apiRequest(`/api/wms/dock-queues/${encodeURIComponent(queue.id)}`, {
    method: 'PUT',
    body: JSON.stringify(payload),
  });
}

// --- Inspeksi Fasilitas & Kebersihan ---
export async function saveInspectionAsset(
  _uid: string,
  payload: {
    kategori: InspectionCategory;
    kodeUnit: string;
    namaUnit: string;
    lokasi: string;
    spesifikasi: string;
    tanggalKadaluarsa: string;
  },
  existingId?: string,
): Promise<void> {
  await apiRequest('/api/wms/inspection-assets', {
    method: 'POST',
    body: JSON.stringify({ ...payload, id: existingId }),
  });
}

export async function removeInspectionAsset(assetId: string): Promise<void> {
  await apiRequest(`/api/wms/inspection-assets/${encodeURIComponent(assetId)}`, {
    method: 'DELETE',
  });
}

export async function recordInspectionCheck(
  _uid: string,
  asset: InspectionAsset,
  payload: {
    tanggalCek: string;
    petugas: string;
    hasilChecklist: string;
    statusKondisi: InspectionResultStatus;
    catatan: string;
  },
): Promise<void> {
  await apiRequest(`/api/wms/inspection-assets/${encodeURIComponent(asset.id)}/check`, {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}
