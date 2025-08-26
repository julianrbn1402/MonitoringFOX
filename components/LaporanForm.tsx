import React, { useState, useEffect, useMemo, useCallback } from 'react';
import { ReportEntry, Shift, Material, DetailedRitasiReport, DelayEntry } from '../types';
import { SHIFT_TIMES, MATERIAL_CONFIG, PRODTY_DELAY_UNIT_OPTIONS } from '../constants';

interface LaporanFormProps {
  onAddReport: (report: ReportEntry) => void;
  allReports: ReportEntry[];
  allDetailedRitasi: DetailedRitasiReport[];
  allDelayEntries: DelayEntry[];
}

interface InputFieldProps {
  label: string;
  id: string;
  children: React.ReactNode;
  isRequired?: boolean;
}

const InputField: React.FC<InputFieldProps> = ({ label, id, children, isRequired }) => (
  <div>
    <label htmlFor={id} className="block text-sm font-medium text-stone-600 mb-1">
      {label}
      {isRequired && <span className="text-red-500 font-semibold ml-1">* Wajib diisi</span>}
    </label>
    {children}
  </div>
);

interface CalculatedFieldProps {
  label: string;
  value: string | number;
  unit: string;
}

const CalculatedField: React.FC<CalculatedFieldProps> = ({ label, value, unit }) => (
  <div className="p-3 bg-stone-100 rounded-md border border-stone-200">
    <p className="text-sm font-medium text-stone-500">{label}</p>
    <p className="text-xl font-bold text-emerald-600">{value} <span className="text-sm font-normal text-stone-600">{unit}</span></p>
  </div>
);

