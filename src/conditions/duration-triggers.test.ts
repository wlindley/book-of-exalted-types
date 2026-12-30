import { describe, expect, it } from "vitest";
import {
  Condition, Conditions, ConcentrationDuration, RestDuration, TurnDuration, conditions,
} from "./index.js";

describe("TurnDuration, RestDuration, and ConcentrationDuration", () => {
  it("expires TurnDuration only on matching actorId and phase after turnsRemaining reaches 0", () => {
    const state = conditions().withCondition(Condition.STUNNED, { duration: new TurnDuration("monk-1", "end", 2) });
    expect(state.advanceTurn("monk-1", "start")).toBe(state);
    expect(state.advanceTurn("other-1", "end")).toBe(state);
    const afterOne = state.advanceTurn("monk-1", "end");
    expect(afterOne.entries[0]!.duration).toEqual(new TurnDuration("monk-1", "end", 1));
    expect(afterOne.advanceTurn("monk-1", "end").has(Condition.STUNNED)).toBe(false);
  });

  it("rejects blank actorId or zero turnsRemaining on TurnDuration and advanceTurn", () => {
    expect(() => new TurnDuration("   ", "end")).toThrow(RangeError);
    expect(() => new TurnDuration("monk-1", "end", 0)).toThrow(RangeError);
    expect(() => conditions().advanceTurn("   ", "start")).toThrow(RangeError);
  });

  it("expires RestDuration according to short, long, and any rest expiry", () => {
    const state = conditions()
      .withCondition(Condition.BLINDED, { source: "ShortOnly", duration: new RestDuration("short") })
      .withCondition(Condition.DEAFENED, { source: "LongOnly", duration: new RestDuration("long") })
      .withCondition(Condition.POISONED, { source: "AnyRest", duration: new RestDuration("any") });
    const afterShort = state.finishRest("short");
    expect([afterShort.has(Condition.BLINDED), afterShort.has(Condition.DEAFENED), afterShort.has(Condition.POISONED)]).toEqual([false, true, false]);
    const afterLong = state.finishRest("long");
    expect([afterLong.has(Condition.BLINDED), afterLong.has(Condition.DEAFENED), afterLong.has(Condition.POISONED)]).toEqual([true, false, false]);
  });

  it("reduces Exhaustion by 1 on Long Rest even when immune to Exhaustion", () => {
    const state = conditions().withExhaustion(2).withImmunity(Condition.EXHAUSTION);
    expect(state.finishRest("short")).toBe(state);
    expect(state.finishRest("long").exhaustion).toBe(1);
  });

  it("expires ConcentrationDuration on matching casterId and optional effectId", () => {
    const state = conditions()
      .withCondition(Condition.FRIGHTENED, { source: "Fear", duration: new ConcentrationDuration("wizard-1", { effectId: "fear-1" }) })
      .withCondition(Condition.RESTRAINED, { source: "Web", duration: new ConcentrationDuration("wizard-1", { effectId: "web-1" }) });
    expect(state.endConcentration("other-1")).toBe(state);
    const afterFear = state.endConcentration("wizard-1", "fear-1");
    expect(afterFear.has(Condition.FRIGHTENED)).toBe(false);
    expect(afterFear.has(Condition.RESTRAINED)).toBe(true);
    expect(state.endConcentration("wizard-1").entries).toEqual([]);
  });

  it("ticks capped ConcentrationDuration via advanceTime while preserving effectId and expires at 0", () => {
    const state = conditions().withCondition(Condition.FRIGHTENED, {
      duration: new ConcentrationDuration("wizard-1", { effectId: "fear-1", duration: { rounds: 2 } }),
    });
    const ticked = state.advanceTime({ rounds: 1 });
    expect(ticked.entries[0]!.duration).toEqual(new ConcentrationDuration("wizard-1", { effectId: "fear-1", remainingSeconds: 6 }));
    expect(ticked.advanceTime({ rounds: 1 }).has(Condition.FRIGHTENED)).toBe(false);
  });

  it("ticks capped ConcentrationDuration without effectId via advanceTime", () => {
    const state = conditions().withCondition(Condition.FRIGHTENED, {
      duration: new ConcentrationDuration("wizard-1", { duration: { rounds: 2 } }),
    });
    expect(state.advanceTime({ rounds: 1 }).entries[0]!.duration).toEqual(
      new ConcentrationDuration("wizard-1", { remainingSeconds: 6 }),
    );
  });

  it("leaves uncapped ConcentrationDuration unchanged on advanceTime", () => {
    const state = conditions().withCondition(Condition.CHARMED, { duration: new ConcentrationDuration("bard-1") });
    expect(state.advanceTime({ hours: 1 })).toBe(state);
  });

  it("rejects blank casterId or blank effectId on ConcentrationDuration and endConcentration", () => {
    expect(() => new ConcentrationDuration("   ")).toThrow(RangeError);
    expect(() => new ConcentrationDuration("wizard-1", { effectId: "  " })).toThrow(RangeError);
    expect(() => conditions().endConcentration("   ")).toThrow(RangeError);
    expect(() => conditions().endConcentration("wizard-1", "  ")).toThrow(RangeError);
  });

  it("deduplicates identical TurnDuration, RestDuration, and ConcentrationDuration entries", () => {
    const turn = conditions().withCondition(Condition.STUNNED, { duration: new TurnDuration("monk-1", "end") });
    expect(turn.withCondition(Condition.STUNNED, { duration: new TurnDuration("monk-1", "end") })).toBe(turn);
    const rest = conditions().withCondition(Condition.BLINDED, { duration: new RestDuration("short") });
    expect(rest.withCondition(Condition.BLINDED, { duration: new RestDuration("short") })).toBe(rest);
    const conc = conditions().withCondition(Condition.CHARMED, { duration: new ConcentrationDuration("bard-1") });
    expect(conc.withCondition(Condition.CHARMED, { duration: new ConcentrationDuration("bard-1") })).toBe(conc);
  });

  it("leaves unrelated duration kinds unchanged on advanceTurn, finishRest, and endConcentration", () => {
    const state = conditions().withCondition(Condition.PRONE);
    expect(state.advanceTurn("pc-1", "end")).toBe(state);
    expect(state.finishRest("short")).toBe(state);
    expect(state.endConcentration("pc-1")).toBe(state);
  });

  it("round-trips TurnDuration, RestDuration, and ConcentrationDuration through JSON and Conditions", () => {
    const original = conditions()
      .withCondition(Condition.STUNNED, { duration: new TurnDuration("monk-1", "end", 2) })
      .withCondition(Condition.BLINDED, { duration: new RestDuration("any") })
      .withCondition(Condition.FRIGHTENED, { duration: new ConcentrationDuration("wizard-1", { effectId: "fear-1", remainingSeconds: 60 }) });
    const restored = new Conditions(JSON.parse(JSON.stringify(original)));
    expect(restored).toEqual(original);
    expect(restored.entries[0]!.duration).toBeInstanceOf(TurnDuration);
    expect(restored.entries[1]!.duration).toBeInstanceOf(RestDuration);
    expect(restored.entries[2]!.duration).toBeInstanceOf(ConcentrationDuration);
  });
});
