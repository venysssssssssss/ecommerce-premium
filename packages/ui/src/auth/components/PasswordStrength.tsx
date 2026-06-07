import React from 'react';
import { scorePassword, STRENGTH } from '../validation';

interface PasswordStrengthProps {
  pw: string;
  /** Show/collapse (e.g. only in register mode). */
  show?: boolean;
}

/** 4-bar password strength meter with level + hint. */
export function PasswordStrength({ pw, show = true }: PasswordStrengthProps) {
  const score = scorePassword(pw);
  const cfg = STRENGTH[score];
  return (
    <div className={`strength ${show ? 'show' : ''}`} aria-hidden={!show}>
      <div className="strength-bars">
        {[0, 1, 2, 3].map((i) => (
          <i key={i} style={{ background: i < score ? cfg.color : 'var(--auth-border)' }} />
        ))}
      </div>
      <div className="strength-meta">
        <span className="lvl" style={{ color: score ? cfg.color : 'var(--auth-text-faint)' }}>{cfg.lvl || '—'}</span>
        <span className="hint">{cfg.hint}</span>
      </div>
    </div>
  );
}
