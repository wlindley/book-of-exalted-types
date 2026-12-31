import { describe, expect, it } from "vitest";
import { Sense, Senses, sense, senses } from "./index.js";

describe("Senses", () => {
  it("returns a shared frozen empty instance when called with no arguments", () => {
    const empty = senses();
    expect(empty).toBeInstanceOf(Senses);
    expect(empty.entries).toEqual([]);
    expect(Object.isFrozen(empty)).toBe(true);
    expect(Object.isFrozen(empty.entries)).toBe(true);
    expect(senses()).toBe(empty);
  });

  it("stores standard or custom senses as deeply frozen entries", () => {
    const custom = sense("Lifesense");
    const vision = senses({ entries: [{ sense: Sense.DARKVISION, range: 60 }] }).with(custom, 30);
    expect(vision.entries).toEqual([
      { sense: Sense.DARKVISION, range: 60 },
      { sense: custom, range: 30 },
    ]);
    expect(Object.isFrozen(vision.entries)).toBe(true);
    expect(Object.isFrozen(vision.entries[0])).toBe(true);
  });

  it("reports presence via has for present or absent senses", () => {
    const vision = senses().with(Sense.DARKVISION, 60);
    expect(vision.has(Sense.DARKVISION)).toBe(true);
    expect(vision.has(Sense.TRUESIGHT)).toBe(false);
  });

  it("returns configured range or zero when absent via rangeOf", () => {
    const custom = sense("Lifesense");
    const vision = senses().with(Sense.DARKVISION, 60).with(custom, 30);
    expect(vision.rangeOf(Sense.DARKVISION)).toBe(60);
    expect(vision.rangeOf(custom)).toBe(30);
    expect(vision.rangeOf(Sense.TRUESIGHT)).toBe(0);
  });

  it("updates an existing sense range in place preserving entry order", () => {
    const updated = senses()
      .with(Sense.BLINDSIGHT, 30)
      .with(Sense.DARKVISION, 60)
      .with(Sense.BLINDSIGHT, 60);
    expect(updated.entries).toEqual([
      { sense: Sense.BLINDSIGHT, range: 60 },
      { sense: Sense.DARKVISION, range: 60 },
    ]);
  });

  it("returns the same instance when updating a sense to its current range", () => {
    const vision = senses().with(Sense.DARKVISION, 60);
    expect(vision.with(Sense.DARKVISION, 60)).toBe(vision);
  });

  it("removes a sense cleanly", () => {
    const vision = senses().with(Sense.DARKVISION, 60).with(Sense.TRUESIGHT, 120);
    expect(vision.without(Sense.DARKVISION).entries).toEqual([
      { sense: Sense.TRUESIGHT, range: 120 },
    ]);
  });

  it("returns the same instance when removing an absent sense", () => {
    const vision = senses().with(Sense.DARKVISION, 60);
    expect(vision.without(Sense.TREMORSENSE)).toBe(vision);
  });

  it("deduplicates constructor entries keeping last range in first-seen position", () => {
    const constructed = new Senses({
      entries: [
        { sense: Sense.DARKVISION, range: 60 },
        { sense: Sense.BLINDSIGHT, range: 10 },
        { sense: Sense.DARKVISION, range: 120 },
      ],
    });
    expect(constructed.entries).toEqual([
      { sense: Sense.DARKVISION, range: 120 },
      { sense: Sense.BLINDSIGHT, range: 10 },
    ]);
  });

  it("round-trips through JSON serialization", () => {
    const original = senses().with(Sense.DARKVISION, 120).with(sense("Lifesense"), 30);
    expect(new Senses(JSON.parse(JSON.stringify(original)))).toEqual(original);
  });

  it("rejects zero range", () => {
    expect(() => senses().with(Sense.DARKVISION, 0)).toThrow(RangeError);
  });

  it("rejects negative range", () => {
    expect(() => senses().with(Sense.DARKVISION, -30)).toThrow(RangeError);
  });

  it("rejects non-integer range", () => {
    expect(() => senses().with(Sense.DARKVISION, 30.5)).toThrow(RangeError);
  });
});
