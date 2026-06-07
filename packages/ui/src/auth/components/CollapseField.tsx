import React from 'react';

interface CollapseFieldProps {
  open: boolean;
  children: React.ReactNode;
  /** Padding applied to the inner wrapper (e.g. spacing between fields). */
  innerStyle?: React.CSSProperties;
}

/** Max-height collapse wrapper for smooth field enter/exit (name, confirm). */
export function CollapseField({ open, children, innerStyle }: CollapseFieldProps) {
  return (
    <div className={`collapse ${open ? 'open' : ''}`} aria-hidden={!open}>
      <div className="collapse-inner">
        <div style={innerStyle}>{children}</div>
      </div>
    </div>
  );
}
