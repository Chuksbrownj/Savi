import { approximateEtaMinutes, distanceKm, validCoordinate } from '../geo';

describe('location helpers', () => {
  it('validates latitude and longitude boundaries', () => {
    expect(validCoordinate({ lat: 6.5244, lng: 3.3792 })).toBe(true);
    expect(validCoordinate({ lat: 91, lng: 3 })).toBe(false);
    expect(validCoordinate({ lat: 6, lng: 181 })).toBe(false);
  });

  it('returns zero distance for the same point', () => {
    expect(distanceKm({ lat: 6.5244, lng: 3.3792 }, { lat: 6.5244, lng: 3.3792 })).toBeCloseTo(0, 6);
  });

  it('calculates a plausible Lagos distance', () => {
    const km = distanceKm({ lat: 6.5244, lng: 3.3792 }, { lat: 6.6018, lng: 3.3515 });
    expect(km).toBeGreaterThan(5);
    expect(km).toBeLessThan(15);
  });

  it('rejects invalid ETA distances', () => {
    expect(approximateEtaMinutes(-1)).toBeNull();
    expect(approximateEtaMinutes(Number.NaN)).toBeNull();
  });

  it('returns at least one minute for valid distances', () => {
    expect(approximateEtaMinutes(0)).toBe(1);
    expect(approximateEtaMinutes(22, 22)).toBe(60);
  });
});
