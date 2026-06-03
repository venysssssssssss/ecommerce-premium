import { describe, expect, it } from 'vitest';
import { contrastRatio, passesAA } from '../src/lib/contrast';

describe('FastShopping contrast tokens', () => {
  it('keeps primary text AA on admin backgrounds', () => {
    expect(passesAA('#111827', '#FFFFFF')).toBe(true);
    expect(passesAA('#4B5563', '#F8FAF7')).toBe(true);
  });

  it('keeps Signal Green usable for normal text on white', () => {
    expect(contrastRatio('#0B6B3A', '#FFFFFF')).toBeGreaterThanOrEqual(4.5);
  });

  it('keeps danger and warning text AA on tinted surfaces', () => {
    expect(passesAA('#C0392B', '#FFF1F0')).toBe(true);
    expect(passesAA('#9A5B00', '#FFF7E8')).toBe(true);
  });
});
