import React, { useState, useCallback, useEffect } from 'react';
import { ReportEntry, DetailedRitasiReport, RitasiMaterial, DelayEntry } from './types';
import LaporanForm from './components/LaporanForm';
import ReportTable from './components/ReportTable';
import MonitoringDelay from './components/MonitoringDelay';
import Ritasi from './components/Ritasi';
import UnitRunning from './components/UnitRunning';
import { AnimatedLogo, PickaxeIcon, ClockIcon, TruckIcon, ListIcon, DashboardIcon } from './components/icons';

const REPORTS_STORAGE_KEY = 'monitoring-dewa-pro-reports';
const DETAILED_RITASI_STORAGE_KEY = 'monitoring-dewa-pro-detailed-ritasi';
const DELAY_ENTRIES_STORAGE_KEY = 'monitoring-dewa-pro-delay-entries';

type Tab = 'Unit Running' | 'Ritasi' | 'Monitoring Delay' | 'Monitoring Prodty';

// Helper to convert '17 Juli 2024' to '2024-07-17'
const migrateDateToISO = (dateString: string): string => {
  if (!dateString || !dateString.includes(' ')) {
    return dateString; // Already in YYY-MM-DD or invalid format
  }

  const monthMap: { [key: string]: string } = {
    'Januari': '01', 'Februari': '02', 'Maret': '03', 'April': '04', 'Mei': '05', 'Juni': '06',
    'Juli': '07', 'Agustus': '08', 'September': '09', 'Oktober': '10', 'November': '11', 'Desember': '12'
  };
  
  const parts = dateString.split(' ');
  if (parts.length !== 3) return new Date().toISOString().split('T')[0]; // Fallback

  const day = parts[0].padStart(2, '0');
  const month = monthMap[parts[1]];
  const year = parts[2];

  if (day && month && year) {
    return `${year}-${month}-${day}`;
  }

  return new Date().toISOString().split('T')[0]; // Fallback on parsing failure
};

const MiningPattern = () => (
    <div className="absolute top-0 left-0 w-full h-full opacity-5 pointer-events-none" style={{
        backgroundImage: `url("data:image/svg+xml,%3Csvg width='60' height='60' viewBox='0 0 60 60' xmlns='http://www.w3.org/2000/svg'%3E%3Cg fill='none' fill-rule='evenodd'%3E%3Cg fill='%2378350F' fill-opacity='0.4'%3E%3Cpath d='M36 34v-4h-2v4h-4v2h4v4h2v-4h4v-2h-4zm0-30V0h-2v4h-4v2h4v4h2V6h4V4h-4zM6 34v-4H4v4H0v2h4v4h2v-4h4v-2H6zM6 4V0H4v4H0v2h4v4h2V6h4V4H6z'/%3E%3C/g%3E%3C/g%3E%3C/svg%3E")`,
    }}></div>
);


