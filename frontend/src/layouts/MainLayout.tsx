import { Outlet, useLocation } from 'react-router-dom';
import { useState, useEffect, useCallback } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Sidebar } from '../components/layout/Sidebar';
import { TopBar } from '../components/layout/TopBar';
import { CinematicBackdrop } from '../components/ui';
import {
  useCircuits,
  useDrivers,
  useEvents,
  useReports,
  useSeasons,
  useSessionData,
  useSessions,
  useStints,
} from '../hooks/useApi';
import { useToast } from '../components/Toast';
import type { DataSourceMode, StatusBadgeState } from '../types';

const FALLBACK_DRIVERS = ['VER', 'NOR', 'LEC', 'HAM', 'PIA', 'SAI', 'RUS', 'ALO'];

export function MainLayout() {
  const location = useLocation();
  const { notify } = useToast();
  const [sidebarOpen, setSidebarOpen] = useState(false);

  const [sourceMode, setSourceMode] = useState<DataSourceMode>('simulated');
  const [season, setSeason] = useState<number>(2024);
  const [event, setEvent] = useState<string>('British Grand Prix');
  const [session, setSession] = useState<string>('R');
  const [driver, setDriver] = useState<string>('VER');
  const [compound, setCompound] = useState<string>('ALL');
  const [stint, setStint] = useState<string | number>('ALL');
  const [excludeOutliers, setExcludeOutliers] = useState<boolean>(true);

  const seasons = useSeasons();
  const eventsList = useEvents(season, sourceMode);
  const sessionsList = useSessions(season, event);
  const driversList = useDrivers(sourceMode, season, event, session);
  const stintsList = useStints(sourceMode, season, event, session, driver, compound);

  const { circuits, loading: circuitsLoading, refetch: refetchCircuits } = useCircuits();
  const { reports, loading: reportsLoading, refetch: refetchReports, saveReport, deleteReport } = useReports();

  const {
    degradation,
    laps,
    loading: sessionLoading,
    loadingStatusText,
    fallback,
    fallbackMessage,
    error: sessionError,
    refetch: refetchSession,
  } = useSessionData({
    source: sourceMode,
    season,
    event,
    session,
    driver,
    compound,
    stint,
    excludeOutliers,
  });

  const resolvedEvents = eventsList.length
    ? eventsList.map((ev) => {
        const match = circuits.find((c) => c.event === ev.event);
        return match ? { ...match, ...ev } : ev;
      })
    : circuits;
  const activeCircuit = resolvedEvents.find((e) => e.event === event);

  useEffect(() => {
    if (resolvedEvents.length && !resolvedEvents.some((e) => e.event === event)) {
      setEvent(resolvedEvents[0].event);
    }
  }, [resolvedEvents, event]);

  useEffect(() => {
    if (driversList.length > 0 && !driversList.some((d) => d.code === driver)) {
      setDriver(driversList[0].code);
    }
  }, [driversList, driver]);

  useEffect(() => {
    setStint('ALL');
  }, [sourceMode, season, event, session, driver, compound]);

  useEffect(() => {
    setSidebarOpen(false);
  }, [location.pathname]);

  useEffect(() => {
    if (fallback && fallbackMessage) {
      notify(fallbackMessage, 'info');
    }
  }, [fallback, fallbackMessage, notify]);

  useEffect(() => {
    if (sessionError) {
      notify(sessionError, 'error');
    }
  }, [sessionError, notify]);

  const statusState: StatusBadgeState = sessionLoading
    ? 'loading'
    : sessionError
      ? 'unavailable'
      : fallback
        ? 'fallback'
        : sourceMode === 'simulated'
          ? 'simulated'
          : 'connected';

  const handleFallback = useCallback(() => {
    setSourceMode('simulated');
    notify('Switched to Simulated offline mode.', 'info');
  }, [notify]);

  const handleSourceChange = useCallback((mode: DataSourceMode) => {
    setSourceMode(mode);
    setCompound('ALL');
    setStint('ALL');
  }, []);

  const handleSelectLibraryRace = useCallback((yr: number, ev: string, sess: string) => {
    setSeason(yr);
    setEvent(ev);
    setSession(sess);
    setCompound('ALL');
    setStint('ALL');
  }, []);

  const driverCodes = driversList.length > 0 ? driversList.map((d) => d.code) : FALLBACK_DRIVERS;
  const isCommandCenter = location.pathname === '/command' || location.pathname === '/';

  return (
    <div className="relative min-h-screen bg-[#080B10] text-[#F2F4F7] flex overflow-x-hidden">
      <CinematicBackdrop />
      <Sidebar isOpen={sidebarOpen} onClose={() => setSidebarOpen(false)} sourceMode={sourceMode} statusState={statusState} />

      <div className="relative z-10 flex-1 lg:pl-[212px] min-w-0 w-full flex flex-col overflow-x-hidden">
        {!isCommandCenter && (
          <TopBar
            sourceMode={sourceMode}
            onChangeSourceMode={handleSourceChange}
            season={season}
            onChangeSeason={setSeason}
            seasons={seasons}
            event={event}
            onChangeEvent={setEvent}
            events={resolvedEvents}
            session={session}
            onChangeSession={setSession}
            sessions={sessionsList}
            driver={driver}
            onChangeDriver={setDriver}
            drivers={driverCodes}
            compound={compound}
            onChangeCompound={setCompound}
            stint={stint}
            onChangeStint={setStint}
            stints={stintsList}
            statusState={statusState}
            statusMessage={fallbackMessage || sessionError || loadingStatusText || undefined}
            sidebarOpen={sidebarOpen}
            onToggleSidebar={() => setSidebarOpen((prev) => !prev)}
          />
        )}

        <main className={`flex-1 min-w-0 ${isCommandCenter ? 'pt-3 sm:pt-4' : 'pt-4'} px-3 sm:px-6 pb-6 max-w-[1680px] w-full mx-auto overflow-x-hidden`}>
          <AnimatePresence mode="wait">
            <motion.div
              key={location.pathname}
              initial={{ opacity: 0, y: 4 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.14 }}
            >
              <Outlet
                context={{
                  sourceMode,
                  onChangeSourceMode: handleSourceChange,
                  season,
                  onChangeSeason: setSeason,
                  seasons,
                  event,
                  activeEvent: event,
                  onSelectEvent: setEvent,
                  events: resolvedEvents,
                  session,
                  onChangeSession: setSession,
                  sessions: sessionsList,
                  driver,
                  onChangeDriver: setDriver,
                  drivers: driverCodes,
                  compound,
                  onChangeCompound: setCompound,
                  stint,
                  onChangeStint: setStint,
                  stints: stintsList,
                  excludeOutliers,
                  onToggleExcludeOutliers: setExcludeOutliers,
                  circuit: activeCircuit,
                  degradation,
                  laps,
                  loading: sessionLoading,
                  loadingStatusText,
                  statusState,
                  fallback,
                  fallbackMessage,
                  error: sessionError || '',
                  onFallbackToSimulated: handleFallback,
                  onSelectLibraryRace: handleSelectLibraryRace,
                  onToggleSidebar: () => setSidebarOpen((prev) => !prev),
                  sidebarOpen,
                  refetchSession,
                  refetchCircuits,
                  refetchReports,
                  saveReport,
                  deleteReport,
                  reports,
                  reportsLoading,
                  metaLoading: circuitsLoading,
                }}
              />
            </motion.div>
          </AnimatePresence>
        </main>
      </div>
    </div>
  );
}
