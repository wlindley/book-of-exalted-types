import { describe, expect, it } from "vitest";
import { D4 } from "../dice/index.js";
import { sequenceRng } from "../testing/sequence-rng.js";
import {
  D20RollSlot,
  D20Test,
  D20TestResolver,
  D20TestResult,
  DiceModifierSpec,
  FlatModifierSpec,
  InitialD20Step,
  RerollFacesRule,
  SingleDiePolicy,
  d20Test,
  type D20SelectionPolicy,
} from "./index.js";

describe("d20-test core end-to-end", () => {
  it("resolves a basic 1d20 test through D20TestResolver", async () => {
    const test = d20Test();
    const result = await new D20TestResolver(sequenceRng([14])).resolve(test);
    expect(test).toBeInstanceOf(D20Test);
    expect(result).toBeInstanceOf(D20TestResult);
    expect(result.slots).toHaveLength(1);
    expect(result.slots[0]).toBeInstanceOf(D20RollSlot);
    expect(result.slots[0]?.steps[0]).toBeInstanceOf(InitialD20Step);
    expect(result.selectedSlotIndex).toBe(0);
    expect(result.selectedSlot.initialValue).toBe(14);
    expect(result.rawD20).toBe(14);
    expect(result.effectiveD20).toBe(14);
    expect(result.isNatural1).toBe(false);
    expect(result.isNatural20).toBe(false);
    expect(result.total).toBe(14);
    expect(result.context).toBeUndefined();
  });

  it("constructs D20Test with only context and defaults frozen optional init fields", () => {
    const test = new D20Test({ context: { actorId: "a1" } });

    expect(test.context).toEqual({ actorId: "a1" });
    expect(test.modifiers).toEqual([]);
    expect(Object.isFrozen(test.modifiers)).toBe(true);
    expect(test.advantageSources).toEqual([]);
    expect(Object.isFrozen(test.advantageSources)).toBe(true);
    expect(test.disadvantageSources).toEqual([]);
    expect(Object.isFrozen(test.disadvantageSources)).toBe(true);
    expect(test.customSelectionPolicy).toBeUndefined();
    expect(test.floors).toEqual([]);
    expect(Object.isFrozen(test.floors)).toBe(true);
    expect(test.rerollRules).toEqual([]);
    expect(Object.isFrozen(test.rerollRules)).toBe(true);
    expect(test.fixedD20).toBeUndefined();
  });

  it.each([
    "modifiers",
    "advantageSources",
    "disadvantageSources",
    "floors",
    "rerollRules",
  ] as const)("rejects runtime null %s on D20Test construction", (field) => {
    expect(() => new D20Test({ context: undefined, [field]: null as never })).toThrow(TypeError);
  });

  it.each([
    "modifiers",
    "advantageSources",
    "disadvantageSources",
    "floors",
    "rerollRules",
  ] as const)("rejects non-array %s on D20Test construction", (field) => {
    expect(() => new D20Test({ context: undefined, [field]: "ab" as never })).toThrow(TypeError);
  });

  it.each(["customSelectionPolicy", "fixedD20"] as const)(
    "rejects runtime null %s on D20Test construction",
    (field) => {
      expect(() => new D20Test({ context: undefined, [field]: null as never })).toThrow(TypeError);
    },
  );

  it("constructs D20TestResult with minimal init and defaults frozen optional fields", () => {
    const result = new D20TestResult({
      slots: [new D20RollSlot([new InitialD20Step(14)])],
      selectionPolicy: new SingleDiePolicy(),
      context: { actorId: "a1" },
    });

    expect(result.floor).toBeUndefined();
    expect(result.modifiers).toEqual([]);
    expect(Object.isFrozen(result.modifiers)).toBe(true);
    expect(result.total).toBe(14);
    expect(result.context).toEqual({ actorId: "a1" });
  });

  it.each([null, "ab"])("rejects %j modifiers on D20TestResult construction", (badModifiers) => {
    expect(
      () =>
        new D20TestResult({
          slots: [new D20RollSlot([new InitialD20Step(14)])],
          selectionPolicy: new SingleDiePolicy(),
          modifiers: badModifiers as never,
          context: undefined,
        }),
    ).toThrow(TypeError);
  });

  it("rejects runtime null floor on D20TestResult construction", () => {
    expect(
      () =>
        new D20TestResult({
          slots: [new D20RollSlot([new InitialD20Step(14)])],
          selectionPolicy: new SingleDiePolicy(),
          floor: null as never,
          context: undefined,
        }),
    ).toThrow(TypeError);
  });

  it("exposes inspectable, JSON-serializable modifiers on D20Test", () => {
    const test = d20Test({ actorId: "a1" })
      .plus(4, "Dexterity")
      .plus(1, D4, "Guidance");

    expect(test.modifiers).toHaveLength(2);
    expect(test.modifiers[0]).toBeInstanceOf(FlatModifierSpec);
    expect(test.modifiers[1]).toBeInstanceOf(DiceModifierSpec);
    expect(JSON.parse(JSON.stringify(test)).modifiers).toEqual([
      { kind: "flat", value: 4, source: "Dexterity" },
      { kind: "dice", count: 1, die: { sides: 4 }, sign: 1, source: "Guidance" },
    ]);
  });

  it("rejects a D20RollSlot constructed with no roll steps", () => {
    expect(() => new D20RollSlot([])).toThrow(RangeError);
  });

  it("rejects a D20TestResult constructed with no D20RollSlot entries", () => {
    const policy: D20SelectionPolicy = { dieCount: 1, selectSlot: () => 0 };
    expect(
      () =>
        new D20TestResult({
          slots: [],
          selectionPolicy: policy,
          context: undefined,
        }),
    ).toThrow(RangeError);
  });

  it("detects natural 1", async () => {
    const result = await new D20TestResolver(sequenceRng([1])).resolve(d20Test());
    expect(result.rawD20).toBe(1);
    expect(result.isNatural1).toBe(true);
    expect(result.isNatural20).toBe(false);
  });

  it("detects natural 20", async () => {
    const result = await new D20TestResolver(sequenceRng([20])).resolve(d20Test());
    expect(result.rawD20).toBe(20);
    expect(result.isNatural1).toBe(false);
    expect(result.isNatural20).toBe(true);
  });

  it("preserves typed context and updates it immutably via withContext", async () => {
    const base = d20Test({ actorId: "a1" });
    const updated = base.withContext({ actorId: "a2", tag: 2 });
    const resolver = new D20TestResolver(sequenceRng([9, 15]));
    const first = await resolver.resolve(base);
    const second = await resolver.resolve(updated);
    expect(first.context).toEqual({ actorId: "a1" });
    expect(second.context).toEqual({ actorId: "a2", tag: 2 });
  });

  it("supports per-call rng override", async () => {
    const resolver = new D20TestResolver();
    const result = await resolver.resolve(d20Test(), { rng: sequenceRng([13]) });
    expect(result.total).toBe(13);
  });

  it("defaults rng to SystemRandom", async () => {
    const result = await new D20TestResolver().resolve(d20Test());
    expect(result.rawD20).toBeGreaterThanOrEqual(1);
    expect(result.rawD20).toBeLessThanOrEqual(20);
  });

  it("serializes a populated D20Test cleanly to JSON", () => {
    const test = d20Test({ actorId: "a1" })
      .plus(4, "Dexterity")
      .withAdvantage(3, "Elven Accuracy")
      .withDisadvantage("Poisoned")
      .withFloor(10, "Reliable Talent")
      .withRerollRule(new RerollFacesRule([1], { source: "Halfling Luck" }))
      .withFixedD20(18, "Portent");

    expect(JSON.parse(JSON.stringify(test))).toEqual({
      context: { actorId: "a1" },
      modifiers: [{ kind: "flat", value: 4, source: "Dexterity" }],
      advantageSources: [{ count: 3, source: "Elven Accuracy" }],
      disadvantageSources: [{ count: 2, source: "Poisoned" }],
      floors: [{ minValue: 10, source: "Reliable Talent" }],
      rerollRules: [{ kind: "reroll-faces", faces: [1], maxRerolls: 1, source: "Halfling Luck" }],
      fixedD20: { value: 18, source: "Portent" },
    });
  });

  it("serializes D20TestResult cleanly to JSON", async () => {
    const test = d20Test({ actorId: "a1" })
      .plus(4, "Dexterity")
      .plus(1, D4, "Guidance")
      .withFloor(10, "Reliable Talent");
    const result = (await new D20TestResolver(sequenceRng([7, 3])).resolve(test))
      .rerollDie(0, { rng: sequenceRng([12]), source: "Heroic Inspiration" })
      .replaceDie(0, 18, "Portent");

    expect(JSON.parse(JSON.stringify(result))).toEqual({
      slots: [
        {
          steps: [
            { kind: "initial", value: 7 },
            { kind: "reroll", value: 12, source: "Heroic Inspiration" },
            { kind: "replaced", value: 18, source: "Portent" },
          ],
        },
      ],
      selectionPolicy: { kind: "single", dieCount: 1 },
      floor: { minValue: 10, source: "Reliable Talent" },
      modifiers: [
        { kind: "flat", value: 4, source: "Dexterity" },
        { kind: "dice", die: { sides: 4 }, rolls: [3], sign: 1, source: "Guidance" },
      ],
      context: { actorId: "a1" },
    });
  });
});
