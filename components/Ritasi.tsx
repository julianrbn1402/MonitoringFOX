import React, { useState, useEffect, useMemo } from 'react';
import { DetailedRitasiReport, Shift, RitasiMaterial, HDEntry } from '../types';
import { UNIT_OPTIONS, SHIFT_TIME_BLOCKS } from '../constants';

interface RitasiFormProps {
  onAddDetailedRitasiReport: (report: DetailedRitasiReport) => void;
  allDetailedReports: DetailedRitasiReport[];
}

const initialHdEntries: Array<{ hdUnit: string; ritasiHour1: string | number; ritasiHour2: string | number }> = Array(10).fill({ hdUnit: '', ritasiHour1: '', ritasiHour2: '' });

const Ritasi: React.FC<RitasiFormProps> = ({ onAddDetailedRitasiReport, allDetailedReports }) => {
  const [tanggal, setTanggal] = useState('');
  const [shift, setShift] = useState<Shift>('Shift 1');
  const [waktuBlock, setWaktuBlock] = useState(SHIFT_TIME_BLOCKS['Shift 1'][0]);
  const [unit, setUnit] = useState(UNIT_OPTIONS[0]);
  const [material, setMaterial] = useState<RitasiMaterial>('ON');
  const [hdEntries, setHdEntries] = useState(initialHdEntries);
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    setTanggal(new Date().toISOString().split('T')[0]);
  }, []);

  // Effect to auto-fill form based on the latest report for the same context
  useEffect(() => {
    const getSortableHour = (waktuBlock: string) => {
        const startHour = parseInt(waktuBlock.split(':')[0], 10);
        return startHour < 6 ? startHour + 24 : startHour;
    };

    const lastReport = allDetailedReports
      .filter(r => r.tanggal === tanggal && r.shift === shift && r.unit === unit)
      .sort((a, b) => getSortableHour(b.waktuBlock) - getSortableHour(a.waktuBlock))[0];

    if (lastReport) {
      setMaterial(lastReport.material);
      
      const lastHdUnits = lastReport.hdEntries.map(entry => ({
        hdUnit: entry.hdUnit,
        ritasiHour1: '', // Clear ritasi for the new block
        ritasiHour2: ''
      }));

      const paddedEntries = [...lastHdUnits, ...initialHdEntries.slice(lastHdUnits.length)];
      setHdEntries(paddedEntries);
    } else {
      setMaterial('ON');
      setHdEntries(initialHdEntries);
    }
  }, [tanggal, shift, unit, allDetailedReports]);
  
  const handleShiftChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    const newShift = e.target.value as Shift;
    setShift(newShift);
    setWaktuBlock(SHIFT_TIME_BLOCKS[newShift][0]);
  };
  
  const handleHdEntryChange = (index: number, field: 'hdUnit' | 'ritasiHour1' | 'ritasiHour2', value: string) => {
    const newEntries = [...hdEntries];
    newEntries[index] = { ...newEntries[index], [field]: value };
    setHdEntries(newEntries);
  };

  const handleSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if(isSubmitting) return;

    const finalHdEntries: HDEntry[] = hdEntries
      .map(entry => ({
        hdUnit: entry.hdUnit.trim(),
        ritasiHour1: parseInt(String(entry.ritasiHour1)) || 0,
        ritasiHour2: parseInt(String(entry.ritasiHour2)) || 0,
      }))
      .filter(entry => entry.hdUnit !== '');

    if (finalHdEntries.length === 0) {
      alert("Harap isi setidaknya satu Unit HD.");
      return;
    }
    
    setIsSubmitting(true);
    const newReport: DetailedRitasiReport = {
      id: new Date().toISOString(),
      tanggal,
      shift,
      waktuBlock,
      unit,
      material,
      hdEntries: finalHdEntries,
    };
    onAddDetailedRitasiReport(newReport);

    const currentTimeBlocks = SHIFT_TIME_BLOCKS[shift];
    const currentIndex = currentTimeBlocks.indexOf(waktuBlock);
    const nextIndex = (currentIndex + 1) % currentTimeBlocks.length;
    setWaktuBlock(currentTimeBlocks[nextIndex]);
    
    setHdEntries(prevEntries => 
      prevEntries.map(entry => ({
        ...entry,
        ritasiHour1: '',
        ritasiHour2: '',
      }))
    );
    
    setIsSubmitting(false);
  };

  const sortedReports = useMemo(() => {
    return [...allDetailedReports]
      .sort((a, b) => {
        if (a.tanggal > b.tanggal) return -1;
        if (a.tanggal < b.tanggal) return 1;
        if (a.shift > b.shift) return -1;
        if (a.shift < b.shift) return 1;
        const getStartHour = (waktu: string) => parseInt(waktu.split(':')[0], 10);
        if (getStartHour(a.waktuBlock) > getStartHour(b.waktuBlock)) return 1;
        if (getStartHour(a.waktuBlock) < getStartHour(b.waktuBlock)) return -1;
        return a.unit.localeCompare(b.unit);
      });
  }, [allDetailedReports]);

  const [waktuBlockHour1, waktuBlockHour2] = useMemo(() => {
      const [start] = waktuBlock.split('-');
      const startHour = parseInt(start.split(':')[0]);
      const nextHour = startHour + 1;
      return [start, `${nextHour < 10 ? '0' : ''}${nextHour}:00`];
  }, [waktuBlock]);

  const inputBaseClasses = "w-full p-2 bg-stone-50 border border-stone-300 text-stone-900 rounded-md focus:ring-2 focus:ring-amber-500 focus:border-amber-500 transition";

  return (
    <section>
        <h2 className="text-2xl font-bold text-amber-600 mb-6 border-b border-stone-200 pb-2">Input Ritasi HD</h2>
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
                    <select value={waktuBlock} onChange={(e) => setWaktuBlock(e.target.value)} className={inputBaseClasses}>
                        {SHIFT_TIME_BLOCKS[shift].map(t => <option key={t} value={t}>{t}</option>)}
                    </select>
                </div>
                <div>
                    <label className="block text-sm font-medium text-stone-600 mb-1">Unit</label>
                    <select value={unit} onChange={(e) => setUnit(e.target.value)} className={inputBaseClasses}>
                        {UNIT_OPTIONS.map(u => <option key={u} value={u}>{u}</option>)}
                    </select>
                </div>
                <div>
                    <label className="block text-sm font-medium text-stone-600 mb-1">Material</label>
                    <select value={material} onChange={(e) => setMaterial(e.target.value as RitasiMaterial)} className={inputBaseClasses}>
                        <option value="ON">ON</option>
                        <option value="ON Daywork">ON Daywork</option>
                        <option value="MD">MD</option>
                        <option value="CC">CC</option>
                    </select>
                </div>
            </div>
            
            <div className="overflow-x-auto">
                <table className="min-w-full">
                    <thead>
                        <tr>
                            <th className="px-2 py-2 text-left text-sm font-medium text-stone-500 w-1/3">Unit HD</th>
                            <th className="px-2 py-2 text-left text-sm font-medium text-stone-500">Ritasi ({waktuBlockHour1})</th>
                            <th className="px-2 py-2 text-left text-sm font-medium text-stone-500">Ritasi ({waktuBlockHour2})</th>
                        </tr>
                    </thead>
                    <tbody>
                        {hdEntries.map((entry, index) => (
                            <tr key={index}>
                                <td className="p-1">
                                    <input type="text" value={entry.hdUnit} onChange={(e) => handleHdEntryChange(index, 'hdUnit', e.target.value)} placeholder={`Unit HD #${index + 1}`} className={`${inputBaseClasses} text-sm`} />
                                </td>
                                <td className="p-1">
                                    <input type="number" value={entry.ritasiHour1} onChange={(e) => handleHdEntryChange(index, 'ritasiHour1', e.target.value)} placeholder="0" className={`${inputBaseClasses} text-sm`} />
                                </td>
                                <td className="p-1">
                                    <input type="number" value={entry.ritasiHour2} onChange={(e) => handleHdEntryChange(index, 'ritasiHour2', e.target.value)} placeholder="0" className={`${inputBaseClasses} text-sm`} />
                                </td>
                            </tr>
                        ))}
                    </tbody>
                </table>
            </div>
            
            <div className="flex justify-end pt-2">
                <button type="submit" disabled={isSubmitting} className="px-6 py-2 bg-amber-500 text-stone-900 font-bold rounded-lg shadow-md hover:bg-amber-600 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-amber-400 transition-all duration-300 disabled:bg-amber-300 disabled:cursor-not-allowed">
                    {isSubmitting ? 'Menyimpan...' : 'Simpan Ritasi'}
                </button>
            </div>
        </form>

        <h2 className="text-2xl font-bold text-amber-600 mb-6 border-b border-stone-200 pb-2 mt-12">Laporan Ritasi HD</h2>
        {sortedReports.length > 0 ? (
            <div className="overflow-x-auto">
                <table className="min-w-full bg-transparent divide-y divide-stone-200">
                    <thead className="bg-stone-100">
                        <tr>
                            <th scope="col" className="px-4 py-3 text-left text-xs font-medium text-stone-500 uppercase tracking-wider">Tanggal</th>
                            <th scope="col" className="px-4 py-3 text-left text-xs font-medium text-stone-500 uppercase tracking-wider">Shift</th>
                            <th scope="col" className="px-4 py-3 text-left text-xs font-medium text-stone-500 uppercase tracking-wider">Waktu</th>
                            <th scope="col" className="px-4 py-3 text-left text-xs font-medium text-stone-500 uppercase tracking-wider">Unit</th>
                            <th scope="col" className="px-4 py-3 text-left text-xs font-medium text-stone-500 uppercase tracking-wider">Material</th>
                            <th scope="col" className="px-4 py-3 text-left text-xs font-medium text-stone-500 uppercase tracking-wider">Total Ritasi Jam Ke-1</th>
                            <th scope="col" className="px-4 py-3 text-left text-xs font-medium text-stone-500 uppercase tracking-wider">Total Ritasi Jam Ke-2</th>
                        </tr>
                    </thead>
                    <tbody className="divide-y divide-stone-200">
                        {sortedReports.map(report => {
                           const totalRitasiHour1 = report.hdEntries.reduce((sum, entry) => sum + entry.ritasiHour1, 0);
                           const totalRitasiHour2 = report.hdEntries.reduce((sum, entry) => sum + entry.ritasiHour2, 0);

                           return (
                                <tr key={report.id} className="hover:bg-amber-50 transition-colors">
                                    <td className="px-4 py-3 whitespace-nowrap text-sm text-stone-700">{new Date(report.tanggal + 'T00:00:00').toLocaleDateString('id-ID', {day: 'numeric', month: 'long', year: 'numeric'})}</td>
                                    <td className="px-4 py-3 whitespace-nowrap text-sm text-stone-700">{report.shift}</td>
                                    <td className="px-4 py-3 whitespace-nowrap text-sm text-stone-700">{report.waktuBlock}</td>
                                    <td className="px-4 py-3 whitespace-nowrap text-sm font-semibold text-amber-600">{report.unit}</td>
                                    <td className="px-4 py-3 whitespace-nowrap text-sm text-stone-700">{report.material}</td>
                                    <td className="px-4 py-3 whitespace-nowrap text-sm font-bold text-emerald-600">{totalRitasiHour1}</td>
                                    <td className="px-4 py-3 whitespace-nowrap text-sm font-bold text-emerald-600">{totalRitasiHour2}</td>
                                </tr>
                           );
                        })}
                    </tbody>
                </table>
            </div>
        ) : (
             <div className="text-center py-16 bg-stone-50/50 rounded-lg border border-stone-200">
                <h3 className="text-xl font-semibold text-stone-700">Belum ada laporan ritasi.</h3>
                <p className="text-stone-500 mt-2">Silakan isi form di atas untuk memulai.</p>
            </div>
        )}
    </section>
  );
};

export default Ritasi;