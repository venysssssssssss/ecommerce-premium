import React from 'react';
import { AuthIcons } from './icons';

/** Animated dual-line spark chart (ported from template). */
export function Spark() {
  const lineA = '0,78 40,69 80,61 120,49 160,45 200,32 240,29 280,17 320,9';
  const lineB = '0,85 40,81 80,77 120,72 160,67 200,63 240,58 280,53 320,49';
  const area = 'M0,78 40,69 80,61 120,49 160,45 200,32 240,29 280,17 320,9 L320,96 L0,96 Z';
  return (
    <svg className="spark" viewBox="0 0 320 96" preserveAspectRatio="xMidYMid meet" aria-hidden="true">
      <defs>
        <linearGradient id="authGradA" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#00E599" stopOpacity="0.28" />
          <stop offset="100%" stopColor="#00E599" stopOpacity="0" />
        </linearGradient>
      </defs>
      <path className="area-a" d={area} />
      <polyline className="line-b" points={lineB} pathLength="1" />
      <polyline className="line-a" points={lineA} pathLength="1" />
      <circle className="dot-live" cx="320" cy="9" r="4.5" />
    </svg>
  );
}

export interface BrandKpi {
  label: string;
  value: string;
  delta?: string;
  trend?: 'up' | 'down';
}

export interface BrandMetric {
  label: string;
  value: string;
  delta?: string;
  live?: boolean;
}

interface BrandPanelProps {
  eyebrow?: string;
  /** Headline; wrap highlighted words in <span className="hl">…</span>. */
  headline: React.ReactNode;
  sub?: React.ReactNode;
  /** Wordmark; defaults to Fast + Shopping. */
  wordmark?: React.ReactNode;
  metric?: BrandMetric;
  /** Render the animated spark chart inside the metric glasscard. */
  spark?: boolean;
  kpis?: BrandKpi[];
  quote?: string;
  version?: string;
}

/**
 * Dark brand/data panel. Variant is driven entirely by props:
 * admin → operational KPIs; storefront → trust/benefits.
 * Presentational; the surrounding aurora/grid live in <AuthShell/>.
 */
export function BrandPanel({
  eyebrow,
  headline,
  sub,
  wordmark,
  metric,
  spark = true,
  kpis,
  quote,
  version,
}: BrandPanelProps) {
  return (
    <>
      <div className="brand-row reveal-l" style={{ transitionDelay: '0.05s' }}>
        <AuthIcons.mark className="mk" />
        <span className="wm">{wordmark ?? (<>Fast<span className="soft">Shopping</span></>)}</span>
      </div>

      <div className="brand-mid">
        <div>
          {eyebrow && (
            <p className="eyebrow reveal-l" style={{ transitionDelay: '0.15s', marginBottom: 16 }}>{eyebrow}</p>
          )}
          <h2 className="headline reveal-l" style={{ transitionDelay: '0.22s' }}>{headline}</h2>
          {sub && <p className="sub reveal-l" style={{ transitionDelay: '0.3s' }}>{sub}</p>}
        </div>

        {metric && (
          <div className="glasscard reveal-l" style={{ transitionDelay: '0.42s' }}>
            <div className="gc-head">
              <div>
                <div className="gc-label">{metric.label}</div>
                <div className="gc-value">{metric.value}</div>
                {metric.delta && (
                  <div className="gc-delta">
                    <AuthIcons.arrow style={{ width: 13, height: 13, transform: 'rotate(-45deg)' }} />
                    {metric.delta}
                  </div>
                )}
              </div>
              {metric.live && <span className="gc-chip"><span className="dot" />ao vivo</span>}
            </div>
            {spark && <Spark />}
          </div>
        )}

        {kpis && kpis.length > 0 && (
          <div className="kpi-row reveal-l" style={{ transitionDelay: '0.52s' }}>
            {kpis.map((k) => (
              <div className="kpi" key={k.label}>
                <div className="k-label">{k.label}</div>
                <div className="k-value">{k.value}</div>
                {k.delta && <div className={`k-delta${k.trend === 'down' ? ' down' : ''}`}>{k.delta}</div>}
              </div>
            ))}
          </div>
        )}
      </div>

      {(quote || version) && (
        <div className="brand-foot reveal-l" style={{ transitionDelay: '0.62s' }}>
          {quote && <p className="quote">{quote}</p>}
          {version && <span className="meta">{version}</span>}
        </div>
      )}
    </>
  );
}