const LaporanForm: React.FC<LaporanFormProps> = ({ onAddReport, allReports, allDetailedRitasi, allDelayEntries }) => {
  const [tanggal, setTanggal] = useState('');
  const [shift, setShift] = useState<Shift>('Shift 1');
  const [waktu, setWaktu] = useState<string>(SHIFT_TIMES['Shift 1'][0]);
  const [unit, setUnit] = useState(PRODTY_DELAY_UNIT_OPTIONS[0]);
  const [material, setMaterial] = useState<Material>('ON Kat. 1');
  const [jumlahRitase, setJumlahRitase] = useState<string>('');
  const [hmAwal, setHmAwal] = useState<string>('');
  const [hmAkhir, setHmAkhir] = useState<string>('');
  const [isBreakdown, setIsBreakdown] = useState(false);
  const [delayWaitEquipment, setDelayWaitEquipment] = useState('');
  const [problemProductivity, setProblemProductivity] = useState('');
  
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isRitaseAutoFilled, setIsRitaseAutoFilled] = useState(false);
  const [isSyncedFromDelay, setIsSyncedFromDelay] = useState(false);

  useEffect(() => {
    // Set date to today in YYYY-MM-DD format for the date input
    setTanggal(new Date().toISOString().split('T')[0]);
  }, []);
  
  const isShiftStartTime = useMemo(() => waktu === '06:00' || waktu === '18:00', [waktu]);
  
  // This comprehensive effect handles all auto-filling logic for HM and delay fields.
  useEffect(() => {
    if (!tanggal || !shift || !waktu || !unit) return;

    // Priority 1: Check for a matching entry from the Monitoring Delay tab.
    const matchingDelayEntry = allDelayEntries.find(entry => 
        entry.tanggal === tanggal &&
        entry.shift === shift &&
        entry.waktu === waktu &&
        entry.unit === unit
    );

    if (matchingDelayEntry) {
        setHmAwal(matchingDelayEntry.hmAwal.toFixed(1));
        setHmAkhir(matchingDelayEntry.hmAkhir.toFixed(1));
        setDelayWaitEquipment(matchingDelayEntry.penyebab);
        setIsSyncedFromDelay(true);
        return; // Data is synced, logic stops here.
    }
    
    // If we reach here, no sync occurred. Reset sync state and proceed with normal logic.
    if (isSyncedFromDelay) {
        // It was synced before, but now it's not. Reset fields to be re-evaluated.
        setHmAkhir('');
        setDelayWaitEquipment('');
    }
    setIsSyncedFromDelay(false);
    
    // Priority 2: Enforce manual input for shift start times.
    if (isShiftStartTime) {
      setHmAwal('');
      return;
    }

    // Priority 3: Auto-fill HM Awal for subsequent hours based on the last report.
    const lastReportForUnit = allReports
      .filter(r => r.unit.toLowerCase() === unit.toLowerCase())
      .sort((a, b) => new Date(b.id).getTime() - new Date(a.id).getTime())[0];
    
    if (lastReportForUnit && !lastReportForUnit.isBreakdown) {
      setHmAwal(lastReportForUnit.hmAkhir.toFixed(1));
    } else {
      setHmAwal(''); // Force manual input if no prior data or if the last entry was a breakdown.
    }
  }, [tanggal, shift, waktu, unit, allDelayEntries, allReports, isShiftStartTime, isSyncedFromDelay]);
  
  useEffect(() => {
    if (!tanggal || !shift || !waktu || !unit) return;

    const waktuHour = parseInt(waktu.split(':')[0]);
    
    const relevantReport = allDetailedRitasi.find(report => {
        if(report.tanggal !== tanggal || report.shift !== shift || report.unit !== unit) {
            return false;
        }
        const [blockStartHourStr] = report.waktuBlock.split('-');
        const blockStartHour = parseInt(blockStartHourStr.split(':')[0]);
        
        // Handle overnight block e.g. 22:00-00:00
        if (blockStartHour === 22) {
            return waktuHour === 22 || waktuHour === 23;
        }
        // Handle normal blocks
        return waktuHour >= blockStartHour && waktuHour < (blockStartHour + 2);
    });

    if (relevantReport) {
        const [blockStartHourStr] = relevantReport.waktuBlock.split('-');
        const blockStartHour = parseInt(blockStartHourStr.split(':')[0]);
        const isFirstHour = waktuHour === blockStartHour;
        
        const totalRitase = relevantReport.hdEntries.reduce((sum, entry) => {
            return sum + (isFirstHour ? entry.ritasiHour1 : entry.ritasiHour2);
        }, 0);

        if (totalRitase > 0) {
            setJumlahRitase(totalRitase.toString());
            setIsRitaseAutoFilled(true);
        } else if (isRitaseAutoFilled) {
            setJumlahRitase('');
            setIsRitaseAutoFilled(false);
        }
    } else if (isRitaseAutoFilled) {
        setJumlahRitase('');
        setIsRitaseAutoFilled(false);
    }
  }, [tanggal, shift, waktu, unit, allDetailedRitasi, isRitaseAutoFilled]);

  const handleJumlahRitaseChange = (e: React.ChangeEvent<HTMLInputElement>) => {
      setJumlahRitase(e.target.value);
      setIsRitaseAutoFilled(false); // User has taken manual control
  }

  const handleShiftChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    const newShift = e.target.value as Shift;
    setShift(newShift);
    setWaktu(SHIFT_TIMES[newShift][0]);
  };

  const selisihHM = useMemo(() => {
    const awal = parseFloat(hmAwal);
    const akhir = parseFloat(hmAkhir);
    if (!isNaN(awal) && !isNaN(akhir) && akhir >= awal) {
      return parseFloat((akhir - awal).toFixed(1));
    }
    return 0;
  }, [hmAwal, hmAkhir]);

  const lamaDelay = useMemo(() => {
    if (selisihHM > 0) {
      // New logic: Delay is the fractional part of the next whole hour.
      // e.g., selisihHM = 1.4 -> ceil(1.4) - 1.4 = 0.6 hours delay
      // e.g., selisihHM = 0.8 -> ceil(0.8) - 0.8 = 0.2 hours delay
      const delayInHours = Math.ceil(selisihHM) - selisihHM;
      return parseFloat((delayInHours * 60).toFixed(1));
    }
    // If selisihHM is 0 for this 1-hour block, the delay is a full 60 minutes.
    return 60;
  }, [selisihHM]);

  const productivity = useMemo(() => {
    const ritase = parseInt(jumlahRitase);
    const { ritaseFactor } = MATERIAL_CONFIG[material];
    if (!isNaN(ritase) && selisihHM > 0) {
      return parseFloat(((ritase * ritaseFactor) / selisihHM).toFixed(1));
    }
    return 0;
  }, [jumlahRitase, selisihHM, material]);

  const isDelayInputEnabled = selisihHM < 1;
  const isProblemInputEnabled = useMemo(() => {
    if (material === 'Rehandling CC') {
      return false;
    }
    const { productivityTarget } = MATERIAL_CONFIG[material];
    return productivity > 0 && productivity < productivityTarget;
  }, [productivity, material]);
  
  useEffect(() => {
    if (!isDelayInputEnabled) setDelayWaitEquipment('');
  }, [isDelayInputEnabled]);

  useEffect(() => {
    if (!isProblemInputEnabled) setProblemProductivity('');
  }, [isProblemInputEnabled]);


  const resetForm = useCallback(() => {
    // Keep shift, date, and unit, reset others
    const currentWaktu = SHIFT_TIMES[shift][0];
    setWaktu(currentWaktu);
    setMaterial('ON Kat. 1');
    setJumlahRitase('');
    setIsRitaseAutoFilled(false);
    setHmAwal('');
    setHmAkhir('');
    setIsBreakdown(false);
    setDelayWaitEquipment('');
    setProblemProductivity('');
  }, [shift]);

  const handleSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if(isSubmitting) return;

    // Basic Validation
    if(!tanggal || !unit || !jumlahRitase || !hmAwal || !hmAkhir) {
        alert("Harap lengkapi semua field yang wajib diisi (Tanggal, Unit, Ritase, HM Awal, HM Akhir).");
        return;
    }
    
    // Conditional Validation for Delay
    if (isDelayInputEnabled && !delayWaitEquipment.trim()) {
      alert("Karena HM kurang dari 1, mohon isi field 'Problem: Delay/Hujan/Breakdown'.");
      return;
    }
    
    // Conditional Validation for Productivity
    if (isProblemInputEnabled && !problemProductivity.trim()) {
      alert(`Karena Productivity kurang dari ${MATERIAL_CONFIG[material].productivityTarget}, mohon isi field 'Problem: Productivity'.`);
      return;
    }
    
    setIsSubmitting(true);
    const newReport: ReportEntry = {
      id: new Date().toISOString(),
      tanggal,
      shift,
      waktu,
      unit,
      material,
      jumlahRitase: parseInt(jumlahRitase) || 0,
      hmAwal: parseFloat(hmAwal) || 0,
      hmAkhir: parseFloat(hmAkhir) || 0,
      selisihHM,
      lamaDelay,
      productivity,
      delayWaitEquipment,
      problemProductivity,
      isBreakdown,
    };
    onAddReport(newReport);
    resetForm();
    setIsSubmitting(false);
  };
  
  const currentMaterialConfig = MATERIAL_CONFIG[material];
  const inputBaseClasses = "w-full p-2 bg-stone-50 border border-stone-300 text-stone-900 rounded-md focus:ring-2 focus:ring-amber-500 focus:border-amber-500 transition";
  const isHmAwalReadOnly = !isShiftStartTime && !!hmAwal;

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <InputField label="Tanggal" id="tanggal">
            <input type="date" id="tanggal" value={tanggal} onChange={(e) => setTanggal(e.target.value)} required className={inputBaseClasses} />
        </InputField>
        <InputField label="Shift" id="shift">
            <select id="shift" value={shift} onChange={handleShiftChange} className={inputBaseClasses}>
                <option>Shift 1</option>
                <option>Shift 2</option>
            </select>
        </InputField>
         <InputField label="Waktu" id="waktu">
            <select id="waktu" value={waktu} onChange={(e) => setWaktu(e.target.value)} className={inputBaseClasses}>
                {SHIFT_TIMES[shift].map(t => <option key={t} value={t}>{t}</option>)}
            </select>
        </InputField>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 lg:grid-cols-6 gap-6 items-end">
         <InputField label="Unit" id="unit">
            <select id="unit" value={unit} onChange={(e) => setUnit(e.target.value)} className={inputBaseClasses}>
                {PRODTY_DELAY_UNIT_OPTIONS.map(u => <option key={u} value={u}>{u}</option>)}
            </select>
         </InputField>
         <InputField label="Material" id="material">
            <select id="material" value={material} onChange={(e) => setMaterial(e.target.value as Material)} className={inputBaseClasses}>
                <option value="ON Kat. 1">ON Kat. 1</option>
                <option value="ON/Daywork Kat. 2">ON/Daywork Kat. 2</option>
                <option value="MD/Daywork">MD/Daywork</option>
                <option value="Rehandling CC">Rehandling CC</option>
            </select>
       </InputField>
          <InputField label="Jumlah Ritase" id="jumlahRitase">
            <input type="number" id="jumlahRitase" value={jumlahRitase} onChange={handleJumlahRitaseChange} placeholder="0" required className={`${inputBaseClasses} transition-colors ${isRitaseAutoFilled ? 'bg-emerald-50 border-emerald-400' : ''}`} />
         </InputField>
          <InputField label="HM Awal" id="hmAwal">
            <input type="number" step="0.1" id="hmAwal" value={hmAwal} onChange={(e) => setHmAwal(e.target.value)} required readOnly={isHmAwalReadOnly || isSyncedFromDelay} placeholder="Contoh: 1000.2" className={`${inputBaseClasses} ${(isHmAwalReadOnly || isSyncedFromDelay) ? 'bg-stone-200 opacity-70' : ''}`} />
         </InputField>
          <InputField label="HM Akhir" id="hmAkhir">
            <input type="number" step="0.1" id="hmAkhir" value={hmAkhir} onChange={(e) => setHmAkhir(e.target.value)} required readOnly={isSyncedFromDelay} placeholder="Contoh: 1001.2" className={`${inputBaseClasses} ${isSyncedFromDelay ? 'bg-stone-200 opacity-70' : ''}`} />
         </InputField>
         <div className="flex flex-col h-full justify-end">
            <label className="block text-sm font-medium text-stone-600 mb-1">Breakdown/Service</label>
            <div className="flex items-center space-x-2 bg-stone-100 border border-stone-300 rounded-md p-1 h-[42px]">
                <button type="button" onClick={() => setIsBreakdown(false)} className={`flex-1 text-center rounded text-sm py-1 transition-colors ${!isBreakdown ? 'bg-amber-500 text-white font-semibold' : 'hover:bg-stone-200'}`}>Tidak</button>
                <button type="button" onClick={() => setIsBreakdown(true)} className={`flex-1 text-center rounded text-sm py-1 transition-colors ${isBreakdown ? 'bg-orange-500 text-white font-semibold' : 'hover:bg-stone-200'}`}>Ya</button>
            </div>
         </div>
      </div>
      
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <CalculatedField label="HM" value={selisihHM} unit="jam"/>
        <CalculatedField label="Lama Delay" value={lamaDelay} unit="menit"/>
        <CalculatedField label="Productivity" value={productivity} unit="bcm/jam"/>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <InputField label="Problem: Delay/Hujan/Breakdown" id="delayWaitEquipment" isRequired={isDelayInputEnabled}>
            <textarea id="delayWaitEquipment" value={delayWaitEquipment} onChange={(e) => setDelayWaitEquipment(e.target.value)} rows={3} readOnly={isSyncedFromDelay} disabled={!isDelayInputEnabled} placeholder="Isi jika HM < 1" className={`${inputBaseClasses} transition-opacity ${isSyncedFromDelay ? 'bg-stone-200 opacity-70' : !isDelayInputEnabled ? 'bg-stone-200 opacity-50 cursor-not-allowed' : ''}`}></textarea>
        </InputField>
        <InputField label="Problem: Productivity" id="problemProductivity" isRequired={isProblemInputEnabled}>
            <textarea id="problemProductivity" value={problemProductivity} onChange={(e) => setProblemProductivity(e.target.value)} rows={3} disabled={!isProblemInputEnabled} placeholder={material === 'Rehandling CC' ? 'Tidak perlu diisi untuk Rehandling' : `Isi jika Productivity < ${currentMaterialConfig.productivityTarget} bcm/jam`} className={`${inputBaseClasses} transition-opacity ${!isProblemInputEnabled ? 'bg-stone-200 opacity-50 cursor-not-allowed' : ''}`}></textarea>
        </InputField>
      </div>

      <div className="flex justify-end pt-4">
        <button type="submit" disabled={isSubmitting} className="px-8 py-3 bg-amber-500 text-stone-900 font-bold rounded-lg shadow-md hover:bg-amber-600 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-amber-400 transition-all duration-300 disabled:bg-amber-300 disabled:cursor-not-allowed">
            {isSubmitting ? 'Menyimpan...' : 'Simpan Laporan'}
        </button>
      </div>
    </form>
  );
};

export default LaporanForm;