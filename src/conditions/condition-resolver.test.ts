import { describe, expect, it } from "vitest";
import {
  Condition, ConditionResolver, applyCondition, conditions,
  increaseExhaustionBy, reduceExhaustionBy, removeCondition,
} from "./index.js";

describe("ConditionResolver core", () => {
  it("resolves applyCondition with added entries", async () => {
    const resolver = new ConditionResolver();
    const transition = await resolver.resolve(
      { conditions: conditions() },
      applyCondition(Condition.POISONED, { source: "Trap", originId: "trap-1", duration: { minutes: 1 } }),
    );
    expect([transition.prevented, transition.next.has(Condition.POISONED), transition.added.length, transition.removed.length]).toEqual([false, true, 1, 0]);
  });
  it("deeply freezes ConditionTransition and its entry arrays", async () => {
    const transition = await new ConditionResolver().resolve({ conditions: conditions() }, applyCondition(Condition.PRONE));
    expect([Object.isFrozen(transition), Object.isFrozen(transition.added), Object.isFrozen(transition.removed)]).toEqual([true, true, true]);
  });
  it("resolves removeCondition and records removed entries", async () => {
    const prev = conditions().withCondition(Condition.BLINDED, { source: "Spell", originId: "m-1" });
    const transition = await new ConditionResolver().resolve(
      { conditions: prev }, removeCondition(Condition.BLINDED, { source: "Spell", originId: "m-1" }),
    );
    expect([transition.next.has(Condition.BLINDED), transition.removed.length, transition.added.length]).toEqual([false, 1, 0]);
  });
  it("resolves increaseExhaustionBy with positive exhaustionDelta", async () => {
    const up = await new ConditionResolver().resolve({ conditions: conditions() }, increaseExhaustionBy(2));
    expect([up.next.exhaustion, up.exhaustionDelta]).toEqual([2, 2]);
  });
  it("resolves reduceExhaustionBy with negative exhaustionDelta", async () => {
    const down = await new ConditionResolver().resolve({ conditions: conditions().withExhaustion(2) }, reduceExhaustionBy());
    expect([down.next.exhaustion, down.exhaustionDelta]).toEqual([1, -1]);
  });
  it("normalizes -0 on exhaustion delta commands", () => {
    expect(Object.is(increaseExhaustionBy(-0).levels, 0)).toBe(true);
    expect(Object.is(reduceExhaustionBy(-0).levels, 0)).toBe(true);
  });
  it("allows beforeChange to prevent a transition with a reason and still invokes resolved", async () => {
    const resolver = new ConditionResolver<{ readonly actorId: string }>();
    let observedReason: string | undefined;
    resolver.register("apply-condition", {
      priority: 10,
      beforeChange: (event) => (event.change.condition === Condition.FRIGHTENED ? event.prevent("Aura of Courage") : undefined),
      resolved: (event) => { observedReason = event.transition.preventedReason; },
    });
    resolver.register("apply-condition", { priority: 1, beforeChange: (event) => event.prevent() });
    const prev = conditions();
    const transition = await resolver.resolve(
      { conditions: prev }, applyCondition(Condition.FRIGHTENED), { context: { actorId: "pc-1" } },
    );
    expect([transition.prevented, transition.preventedReason, observedReason]).toEqual([true, "Aura of Courage", "Aura of Courage"]);
    expect(transition.next).toBe(prev);
  });
  it("keeps withExhaustionLevel a no-op once a transition is prevented", async () => {
    const resolver = new ConditionResolver();
    resolver.register("increase-exhaustion", { priority: 10, beforeChange: (event) => event.prevent() });
    resolver.register("increase-exhaustion", { priority: 1, beforeChange: (event) => event.withExhaustionLevel(5) });
    const transition = await resolver.resolve({ conditions: conditions().withExhaustion(1) }, increaseExhaustionBy(2));
    expect([transition.prevented, transition.preventedReason, transition.next.exhaustion]).toEqual([true, undefined, 1]);
  });
  it("allows beforeChange to override proposed exhaustion with withExhaustionLevel", async () => {
    const resolver = new ConditionResolver();
    resolver.register("increase-exhaustion", { beforeChange: (event) => event.withExhaustionLevel(event.previous.exhaustion) });
    const transition = await resolver.resolve({ conditions: conditions().withExhaustion(1) }, increaseExhaustionBy(2));
    expect([transition.next.exhaustion, transition.exhaustionDelta]).toEqual([1, 0]);
  });
  it("invokes scoped interceptors only for their registered change kind", async () => {
    const seen: string[] = [];
    const resolver = new ConditionResolver();
    resolver.register("remove-condition", { resolved: (e) => { seen.push(e.transition.change.kind); } });
    await resolver.resolve({ conditions: conditions() }, applyCondition(Condition.BLINDED));
    await resolver.resolve({ conditions: conditions() }, increaseExhaustionBy());
    await resolver.resolve({ conditions: conditions().withExhaustion(1) }, reduceExhaustionBy());
    expect(seen).toEqual([]);
    await resolver.resolve({ conditions: conditions().withCondition(Condition.BLINDED) }, removeCondition(Condition.BLINDED));
    expect(seen).toEqual(["remove-condition"]);
  });
  it("runs registered and per-call interceptors in descending priority order", async () => {
    const order: string[] = [];
    const resolver = new ConditionResolver();
    resolver.register({ priority: 1, resolved: () => { order.push("low"); } });
    resolver.register({ priority: 10, resolved: () => { order.push("high"); } });
    await resolver.resolve({ conditions: conditions() }, applyCondition(Condition.PRONE), {
      interceptors: [{ priority: 5, resolved: () => { order.push("mid"); } }],
    });
    expect(order).toEqual(["high", "mid", "low"]);
  });
  it("stops invoking an interceptor after unsubscribe", async () => {
    const seen: string[] = [];
    const resolver = new ConditionResolver();
    const unsub = resolver.register({ resolved: () => { seen.push("a"); } });
    unsub();
    await resolver.resolve({ conditions: conditions() }, applyCondition(Condition.PRONE));
    expect(seen).toEqual([]);
  });
  it("serializes ConditionTransition cleanly to JSON", async () => {
    const resolver = new ConditionResolver<{ readonly actorId: string }>();
    const transition = await resolver.resolve(
      { conditions: conditions() },
      applyCondition(Condition.POISONED, { duration: { minutes: 1 } }),
      { context: { actorId: "pc-1" } },
    );
    const parsed = JSON.parse(JSON.stringify(transition));
    expect([parsed.prevented, parsed.exhaustionDelta, parsed.added.length]).toEqual([false, 0, 1]);
    expect(parsed.context).toEqual({ actorId: "pc-1" });
  });
});
