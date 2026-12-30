import { describe, expect, it } from "vitest";
import { Condition, Conditions, ConcentrationDuration, RestDuration, TurnDuration, conditions } from "./index.js";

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
  it("rejects blank actorId on TurnDuration", () => { expect(() => new TurnDuration("   ", "end")).toThrow(RangeError); });
  it("rejects zero turnsRemaining on TurnDuration", () => { expect(() => new TurnDuration("monk-1", "end", 0)).toThrow(RangeError); });
  it("rejects blank actorId on advanceTurn", () => { expect(() => conditions().advanceTurn("   ", "start")).toThrow(RangeError); });

  it("expires short and any RestDuration on short rest while keeping long-only entries", () => {
    const state = conditions()
      .withCondition(Condition.BLINDED, { duration: new RestDuration("short") })
      .withCondition(Condition.DEAFENED, { duration: new RestDuration("long") })
      .withCondition(Condition.POISONED, { duration: new RestDuration("any") });
    const after = state.finishRest("short");
    expect([after.has(Condition.BLINDED), after.has(Condition.DEAFENED), after.has(Condition.POISONED)]).toEqual([false, true, false]);
  });
  it("expires long and any RestDuration on long rest while keeping short-only entries", () => {
    const state = conditions()
      .withCondition(Condition.BLINDED, { duration: new RestDuration("short") })
      .withCondition(Condition.DEAFENED, { duration: new RestDuration("long") })
      .withCondition(Condition.POISONED, { duration: new RestDuration("any") });
    const after = state.finishRest("long");
    expect([after.has(Condition.BLINDED), after.has(Condition.DEAFENED), after.has(Condition.POISONED)]).toEqual([true, false, false]);
  });
  it("leaves Exhaustion unchanged on short rest", () => {
    const state = conditions().withExhaustion(2);
    expect(state.finishRest("short")).toBe(state);
  });
  it("reduces Exhaustion by 1 on long rest even when immune to Exhaustion", () => {
    expect(conditions().withExhaustion(2).withImmunity(Condition.EXHAUSTION).finishRest("long").exhaustion).toBe(1);
  });

  it("expires ConcentrationDuration for all effects of matching casterId", () => {
    const state = conditions()
      .withCondition(Condition.FRIGHTENED, { duration: new ConcentrationDuration("wizard-1", { effectId: "fear" }) })
      .withCondition(Condition.CHARMED, { duration: new ConcentrationDuration("bard-1") });
    const after = state.endConcentration("wizard-1");
    expect([after.has(Condition.FRIGHTENED), after.has(Condition.CHARMED)]).toEqual([false, true]);
  });
  it("expires only matching effectId on endConcentration while keeping untagged and other effects", () => {
    const state = conditions()
      .withCondition(Condition.FRIGHTENED, { duration: new ConcentrationDuration("wizard-1", { effectId: "fear" }) })
      .withCondition(Condition.RESTRAINED, { duration: new ConcentrationDuration("wizard-1", { effectId: "web" }) })
      .withCondition(Condition.BLINDED, { duration: new ConcentrationDuration("wizard-1") });
    const after = state.endConcentration("wizard-1", "fear");
    expect([after.has(Condition.FRIGHTENED), after.has(Condition.RESTRAINED), after.has(Condition.BLINDED)]).toEqual([false, true, true]);
  });
  it("ticks capped ConcentrationDuration with effectId via advanceTime", () => {
    const state = conditions().withCondition(Condition.FRIGHTENED, { duration: new ConcentrationDuration("wizard-1", { effectId: "fear-1", remainingSeconds: 12 }) });
    expect(state.advanceTime({ rounds: 1 }).entries[0]!.duration).toEqual(new ConcentrationDuration("wizard-1", { effectId: "fear-1", remainingSeconds: 6 }));
  });
  it("ticks capped ConcentrationDuration without effectId via advanceTime", () => {
    const state = conditions().withCondition(Condition.FRIGHTENED, { duration: new ConcentrationDuration("wizard-1", { remainingSeconds: 12 }) });
    expect(state.advanceTime({ rounds: 1 }).entries[0]!.duration).toEqual(new ConcentrationDuration("wizard-1", { remainingSeconds: 6 }));
  });
  it("expires capped ConcentrationDuration when remainingSeconds reaches 0", () => {
    const state = conditions().withCondition(Condition.FRIGHTENED, { duration: new ConcentrationDuration("wizard-1", { remainingSeconds: 6 }) });
    expect(state.advanceTime({ rounds: 1 }).has(Condition.FRIGHTENED)).toBe(false);
  });
  it("returns the same ConcentrationDuration when advanceTime receives 0 or is uncapped", () => {
    const capped = new ConcentrationDuration("wizard-1", { remainingSeconds: 12 });
    expect(capped.advanceTime(0)).toBe(capped);
    const uncapped = conditions().withCondition(Condition.CHARMED, { duration: new ConcentrationDuration("bard-1") });
    expect(uncapped.advanceTime({ hours: 1 })).toBe(uncapped);
  });
  it("rejects negative seconds on ConcentrationDuration.advanceTime", () => { expect(() => new ConcentrationDuration("wizard-1", { remainingSeconds: 12 }).advanceTime(-1)).toThrow(RangeError); });
  it("rejects blank casterId on ConcentrationDuration", () => { expect(() => new ConcentrationDuration("   ")).toThrow(RangeError); });
  it("rejects blank effectId on ConcentrationDuration", () => { expect(() => new ConcentrationDuration("wizard-1", { effectId: "  " })).toThrow(RangeError); });
  it("rejects blank casterId on endConcentration", () => { expect(() => conditions().endConcentration("   ")).toThrow(RangeError); });
  it("rejects blank effectId on endConcentration", () => { expect(() => conditions().endConcentration("wizard-1", "  ")).toThrow(RangeError); });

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
    expect([state.advanceTurn("pc-1", "end"), state.finishRest("short"), state.endConcentration("pc-1")]).toEqual([state, state, state]);
  });
  it("round-trips TurnDuration, RestDuration, and ConcentrationDuration through JSON and Conditions", () => {
    const original = conditions()
      .withCondition(Condition.STUNNED, { duration: new TurnDuration("monk-1", "end", 2) })
      .withCondition(Condition.BLINDED, { duration: new RestDuration("any") })
      .withCondition(Condition.FRIGHTENED, { duration: new ConcentrationDuration("wizard-1", { effectId: "fear-1", remainingSeconds: 60 }) })
      .withCondition(Condition.CHARMED, { duration: new ConcentrationDuration("bard-1") });
    expect(new Conditions(JSON.parse(JSON.stringify(original)))).toEqual(original);
    expect(new Conditions({ entries: [{ condition: Condition.STUNNED, duration: { kind: "until-turn", actorId: "m", phase: "end" } }] }).entries[0]!.duration).toEqual(new TurnDuration("m", "end", 1));
  });
});
