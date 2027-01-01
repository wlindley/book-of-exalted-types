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
    expect(transition.prevented).toBe(false);
    expect(transition.next.has(Condition.POISONED)).toBe(true);
    expect(transition.added).toHaveLength(1);
    expect(transition.removed).toHaveLength(0);
  });

  it("accepts string source shorthand on applyCondition and removeCondition", async () => {
    const resolver = new ConditionResolver();
    const added = await resolver.resolve({ conditions: conditions() }, applyCondition(Condition.POISONED, "Viper"));
    expect(added.next.has(Condition.POISONED)).toBe(true);
    const removed = await resolver.resolve({ conditions: added.next }, removeCondition(Condition.POISONED, "Viper"));
    expect(removed.next.has(Condition.POISONED)).toBe(false);
  });

  it("deeply freezes ConditionTransition and its entry arrays", async () => {
    const transition = await new ConditionResolver().resolve({ conditions: conditions() }, applyCondition(Condition.PRONE));
    expect(Object.isFrozen(transition)).toBe(true);
    expect(Object.isFrozen(transition.added)).toBe(true);
    expect(Object.isFrozen(transition.removed)).toBe(true);
  });

  it("resolves removeCondition and records removed entries", async () => {
    const prev = conditions().withCondition(Condition.BLINDED, { source: "Spell", originId: "m-1" });
    const transition = await new ConditionResolver().resolve(
      { conditions: prev },
      removeCondition(Condition.BLINDED, { source: "Spell", originId: "m-1" }),
    );
    expect(transition.next.has(Condition.BLINDED)).toBe(false);
    expect(transition.removed).toHaveLength(1);
    expect(transition.added).toHaveLength(0);
  });

  it("resolves increaseExhaustionBy with positive exhaustionDelta", async () => {
    const up = await new ConditionResolver().resolve({ conditions: conditions() }, increaseExhaustionBy(2));
    expect(up.next.exhaustion).toBe(2);
    expect(up.exhaustionDelta).toBe(2);
  });

  it("resolves reduceExhaustionBy with negative exhaustionDelta", async () => {
    const down = await new ConditionResolver().resolve({ conditions: conditions().withExhaustion(2) }, reduceExhaustionBy(1));
    expect(down.next.exhaustion).toBe(1);
    expect(down.exhaustionDelta).toBe(-1);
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
      resolved: (event) => { observedReason = event.outcome.preventedReason; },
    });
    resolver.register("apply-condition", { priority: 1, beforeChange: (event) => event.prevent() });
    const prev = conditions();
    const transition = await resolver.resolve(
      { conditions: prev },
      applyCondition(Condition.FRIGHTENED),
      { context: { actorId: "pc-1" } },
    );
    expect(transition.prevented).toBe(true);
    expect(transition.preventedReason).toBe("Aura of Courage");
    expect(observedReason).toBe("Aura of Courage");
    expect(transition.next).toBe(prev);
  });

  it("keeps withExhaustion a no-op once a transition is prevented", async () => {
    const resolver = new ConditionResolver();
    resolver.register("increase-exhaustion", { priority: 10, beforeChange: (event) => event.prevent() });
    resolver.register("increase-exhaustion", { priority: 1, beforeChange: (event) => event.withExhaustion(5) });
    const transition = await resolver.resolve({ conditions: conditions().withExhaustion(1) }, increaseExhaustionBy(2));
    expect(transition.prevented).toBe(true);
    expect(transition.preventedReason).toBeUndefined();
    expect(transition.next.exhaustion).toBe(1);
  });

  it("rejects out-of-range level in withExhaustion even when prevented", async () => {
    const resolver = new ConditionResolver();
    resolver.register("increase-exhaustion", { beforeChange: (event) => event.prevent().withExhaustion(-1) });
    await expect(
      resolver.resolve({ conditions: conditions() }, increaseExhaustionBy(1)),
    ).rejects.toThrow(RangeError);
  });

  it("rejects above-maximum level in withExhaustion even when prevented", async () => {
    const resolver = new ConditionResolver();
    resolver.register("increase-exhaustion", { beforeChange: (event) => event.prevent().withExhaustion(7) });
    await expect(
      resolver.resolve({ conditions: conditions() }, increaseExhaustionBy(1)),
    ).rejects.toThrow(RangeError);
  });

  it("allows beforeChange to override proposed exhaustion with withExhaustion", async () => {
    const resolver = new ConditionResolver();
    resolver.register("increase-exhaustion", { beforeChange: (event) => event.withExhaustion(event.previous.exhaustion) });
    const transition = await resolver.resolve({ conditions: conditions().withExhaustion(1) }, increaseExhaustionBy(2));
    expect(transition.next.exhaustion).toBe(1);
    expect(transition.exhaustionDelta).toBe(0);
  });

  it("invokes scoped interceptors only for their registered change kind", async () => {
    const seen: string[] = [];
    const resolver = new ConditionResolver();
    resolver.register("remove-condition", { resolved: (e) => { seen.push(e.outcome.change.kind); } });
    await resolver.resolve({ conditions: conditions() }, applyCondition(Condition.BLINDED));
    await resolver.resolve({ conditions: conditions() }, increaseExhaustionBy(1));
    await resolver.resolve({ conditions: conditions().withExhaustion(1) }, reduceExhaustionBy(1));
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

  it("serializes ConditionTransition source fields cleanly to JSON", async () => {
    const resolver = new ConditionResolver<{ readonly actorId: string }>();
    const transition = await resolver.resolve(
      { conditions: conditions() },
      applyCondition(Condition.POISONED, { duration: { minutes: 1 } }),
      { context: { actorId: "pc-1" } },
    );
    const parsed = JSON.parse(JSON.stringify(transition));
    expect(parsed.prevented).toBe(false);
    expect(parsed.next.entries).toHaveLength(1);
    expect(parsed.context).toEqual({ actorId: "pc-1" });
    expect("added" in parsed).toBe(false);
    expect("removed" in parsed).toBe(false);
    expect("exhaustionDelta" in parsed).toBe(false);
  });

  it("rejects Exhaustion eagerly in applyCondition", () => {
    expect(() => applyCondition(JSON.parse('"exhaustion"'))).toThrow(RangeError);
  });

  it("normalizes condition casing and whitespace eagerly in applyCondition", () => {
    expect(applyCondition(JSON.parse('"  POISONED  "')).condition).toBe(Condition.POISONED);
  });

  it("rejects Exhaustion eagerly in removeCondition", () => {
    expect(() => removeCondition(JSON.parse('"exhaustion"'))).toThrow(RangeError);
  });

  it("normalizes condition casing and whitespace eagerly in removeCondition", () => {
    expect(removeCondition(JSON.parse('"  POISONED  "')).condition).toBe(Condition.POISONED);
  });

  it("rejects blank originId eagerly in applyCondition", () => {
    expect(() => applyCondition(Condition.FRIGHTENED, { originId: "  " })).toThrow(RangeError);
  });

  it("rejects blank originId eagerly in removeCondition", () => {
    expect(() => removeCondition(Condition.FRIGHTENED, { originId: "  " })).toThrow(RangeError);
  });

  it("rejects negative levels eagerly in increaseExhaustionBy", () => {
    expect(() => increaseExhaustionBy(-1)).toThrow(RangeError);
  });

  it("rejects negative levels eagerly in reduceExhaustionBy", () => {
    expect(() => reduceExhaustionBy(-1)).toThrow(RangeError);
  });
});
