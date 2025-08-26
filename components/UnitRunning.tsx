import React, { useState, useMemo, useEffect } from 'react';
import { Shift } from '../types';
import { UNIT_OPTIONS, PIT_OPTIONS, SHIFT_TIMES } from '../constants';
import { TrashIcon, WrenchIcon } from './icons';

type UnitStatus = 'Running' | 'Standby' | 'Service';

interface SubmittedReport {
    id: string; // TANGGAL-SHIFT-WAKTU-UNIT
    tanggal: string;
    lokasi: string;
    shift: Shift;
    waktu: string;
    unit: string;
    status: UnitStatus;
}

interface SubmittedRemark {
    id: string; // TANGGAL-SHIFT-WAKTU-LOKASI
    tanggal: string;
    lokasi: string;
    shift: Shift;
    waktu: string;
    remark: string;
}

const UnitRunning: React.FC = () => {
    // Filters
    const [filterTanggal, setFilterTanggal] = useState('');
    const [filterLokasiPit, setFilterLokasiPit] = useState(PIT_OPTIONS[0]);
    const [filterShift, setFilterShift] = useState<Shift>('Shift 1');
    const [filterWaktu, setFilterWaktu] = useState(SHIFT_TIMES['Shift 1'][0]);

    // State for the currently selected hour (unsaved)
    const [unitStatuses, setUnitStatuses] = useState<Record<string, UnitStatus>>({});
    const [customUnits, setCustomUnits] = useState<string[]>([]);
    const [remarks, setRemarks] = useState('');
    
    // State for all submitted data
    const [submittedReports, setSubmittedReports] = useState<SubmittedReport[]>([]);
    const [submittedRemarks, setSubmittedRemarks] = useState<SubmittedRemark[]>([]);
    
    // State for UI
    const [newCustomUnit, setNewCustomUnit] = useState('');
    const [isSubmitting, setIsSubmitting] = useState(false);

    // --- STORAGE KEYS ---
    const getHourSpecificStorageKey = (waktu: string) => `unit-running-state-${filterTanggal}-${filterShift}-${filterLokasiPit}-${waktu}`;
    const SUBMITTED_REPORTS_KEY = `unit-running-reports-${filterLokasiPit}`;
    const SUBMITTED_REMARKS_KEY = `unit-running-remarks-${filterLokasiPit}`;

    // --- EFFECTS for INITIALIZATION and DATA LOADING/SAVING ---
    useEffect(() => {
        setFilterTanggal(new Date().toISOString().split('T')[0]);
    }, []);
    
    useEffect(() => {
        setFilterWaktu(SHIFT_TIMES[filterShift][0]);
    }, [filterShift]);

    // Load state from localStorage when filters change (for the specific hour)
    useEffect(() => {
        if (!filterTanggal || !filterShift || !filterLokasiPit || !filterWaktu) return;
        
        const loadStateForHour = (waktu: string) => {
             const storageKey = getHourSpecificStorageKey(waktu);
             try {
                const savedData = localStorage.getItem(storageKey);
                if (savedData) {
                    return JSON.parse(savedData);
                }
                return null;
             } catch (error) {
                 console.error(`Gagal memuat status unit dari local storage untuk jam ${waktu}`, error);
                 return null;
             }
        };

        const currentHourState = loadStateForHour(filterWaktu);
        
        if (currentHourState) {
            // Data exists for this specific hour, load it directly.
            setUnitStatuses(currentHourState.statuses || {});
            setCustomUnits(currentHourState.custom || []);
            setRemarks(currentHourState.remark || '');
        } else {
            // No data for this hour, find the last known state from previous hours in this shift.
            const shiftTimes = SHIFT_TIMES[filterShift];
            const currentIndex = shiftTimes.indexOf(filterWaktu);
            let inheritedStateFound = false;

            for (let i = currentIndex - 1; i >= 0; i--) {
                const previousHour = shiftTimes[i];
                const previousHourState = loadStateForHour(previousHour);
                if (previousHourState && previousHourState.statuses) {
                    setUnitStatuses(previousHourState.statuses);
                    setCustomUnits(previousHourState.custom || []);
                    setRemarks(''); // Remarks are not inherited for a new hour.
                    inheritedStateFound = true;
                    break; // Stop after finding the most recent one.
                }
            }
            
            if (!inheritedStateFound) {
                 // No previous state found in this shift, initialize fresh.
                const initialStatuses = UNIT_OPTIONS.reduce((acc, unit) => ({...acc, [unit]: 'Standby' }), {});
                setUnitStatuses(initialStatuses);
                setCustomUnits([]);
                setRemarks('');
            }
        }

    }, [filterTanggal, filterShift, filterLokasiPit, filterWaktu]);

    // Save current (unsaved) state to localStorage whenever it changes
    useEffect(() => {
        if (!filterTanggal || !filterShift || !filterLokasiPit || !filterWaktu || Object.keys(unitStatuses).length === 0) return;

        const storageKey = getHourSpecificStorageKey(filterWaktu);
        try {
            const dataToSave = {
                statuses: unitStatuses,
                custom: customUnits,
                remark: remarks,
            };
            localStorage.setItem(storageKey, JSON.stringify(dataToSave));
        } catch (error) {
            console.error("Gagal menyimpan status unit ke local storage", error);
        }
    }, [unitStatuses, customUnits, remarks, filterTanggal, filterShift, filterLokasiPit, filterWaktu]);
    
    // Load/Save submitted reports and remarks when PIT location changes
    useEffect(() => {
        try {
            const savedReports = localStorage.getItem(SUBMITTED_REPORTS_KEY);
            setSubmittedReports(savedReports ? JSON.parse(savedReports) : []);
            
            const savedRemarks = localStorage.getItem(SUBMITTED_REMARKS_KEY);
            setSubmittedRemarks(savedRemarks ? JSON.parse(savedRemarks) : []);
        } catch (error) {
            console.error("Gagal memuat laporan dari local storage", error);
        }
    }, [filterLokasiPit]);
    
    useEffect(() => {
        try {
            localStorage.setItem(SUBMITTED_REPORTS_KEY, JSON.stringify(submittedReports));
        } catch (error) {
            console.error("Gagal menyimpan laporan ke local storage", error);
        }
    }, [submittedReports]);
    
     useEffect(() => {
        try {
            localStorage.setItem(SUBMITTED_REMARKS_KEY, JSON.stringify(submittedRemarks));
        } catch (error) {
            console.error("Gagal menyimpan remarks ke local storage", error);
        }
    }, [submittedRemarks]);

    // --- HANDLER FUNCTIONS ---
    const handleSetUnitStatus = (unit: string, status: UnitStatus) => {
        setUnitStatuses(prev => ({ ...prev, [unit]: status }));
    };

    const handleAddCustomUnit = (e: React.FormEvent) => {
        e.preventDefault();
        const trimmedUnit = newCustomUnit.trim().toUpperCase();
        if (trimmedUnit && !combinedUnitList.includes(trimmedUnit)) {
            setCustomUnits(prev => [...prev, trimmedUnit]);
            setUnitStatuses(prev => ({ ...prev, [trimmedUnit]: 'Standby' }));
            setNewCustomUnit('');
        } else {
            alert(`Unit "${trimmedUnit}" sudah ada atau tidak valid.`);
        }
    };

    const handleRemoveCustomUnit = (unitToRemove: string) => {
        if (window.confirm(`Apakah Anda yakin ingin menghapus unit "${unitToRemove}" dari jam ini?`)) {
            setCustomUnits(prev => prev.filter(unit => unit !== unitToRemove));
            setUnitStatuses(prev => {
                const newStatuses = { ...prev };
                delete newStatuses[unitToRemove];
                return newStatuses;
            });
        }
    };
    
    const handleSubmitHourReport = () => {
        setIsSubmitting(true);
        
        // Update submitted reports
        const otherReports = submittedReports.filter(r => 
            !(r.tanggal === filterTanggal && r.shift === filterShift && r.waktu === filterWaktu && r.lokasi === filterLokasiPit)
        );
        const newReportsForHour: SubmittedReport[] = combinedUnitList.map(unit => ({
            id: `${filterTanggal}-${filterShift}-${filterWaktu}-${unit}`,
            tanggal: filterTanggal,
            lokasi: filterLokasiPit,
            shift: filterShift,
            waktu: filterWaktu,
            unit: unit,
            status: unitStatuses[unit] || 'Standby',
        }));
        setSubmittedReports([...otherReports, ...newReportsForHour]);
        
        // Update submitted remarks
        const remarkId = `${filterTanggal}-${filterShift}-${filterWaktu}-${filterLokasiPit}`;
        const otherRemarks = submittedRemarks.filter(r => r.id !== remarkId);
        const newRemark: SubmittedRemark = {
            id: remarkId,
            tanggal: filterTanggal,
            lokasi: filterLokasiPit,
            shift: filterShift,
            waktu: filterWaktu,
            remark: remarks,
        };
        setSubmittedRemarks([...otherRemarks, newRemark]);
        
        alert(`Laporan untuk jam ${filterWaktu} telah disimpan!`);
        setIsSubmitting(false);
    }
    
    // --- MEMOIZED VALUES for RENDERING ---
    const combinedUnitList = useMemo(() => {
        if (filterLokasiPit === 'Jumbang') {
            const predefined = UNIT_OPTIONS.filter(u => !customUnits.includes(u));
            return [...predefined, ...customUnits].sort((a, b) => a.localeCompare(b, undefined, { numeric: true }));
        }
        return UNIT_OPTIONS;
    }, [customUnits, filterLokasiPit]);
    
    const reportsForTable = useMemo(() => {
        const filteredReports = submittedReports.filter(r => r.tanggal === filterTanggal && r.shift === filterShift && r.lokasi === filterLokasiPit);
        const filteredRemarks = submittedRemarks.filter(r => r.tanggal === filterTanggal && r.shift === filterShift && r.lokasi === filterLokasiPit);
        
        const groupedByTime: Record<string, { units: SubmittedReport[], remark: string }> = {};

        for (const report of filteredReports) {
            if (!groupedByTime[report.waktu]) {
                groupedByTime[report.waktu] = { units: [], remark: '' };
            }
            groupedByTime[report.waktu].units.push(report);
        }

        for (const remark of filteredRemarks) {
            if (groupedByTime[remark.waktu]) {
                groupedByTime[remark.waktu].remark = remark.remark;
            }
        }
        
        const getSortableHour = (timeStr: string) => {
            const hour = parseInt(timeStr.split(':')[0], 10);
            return hour < 6 ? hour + 24 : hour;
        };
        
        return Object.entries(groupedByTime).sort((a, b) => getSortableHour(a[0]) - getSortableHour(b[0]));

    }, [submittedReports, submittedRemarks, filterTanggal, filterShift, filterLokasiPit]);
    
    const summaryData = useMemo(() => {
        const getUnitType = (unitName: string): string => {
            if (unitName.startsWith('EX') || unitName.startsWith('PC')) return 'EX/PC';
            if (unitName.startsWith('HD')) return 'HD';
            if (unitName.startsWith('DZ')) return 'DZ';
            if (unitName.startsWith('GD')) return 'GD';
            if (unitName.startsWith('TW')) return 'TW';
            if (unitName.startsWith('LOWBOY')) return 'LOWBOY';
            return 'Lainnya';
        };

        const summary: Record<string, Record<UnitStatus | 'Total', number>> = {};
        
        combinedUnitList.forEach(unit => {
            const status = unitStatuses[unit] || 'Standby';
            const type = getUnitType(unit);
            
            if (!summary[type]) {
                summary[type] = { Running: 0, Standby: 0, Service: 0, Total: 0 };
            }
            
            summary[type][status]++;
            summary[type].Total++;
        });

        return Object.entries(summary).sort((a,b) => a[0].localeCompare(b[0]));
    }, [combinedUnitList, unitStatuses]);

    // --- STYLING and RENDER HELPERS ---
    const inputBaseClasses = "w-full p-2 bg-stone-50 border border-stone-300 text-stone-900 rounded-md focus:ring-2 focus:ring-amber-500 focus:border-amber-500 transition";
    const statusConfig: Record<UnitStatus, { color: string; label: string }> = {
        Running: { color: 'bg-emerald-500', label: 'Running' },
        Standby: { color: 'bg-yellow-400', label: 'Standby' },
        Service: { color: 'bg-blue-500', label: 'Service' },
    };
    
    return (
        <section>
            <h2 className="text-2xl font-bold text-amber-600 mb-6 border-b border-stone-200 pb-2">Dashboard Unit Running</h2>
            
            <div className="bg-stone-50/50 p-4 rounded-lg border border-stone-200 mb-6">
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                    <div>
                        <label htmlFor="unitRunningFilterTanggal" className="block text-sm font-medium text-stone-600 mb-1">Tanggal</label>
                        <input type="date" id="unitRunningFilterTanggal" value={filterTanggal} onChange={e => setFilterTanggal(e.target.value)} className={inputBaseClasses} />
                    </div>
                    <div>
                        <label htmlFor="unitRunningFilterLokasi" className="block text-sm font-medium text-stone-600 mb-1">Lokasi PIT</label>
                        <select id="unitRunningFilterLokasi" value={filterLokasiPit} onChange={e => setFilterLokasiPit(e.target.value)} className={inputBaseClasses}>
                            {PIT_OPTIONS.map(pit => <option key={pit} value={pit}>{pit}</option>)}
                        </select>
                    </div>
                    <div>
                        <label htmlFor="unitRunningFilterShift" className="block text-sm font-medium text-stone-600 mb-1">Shift</label>
                        <select id="unitRunningFilterShift" value={filterShift} onChange={e => setFilterShift(e.target.value as Shift)} className={inputBaseClasses}>
                            <option value="Shift 1">Shift 1</option><option value="Shift 2">Shift 2</option>
                        </select>
                    </div>
                     <div>
                        <label htmlFor="unitRunningFilterWaktu" className="block text-sm font-medium text-stone-600 mb-1">Jam</label>
                        <select id="unitRunningFilterWaktu" value={filterWaktu} onChange={e => setFilterWaktu(e.target.value)} className={inputBaseClasses}>
                            {SHIFT_TIMES[filterShift].map(time => <option key={time} value={time}>{time}</option>)}
                        </select>
                    </div>
                </div>
            </div>

            {filterLokasiPit === 'Jumbang' ? (
                <>
                    <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-4">
                        {combinedUnitList.map(unit => {
                            const currentStatus = unitStatuses[unit] || 'Standby';
                            return (
                                <div key={unit} className="relative group p-3 bg-white border border-stone-200 rounded-lg shadow-sm flex items-center justify-between">
                                    <span className="font-semibold text-stone-700">{unit}</span>
                                    <div className="flex items-center rounded-lg bg-stone-100 p-0.5">
                                        <button onClick={() => handleSetUnitStatus(unit, 'Running')} className={`px-2 py-1 rounded-md transition-colors ${currentStatus === 'Running' ? 'bg-emerald-500 text-white' : 'hover:bg-emerald-100'}`} aria-label="Running">R</button>
                                        <button onClick={() => handleSetUnitStatus(unit, 'Standby')} className={`px-2 py-1 rounded-md transition-colors ${currentStatus === 'Standby' ? 'bg-yellow-400 text-white' : 'hover:bg-yellow-100'}`} aria-label="Standby">S</button>
                                        <button onClick={() => handleSetUnitStatus(unit, 'Service')} className={`p-1.5 rounded-md transition-colors ${currentStatus === 'Service' ? 'bg-blue-500 text-white' : 'hover:bg-blue-100'}`} aria-label="Service"><WrenchIcon className="w-4 h-4" /></button>
                                    </div>
                                     {customUnits.includes(unit) && (
                                        <button onClick={() => handleRemoveCustomUnit(unit)} className="absolute -top-2 -right-2 bg-red-500 text-white rounded-full p-1 opacity-0 group-hover:opacity-100 transition-opacity duration-200 hover:bg-red-600" aria-label={`Hapus unit ${unit}`}>
                                            <TrashIcon className="w-4 h-4" />
                                        </button>
                                    )}
                                </div>
                            )
                        })}
                    </div>

                    <div className="mt-8 pt-6 border-t border-stone-200 grid grid-cols-1 md:grid-cols-2 gap-6">
                        <div>
                            <h3 className="text-lg font-semibold text-stone-700 mb-3">Tambah Unit Manual (untuk jam ini)</h3>
                            <form onSubmit={handleAddCustomUnit} className="flex items-center gap-3">
                                <input type="text" value={newCustomUnit} onChange={(e) => setNewCustomUnit(e.target.value)} placeholder="Contoh: HD1234" className={`${inputBaseClasses} max-w-xs`}/>
                                <button type="submit" className="px-5 py-2 bg-amber-500 text-stone-900 font-bold rounded-lg shadow-sm hover:bg-amber-600 transition-colors">Tambah</button>
                            </form>
                        </div>
                        <div>
                            <h3 className="text-lg font-semibold text-stone-700 mb-3">Remarks (untuk jam ini)</h3>
                             <textarea value={remarks} onChange={(e) => setRemarks(e.target.value)} placeholder="Catatan tambahan untuk jam ini..." rows={2} className={inputBaseClasses}></textarea>
                        </div>
                    </div>
                    
                    <div className="mt-8 flex justify-center">
                        <button onClick={handleSubmitHourReport} disabled={isSubmitting} className="px-8 py-3 bg-blue-600 text-white font-bold rounded-lg shadow-lg hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500 transition-all duration-300 disabled:bg-blue-400 disabled:cursor-not-allowed">
                            {isSubmitting ? 'Menyimpan...' : `Submit Laporan untuk Jam ${filterWaktu}`}
                        </button>
                    </div>
                    
                    <div className="mt-12">
                        <h3 className="text-xl font-bold text-amber-600 mb-4 border-b border-stone-200 pb-2">Laporan Unit Running Tersimpan</h3>
                        {reportsForTable.length > 0 ? (
                            <div className="space-y-6">
                                {reportsForTable.map(([waktu, data]) => (
                                    <div key={waktu}>
                                        <h4 className="font-bold text-lg text-stone-800">Jam: {waktu}</h4>
                                        {data.remark && <p className="text-sm text-stone-600 italic bg-stone-100 p-2 rounded-md my-2">Remarks: {data.remark}</p>}
                                        <div className="overflow-x-auto">
                                            <table className="min-w-full bg-transparent divide-y divide-stone-200 mt-2">
                                                <thead className="bg-stone-100">
                                                    <tr>
                                                        <th className="px-4 py-2 text-left text-xs font-medium text-stone-500 uppercase tracking-wider w-1/2">Unit</th>
                                                        <th className="px-4 py-2 text-left text-xs font-medium text-stone-500 uppercase tracking-wider w-1/2">Status</th>
                                                    </tr>
                                                </thead>
                                                <tbody className="divide-y divide-stone-200">
                                                    {data.units.sort((a,b) => a.unit.localeCompare(b.unit, undefined, {numeric: true})).map(report => (
                                                        <tr key={report.id}>
                                                            <td className="px-4 py-2 whitespace-nowrap text-sm font-semibold text-amber-600">{report.unit}</td>
                                                            <td className="px-4 py-2 whitespace-nowrap text-sm">
                                                                <span className={`px-3 py-1 text-xs font-semibold text-white rounded-full ${statusConfig[report.status].color}`}>
                                                                    {statusConfig[report.status].label}
                                                                </span>
                                                            </td>
                                                        </tr>
                                                    ))}
                                                </tbody>
                                            </table>
                                        </div>
                                    </div>
                                ))}
                            </div>
                        ) : (
                            <div className="text-center text-stone-500 py-8"><p>Belum ada laporan yang disubmit untuk tanggal dan shift ini.</p></div>
                        )}
                    </div>
                    
                    <div className="mt-12">
                        <h3 className="text-xl font-bold text-amber-600 mb-4 border-b border-stone-200 pb-2">Ringkasan Status Unit (Jam: {filterWaktu})</h3>
                        {summaryData.length > 0 ? (
                            <div className="overflow-x-auto">
                                <table className="min-w-full bg-white border border-stone-200">
                                    <thead className="bg-stone-100">
                                        <tr>
                                            <th className="px-4 py-3 text-left text-xs font-medium text-stone-500 uppercase tracking-wider">Jenis Unit</th>
                                            <th className="px-4 py-3 text-center text-xs font-medium text-stone-500 uppercase tracking-wider">Running</th>
                                            <th className="px-4 py-3 text-center text-xs font-medium text-stone-500 uppercase tracking-wider">Standby</th>
                                            <th className="px-4 py-3 text-center text-xs font-medium text-stone-500 uppercase tracking-wider">Service</th>
                                            <th className="px-4 py-3 text-center text-xs font-medium text-stone-500 uppercase tracking-wider">Total</th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-stone-200">
                                        {summaryData.map(([type, counts]) => (
                                            <tr key={type}>
                                                <td className="px-4 py-3 whitespace-nowrap font-semibold text-stone-800">{type}</td>
                                                <td className="px-4 py-3 whitespace-nowrap text-center font-bold text-emerald-600">{counts.Running}</td>
                                                <td className="px-4 py-3 whitespace-nowrap text-center font-bold text-yellow-500">{counts.Standby}</td>
                                                <td className="px-4 py-3 whitespace-nowrap text-center font-bold text-blue-600">{counts.Service}</td>
                                                <td className="px-4 py-3 whitespace-nowrap text-center font-bold text-stone-900">{counts.Total}</td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </div>
                        ) : (
                            <div className="text-center text-stone-500 py-8"><p>Tidak ada data untuk ditampilkan dalam ringkasan.</p></div>
                        )}
                    </div>
                </>
            ) : (
                <div className="text-center py-16 bg-stone-50/50 rounded-lg border border-stone-200">
                    <h3 className="text-xl font-semibold text-stone-700">Fitur ini khusus untuk PIT Jumbang.</h3>
                    <p className="text-stone-500 mt-2">Silakan pilih "Jumbang" dari filter Lokasi PIT untuk menggunakan fitur ini.</p>
                </div>
            )}
        </section>
    );
};

export default UnitRunning;