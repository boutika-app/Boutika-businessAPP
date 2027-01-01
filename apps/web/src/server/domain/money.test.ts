import { describe, expect, it } from "vitest";
import { hasThreeDecimalPlaces, hasTwoDecimalPlaces } from "./money";
describe("database decimal precision", () => {
  it("accepts currency with at most two fractional digits", () => {
    expect(hasTwoDecimalPlaces(0)).toBe(true);
    expect(hasTwoDecimalPlaces(125)).toBe(true);
    expect(hasTwoDecimalPlaces(12.34)).toBe(true);
    expect(hasTwoDecimalPlaces(0.1 + 0.2)).toBe(true);
    expect(hasTwoDecimalPlaces(12.345)).toBe(false);
  });
  it("accepts stock quantities with at most three fractional digits", () => {
    expect(hasThreeDecimalPlaces(1)).toBe(true);
    expect(hasThreeDecimalPlaces(1.125)).toBe(true);
    expect(hasThreeDecimalPlaces(1.1255)).toBe(false);
  });
  it("rejects non-finite values", () => {
    expect(hasTwoDecimalPlaces(Number.NaN)).toBe(false);
    expect(hasThreeDecimalPlaces(Number.POSITIVE_INFINITY)).toBe(false);
  });
});
