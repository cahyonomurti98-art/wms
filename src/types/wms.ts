export const KG_PER_ZAK = 25;

export type StockJenis = 'Bukit' | 'Alokasi' | 'Tokoplas';
export type ScheduleStatus = 'Terjadwal' | 'Dalam Antrian' | 'Selesai';
export type QueueStatus = 'Menunggu' | 'Proses' | 'Selesai';
export type QueueType = 'Bongkar' | 'Muat';
export type InspectionCategory = 'APAR' | 'FORKLIFT' | 'GENSET' | 'BANGUNAN' | 'KEBERSIHAN';
export type InspectionStatus = 'Layak' | 'Perlu Perbaikan' | 'Tidak Layak' | 'Belum Dicek';
export type InspectionResultStatus = 'Layak' | 'Perlu Perbaikan' | 'Tidak Layak';

export interface WorkspaceDoc {
  id: string;
  ownerId: string;
  name: string;
  seeded: boolean;
}

export interface MasterSku {
  id: string;
  ownerId: string;
  kodeSku: string;
  namaBarang: string;
  grade: string;
  asalPemasok: string;
}

export interface MasterLocation {
  id: string;
  ownerId: string;
  kodeArea: string;
  area: string;
  kapasitasMaksimalZak: number;
}

export interface StockBatch {
  id: string;
  ownerId: string;
  tanggalMasuk: string;
  urutanMasuk: number;
  kodeSku: string;
  namaBarang: string;
  grade: string;
  jumlahZakAwal: number;
  sisaZak: number;
  sisaKg: number;
  lot: string;
  asalPemasok: string;
  noPoSuratJalan: string;
  lokasiKode: string;
  lokasiArea: string;
  checker: string;
  timbanganKg: number;
  jenis: StockJenis;
  catatan: string;
  status: 'Tersedia' | 'Habis';
}

export interface UnloadSchedule {
  id: string;
  ownerId: string;
  tanggal: string;
  kodeSku: string;
  namaBarang: string;
  grade: string;
  asalPemasok: string;
  jumlahZak: number;
  jumlahKg: number;
  noPoSuratJalan: string;
  jenis: StockJenis;
  transporter: string;
  noMobil: string;
  namaSopir: string;
  catatan: string;
  status: ScheduleStatus;
  queueId: string;
}

export interface LoadSchedule {
  id: string;
  ownerId: string;
  tanggal: string;
  noDo: string;
  kodeSku: string;
  namaBarang: string;
  namaCustomer: string;
  jumlahZak: number;
  jumlahKg: number;
  jenis: StockJenis;
  transporter: string;
  noMobil: string;
  namaSopir: string;
  catatan: string;
  status: ScheduleStatus;
  queueId: string;
}

export interface DockQueue {
  id: string;
  ownerId: string;
  tipe: QueueType;
  referensiId: string;
  noDokumen: string;
  tanggal: string;
  kodeSku: string;
  namaBarang: string;
  pihakTerkait: string;
  jumlahZak: number;
  jumlahKg: number;
  jenis: StockJenis;
  transporter: string;
  noMobil: string;
  namaSopir: string;
  jamMasuk: string;
  jamKeluar: string;
  petugasSatpam: string;
  status: QueueStatus;
}

export interface InboundLog {
  id: string;
  ownerId: string;
  tanggalMasuk: string;
  kodeSku: string;
  namaBarang: string;
  grade: string;
  jumlahZak: number;
  jumlahKg: number;
  lot: string;
  asalPemasok: string;
  noPoSuratJalan: string;
  lokasi: string;
  checker: string;
  timbangan: number;
  jenis: StockJenis;
  catatan: string;
  unloadScheduleId: string;
  batchId: string;
}

export interface OutboundLog {
  id: string;
  ownerId: string;
  tanggalKeluar: string;
  noDo: string;
  kodeSku: string;
  namaBarang: string;
  jumlahZak: number;
  jumlahKg: number;
  namaCustomer: string;
  lokasi: string;
  lot: string;
  checker: string;
  jenis: StockJenis;
  metodePengambilan: 'FIFO Otomatis' | 'Request Lokasi';
  loadScheduleId: string;
  batchId: string;
}

