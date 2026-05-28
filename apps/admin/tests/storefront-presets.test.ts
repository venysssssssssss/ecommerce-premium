import { describe, expect, it } from 'vitest';
import { createStoreSettingsFromPreset, STOREFRONT_PRESETS } from '@/lib/storefront-presets';

describe('storefront presets', () => {
  it('provides the three root templates plus custom', () => {
    expect(STOREFRONT_PRESETS.map((preset) => preset.template)).toEqual([
      'hangar',
      'obra',
      'bossa',
      'custom',
    ]);
  });

  it('creates a valid settings payload from a preset', () => {
    const settings = createStoreSettingsFromPreset('bossa');

    expect(settings.theme.template).toBe('bossa');
    expect(settings.theme.fonts.display).toBe('DM Serif Display');
    expect(settings.merch.proof_module).toBe('ingredient');
    expect(settings.merch.payment_priority).toEqual(['pix', 'card', 'boleto']);
  });
});
