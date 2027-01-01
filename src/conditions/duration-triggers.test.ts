import { describe, expect, it } from "vitest";
import { ConcentrationDuration, RestDuration, TurnDuration } from "../duration/index.js";
import { Condition, Conditions, conditions } from "./index.js";

describe("TurnDuration, RestDuration, and ConcentrationDuration", () => {
  it("expires default 1-turn TurnDuration on matching actorId and phase", () => {
    const state = conditions().withCondition(Condition.STUNNED, { duration: new TurnDuration("monk-1", "end") });
    expect(state.advanceTurn("monk-1", "end").has(Condition.STUNNED)).toBe(false);
  });

  it("decrements multi-turn TurnDuration on matching actorId and phase", () => {
    const state = conditions().withCondition(Condition.STUNNED, { duration: new TurnDuration("monk-1", "end", 2) });
    expect(state.advanceTurn("monk-1", "end").entries[0]!.duration).toEqual(new TurnDuration("monk-1", "end", 1));
  });

  it("leaves TurnDuration unchanged on mismatched phase or actorId", () => {
    const state = conditions().withCondition(Condition.STUNNED, { duration: new TurnDuration("monk-1", "end") });
    expect(state.advanceTurn("monk-1", "start")).toBe(state);
    expect(state.advanceTurn("other-1", "end")).toBe(state);
  });

  it("rejects blank actorId on TurnDuration", () => {
    expect(() => new TurnDuration("   ", "end")).toThrow(RangeError);
  });

  it("rejects zero turnsRemaining on TurnDuration", () => {
    expect(() => new TurnDuration("monk-1", "end", 0)).toThrow(RangeError);
  });

  it("rejects blank actorId on advanceTurn", () => {
    expect(() => conditions().advanceTurn("   ", "start")).toThrow(RangeError);
  });

  it("expires short and any RestDuration on short rest while keeping long-only entries", () => {
    const state = conditions()
      .withCondition(Condition.BLINDED, { duration: new RestDuration("short") })
      .withCondition(Condition.DEAFENED, { duration: new RestDuration("long") })
      .withCondition(Condition.POISONED, { duration: new RestDuration("any") });
    const after = state.finishRest("short");
    expect(after.has(Condition.BLINDED)).toBe(false);
    expect(after.has(Condition.DEAFENED)).toBe(true);
    expect(after.has(Condition.POISONED)).toBe(false);
  });

  it("expires long and any RestDuration on long rest while keeping short-only entries", () => {
    const state = conditions()
      .withCondition(Condition.BLINDED, { duration: new RestDuration("short") })
      .withCondition(Condition.DEAFENED, { duration: new RestDuration("long") })
      .withCondition(Condition.POISONED, { duration: new RestDuration("any") });
    const after = state.finishRest("long");
    expect(after.has(Condition.BLINDED)).toBe(true);
    expect(after.has(Condition.DEAFENED)).toBe(false);
    expect(after.has(Condition.POISONED)).toBe(false);
  });

  it("leaves Exhaustion unchanged on short rest", () => {
    const state = conditions().withExhaustion(2);
    expect(state.finishRest("short")).toBe(state);
  });

  it("reduces Exhaustion by 1 on long rest", () => {
    expect(conditions().withExhaustion(2).finishRest("long").exhaustion).toBe(1);
  });

  it("reduces Exhaustion by 1 on long rest even when immune to Exhaustion", () => {
    expect(conditions().withExhaustion(2).withImmunity(Condition.EXHAUSTION).finishRest("long").exhaustion).toBe(1);
  });

  it("expires ConcentrationDuration for all effects of matching casterId", () => {
    const state = conditions()
      .withCondition(Condition.FRIGHTENED, { duration: new ConcentrationDuration("wizard-1", { effectId: "fear" }) })
      .withCondition(Condition.RESTRAINED, { duration: new ConcentrationDuration("wizard-1", { effectId: "web" }) })
      .withCondition(Condition.CHARMED, { duration: new ConcentrationDuration("bard-1") });
    const after = state.endConcentration("wizard-1");
    expect(after.has(Condition.FRIGHTENED)).toBe(false);
    expect(after.has(Condition.RESTRAINED)).toBe(false);
    expect(after.has(Condition.CHARMED)).toBe(true);
  });

  it("expires only matching effectId on endConcentration while keeping untagged and other effects", () => {
    const state = conditions()
      .withCondition(Condition.FRIGHTENED, { duration: new ConcentrationDuration("wizard-1", { effectId: "fear" }) })
      .withCondition(Condition.RESTRAINED, { duration: new ConcentrationDuration("wizard-1", { effectId: "web" }) })
      .withCondition(Condition.BLINDED, { duration: new ConcentrationDuration("wizard-1") });
    const after = state.endConcentration("wizard-1", "fear");
    expect(after.has(Condition.FRIGHTENED)).toBe(false);
    expect(after.has(Condition.RESTRAINED)).toBe(true);
    expect(after.has(Condition.BLINDED)).toBe(true);
  });

  it("ticks capped ConcentrationDuration with effectId via advanceTime", () => {
    const state = conditions().withCondition(Condition.FRIGHTENED, {
      duration: new ConcentrationDuration("wizard-1", { effectId: "fear-1", duration: { rounds: 2 } }),
    });
    expect(state.advanceTime({ rounds: 1 }).entries[0]!.duration).toEqual(
      new ConcentrationDuration("wizard-1", { effectId: "fear-1", duration: 6 }),
    );
  });

  it("ticks capped ConcentrationDuration without effectId via advanceTime", () => {
    const state = conditions().withCondition(Condition.FRIGHTENED, {
      duration: new ConcentrationDuration("wizard-1", { duration: { rounds: 2 } }),
    });
    expect(state.advanceTime({ rounds: 1 }).entries[0]!.duration).toEqual(
      new ConcentrationDuration("wizard-1", { duration: 6 }),
    );
  });

  it("expires capped ConcentrationDuration when remainingSeconds reaches 0", () => {
    const state = conditions().withCondition(Condition.FRIGHTENED, {
      duration: new ConcentrationDuration("wizard-1", { duration: { rounds: 1 } }),
    });
    expect(state.advanceTime({ rounds: 1 }).has(Condition.FRIGHTENED)).toBe(false);
  });

  it("returns the same ConcentrationDuration when advanceTime receives 0", () => {
    const capped = new ConcentrationDuration("wizard-1", { duration: { rounds: 2 } });
    expect(capped.advanceTime(0)).toBe(capped);
  });

  it("leaves uncapped ConcentrationDuration unchanged on advanceTime", () => {
    const uncapped = conditions().withCondition(Condition.CHARMED, { duration: new ConcentrationDuration("bard-1") });
    expect(uncapped.advanceTime({ hours: 1 })).toBe(uncapped);
  });

  it("rejects negative seconds on ConcentrationDuration.advanceTime", () => {
    expect(() => new ConcentrationDuration("wizard-1", { duration: 12 }).advanceTime(-1)).toThrow(RangeError);
  });

  it("rejects blank casterId on ConcentrationDuration", () => {
    expect(() => new ConcentrationDuration("   ")).toThrow(RangeError);
  });

  it("rejects blank effectId on ConcentrationDuration", () => {
    expect(() => new ConcentrationDuration("wizard-1", { effectId: "  " })).toThrow(RangeError);
  });

  it("rejects blank actorId on TurnDuration.advanceTurn", () => {
    expect(() => new TurnDuration("monk-1", "end").advanceTurn("   ", "end")).toThrow(RangeError);
  });

  it("rejects blank casterId on ConcentrationDuration.endConcentration", () => {
    expect(() => new ConcentrationDuration("wizard-1").endConcentration("   ")).toThrow(RangeError);
  });

  it("rejects blank effectId on ConcentrationDuration.endConcentration", () => {
    expect(() => new ConcentrationDuration("wizard-1").endConcentration("wizard-1", "  ")).toThrow(RangeError);
  });

  it("rejects blank casterId on endConcentration", () => {
    expect(() => conditions().endConcentration("   ")).toThrow(RangeError);
  });

  it("rejects blank effectId on endConcentration", () => {
    expect(() => conditions().endConcentration("wizard-1", "  ")).toThrow(RangeError);
  });

  it("rejects blank actorId on RestDuration.advanceTurn", () => {
    expect(() => new RestDuration("short").advanceTurn("   ", "end")).toThrow(RangeError);
  });

  it("rejects blank casterId on RestDuration.endConcentration", () => {
    expect(() => new RestDuration("short").endConcentration("   ")).toThrow(RangeError);
  });

  it("rejects blank effectId on RestDuration.endConcentration", () => {
    expect(() => new RestDuration("short").endConcentration("wizard-1", "   ")).toThrow(RangeError);
  });

  it("deduplicates identical TurnDuration entries", () => {
    const turn = conditions().withCondition(Condition.STUNNED, { duration: new TurnDuration("monk-1", "end") });
    expect(turn.withCondition(Condition.STUNNED, { duration: new TurnDuration("monk-1", "end") })).toBe(turn);
  });

  it("deduplicates identical RestDuration entries", () => {
    const rest = conditions().withCondition(Condition.BLINDED, { duration: new RestDuration("short") });
    expect(rest.withCondition(Condition.BLINDED, { duration: new RestDuration("short") })).toBe(rest);
  });

  it("deduplicates identical ConcentrationDuration entries", () => {
    const conc = conditions().withCondition(Condition.CHARMED, { duration: new ConcentrationDuration("bard-1") });
    expect(conc.withCondition(Condition.CHARMED, { duration: new ConcentrationDuration("bard-1") })).toBe(conc);
  });

  it("leaves unrelated duration kinds unchanged on advanceTurn", () => {
    const state = conditions().withCondition(Condition.PRONE);
    expect(state.advanceTurn("pc-1", "end")).toBe(state);
  });

  it("leaves unrelated duration kinds unchanged on finishRest", () => {
    const state = conditions().withCondition(Condition.PRONE);
    expect(state.finishRest("short")).toBe(state);
  });

  it("leaves unrelated duration kinds unchanged on endConcentration", () => {
    const state = conditions().withCondition(Condition.PRONE);
    expect(state.endConcentration("pc-1")).toBe(state);
  });

  it("round-trips TurnDuration, RestDuration, and ConcentrationDuration through JSON and Conditions", () => {
    const original = conditions()
      .withCondition(Condition.STUNNED, { duration: new TurnDuration("monk-1", "end", 2) })
      .withCondition(Condition.BLINDED, { duration: new RestDuration("any") })
      .withCondition(Condition.FRIGHTENED, { duration: new ConcentrationDuration("wizard-1", { effectId: "fear-1", duration: { minutes: 1 } }) })
      .withCondition(Condition.CHARMED, { duration: new ConcentrationDuration("bard-1") });
    expect(new Conditions(JSON.parse(JSON.stringify(original)))).toEqual(original);
  });

  it("defaults omitted turnsRemaining to 1 when deserializing TurnDuration", () => {
    const restored = new Conditions({
      entries: [{ condition: Condition.STUNNED, duration: { kind: "until-turn", actorId: "m", phase: "end" } }],
    });
    expect(restored.entries[0]!.duration).toEqual(new TurnDuration("m", "end", 1));
  });

  it("trims actorId on TurnDuration constructor", () => {
    expect(new TurnDuration("  monk-1  ", "end").actorId).toBe("monk-1");
  });

  it("trims actorId when matching TurnDuration.advanceTurn", () => {
    expect(new TurnDuration("monk-1", "end").advanceTurn("  monk-1  ", "end")).toBeUndefined();
  });

  it("trims actorId when matching Conditions.advanceTurn", () => {
    const state = conditions().withCondition(Condition.STUNNED, { duration: new TurnDuration("monk-1", "end") });
    expect(state.advanceTurn("  monk-1  ", "end").has(Condition.STUNNED)).toBe(false);
  });

  it("trims casterId on ConcentrationDuration constructor", () => {
    expect(new ConcentrationDuration("  wizard-1  ").casterId).toBe("wizard-1");
  });

  it("trims effectId on ConcentrationDuration constructor", () => {
    expect(new ConcentrationDuration("wizard-1", { effectId: "  fear  " }).effectId).toBe("fear");
  });

  it("trims casterId when matching ConcentrationDuration.endConcentration", () => {
    expect(new ConcentrationDuration("wizard-1").endConcentration("  wizard-1  ")).toBeUndefined();
  });

  it("trims effectId when matching ConcentrationDuration.endConcentration", () => {
    const duration = new ConcentrationDuration("wizard-1", { effectId: "fear" });
    expect(duration.endConcentration("wizard-1", "  fear  ")).toBeUndefined();
  });

  it("trims casterId when matching Conditions.endConcentration", () => {
    const state = conditions().withCondition(Condition.FRIGHTENED, { duration: new ConcentrationDuration("wizard-1") });
    expect(state.endConcentration("  wizard-1  ").has(Condition.FRIGHTENED)).toBe(false);
  });

  it("trims effectId when matching Conditions.endConcentration", () => {
    const state = conditions().withCondition(Condition.FRIGHTENED, {
      duration: new ConcentrationDuration("wizard-1", { effectId: "fear" }),
    });
    expect(state.endConcentration("wizard-1", "  fear  ").has(Condition.FRIGHTENED)).toBe(false);
  });
});
