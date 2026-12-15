import { describe, expect, it } from 'vitest';
import { parseImprint } from '../src/legal/imprint';

describe('imprint.json (Phase 138)', () => {
  const valid = { name: ' Erika Muster ', address: ['Weg 1', '12345 Ort'], email: 'a@b.de' };

  it('übernimmt vollständige Angaben, Leerzeichen am Rand weg', () => {
    expect(parseImprint(valid)).toEqual({ name: 'Erika Muster', address: ['Weg 1', '12345 Ort'], email: 'a@b.de' });
  });

  it('Unvollständiges gilt als nicht hinterlegt', () => {
    expect(parseImprint(null)).toBeNull();
    expect(parseImprint({ ...valid, name: '' })).toBeNull();
    expect(parseImprint({ ...valid, email: undefined })).toBeNull();
    expect(parseImprint({ ...valid, address: [] })).toBeNull();
    expect(parseImprint({ ...valid, address: ['Weg 1', 3] })).toBeNull();
    expect(parseImprint({ ...valid, address: 'Weg 1' })).toBeNull();
  });
});
