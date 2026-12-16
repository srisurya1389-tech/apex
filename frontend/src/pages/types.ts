import type { CircuitInfo, DegradationAnalysis, LapRecord, SavedReport } from '../types';

export interface CommandCenterContext {
  sourceMode: 'simulated' | 'fastf1';
  event: string;
  session: string;
  compound: string;
  stint: string | number;
  circuit?: CircuitInfo;
  degradation: DegradationAnalysis | null;
  laps: LapRecord[];
  loading: boolean;
  error: string;
  onFallbackToSimulated: () => void;
  refetchSession: () => Promise<void>;
}

export interface TyreDegradationLabContext {
  sourceMode: 'simulated' | 'fastf1';
  season: number;
  event: string;
  driver: string;
  compound: string;
  stint: string | number;
  degradation: DegradationAnalysis | null;
  laps: LapRecord[];
  loading: boolean;
  error: string;
  onFallbackToSimulated: () => void;
  refetchSession: () => Promise<void>;
}

export interface TelemetryLabContext {
  sourceMode: 'simulated' | 'fastf1';
  season: number;
  event: string;
  session: string;
  driver: string;
  onFallbackToSimulated: () => void;
}

export interface CircuitIntelligenceContext {
  activeEvent: string;
}

export interface StrategySimulatorContext {
  sourceMode: 'simulated' | 'fastf1';
  season: number;
  event: string;
  driver: string;
  circuit?: CircuitInfo;
}

export interface PerformanceIntelligenceContext {
  sourceMode: 'simulated' | 'fastf1';
  season: number;
  event: string;
  session: string;
  activeDriver: string;
  onFallbackToSimulated: () => void;
}

export interface MathematicsEngineContext {
  // No context needed - standalone
}

export interface ReportsExportsContext {
  reports: SavedReport[];
  reportsLoading: boolean;
  refetchReports: () => Promise<void>;
  deleteReport: (id: number) => Promise<void>;
}