import React, { useState, useMemo, useEffect } from 'react';
import { ReportEntry, Shift, DelayEntry } from '../types';
import { ClockIcon } from './icons';
import { SHIFT_TIMES, PRODTY_DELAY_UNIT_OPTIONS } from '../constants';

interface MonitoringDelayProps {
  allReports: ReportEntry[];
  allDelayEntries: DelayEntry[];
  onAddDelayEntry: (entry: DelayEntry) => void;
}

interface CalculatedFieldProps {
  label: string;
  value: string | number;
  unit: string;
}

const CalculatedField: React.FC<CalculatedFieldProps> = ({ label, value, unit }) => (
  <div className="p-3 bg-stone-100 rounded-md border border-stone-200 h-full flex flex-col justify-center">
    <p className="text-sm font-medium text-stone-500">{label}</p>
    <p className="text-xl font-bold text-emerald-600">{value} <span className="text-sm font-normal text-stone-600">{unit}</span></p>
  </div>
);


const MonitoringDelay: React.FC<MonitoringDelayProps> = ({ allReports, allDelayEntries, onAddDelayEntry }) => {
  // State for filtering the display table
  const [filterTanggal, setFilterTanggal] = useState(new Date().toISOString().split('T')[0]);
  const [filterShift, setFilterShift] = useState<'Semua Shift' | Shift>('Semua Shift');

  // State for the new entry form
  const [tanggal, setTanggal] = useState('');
  const [shift, setShift] = useState<Shift>('Shift 1');
  const [waktu, setWaktu] = useState(SHIFT_TIMES['Shift 1'][0]);
  const [unit, setUnit] = useState(PRODTY_DELAY_UNIT_OPTIONS[0]);
  const [isServiceBreakdown, setIsServiceBreakdown] = useState(false);
  const [hmAwal, setHmAwal] = useState('');
  const [hmAkhir, setHmAkhir] = useState('');
  const [penyebab, setPenyebab] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  
  const isShiftStartTime = useMemo(() => waktu === '06:00' || waktu === '18:00', [waktu]);

  useEffect(() => {
    setTanggal(new Date().toISOString().split('T')[0]);
  }, []);

  // Auto-fill HM Awal based on the last record and breakdown status
  useEffect(() => {
    // Priority 1: Shift start times require manual input.
    if (isShiftStartTime) {
      setHmAwal('');
      return;
    }

    // Priority 2: Service/Breakdown requires manual input.
    if (isServiceBreakdown) {
      setHmAwal('');
      return;
    }

    if (!unit || !tanggal) {
      setHmAwal('');
      return;
    }

    // Auto-fill logic
    const allUnitEntries = [
      ...allReports.filter(r => r.unit === unit),
      ...allDelayEntries.filter(d => d.unit === unit)
    ].sort((a, b) => new Date(b.id).getTime() - new Date(a.id).getTime());

    const lastEntry = allUnitEntries[0];

    if (lastEntry) {
      const wasLastEntryBreakdown = ('isBreakdown' in lastEntry && lastEntry.isBreakdown) || ('isServiceBreakdown' in lastEntry && lastEntry.isServiceBreakdown);
      
      // Manual input if last entry was a breakdown
      if (wasLastEntryBreakdown) {
        setHmAwal('');
      } else {
        // Auto-fill if everything is normal
        setHmAwal(lastEntry.hmAkhir.toFixed(1));
      }
    } else {
      // Manual input if no prior history for the unit
      setHmAwal('');
    }
  }, [unit, tanggal, shift, isServiceBreakdown, allReports, allDelayEntries, isShiftStartTime]);
  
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

  const lamaDelayMenit = useMemo(() => {
    if (selisihHM > 0) {
      // New logic from user request: delay is based on the ceiling of the HM difference.
      // e.g., selisihHM = 1.4 -> ceil(1.4) - 1.4 = 0.6 hours delay.
      // e.g., selisihHM = 0.8 -> ceil(0.8) - 0.8 = 0.2 hours delay.
      const delayInHours = Math.ceil(selisihHM) - selisihHM;
      return Math.round(delayInHours * 60);
    }

    // If selisihHM is 0, the delay is the total time elapsed since the last entry.
    // This requires calculating the potential work hours (potentialHM).
    const getComparableHour = (timeStr: string) => {
        if (!timeStr) return null;
        const hour = parseInt(timeStr.split(':')[0], 10);
        return hour < 6 ? hour + 24 : hour; // Handle overnight shifts
    };

    const allUnitEntries = [
        ...allReports.filter(r => r.unit === unit),
        ...allDelayEntries.filter(d => d.unit === unit)
    ].sort((a, b) => new Date(b.id).getTime() - new Date(a.id).getTime());

    const lastEntry = allUnitEntries[0];
    
    let potentialHM = 1; // Default to a 1-hour block if no prior entry.

    if (lastEntry?.waktu && lastEntry.tanggal === tanggal) {
        const currentHour = getComparableHour(waktu);
        const lastHour = getComparableHour(lastEntry.waktu);
        
        if (currentHour !== null && lastHour !== null && currentHour > lastHour) {
            potentialHM = currentHour - lastHour;
        }
    }

    // Since selisihHM is 0, the delay is the full potential work duration.
    return Math.round(potentialHM * 60);
      
  }, [waktu, unit, tanggal, selisihHM, allReports, allDelayEntries]);
  
  const resetForm = () => {
    // Reset form fields, keeping date, shift, and unit for faster subsequent entries
    setWaktu(SHIFT_TIMES[shift][0]);
    setHmAwal('');
    setHmAkhir('');
    setPenyebab('');
    setIsServiceBreakdown(false);
  };

  const handleSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if(isSubmitting) return;

    const awal = parseFloat(hmAwal);
    const akhir = parseFloat(hmAkhir);

    if (hmAwal === '' || hmAkhir === '') {
        alert("Harap isi HM Awal dan HM Akhir.");
        return;
    }

    if (isNaN(awal) || isNaN(akhir) || akhir < awal) {
        alert("HM Akhir harus lebih besar atau sama dengan HM Awal.");
        return;
    }
    
    if(!penyebab.trim()) {
        alert("Harap isi penyebab delay.");
        return;
    }
    
    setIsSubmitting(true);

    const newEntry: DelayEntry = {
        id: new Date().toISOString(),
        tanggal,
        shift,
        waktu,
        unit,
        isServiceBreakdown,
        hmAwal: awal,
        hmAkhir: akhir,
        selisihHM,
        lamaDelay: lamaDelayMenit,
        penyebab,
    };
    
    onAddDelayEntry(newEntry);
    resetForm();
    setIsSubmitting(false);
  };
  
  const filteredDelayEntries = useMemo(() => {
    return allDelayEntries
      .filter(entry => {
        const isDateMatch = entry.tanggal === filterTanggal;
        const isShiftMatch = filterShift === 'Semua Shift' || entry.shift === filterShift;
        return isDateMatch && isShiftMatch;
      })
      .sort((a, b) => new Date(b.id).getTime() - new Date(a.id).getTime());
  }, [allDelayEntries, filterTanggal, filterShift]);

  const totalDelayMinutes = useMemo(() => {
    return filteredDelayEntries.reduce((total, entry) => total + (entry.lamaDelay || 0), 0);
  }, [filteredDelayEntries]);

  const formatTotalDelay = (totalMinutes: number) => {
    if (totalMinutes === 0) return '0 menit';
    const hours = Math.floor(totalMinutes / 60);
    const minutes = Math.round(totalMinutes % 60);
    let result = '';
    if (hours > 0) result += `${hours} jam `;
    if (minutes > 0) result += `${minutes} menit`;
    return result.trim();
  };
  
  const inputBaseClasses = "w-full p-2 bg-stone-50 border border-stone-300 text-stone-900 rounded-md focus:ring-2 focus:ring-amber-500 focus:border-amber-500 transition";
  const isHmAwalReadOnly = !isServiceBreakdown && hmAwal !== '' && !isShiftStartTime;
  
  return (
    <section>
      <h2 className="text-2xl font-bold text-amber-600 mb-6 border-b border-stone-200 pb-2">Monitoring & Input Delay</h2>
      
      {/* --- FORM INPUT DELAY BARU --- */}
      <form onSubmit={handleSubmit} className="space-y-6 bg-white/50 p-6 rounded-lg border border-stone-200 mb-8">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
            <div>
                <label className="block text-sm font-medium text-stone-600 mb-1">Tanggal</label>
                <input type="date" value={tanggal} onChange={(e) => setTanggal(e.target.value)} required className={inputBaseClasses} />
            </div>
            <div>
                <label className="block text-sm font-medium text-stone-600 mb-1">Shift</label>
                <select value={shift} onChange={handleShiftChange} className={inputBaseClasses}>
                    <option>Shift 1</option><option>Shift 2</option>
                </select>
            </div>
            <div>
                <label className="block text-sm font-medium text-stone-600 mb-1">Waktu</label>
                <select value={waktu} onChange={(e) => setWaktu(e.target.value)} className={inputBaseClasses}>
                    {SHIFT_TIMES[shift].map(t => <option key={t} value={t}>{t}</option>)}
                </select>
            </div>
            <div>
                <label className="block text-sm font-medium text-stone-600 mb-1">Unit</label>
                <select value={unit} onChange={(e) => setUnit(e.target.value)} className={inputBaseClasses}>
                    {PRODTY_DELAY_UNIT_OPTIONS.map(u => <option key={u} value={u}>{u}</option>)}
                </select>
            </div>
            <div>
                <label className="block text-sm font-medium text-stone-600 mb-1">Service/Breakdown</label>
                <div className="flex items-center space-x-2 bg-stone-100 border border-stone-300 rounded-md p-1 h-[42px]">
                    <button type="button" onClick={() => setIsServiceBreakdown(false)} className={`flex-1 text-center rounded text-sm py-1 transition-colors ${!isServiceBreakdown ? 'bg-amber-500 text-white font-semibold' : 'hover:bg-stone-200'}`}>Tidak</button>
                    <button type="button" onClick={() => setIsServiceBreakdown(true)} className={`flex-1 text-center rounded text-sm py-1 transition-colors ${isServiceBreakdown ? 'bg-orange-500 text-white font-semibold' : 'hover:bg-stone-200'}`}>Ya</button>
                </div>
            </div>
        </div>
        
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 items-end">
            <div>
                <label className="block text-sm font-medium text-stone-600 mb-1">HM Awal</label>
                <input type="number" step="0.1" value={hmAwal} onChange={(e) => setHmAwal(e.target.value)} required readOnly={isHmAwalReadOnly} placeholder={isShiftStartTime ? "Wajib diisi (awal shift)" : "Otomatis/Manual"} className={`${inputBaseClasses} ${isHmAwalReadOnly ? 'bg-stone-200 opacity-70' : ''}`} />
            </div>
            <div>
                <label className="block text-sm font-medium text-stone-600 mb-1">HM Akhir</label>
                <input type="number" step="0.1" value={hmAkhir} onChange={(e) => setHmAkhir(e.target.value)} required placeholder="Contoh: 1001.2" className={inputBaseClasses} />
            </div>
            <div className="lg:col-span-2">
                <div className="grid grid-cols-2 gap-4">
                    <CalculatedField label="Selisih HM" value={selisihHM} unit="jam" />
                    <CalculatedField label="Lama Delay" value={lamaDelayMenit} unit="menit" />
                </div>
            </div>
        </div>
        
        <div>
            <label className="block text-sm font-medium text-stone-600 mb-1">Penyebab Delay</label>
            <input value={penyebab} onChange={e => setPenyebab(e.target.value)} placeholder="Isi penyebab..." required className={inputBaseClasses}/>
        </div>

        <div className="flex justify-end pt-2">
            <button type="submit" disabled={isSubmitting} className="px-6 py-2 bg-amber-500 text-stone-900 font-bold rounded-lg shadow-md hover:bg-amber-600 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-amber-400 transition-all duration-300 disabled:bg-amber-300 disabled:cursor-not-allowed">
                {isSubmitting ? 'Menyimpan...' : 'Simpan Delay'}
            </button>
        </div>
      </form>
      
      {/* --- BAGIAN FILTER DAN SUMMARY --- */}
      <div className="bg-stone-50/50 p-4 rounded-lg border border-stone-200 mb-6">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label htmlFor="delayFilterTanggal" className="block text-sm font-medium text-stone-600 mb-1">Filter Tanggal</label>
            <input type="date" id="delayFilterTanggal" value={filterTanggal} onChange={e => setFilterTanggal(e.target.value)} className={inputBaseClasses} />
          </div>
          <div>
            <label htmlFor="delayFilterShift" className="block text-sm font-medium text-stone-600 mb-1">Filter Shift</label>
            <select id="delayFilterShift" value={filterShift} onChange={e => setFilterShift(e.target.value as 'Semua Shift' | Shift)} className={inputBaseClasses}>
              <option value="Semua Shift">Semua Shift</option><option value="Shift 1">Shift 1</option><option value="Shift 2">Shift 2</option>
            </select>
          </div>
        </div>
      </div>

      <div className="bg-white/50 p-6 rounded-lg border border-stone-200 mb-6 flex items-center justify-between">
        <div>
          <h3 className="text-lg font-semibold text-stone-700">Total Waktu Delay Tercatat</h3>
          <p className="text-3xl font-bold text-orange-500 mt-1">{formatTotalDelay(totalDelayMinutes)}</p>
        </div>
        <ClockIcon className="w-12 h-12 text-orange-500/50"/>
      </div>
      
      {/* --- TABEL DAFTAR DELAY --- */}
      {filteredDelayEntries.length > 0 ? (
        <div className="overflow-x-auto">
          <table className="min-w-full bg-transparent divide-y divide-stone-200">
            <thead className="bg-stone-100">
              <tr>
                <th scope="col" className="px-4 py-3 text-left text-xs font-medium text-stone-500 uppercase tracking-wider">Waktu</th>
                <th scope="col" className="px-4 py-3 text-left text-xs font-medium text-stone-500 uppercase tracking-wider">Unit</th>
                <th scope="col" className="px-4 py-3 text-left text-xs font-medium text-stone-500 uppercase tracking-wider">Durasi (Menit)</th>
                <th scope="col" className="px-4 py-3 text-left text-xs font-medium text-stone-500 uppercase tracking-wider">Penyebab Delay</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-stone-200">
              {filteredDelayEntries.map(entry => (
                <tr key={entry.id} className="hover:bg-amber-50 transition-colors">
                  <td className="px-4 py-3 whitespace-nowrap text-sm text-stone-700">{entry.waktu}</td>
                  <td className="px-4 py-3 whitespace-nowrap text-sm font-semibold text-amber-600">{entry.unit}</td>
                  <td className="px-4 py-3 whitespace-nowrap text-sm font-bold text-orange-500">{entry.lamaDelay} menit</td>
                  <td className="px-4 py-3 text-sm text-red-600 max-w-[300px] overflow-hidden text-ellipsis whitespace-nowrap" title={entry.penyebab}>
                    {entry.penyebab}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="text-center py-16 bg-stone-50/50 rounded-lg border border-stone-200">
          <ClockIcon className="w-16 h-16 mx-auto text-amber-500 mb-4" />
          <h3 className="text-xl font-semibold text-stone-700">Tidak Ada Data Delay</h3>
          <p className="text-stone-500 mt-2">Belum ada data delay yang tercatat untuk tanggal ini. Silakan isi form di atas.</p>
        </div>
      )}
    </section>
  );
};

export default MonitoringDelay;