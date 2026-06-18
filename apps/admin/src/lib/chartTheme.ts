export const CHART_COLORS = {
  primary: 'var(--accent)',
  primaryText: 'var(--accent-text)',
  secondary: 'var(--ink-300)',
  secondaryFill: 'var(--ink-100)',
  primaryFill: 'var(--green-50)',
  grid: 'var(--border)',
  axis: 'var(--text-faint)',
  text: 'var(--text)',
  surface: 'var(--surface)',
  danger: 'var(--danger)',
} as const;

export const chartAxisTick = {
  fill: CHART_COLORS.axis,
  fontSize: 11,
  fontFamily: 'var(--font-mono)',
} as const;

export const chartTooltipStyle = {
  background: CHART_COLORS.surface,
  border: `1px solid ${CHART_COLORS.grid}`,
  borderRadius: '12px',
  color: CHART_COLORS.text,
  boxShadow: 'var(--shadow-md)',
} as const;
