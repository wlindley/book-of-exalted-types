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
import {
  Condition, ConditionResolver, advanceTime, advanceTurn, conditions, endConcentration, finishRest, type ConditionEntry,
} from "./index.js";

describe("ConditionResolver expiry commands", () => {
  it("resolves advanceTime to expire timed conditions while keeping longer entries", async () => {
    const start = conditions()
      .withCondition(Condition.POISONED, { duration: { rounds: 1 } })
      .withCondition(Condition.BLINDED, { duration: { minutes: 1 } });
    const transition = await new ConditionResolver().resolve({ conditions: start }, advanceTime({ rounds: 1 }));
    expect(transition.next.has(Condition.POISONED)).toBe(false);
    expect(transition.next.has(Condition.BLINDED)).toBe(true);
    expect(transition.next.entries).toHaveLength(1);
  });

  it("normalizes -0 in advanceTime command specs", () => {
    expect(Object.is(advanceTime({ seconds: -0 }).spec.seconds, 0)).toBe(true);
  });

  it("resolves advanceTurn to expire matching turn durations while keeping non-matching entries", async () => {
    const start = conditions()
      .withCondition(Condition.STUNNED, { duration: new TurnDuration("monk-1", TurnPhase.END) })
      .withCondition(Condition.PRONE, { duration: new TurnDuration("other-1", TurnPhase.END) });
    const transition = await new ConditionResolver().resolve({ conditions: start }, advanceTurn("monk-1", TurnPhase.END));
    expect(transition.next.has(Condition.STUNNED)).toBe(false);
    expect(transition.next.has(Condition.PRONE)).toBe(true);
    expect(transition.removed).toHaveLength(1);
  });

  it("resolves finishRest for short rest without reducing Exhaustion or expiring long-only entries", async () => {
    const start = conditions()
      .withCondition(Condition.BLINDED, { duration: new RestDuration(RestExpiry.SHORT) })
      .withCondition(Condition.DEAFENED, { duration: new RestDuration(RestExpiry.LONG) })
      .withExhaustion(2);
    const transition = await new ConditionResolver().resolve({ conditions: start }, finishRest(RestType.SHORT));
    expect(transition.next.has(Condition.BLINDED)).toBe(false);
    expect(transition.next.has(Condition.DEAFENED)).toBe(true);
    expect(transition.exhaustionDelta).toBe(0);
  });

  it("resolves finishRest for long rest atomically expiring matching rest entries and reducing Exhaustion", async () => {
    const start = conditions()
      .withCondition(Condition.BLINDED, { duration: new RestDuration(RestExpiry.ANY) })
      .withCondition(Condition.DEAFENED, { duration: new RestDuration(RestExpiry.SHORT) })
      .withExhaustion(2);
    const transition = await new ConditionResolver().resolve({ conditions: start }, finishRest(RestType.LONG));
    expect(transition.next.has(Condition.BLINDED)).toBe(false);
    expect(transition.next.has(Condition.DEAFENED)).toBe(true);
    expect(transition.next.exhaustion).toBe(1);
    expect(transition.exhaustionDelta).toBe(-1);
  });

  it("resolves endConcentration for all effects of matching casterId while keeping other casters", async () => {
    const start = conditions()
      .withCondition(Condition.FRIGHTENED, { duration: new ConcentrationDuration("wizard-1", { effectId: "fear" }) })
      .withCondition(Condition.RESTRAINED, { duration: new ConcentrationDuration("wizard-1", { effectId: "web" }) })
      .withCondition(Condition.CHARMED, { duration: new ConcentrationDuration("bard-1") });
    const transition = await new ConditionResolver().resolve({ conditions: start }, endConcentration("wizard-1"));
    expect(transition.next.has(Condition.FRIGHTENED)).toBe(false);
    expect(transition.next.has(Condition.RESTRAINED)).toBe(false);
    expect(transition.next.has(Condition.CHARMED)).toBe(true);
    expect(transition.removed).toHaveLength(2);
  });

  it("resolves endConcentration scoped to a specific effectId", async () => {
    const start = conditions()
      .withCondition(Condition.FRIGHTENED, { duration: new ConcentrationDuration("wizard-1", { effectId: "fear" }) })
      .withCondition(Condition.BLINDED, { duration: new ConcentrationDuration("wizard-1", { effectId: "blind" }) });
    const transition = await new ConditionResolver().resolve({ conditions: start }, endConcentration("wizard-1", "fear"));
    expect(transition.next.has(Condition.FRIGHTENED)).toBe(false);
    expect(transition.next.has(Condition.BLINDED)).toBe(true);
  });

  it("reports full entry diff when finite Prone expires while Unconscious stays active", async () => {
    const start = conditions()
      .withCondition(Condition.PRONE, { source: "Trip", duration: { rounds: 1 } })
      .withCondition(Condition.UNCONSCIOUS, "Sleep");
    const transition = await new ConditionResolver().resolve({ conditions: start }, advanceTime({ rounds: 1 }));
    expect(transition.next.has(Condition.PRONE)).toBe(true);
    expect(transition.removed).toHaveLength(1);
    expect(transition.removed[0]!.source).toBe("Trip");
    expect(transition.added).toHaveLength(1);
    expect(transition.added[0]!.condition).toBe(Condition.PRONE);
    expect(transition.added[0]!.duration.kind).toBe(DurationKind.INDEFINITE);
  });

  it("allows scoped finish-rest interceptor to retain a cursed entry", async () => {
    const resolver = new ConditionResolver();
    resolver.register("finish-rest", {
      beforeChange(event) {
        const cursed = event.previous.entries.find((e) => e.source === "Curse");
        if (cursed !== undefined) return event.retain(cursed);
      },
    });
    const start = conditions()
      .withCondition(Condition.BLINDED, { source: "Curse", duration: new RestDuration(RestExpiry.ANY) })
      .withCondition(Condition.DEAFENED, { source: "Spell", duration: new RestDuration(RestExpiry.ANY) });
    const transition = await resolver.resolve({ conditions: start }, finishRest(RestType.LONG));
    expect(transition.next.has(Condition.BLINDED)).toBe(true);
    expect(transition.next.has(Condition.DEAFENED)).toBe(false);
  });

  it("composes retain across multiple interceptors", async () => {
    const resolver = new ConditionResolver();
    resolver.register("finish-rest", { priority: 1, beforeChange: (event) => event.retain(event.previous.entries[0]!) });
    resolver.register("finish-rest", { priority: 2, beforeChange: (event) => event.retain(event.previous.entries[1]!) });
    const start = conditions()
      .withCondition(Condition.BLINDED, { duration: new RestDuration(RestExpiry.LONG) })
      .withCondition(Condition.DEAFENED, { duration: new RestDuration(RestExpiry.LONG) });
    const transition = await resolver.resolve({ conditions: start }, finishRest(RestType.LONG));
    expect(transition.next.has(Condition.BLINDED)).toBe(true);
    expect(transition.next.has(Condition.DEAFENED)).toBe(true);
  });

  it("returns the same frozen event when retain targets an entry absent from previous", async () => {
    const resolver = new ConditionResolver();
    const foreign: ConditionEntry = conditions().withCondition(Condition.PRONE).entries[0]!;
    let sameRef = false;
    let frozen = false;
    resolver.register("finish-rest", {
      beforeChange(event) {
        const next = event.retain(foreign);
        sameRef = next === event;
        frozen = Object.isFrozen(next);
      },
    });
    await resolver.resolve({ conditions: conditions() }, finishRest(RestType.LONG));
    expect(sameRef).toBe(true);
    expect(frozen).toBe(true);
  });

  it("returns the same frozen event when retain targets an entry still present in proposed", async () => {
    const resolver = new ConditionResolver();
    const start = conditions().withCondition(Condition.PRONE);
    let sameRef = false;
    let frozen = false;
    resolver.register("finish-rest", {
      beforeChange(event) {
        const next = event.retain(event.previous.entries[0]!);
        sameRef = next === event;
        frozen = Object.isFrozen(next);
      },
    });
    await resolver.resolve({ conditions: start }, finishRest(RestType.LONG));
    expect(sameRef).toBe(true);
    expect(frozen).toBe(true);
  });

  it("allows scoped finish-rest interceptor to adjust Exhaustion via withExhaustion", async () => {
    const resolver = new ConditionResolver();
    resolver.register("finish-rest", {
      beforeChange: (event) => (event.change.rest === RestType.LONG ? event.withExhaustion(event.previous.exhaustion) : undefined),
    });
    const transition = await resolver.resolve({ conditions: conditions().withExhaustion(3) }, finishRest(RestType.LONG));
    expect(transition.next.exhaustion).toBe(3);
    expect(transition.exhaustionDelta).toBe(0);
  });

  it("invokes scoped expiry interceptor only for its registered expiry kind", async () => {
    const seen: string[] = [];
    const resolver = new ConditionResolver();
    resolver.register("advance-turn", { resolved: (e) => { seen.push(e.outcome.change.kind); } });
    await resolver.resolve({ conditions: conditions() }, advanceTime({ rounds: 1 }));
    await resolver.resolve({ conditions: conditions() }, finishRest(RestType.SHORT));
    await resolver.resolve({ conditions: conditions() }, endConcentration("wizard-1"));
    expect(seen).toEqual([]);
    await resolver.resolve({ conditions: conditions() }, advanceTurn("pc-1", TurnPhase.END));
    expect(seen).toEqual(["advance-turn"]);
  });

  it("rejects negative units eagerly in advanceTime", () => {
    expect(() => advanceTime({ rounds: -1 })).toThrow(RangeError);
  });

  it("rejects blank actorId eagerly in advanceTurn", () => {
    expect(() => advanceTurn("   ", TurnPhase.END)).toThrow(RangeError);
  });

  it("rejects blank casterId eagerly in endConcentration", () => {
    expect(() => endConcentration("   ")).toThrow(RangeError);
  });

  it("rejects blank effectId eagerly in endConcentration", () => {
    expect(() => endConcentration("wizard-1", "  ")).toThrow(RangeError);
  });

  it("trims actorId in advanceTurn command", () => {
    expect(advanceTurn("  pc-1  ", TurnPhase.END).actorId).toBe("pc-1");
  });

  it("trims casterId in endConcentration command", () => {
    expect(endConcentration("  wizard-1  ").casterId).toBe("wizard-1");
  });

  it("trims effectId in endConcentration command", () => {
    expect(endConcentration("wizard-1", "  fear  ").effectId).toBe("fear");
  });

  it("serializes all expiry transitions cleanly through JSON", async () => {
    const resolver = new ConditionResolver();
    const t1 = await resolver.resolve({ conditions: conditions() }, advanceTime({ rounds: 1 }));
    const t2 = await resolver.resolve({ conditions: conditions() }, advanceTurn("pc-1", TurnPhase.START));
    const t3 = await resolver.resolve({ conditions: conditions() }, finishRest(RestType.LONG));
    const t4 = await resolver.resolve({ conditions: conditions() }, endConcentration("w-1", "e-1"));
    expect(JSON.parse(JSON.stringify(t1)).change).toEqual({ kind: "advance-time", spec: { rounds: 1 } });
    expect(JSON.parse(JSON.stringify(t2)).change).toEqual({ kind: "advance-turn", actorId: "pc-1", phase: "start" });
    expect(JSON.parse(JSON.stringify(t3)).change).toEqual({ kind: "finish-rest", rest: "long" });
    expect(JSON.parse(JSON.stringify(t4)).change).toEqual({ kind: "end-concentration", casterId: "w-1", effectId: "e-1" });
  });
});
