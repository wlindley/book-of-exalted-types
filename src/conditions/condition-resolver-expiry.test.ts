import { describe, expect, it } from "vitest";
import {
  ConcentrationDuration, Condition, ConditionResolver, RestDuration, TurnDuration,
  advanceTime, advanceTurn, conditions, endConcentration, finishRest, type ConditionEntry,
} from "./index.js";

describe("ConditionResolver expiry commands", () => {
  it("resolves advanceTime to expire timed conditions while keeping longer entries", async () => {
    const start = conditions()
      .withCondition(Condition.POISONED, { duration: { rounds: 1 } })
      .withCondition(Condition.BLINDED, { duration: { minutes: 1 } });
    const transition = await new ConditionResolver().resolve({ conditions: start }, advanceTime({ rounds: 1 }));
    expect([transition.next.has(Condition.POISONED), transition.next.has(Condition.BLINDED), transition.next.entries.length]).toEqual([false, true, 1]);
  });

  it("normalizes -0 in advanceTime command specs", () => {
    expect(Object.is(advanceTime({ seconds: -0 }).spec.seconds, 0)).toBe(true);
  });

  it("resolves advanceTurn to expire matching turn durations while keeping non-matching entries", async () => {
    const start = conditions()
      .withCondition(Condition.STUNNED, { duration: new TurnDuration("monk-1", "end") })
      .withCondition(Condition.PRONE, { duration: new TurnDuration("other-1", "end") });
    const transition = await new ConditionResolver().resolve({ conditions: start }, advanceTurn("monk-1", "end"));
    expect([transition.next.has(Condition.STUNNED), transition.next.has(Condition.PRONE), transition.removed.length]).toEqual([false, true, 1]);
  });

  it("resolves finishRest for short rest without reducing Exhaustion or expiring long-only entries", async () => {
    const start = conditions()
      .withCondition(Condition.BLINDED, { duration: new RestDuration("short") })
      .withCondition(Condition.DEAFENED, { duration: new RestDuration("long") })
      .withExhaustion(2);
    const transition = await new ConditionResolver().resolve({ conditions: start }, finishRest("short"));
    expect([transition.next.has(Condition.BLINDED), transition.next.has(Condition.DEAFENED), transition.exhaustionDelta]).toEqual([false, true, 0]);
  });

  it("resolves finishRest for long rest atomically expiring matching rest entries and reducing Exhaustion", async () => {
    const start = conditions()
      .withCondition(Condition.BLINDED, { duration: new RestDuration("any") })
      .withCondition(Condition.DEAFENED, { duration: new RestDuration("short") })
      .withExhaustion(2);
    const transition = await new ConditionResolver().resolve({ conditions: start }, finishRest("long"));
    expect([transition.next.has(Condition.BLINDED), transition.next.has(Condition.DEAFENED), transition.next.exhaustion, transition.exhaustionDelta]).toEqual([false, true, 1, -1]);
  });

  it("resolves endConcentration for all effects of matching casterId while keeping other casters", async () => {
    const start = conditions()
      .withCondition(Condition.FRIGHTENED, { duration: new ConcentrationDuration("wizard-1") })
      .withCondition(Condition.CHARMED, { duration: new ConcentrationDuration("bard-1") });
    const transition = await new ConditionResolver().resolve({ conditions: start }, endConcentration("wizard-1"));
    expect([transition.next.has(Condition.FRIGHTENED), transition.next.has(Condition.CHARMED), transition.removed.length]).toEqual([false, true, 1]);
  });

  it("resolves endConcentration scoped to a specific effectId", async () => {
    const start = conditions()
      .withCondition(Condition.FRIGHTENED, { duration: new ConcentrationDuration("wizard-1", { effectId: "fear" }) })
      .withCondition(Condition.BLINDED, { duration: new ConcentrationDuration("wizard-1", { effectId: "blind" }) });
    const transition = await new ConditionResolver().resolve({ conditions: start }, endConcentration("wizard-1", "fear"));
    expect([transition.next.has(Condition.FRIGHTENED), transition.next.has(Condition.BLINDED)]).toEqual([false, true]);
  });

  it("reports full entry diff when finite Prone expires while Unconscious stays active", async () => {
    const start = conditions()
      .withCondition(Condition.PRONE, { source: "Trip", duration: { rounds: 1 } })
      .withCondition(Condition.UNCONSCIOUS, { source: "Sleep" });
    const transition = await new ConditionResolver().resolve({ conditions: start }, advanceTime({ rounds: 1 }));
    expect(transition.next.has(Condition.PRONE)).toBe(true);
    expect([transition.removed.length, transition.removed[0]!.source]).toEqual([1, "Trip"]);
    expect([transition.added.length, transition.added[0]!.condition, transition.added[0]!.duration.kind]).toEqual([1, Condition.PRONE, "indefinite"]);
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
      .withCondition(Condition.BLINDED, { source: "Curse", duration: new RestDuration("any") })
      .withCondition(Condition.DEAFENED, { source: "Spell", duration: new RestDuration("any") });
    const transition = await resolver.resolve({ conditions: start }, finishRest("long"));
    expect([transition.next.has(Condition.BLINDED), transition.next.has(Condition.DEAFENED)]).toEqual([true, false]);
  });

  it("composes retain across multiple interceptors", async () => {
    const resolver = new ConditionResolver();
    resolver.register("finish-rest", { priority: 1, beforeChange: (event) => event.retain(event.previous.entries[0]!) });
    resolver.register("finish-rest", { priority: 2, beforeChange: (event) => event.retain(event.previous.entries[1]!) });
    const start = conditions()
      .withCondition(Condition.BLINDED, { duration: new RestDuration("long") })
      .withCondition(Condition.DEAFENED, { duration: new RestDuration("long") });
    const transition = await resolver.resolve({ conditions: start }, finishRest("long"));
    expect([transition.next.has(Condition.BLINDED), transition.next.has(Condition.DEAFENED)]).toEqual([true, true]);
  });

  it("returns the same frozen event when retain targets an entry absent from previous", async () => {
    const resolver = new ConditionResolver();
    const foreign: ConditionEntry = conditions().withCondition(Condition.PRONE).entries[0]!;
    let result: readonly [boolean, boolean] = [false, false];
    resolver.register("finish-rest", {
      beforeChange(event) {
        const next = event.retain(foreign);
        result = [next === event, Object.isFrozen(next)];
      },
    });
    await resolver.resolve({ conditions: conditions() }, finishRest("long"));
    expect(result).toEqual([true, true]);
  });

  it("returns the same frozen event when retain targets an entry still present in proposed", async () => {
    const resolver = new ConditionResolver();
    const start = conditions().withCondition(Condition.PRONE);
    let result: readonly [boolean, boolean] = [false, false];
    resolver.register("finish-rest", {
      beforeChange(event) {
        const next = event.retain(event.previous.entries[0]!);
        result = [next === event, Object.isFrozen(next)];
      },
    });
    await resolver.resolve({ conditions: start }, finishRest("long"));
    expect(result).toEqual([true, true]);
  });

  it("allows scoped finish-rest interceptor to adjust Exhaustion via withExhaustionLevel", async () => {
    const resolver = new ConditionResolver();
    resolver.register("finish-rest", {
      beforeChange: (event) => (event.change.rest === "long" ? event.withExhaustionLevel(event.previous.exhaustion) : undefined),
    });
    const transition = await resolver.resolve({ conditions: conditions().withExhaustion(3) }, finishRest("long"));
    expect([transition.next.exhaustion, transition.exhaustionDelta]).toEqual([3, 0]);
  });

  it("invokes scoped expiry interceptor only for its registered expiry kind", async () => {
    const seen: string[] = [];
    const resolver = new ConditionResolver();
    resolver.register("advance-turn", { resolved: (e) => { seen.push(e.transition.change.kind); } });
    await resolver.resolve({ conditions: conditions() }, advanceTime({ rounds: 1 }));
    await resolver.resolve({ conditions: conditions() }, finishRest("short"));
    await resolver.resolve({ conditions: conditions() }, endConcentration("wizard-1"));
    expect(seen).toEqual([]);
    await resolver.resolve({ conditions: conditions() }, advanceTurn("pc-1", "end"));
    expect(seen).toEqual(["advance-turn"]);
  });

  it("serializes all expiry transitions cleanly through JSON", async () => {
    const resolver = new ConditionResolver();
    const t1 = await resolver.resolve({ conditions: conditions() }, advanceTime({ rounds: 1 }));
    const t2 = await resolver.resolve({ conditions: conditions() }, advanceTurn("pc-1", "start"));
    const t3 = await resolver.resolve({ conditions: conditions() }, finishRest("long"));
    const t4 = await resolver.resolve({ conditions: conditions() }, endConcentration("w-1", "e-1"));
    expect(JSON.parse(JSON.stringify(t1)).change).toEqual({ kind: "advance-time", spec: { rounds: 1 } });
    expect(JSON.parse(JSON.stringify(t2)).change).toEqual({ kind: "advance-turn", actorId: "pc-1", phase: "start" });
    expect(JSON.parse(JSON.stringify(t3)).change).toEqual({ kind: "finish-rest", rest: "long" });
    expect(JSON.parse(JSON.stringify(t4)).change).toEqual({ kind: "end-concentration", casterId: "w-1", effectId: "e-1" });
  });
});
