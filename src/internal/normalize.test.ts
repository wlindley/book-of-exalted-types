import { describe, expect, it } from "vitest";
import { normalizeName, toArray } from "./normalize.js";

describe("normalizeName", () => {
  it("trims, lowercases, and collapses internal whitespace", () => {
    expect(normalizeName("  Sleight   Of\tHand ", "skill")).toBe("sleight of hand");
  });

  it("rejects whitespace-only names", () => {
    expect(() => normalizeName("   ", "skill")).toThrow(RangeError);
  });
});

describe("toArray", () => {
  it("wraps a single value in a one-element array", () => {
    expect(toArray("axe")).toEqual(["axe"]);
  });

  it("returns an existing array as-is", () => {
    const items = ["axe", "bow"] as const;
    expect(toArray(items)).toBe(items);
  });
});
