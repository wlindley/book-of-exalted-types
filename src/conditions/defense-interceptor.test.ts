import { describe, expect, it } from "vitest";
import { DamageType } from "../damage/index.js";
import { DefenseResolver, damageDefenses, hitPoints } from "../defenses/index.js";
import { flatDamage } from "../testing/damage-helpers.js";
import {
  Condition,
  type ConditionDefenseContext,
  type Conditions,
  conditionDefenseInterceptor,
  conditions,
} from "./index.js";

describe("conditionDefenseInterceptor", () => {
  it("grants Resistance to all damage including Poison damage when Petrified", async () => {
    const resolver = new DefenseResolver<ConditionDefenseContext>();
    resolver.register(conditionDefenseInterceptor());
    const outcome = await resolver.resolveDamage(
      { hitPoints: hitPoints(40) },
      flatDamage(11, DamageType.POISON),
      { context: { conditions: conditions().withCondition(Condition.PETRIFIED) } },
    );
    expect(outcome.defended.total).toBe(5);
    expect(outcome.next.current).toBe(35);
  });

  it("does not stack Resistance when target already has Resistance to the damage type", async () => {
    const resolver = new DefenseResolver<ConditionDefenseContext>();
    resolver.register(conditionDefenseInterceptor());
    const outcome = await resolver.resolveDamage(
      { hitPoints: hitPoints(40), damageDefenses: damageDefenses().withResistance(DamageType.FIRE) },
      flatDamage(20, DamageType.FIRE),
      { context: { conditions: conditions().withCondition(Condition.PETRIFIED) } },
    );
    expect(outcome.defended.total).toBe(10);
  });

  it("preserves Immunity precedence when Petrified", async () => {
    const resolver = new DefenseResolver<ConditionDefenseContext>();
    resolver.register(conditionDefenseInterceptor());
    const outcome = await resolver.resolveDamage(
      { hitPoints: hitPoints(40), damageDefenses: damageDefenses().withImmunity(DamageType.FIRE) },
      flatDamage(15, DamageType.FIRE),
      { context: { conditions: conditions().withCondition(Condition.PETRIFIED) } },
    );
    expect(outcome.defended.total).toBe(0);
  });

  it("applies Petrified Resistance before Vulnerability", async () => {
    const resolver = new DefenseResolver<ConditionDefenseContext>();
    resolver.register(conditionDefenseInterceptor());
    const outcome = await resolver.resolveDamage(
      { hitPoints: hitPoints(40), damageDefenses: damageDefenses().withVulnerability(DamageType.BLUDGEONING) },
      flatDamage(11, DamageType.BLUDGEONING),
      { context: { conditions: conditions().withCondition(Condition.PETRIFIED) } },
    );
    expect(outcome.defended.total).toBe(10);
  });

  it("does not add Resistance when conditions are omitted from context", async () => {
    const resolver = new DefenseResolver<ConditionDefenseContext>();
    resolver.register(conditionDefenseInterceptor());
    const outcome = await resolver.resolveDamage({ hitPoints: hitPoints(40) }, flatDamage(10, DamageType.SLASHING), {
      context: {},
    });
    expect(outcome.defended.total).toBe(10);
  });

  it("does not add Resistance when target is not Petrified", async () => {
    const resolver = new DefenseResolver<ConditionDefenseContext>();
    resolver.register(conditionDefenseInterceptor());
    const outcome = await resolver.resolveDamage({ hitPoints: hitPoints(40) }, flatDamage(10, DamageType.SLASHING), {
      context: { conditions: conditions().withCondition(Condition.PARALYZED) },
    });
    expect(outcome.defended.total).toBe(10);
  });

  it("does not add Resistance when Petrified is suppressed by immunity", async () => {
    const resolver = new DefenseResolver<ConditionDefenseContext>();
    resolver.register(conditionDefenseInterceptor());
    const outcome = await resolver.resolveDamage({ hitPoints: hitPoints(40) }, flatDamage(10, DamageType.SLASHING), {
      context: { conditions: conditions().withCondition(Condition.PETRIFIED).withImmunity(Condition.PETRIFIED) },
    });
    expect(outcome.defended.total).toBe(10);
  });

  it("supports a custom context extractor", async () => {
    const resolver = new DefenseResolver<{ readonly state: Conditions }>();
    resolver.register(conditionDefenseInterceptor((ctx) => ctx.state));
    const outcome = await resolver.resolveDamage(
      { hitPoints: hitPoints(40) },
      flatDamage(10, DamageType.COLD),
      { context: { state: conditions().withCondition(Condition.PETRIFIED) } },
    );
    expect(outcome.defended.total).toBe(5);
  });

  it("honors the priority option relative to other defense interceptors", async () => {
    const seen: number[] = [];
    const resolver = new DefenseResolver<ConditionDefenseContext>();
    resolver.register({ priority: 5, beforeDefenses: (e) => { seen.push(e.defenses.resistances.length); } });
    resolver.register(conditionDefenseInterceptor({ priority: 10 }));
    await resolver.resolveDamage({ hitPoints: hitPoints(40) }, flatDamage(10, DamageType.COLD), {
      context: { conditions: conditions().withCondition(Condition.PETRIFIED) },
    });
    expect(seen).toEqual([1]);
  });
});