export interface InspectionAsset {
  id: string;
  ownerId: string;
  kategori: InspectionCategory;
  kodeUnit: string;
  namaUnit: string;
  lokasi: string;
  spesifikasi: string;
  tanggalKadaluarsa: string;
  statusKondisi: InspectionStatus;
  tanggalCekTerakhir: string;
  petugasTerakhir: string;
  catatanTerakhir: string;
}

export interface InspectionLog {
  id: string;
  ownerId: string;
  assetId: string;
  kategori: InspectionCategory;
  kodeUnit: string;
  namaUnit: string;
  tanggalCek: string;
  petugas: string;
  hasilChecklist: string;
  statusKondisi: InspectionResultStatus;
  catatan: string;
}

export interface LocationSeedSpec {
  kodeArea: string;
  area: string;
  kapasitasMaksimalZak: number;
}

export interface AssetSeedSpec {
  kategori: InspectionCategory;
  kodeUnit: string;
  namaUnit: string;
  lokasi: string;
  spesifikasi: string;
  tanggalKadaluarsa: string;
}

export const WAREHOUSE_AREAS = [
  'Gudang A',
  'Gudang B',
  'Gudang C',
  'Gudang D',
  'Gudang E',
  'Gudang F',
  'Gudang G',
  'Gudang H',
  'Perbaikan',
  'Karantina',
] as const;

function buildRange(prefix: string, area: string, count: number, cap: number): LocationSeedSpec[] {
  return Array.from({ length: count }, (_, idx) => {
    const num = String(idx + 1).padStart(2, '0');
    return {
      kodeArea: `${prefix}${num}`,
      area,
      kapasitasMaksimalZak: cap,
    };
  });
}

// Total 125 lokasi sesuai spesifikasi: A01-A16, B01-B20, C01-C19, D01-D16, E01-E16, F01-F11, G01-G05, H01-H12, PB01-PB05, KR01-KR05
export const DEFAULT_LOCATIONS_TEMPLATE: LocationSeedSpec[] = [
  ...buildRange('A', 'Gudang A', 16, 400),
  ...buildRange('B', 'Gudang B', 20, 400),
  ...buildRange('C', 'Gudang C', 19, 400),
  ...buildRange('D', 'Gudang D', 16, 400),
  ...buildRange('E', 'Gudang E', 16, 400),
  ...buildRange('F', 'Gudang F', 11, 350),
  ...buildRange('G', 'Gudang G', 5, 300),
  ...buildRange('H', 'Gudang H', 12, 350),
  ...buildRange('PB', 'Perbaikan', 5, 200),
  ...buildRange('KR', 'Karantina', 5, 200),
];

export const DEFAULT_SKUS_TEMPLATE: Array<Omit<MasterSku, 'id' | 'ownerId'>> = [
  { kodeSku: 'SKU-PP-HI10', namaBarang: 'Polipropilena Homopolimer HI10', grade: 'Prime A', asalPemasok: 'PT Chandra Asri' },
  { kodeSku: 'SKU-PE-HD52', namaBarang: 'HDPE Injection Molding HD52', grade: 'Prime A', asalPemasok: 'PT Lotte Chemical' },
  { kodeSku: 'SKU-LLDPE-18', namaBarang: 'LLDPE Film Grade 18', grade: 'Standard', asalPemasok: 'PT Bukit Makmur' },
  { kodeSku: 'SKU-PP-COPO', namaBarang: 'Polipropilena Copolymer B01', grade: 'Grade B', asalPemasok: 'Tokoplas Sentral' },
];

const APAR_AREA_ASSIGNMENTS = [
  { area: 'Gudang A', count: 6 },
  { area: 'Gudang B', count: 6 },
  { area: 'Gudang C', count: 6 },
  { area: 'Gudang D', count: 5 },
  { area: 'Gudang E', count: 5 },
  { area: 'Gudang F', count: 4 },
  { area: 'Gudang G', count: 3 },
  { area: 'Gudang H', count: 5 },
  { area: 'Kantor & Pos Satpam', count: 4 },
  { area: 'Ruang Genset & Bengkel', count: 2 },
];

