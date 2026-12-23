import { expect, it } from 'vitest';
import { createMaterials } from '@/features/town/engine/materials';
import { MOODS } from '@/features/town/engine/sky';

it('leaves the windows of the alley dark at noon while the café is lit', () => {
    const materials = createMaterials();
    materials.follow(MOODS.night, 1);
    materials.follow(MOODS.noon, 1);
    expect(materials.glow.emissiveIntensity).toBe(0);
    expect(materials.lamp.emissiveIntensity).toBe(0.85);
    materials.dispose();
});
