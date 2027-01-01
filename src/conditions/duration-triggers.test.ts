import { describe, expect, it } from "vitest";
import {
  ConcentrationDuration,
  DurationKind,
  RestDuration,
  RestExpiry,
  RestType,
  TurnDuration,
  TurnPhase,
} from "../duration/index.js";
import { Condition, Conditions, conditions } from "./index.js";

describe("Conditions duration triggers", () => {
  it("expires default 1-turn TurnDuration on matching actorId and phase", () => {
    const state = conditions().withCondition(Condition.STUNNED, { duration: new TurnDuration("monk-1", TurnPhase.END) });
    expect(state.advanceTurn("monk-1", TurnPhase.END).has(Condition.STUNNED)).toBe(false);
  });

  it("decrements multi-turn TurnDuration on matching actorId and phase", () => {
    const state = conditions().withCondition(Condition.STUNNED, { duration: new TurnDuration("monk-1", TurnPhase.END, 2) });
    expect(state.advanceTurn("monk-1", TurnPhase.END).entries[0]!.duration).toEqual(new TurnDuration("monk-1", TurnPhase.END, 1));
  });

  it("leaves TurnDuration unchanged on mismatched phase or actorId", () => {
    const state = conditions().withCondition(Condition.STUNNED, { duration: new TurnDuration("monk-1", TurnPhase.END) });
    expect(state.advanceTurn("monk-1", TurnPhase.START)).toBe(state);
    expect(state.advanceTurn("other-1", TurnPhase.END)).toBe(state);
  });

  it("rejects blank actorId on advanceTurn", () => {
    expect(() => conditions().advanceTurn("   ", TurnPhase.START)).toThrow(RangeError);
  });

  it("expires short and any RestDuration on short rest while keeping long-only entries", () => {
    const state = conditions()
      .withCondition(Condition.BLINDED, { duration: new RestDuration(RestExpiry.SHORT) })
      .withCondition(Condition.DEAFENED, { duration: new RestDuration(RestExpiry.LONG) })
      .withCondition(Condition.POISONED, { duration: new RestDuration(RestExpiry.ANY) });
    const after = state.finishRest(RestType.SHORT);
    expect(after.has(Condition.BLINDED)).toBe(false);
    expect(after.has(Condition.DEAFENED)).toBe(true);
    expect(after.has(Condition.POISONED)).toBe(false);
  });

  it("expires long and any RestDuration on long rest while keeping short-only entries", () => {
    const state = conditions()
      .withCondition(Condition.BLINDED, { duration: new RestDuration(RestExpiry.SHORT) })
      .withCondition(Condition.DEAFENED, { duration: new RestDuration(RestExpiry.LONG) })
      .withCondition(Condition.POISONED, { duration: new RestDuration(RestExpiry.ANY) });
    const after = state.finishRest(RestType.LONG);
    expect(after.has(Condition.BLINDED)).toBe(true);
    expect(after.has(Condition.DEAFENED)).toBe(false);
    expect(after.has(Condition.POISONED)).toBe(false);
  });

  it("leaves Exhaustion unchanged on short rest", () => {
    const state = conditions().withExhaustion(2);
    expect(state.finishRest(RestType.SHORT)).toBe(state);
  });

  it("reduces Exhaustion by 1 on long rest", () => {
    expect(conditions().withExhaustion(2).finishRest(RestType.LONG).exhaustion).toBe(1);
  });

  it("reduces Exhaustion by 1 on long rest even when immune to Exhaustion", () => {
    expect(conditions().withExhaustion(2).withImmunity(Condition.EXHAUSTION).finishRest(RestType.LONG).exhaustion).toBe(1);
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

  it("leaves uncapped ConcentrationDuration unchanged on advanceTime", () => {
    const uncapped = conditions().withCondition(Condition.CHARMED, { duration: new ConcentrationDuration("bard-1") });
    expect(uncapped.advanceTime({ hours: 1 })).toBe(uncapped);
  });

  it("rejects blank casterId on endConcentration", () => {
    expect(() => conditions().endConcentration("   ")).toThrow(RangeError);
  });

  it("rejects blank effectId on endConcentration", () => {
    expect(() => conditions().endConcentration("wizard-1", "  ")).toThrow(RangeError);
  });

  it("deduplicates identical TurnDuration entries", () => {
    const turn = conditions().withCondition(Condition.STUNNED, { duration: new TurnDuration("monk-1", TurnPhase.END) });
    expect(turn.withCondition(Condition.STUNNED, { duration: new TurnDuration("monk-1", TurnPhase.END) })).toBe(turn);
  });

  it("deduplicates identical RestDuration entries", () => {
    const rest = conditions().withCondition(Condition.BLINDED, { duration: new RestDuration(RestExpiry.SHORT) });
    expect(rest.withCondition(Condition.BLINDED, { duration: new RestDuration(RestExpiry.SHORT) })).toBe(rest);
  });

  it("deduplicates identical ConcentrationDuration entries", () => {
    const conc = conditions().withCondition(Condition.CHARMED, { duration: new ConcentrationDuration("bard-1") });
    expect(conc.withCondition(Condition.CHARMED, { duration: new ConcentrationDuration("bard-1") })).toBe(conc);
  });

  it("leaves unrelated duration kinds unchanged on advanceTurn", () => {
    const state = conditions().withCondition(Condition.PRONE);
    expect(state.advanceTurn("pc-1", TurnPhase.END)).toBe(state);
  });

  it("leaves unrelated duration kinds unchanged on finishRest", () => {
    const state = conditions().withCondition(Condition.PRONE);
    expect(state.finishRest(RestType.SHORT)).toBe(state);
  });

  it("leaves unrelated duration kinds unchanged on endConcentration", () => {
    const state = conditions().withCondition(Condition.PRONE);
    expect(state.endConcentration("pc-1")).toBe(state);
  });

  it("round-trips TurnDuration, RestDuration, and ConcentrationDuration through JSON and Conditions", () => {
    const original = conditions()
      .withCondition(Condition.STUNNED, { duration: new TurnDuration("monk-1", TurnPhase.END, 2) })
      .withCondition(Condition.BLINDED, { duration: new RestDuration(RestExpiry.ANY) })
      .withCondition(Condition.FRIGHTENED, { duration: new ConcentrationDuration("wizard-1", { effectId: "fear-1", duration: { minutes: 1 } }) })
      .withCondition(Condition.CHARMED, { duration: new ConcentrationDuration("bard-1") });
    expect(new Conditions(JSON.parse(JSON.stringify(original)))).toEqual(original);
  });

  it("defaults omitted turnsRemaining to 1 when deserializing TurnDuration", () => {
    const restored = new Conditions({
      entries: [{ condition: Condition.STUNNED, duration: { kind: DurationKind.UNTIL_TURN, actorId: "m", phase: TurnPhase.END } }],
    });
    expect(restored.entries[0]!.duration).toEqual(new TurnDuration("m", TurnPhase.END, 1));
  });

  it("trims actorId when matching Conditions.advanceTurn", () => {
    const state = conditions().withCondition(Condition.STUNNED, { duration: new TurnDuration("monk-1", TurnPhase.END) });
    expect(state.advanceTurn("  monk-1  ", TurnPhase.END).has(Condition.STUNNED)).toBe(false);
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