function buildDefaultAparAssets(): AssetSeedSpec[] {
  const list: AssetSeedSpec[] = [];
  let index = 1;
  for (const grp of APAR_AREA_ASSIGNMENTS) {
    for (let i = 1; i <= grp.count; i++) {
      const code = `APAR-${String(index).padStart(2, '0')}`;
      const isCo2 = index % 7 === 0;
      list.push({
        kategori: 'APAR',
        kodeUnit: code,
        namaUnit: `APAR ${code} (${grp.area})`,
        lokasi: `${grp.area} - Titik ${i}`,
        spesifikasi: isCo2 ? 'CO2 5 Kg' : 'Dry Chemical Powder 6 Kg',
        tanggalKadaluarsa: '2027-08-31',
      });
      index++;
    }
  }
  return list;
}

export const DEFAULT_INSPECTION_ASSETS_TEMPLATE: AssetSeedSpec[] = [
  // 46 Unit APAR
  ...buildDefaultAparAssets(),
  // 3 Unit Forklift
  {
    kategori: 'FORKLIFT',
    kodeUnit: 'FL-01',
    namaUnit: 'Forklift Toyota 3 Ton #1',
    lokasi: 'Gudang A - D',
    spesifikasi: 'Diesel 3.0 Ton Counterbalance',
    tanggalKadaluarsa: '',
  },
  {
    kategori: 'FORKLIFT',
    kodeUnit: 'FL-02',
    namaUnit: 'Forklift Mitsubishi 3 Ton #2',
    lokasi: 'Gudang E - H',
    spesifikasi: 'Diesel 3.0 Ton Counterbalance',
    tanggalKadaluarsa: '',
  },
  {
    kategori: 'FORKLIFT',
    kodeUnit: 'FL-03',
    namaUnit: 'Forklift Electric Reach #3',
    lokasi: 'Loading Dock Utama',
    spesifikasi: 'Electric 2.5 Ton Battery',
    tanggalKadaluarsa: '',
  },
  // 1 Unit Genset
  {
    kategori: 'GENSET',
    kodeUnit: 'GS-01',
    namaUnit: 'Genset Utama Perkins 500 kVA',
    lokasi: 'Rumah Genset Utama',
    spesifikasi: '500 kVA / 3 Phase / Solar',
    tanggalKadaluarsa: '',
  },
  // Kelayakan Bangunan: Gudang A - H + Kantor (9 Area)
  ...(['Gudang A', 'Gudang B', 'Gudang C', 'Gudang D', 'Gudang E', 'Gudang F', 'Gudang G', 'Gudang H', 'Kantor Utama'].map(
    (nama, idx) => ({
      kategori: 'BANGUNAN' as const,
      kodeUnit: idx < 8 ? `BGN-${String.fromCharCode(65 + idx)}` : 'BGN-KTR',
      namaUnit: `Struktur & Bangunan ${nama}`,
      lokasi: nama,
      spesifikasi: idx < 8 ? 'Bangunan Gudang Penyimpanan Pallet & Zak' : 'Gedung Administrasi & Operasional',
      tanggalKadaluarsa: '',
    }),
  )),
  // Kebersihan Semua Area
  ...([
    'Gudang A',
    'Gudang B',
    'Gudang C',
    'Gudang D',
    'Gudang E',
    'Gudang F',
    'Gudang G',
    'Gudang H',
    'Area Perbaikan & Karantina',
    'Area Bongkar Muat (Loading Dock)',
    'Kantor, Toilet & Pantry',
    'Pos Satpam & Halaman Parkir',
  ].map((areaName, idx) => ({
    kategori: 'KEBERSIHAN' as const,
    kodeUnit: `KBR-${String(idx + 1).padStart(2, '0')}`,
    namaUnit: `Kebersihan ${areaName}`,
    lokasi: areaName,
    spesifikasi: 'Lantai, Pallet, Drainase & Bebas Hama',
    tanggalKadaluarsa: '',
  }))),
];
