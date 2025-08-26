
export type Shift = 'Shift 1' | 'Shift 2';
export type Material = 'ON Kat. 1' | 'ON/Daywork Kat. 2' | 'MD/Daywork' | 'Rehandling CC';
export type RitasiMaterial = 'ON' | 'ON Daywork' | 'MD' | 'CC';

export interface ReportEntry {
  id: string;
  tanggal: string;
  shift: Shift;
  waktu: string;
  unit: string;
  material: Material;
  jumlahRitase: number;
  hmAwal: number;
  hmAkhir: number;
  selisihHM: number;
  lamaDelay: number;
  productivity: number;
  delayWaitEquipment: string;
  problemProductivity: string;
  isBreakdown: boolean;
}

export interface HDEntry {
  hdUnit: string;
  ritasiHour1: number;
  ritasiHour2: number;
}

export interface DetailedRitasiReport {
  id: string;
  tanggal: string;
  shift: Shift;
  waktuBlock: string; // e.g., "06:00-08:00"
  unit: string;
  material: RitasiMaterial;
  hdEntries: HDEntry[];
}

export interface DelayEntry {
  id: string;
  tanggal: string;
  shift: Shift;
  waktu: string;
  unit: string;
  isServiceBreakdown: boolean;
  hmAwal: number;
  hmAkhir: number;
  selisihHM: number;
  lamaDelay: number; // in minutes
  penyebab: string;
}