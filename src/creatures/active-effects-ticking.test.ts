import { describe, expect, it } from "vitest";
import {
  ConcentrationDuration, RestDuration, RestExpiry, RestType, TimeDuration, TurnDuration, TurnPhase,
} from "../duration/index.js";
import { acBonus, activeEffects, customEffect, hiddenEffect } from "./index.js";

describe("ActiveEffects duration ticking", () => {
  it("decrements timed effects on advanceTime", () => {
    const state = activeEffects().with(acBonus(2).withId("timed").withDuration({ rounds: 2 }));
    expect(state.advanceTime({ rounds: 1 }).effect("timed")?.duration).toEqual(new TimeDuration(6));
  });

  it("expires timed effects whose duration reaches zero on advanceTime", () => {
    const state = activeEffects().with(acBonus(2).withId("timed").withDuration({ rounds: 1 }));
    expect(state.advanceTime({ rounds: 1 }).has("timed")).toBe(false);
  });

  it("ticks time-capped ConcentrationDuration entries on advanceTime", () => {
    const state = activeEffects().with(
      customEffect("srd:bless").withId("bless").withDuration(new ConcentrationDuration("c-1", { effectId: "bless", duration: { rounds: 2 } })),
    );
    expect(state.advanceTime({ rounds: 1 }).effect("bless")?.duration).toEqual(
      new ConcentrationDuration("c-1", { effectId: "bless", duration: 6 }),
    );
  });

  it("handles mixed expiring, decrementing, and unchanged entries in one tick", () => {
    const perm = acBonus(1).withId("perm");
    const state = activeEffects().with([
      acBonus(2).withId("expiring").withDuration({ rounds: 1 }),
      acBonus(3).withId("ticking").withDuration({ rounds: 2 }),
      perm,
    ]);
    const next = state.advanceTime({ rounds: 1 });
    expect(next.has("expiring")).toBe(false);
    expect(next.effect("ticking")?.duration).toEqual(new TimeDuration(6));
    expect(next.effect("perm")).toBe(perm);
  });

  it("returns this on advanceTime with zero elapsed time (no-op identity)", () => {
    const state = activeEffects().with(acBonus(2).withDuration({ rounds: 2 }));
    expect(state.advanceTime({})).toBe(state);
  });

  it("returns this on advanceTime when no effects are time-bounded (no-op identity)", () => {
    const state = activeEffects().with(acBonus(2));
    expect(state.advanceTime({ rounds: 1 })).toBe(state);
  });

  it("expires matching turn effects on advanceTurn", () => {
    const state = activeEffects().with(acBonus(5).withId("shield").withDuration(new TurnDuration("w-1", TurnPhase.START)));
    expect(state.advanceTurn("w-1", TurnPhase.START).has("shield")).toBe(false);
  });

  it("trims actorId on advanceTurn", () => {
    const state = activeEffects().with(acBonus(5).withId("shield").withDuration(new TurnDuration("w-1", TurnPhase.START)));
    expect(state.advanceTurn("  w-1 ", TurnPhase.START).has("shield")).toBe(false);
  });

  it("decrements multi-turn effects on advanceTurn", () => {
    const state = activeEffects().with(acBonus(1).withId("vex").withDuration(new TurnDuration("w-1", TurnPhase.END, 2)));
    expect(state.advanceTurn("w-1", TurnPhase.END).effect("vex")?.duration).toEqual(new TurnDuration("w-1", TurnPhase.END, 1));
  });

  it("returns this on advanceTurn when actorId does not match (no-op identity)", () => {
    const state = activeEffects().with(acBonus(5).withDuration(new TurnDuration("w-1", TurnPhase.START)));
    expect(state.advanceTurn("other", TurnPhase.START)).toBe(state);
  });

  it("returns this on advanceTurn when phase does not match (no-op identity)", () => {
    const state = activeEffects().with(acBonus(5).withDuration(new TurnDuration("w-1", TurnPhase.START)));
    expect(state.advanceTurn("w-1", TurnPhase.END)).toBe(state);
  });

  it("rejects blank actorId in advanceTurn", () => {
    expect(() => activeEffects().advanceTurn("   ", TurnPhase.START)).toThrow(RangeError);
  });

  it("expires SHORT rest effects on finishRest(SHORT)", () => {
    const state = activeEffects().with(hiddenEffect(14).withId("rest").withDuration(new RestDuration(RestExpiry.SHORT)));
    expect(state.finishRest(RestType.SHORT).has("rest")).toBe(false);
  });

  it("expires LONG rest effects on finishRest(LONG)", () => {
    const state = activeEffects().with(hiddenEffect(14).withId("rest").withDuration(new RestDuration(RestExpiry.LONG)));
    expect(state.finishRest(RestType.LONG).has("rest")).toBe(false);
  });

  it("expires ANY rest effects on finishRest(SHORT)", () => {
    const state = activeEffects().with(hiddenEffect(14).withId("rest").withDuration(new RestDuration(RestExpiry.ANY)));
    expect(state.finishRest(RestType.SHORT).has("rest")).toBe(false);
  });

  it("expires ANY rest effects on finishRest(LONG)", () => {
    const state = activeEffects().with(hiddenEffect(14).withId("rest").withDuration(new RestDuration(RestExpiry.ANY)));
    expect(state.finishRest(RestType.LONG).has("rest")).toBe(false);
  });

  it("returns this on finishRest when no effect expires (no-op identity)", () => {
    const state = activeEffects().with(hiddenEffect(14).withDuration(new RestDuration(RestExpiry.LONG)));
    expect(state.finishRest(RestType.SHORT)).toBe(state);
  });

  it("expires concentration effects matching caster and effectId on endConcentration", () => {
    const state = activeEffects().with(
      customEffect("srd:bless").withId("conc").withDuration(new ConcentrationDuration("c-1", { effectId: "bless" })),
    );
    expect(state.endConcentration("  c-1 ", "  bless ").has("conc")).toBe(false);
  });

  it("expires all concentration effects for a caster when effectId is omitted", () => {
    const state = activeEffects().with(
      customEffect("srd:bless").withId("conc").withDuration(new ConcentrationDuration("c-1", { effectId: "bless" })),
    );
    expect(state.endConcentration("c-1").has("conc")).toBe(false);
  });

  it("keeps concentration effects with a different effectId (no-op identity)", () => {
    const state = activeEffects().with(
      customEffect("srd:bless").withId("conc").withDuration(new ConcentrationDuration("c-1", { effectId: "bless" })),
    );
    expect(state.endConcentration("c-1", "haste")).toBe(state);
  });

  it("keeps concentration effects with a different casterId (no-op identity)", () => {
    const state = activeEffects().with(
      customEffect("srd:bless").withId("conc").withDuration(new ConcentrationDuration("c-1", { effectId: "bless" })),
    );
    expect(state.endConcentration("c-2", "bless")).toBe(state);
  });

  it("rejects blank casterId in endConcentration", () => { expect(() => activeEffects().endConcentration("   ")).toThrow(RangeError); });
  it("rejects blank effectId in endConcentration", () => { expect(() => activeEffects().endConcentration("c-1", "   ")).toThrow(RangeError); });
});