const App: React.FC = () => {
  const [activeTab, setActiveTab] = useState<Tab>('Unit Running');
  const [reports, setReports] = useState<ReportEntry[]>(() => {
    try {
      const savedReports = localStorage.getItem(REPORTS_STORAGE_KEY);
      if (savedReports) {
        const parsedReports: ReportEntry[] = JSON.parse(savedReports);
        
        const migratedReports = parsedReports.map(report => ({
          ...report,
          tanggal: migrateDateToISO(report.tanggal)
        }));
        
        // Filter out reports older than 30 days
        const cutoffDate = new Date();
        cutoffDate.setDate(cutoffDate.getDate() - 30);
        const cutoffDateString = cutoffDate.toISOString().split('T')[0];
        const recentReports = migratedReports.filter(report => report.tanggal >= cutoffDateString);

        // Resave to storage if migration or filtering changed data
        if (JSON.stringify(parsedReports) !== JSON.stringify(recentReports)) {
          localStorage.setItem(REPORTS_STORAGE_KEY, JSON.stringify(recentReports));
        }

        return recentReports.sort((a, b) => new Date(b.id).getTime() - new Date(a.id).getTime());
      }
      return [];
    } catch (error) {
      console.error("Gagal memuat laporan dari local storage", error);
      return [];
    }
  });

  const [detailedRitasiReports, setDetailedRitasiReports] = useState<DetailedRitasiReport[]>(() => {
    try {
      const saved = localStorage.getItem(DETAILED_RITASI_STORAGE_KEY);
      if (!saved) return [];

      const parsedReports: any[] = JSON.parse(saved);

      // Migration pipeline
      const migratedReports = parsedReports.map(report => {
        let tempReport = { ...report };
        
        tempReport.tanggal = migrateDateToISO(tempReport.tanggal);

        if (tempReport.hdEntries && tempReport.hdEntries.length > 0 && tempReport.hdEntries[0].hdName !== undefined) {
          tempReport.hdEntries = tempReport.hdEntries.map((entry: any) => ({
            hdUnit: entry.hdName,
            ritasiHour1: entry.ritasiHour1,
            ritasiHour2: entry.ritasiHour2,
          }));
        }

        if (tempReport.material === undefined) {
          tempReport.material = 'ON' as RitasiMaterial;
        }
        
        return tempReport;
      });
      
      // Filter out reports older than 30 days
      const cutoffDate = new Date();
      cutoffDate.setDate(cutoffDate.getDate() - 30);
      const cutoffDateString = cutoffDate.toISOString().split('T')[0];
      const recentReports = (migratedReports as DetailedRitasiReport[]).filter(report => report.tanggal >= cutoffDateString);

      // Resave if migration or filtering occurred
      if (JSON.stringify(parsedReports) !== JSON.stringify(recentReports)) {
        localStorage.setItem(DETAILED_RITASI_STORAGE_KEY, JSON.stringify(recentReports));
      }

      return recentReports.sort((a, b) => new Date(b.id).getTime() - new Date(a.id).getTime());
    } catch (error) {
      console.error("Gagal memuat laporan ritasi dari local storage", error);
      return [];
    }
  });
  
  const [delayEntries, setDelayEntries] = useState<DelayEntry[]>(() => {
    try {
        const saved = localStorage.getItem(DELAY_ENTRIES_STORAGE_KEY);
        if (!saved) return [];
        
        const parsedEntries: any[] = JSON.parse(saved);

        // Migration Step 1: Standardize date format for all entries first.
        const dateMigratedEntries = parsedEntries.map(entry => ({...entry, tanggal: migrateDateToISO(entry.tanggal)}));

        // Start of complex migration logic
        const savedReports = localStorage.getItem(REPORTS_STORAGE_KEY);
        let allReportsForContext: ReportEntry[] = [];
        if (savedReports) {
            allReportsForContext = JSON.parse(savedReports).map((r: any) => ({ ...r, tanggal: migrateDateToISO(r.tanggal) }));
        }

        const sortedForMigration = [...dateMigratedEntries].sort((a, b) => new Date(a.id).getTime() - new Date(b.id).getTime());
        
        const getComparableHour = (timeStr: string) => {
            if (!timeStr) return null;
            const hour = parseInt(timeStr.split(':')[0], 10);
            return hour < 6 ? hour + 24 : hour;
        };

        const migratedEntries = sortedForMigration.map((entry, index, array) => {
            let tempEntry = { ...entry };

            if (tempEntry.delayType !== undefined) {
                tempEntry.isServiceBreakdown = tempEntry.delayType === 'Travel Service/Breakdown';
                delete tempEntry.delayType;
            }

            if (tempEntry.lamaDelay === undefined) {
                const allPreviousUnitEntries = [
                    ...allReportsForContext.filter(r => r.unit === tempEntry.unit && new Date(r.id).getTime() < new Date(tempEntry.id).getTime()),
                    ...array.slice(0, index).filter(e => e.unit === tempEntry.unit)
                ].sort((a, b) => new Date(b.id).getTime() - new Date(a.id).getTime());
                
                const lastEntry = allPreviousUnitEntries[0];
                
                let potentialHM = 1;
                if (lastEntry?.waktu && lastEntry.tanggal === tempEntry.tanggal) {
                    const currentHour = getComparableHour(tempEntry.waktu);
                    const lastHour = getComparableHour(lastEntry.waktu);
                    if (currentHour !== null && lastHour !== null && currentHour > lastHour) {
                        potentialHM = currentHour - lastHour;
                    }
                }
                const delayInHours = potentialHM - tempEntry.selisihHM;
                tempEntry.lamaDelay = Math.round(Math.max(0, delayInHours) * 60);
            }
            
            return tempEntry;
        });
        
        // Filtering Step: Remove entries older than 30 days
        const cutoffDate = new Date();
        cutoffDate.setDate(cutoffDate.getDate() - 30);
        const cutoffDateString = cutoffDate.toISOString().split('T')[0];
        const recentEntries = migratedEntries.filter(entry => entry.tanggal >= cutoffDateString);
        
        // Check if data changed (migration or filtering) and resave if necessary
        if (JSON.stringify(parsedEntries) !== JSON.stringify(recentEntries)) {
            localStorage.setItem(DELAY_ENTRIES_STORAGE_KEY, JSON.stringify(recentEntries));
        }

        return (recentEntries as DelayEntry[]).sort((a, b) => new Date(b.id).getTime() - new Date(a.id).getTime());
    } catch (error) {
        console.error("Gagal memuat entri delay dari local storage", error);
        return [];
    }
  });

  useEffect(() => {
    try {
      localStorage.setItem(REPORTS_STORAGE_KEY, JSON.stringify(reports));
    } catch (error) {
      console.error("Gagal menyimpan laporan ke local storage", error);
    }
  }, [reports]);

  useEffect(() => {
    try {
      localStorage.setItem(DETAILED_RITASI_STORAGE_KEY, JSON.stringify(detailedRitasiReports));
    } catch (error) {
      console.error("Gagal menyimpan laporan ritasi ke local storage", error);
    }
  }, [detailedRitasiReports]);

  useEffect(() => {
    try {
        localStorage.setItem(DELAY_ENTRIES_STORAGE_KEY, JSON.stringify(delayEntries));
    } catch (error) {
        console.error("Gagal menyimpan entri delay ke local storage", error);
    }
  }, [delayEntries]);

  const addReport = useCallback((newReport: ReportEntry) => {
    setReports(prevReports => [...prevReports, newReport].sort((a, b) => new Date(b.id).getTime() - new Date(a.id).getTime()));
  }, []);
  
  const addDetailedRitasiReport = useCallback((newReport: DetailedRitasiReport) => {
    setDetailedRitasiReports(prevReports => [newReport, ...prevReports].sort((a, b) => new Date(b.id).getTime() - new Date(a.id).getTime()));
  }, []);

  const addDelayEntry = useCallback((newEntry: DelayEntry) => {
    setDelayEntries(prevEntries => [newEntry, ...prevEntries].sort((a, b) => new Date(b.id).getTime() - new Date(a.id).getTime()));
  }, []);

  const TabButton: React.FC<{ tabName: Tab; icon: React.ReactNode }> = ({ tabName, icon }) => {
    const isActive = activeTab === tabName;
    return (
      <button
        onClick={() => setActiveTab(tabName)}
        className={`flex items-center space-x-2 px-4 py-3 text-sm font-semibold transition-colors duration-200 focus:outline-none ${
          isActive
            ? 'border-b-2 border-amber-500 text-amber-600'
            : 'text-stone-500 hover:text-amber-600'
        }`}
        role="tab"
        aria-selected={isActive}
      >
        {icon}
        <span>{tabName}</span>
      </button>
    );
  };
  
  return (
    <div className="min-h-screen bg-stone-100 text-stone-800 font-sans flex flex-col">
      <div className="flex-grow">
        <header className="bg-gradient-to-br from-amber-200 to-stone-100 shadow-lg relative overflow-hidden">
          <PickaxeIcon className="absolute top-4 right-8 w-24 h-24 text-amber-900/20 transform -rotate-15 animate-sway opacity-70 hidden lg:block" />
          <MiningPattern />
          <div className="container mx-auto px-4 py-8 flex items-center justify-between relative z-10">
            <div className="flex items-center space-x-4">
              <div className="p-1 bg-amber-900/10 rounded-full shadow-md">
                  <AnimatedLogo className="w-14 h-14" />
              </div>
              <div>
                <h1 className="text-4xl font-bold text-stone-900 tracking-wide font-poppins text-shadow-md">
                  FOx
                </h1>
                <p className="text-sm text-amber-800 -mt-1 ml-0.5 tracking-wide">Fleet Operational eXcellence</p>
              </div>
            </div>
          </div>
        </header>

        <main className="container mx-auto p-4 sm:p-6 -mt-8 relative z-20">
          <div className="bg-white/90 backdrop-blur-sm rounded-lg shadow-xl overflow-hidden border border-stone-200">
            <div className="border-b border-stone-200">
              <nav className="flex space-x-2" aria-label="Tabs" role="tablist">
                <TabButton tabName="Unit Running" icon={<DashboardIcon className="w-5 h-5" />} />
                <TabButton tabName="Ritasi" icon={<ListIcon className="w-5 h-5" />} />
                <TabButton tabName="Monitoring Delay" icon={<ClockIcon className="w-5 h-5" />} />
                <TabButton tabName="Monitoring Prodty" icon={<TruckIcon className="w-5 h-5" />} />
              </nav>
            </div>
            
            <div className="p-4 sm:p-6">
                {activeTab === 'Unit Running' && <UnitRunning />}
                {activeTab === 'Ritasi' && <Ritasi onAddDetailedRitasiReport={addDetailedRitasiReport} allDetailedReports={detailedRitasiReports} />}
                {activeTab === 'Monitoring Prodty' && (
                    <>
                        <section>
                            <h2 className="text-2xl font-bold text-amber-600 mb-6 border-b border-stone-200 pb-2">Input Laporan Baru</h2>
                            <LaporanForm onAddReport={addReport} allReports={reports} allDetailedRitasi={detailedRitasiReports} allDelayEntries={delayEntries} />
                        </section>
                        
                        <section className="mt-12">
                            <h2 className="text-2xl font-bold text-amber-600 mb-6 border-b border-stone-200 pb-2">Daftar Laporan</h2>
                            <ReportTable reports={reports} />
                        </section>
                    </>
                )}
                {activeTab === 'Monitoring Delay' && <MonitoringDelay allReports={reports} onAddDelayEntry={addDelayEntry} allDelayEntries={delayEntries} />}
            </div>
          </div>
        </main>
      </div>
      <footer className="text-center py-4 text-stone-500 text-xs">
        by Julian Robin
      </footer>
    </div>
  );
};

export default App;