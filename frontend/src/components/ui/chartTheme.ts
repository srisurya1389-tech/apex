export const CHART_COLORS = {
  crimson: '#ff1e2d',
  cyan: '#22d3ee',
  amber: '#f59e0b',
  emerald: '#10b981',
  slate: '#e2e8f0',
  violet: '#a78bfa',
  grid: 'rgba(148, 163, 184, 0.1)',
  axis: '#64748b',
  tick: '#94a3b8',
} as const;

export const COMPOUND_COLORS: Record<string, string> = {
  SOFT: '#ff2a3a',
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
  backgroundColor: '#12151e',
  border: '1px solid rgba(255, 255, 255, 0.12)',
  borderRadius: '10px',
  color: '#f8fafc',
  fontSize: '12px',
  boxShadow: '0 14px 32px -12px rgba(0, 0, 0, 0.9)',
} as const;
