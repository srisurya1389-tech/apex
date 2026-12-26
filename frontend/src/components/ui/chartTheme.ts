export const CHART_COLORS = {
  crimson: '#e10600',
  crimsonBright: '#ff3030',
  cyan: '#22d3ee',
  amber: '#f59e0b',
  emerald: '#10b981',
  slate: '#e2e8f0',
  violet: '#a78bfa',
  grid: 'rgba(155, 165, 180, 0.1)',
  axis: '#6e7b8f',
  tick: '#9ba5b4',
} as const;

export const COMPOUND_COLORS: Record<string, string> = {
  SOFT: '#ff3030',
  MEDIUM: '#fbbf24',
  HARD: '#e2e8f0',
  INTERMEDIATE: '#10b981',
  WET: '#38bdf8',
};

export const CHART_GRID_PROPS = {
  strokeDasharray: '3 3',
  stroke: CHART_COLORS.grid,
  vertical: false,
} as const;

export const CHART_AXIS_TICK = {
  fill: CHART_COLORS.tick,
  fontSize: 11,
  fontFamily: '"JetBrains Mono", ui-monospace, monospace',
} as const;

export const CHART_TOOLTIP_STYLE = {
  backgroundColor: 'rgba(8, 11, 16, 0.84)',
  backdropFilter: 'blur(14px)',
  WebkitBackdropFilter: 'blur(14px)',
  border: '1px solid rgba(255, 255, 255, 0.14)',
  borderRadius: '10px',
  color: '#f2f4f7',
  fontSize: '12px',
  boxShadow: '0 18px 36px -14px rgba(0, 0, 0, 0.94)',
} as const;
