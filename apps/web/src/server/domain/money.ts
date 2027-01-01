function hasPrecision(value: number, digits: number): boolean {
  if (!Number.isFinite(value)) return false;
  const scaled = value * 10 ** digits;
  return Number.isSafeInteger(Math.round(scaled)) && Math.abs(scaled - Math.round(scaled)) < 1e-7;
}
export function hasTwoDecimalPlaces(value: number): boolean { return hasPrecision(value, 2); }
export function hasThreeDecimalPlaces(value: number): boolean { return hasPrecision(value, 3); }
