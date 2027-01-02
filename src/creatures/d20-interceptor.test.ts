import { describe, expect, it } from "vitest";
import { Ability } from "../abilities/index.js";
import { D20TestResolver, d20Test } from "../d20-test/index.js";
import { D4, dice } from "../dice/index.js";
import { SavingThrowProfile, savingThrow } from "../saving-throws/index.js";
import { AbilityCheckProfile, Skill, skillCheck } from "../skills/index.js";
import { makeCreature } from "../testing/creature.js";
import { sequenceRng } from "../testing/sequence-rng.js";
import {
  D20ModifierScope, acBonus, activeEffects, activeEffectsD20Interceptor, compositeEffect,
  d20Modifier, type ActiveEffectD20Snapshot,
} from "./index.js";

async function resolveWith(snapshot: ActiveEffectD20Snapshot, rngValues: readonly number[]) {
  const resolver = new D20TestResolver<ActiveEffectD20Snapshot>(sequenceRng(rngValues));
  resolver.register(activeEffectsD20Interceptor());
  return resolver.resolve(d20Test(snapshot));
}

describe("activeEffectsD20Interceptor", () => {
  it("applies Bless +1d4 dice bonus and source provenance to actor attacks", async () => {
    const bless = d20Modifier(D20ModifierScope.ATTACKS_BY).plus(dice(1, D4)).withSource("Bless");
    const actor = makeCreature({ effects: activeEffects().with([acBonus(2), bless]) });
    const result = await resolveWith({ test: { kind: "attack-roll", ability: Ability.STR }, actor }, [10, 4]);
    expect(result.total).toBe(14);
    expect(result.modifiers[0]?.source).toBe("Bless");
  });

  it("applies Bane -1d4 dice penalty and source provenance to actor saving throws", async () => {
    const bane = d20Modifier(D20ModifierScope.SAVES).minus(dice(1, D4)).withSource("Bane");
    const actor = makeCreature({ effects: activeEffects().with(bane) });
    const test = new SavingThrowProfile(actor).d20Test(savingThrow(Ability.WIS)).context;
    const result = await resolveWith({ test, actor }, [12, 3]);
    expect(result.total).toBe(9);
    expect(result.modifiers[0]?.source).toBe("Bane");
  });

  it("applies Guidance +1d4 dice bonus to actor ability checks", async () => {
    const guidance = d20Modifier(D20ModifierScope.ABILITY_CHECKS).plus(dice(1, D4)).withSource("Guidance");
    const actor = makeCreature({ effects: activeEffects().with(guidance) });
    const test = new AbilityCheckProfile(actor).d20Test(skillCheck(Skill.PERCEPTION)).context;
    const result = await resolveWith({ test, actor }, [10, 3]);
    expect(result.total).toBe(13);
    expect(result.modifiers[0]?.source).toBe("Guidance");
  });

  it("applies positive flat bonuses from DicePool with source provenance", async () => {
    const buff = d20Modifier(D20ModifierScope.ATTACKS_BY).plus(2).withSource("Archery");
    const actor = makeCreature({ effects: activeEffects().with(buff) });
    const result = await resolveWith({ test: { kind: "attack-roll" }, actor }, [10]);
    expect(result.total).toBe(12);
    expect(result.modifiers[0]?.source).toBe("Archery");
  });

  it("applies negative flat penalties from DicePool with source provenance", async () => {
    const penalty = d20Modifier(D20ModifierScope.ATTACKS_BY).minus(2).withSource("Curse");
    const actor = makeCreature({ effects: activeEffects().with(penalty) });
    const result = await resolveWith({ test: { kind: "attack-roll" }, actor }, [10]);
    expect(result.total).toBe(8);
    expect(result.modifiers[0]?.source).toBe("Curse");
  });

  it("applies Sap disadvantage to actor attacks", async () => {
    const sap = d20Modifier(D20ModifierScope.ATTACKS_BY).withDisadvantage().withSource("Sap");
    const actor = makeCreature({ effects: activeEffects().with(sap) });
    const result = await resolveWith({ test: { kind: "attack-roll" }, actor }, [17, 4]);
    expect(result.slots).toHaveLength(2);
    expect(result.total).toBe(4);
  });

  it("applies target ATTACKS_AGAINST advantage from CompositeEffect bundles", async () => {
    const faerie = compositeEffect(d20Modifier(D20ModifierScope.ATTACKS_AGAINST).withAdvantage()).withSource("Faerie Fire");
    const target = makeCreature({ id: "gob-1", name: "Goblin", effects: activeEffects().with(faerie) });
    const result = await resolveWith({ test: { kind: "attack-roll" }, target }, [4, 17]);
    expect(result.slots).toHaveLength(2);
    expect(result.total).toBe(17);
  });

  it("ignores ATTACKS_AGAINST effects stored on actor", async () => {
    const dodge = d20Modifier(D20ModifierScope.ATTACKS_AGAINST).withDisadvantage().withSource("Dodge");
    const actor = makeCreature({ effects: activeEffects().with(dodge) });
    const result = await resolveWith({ test: { kind: "attack-roll" }, actor }, [10]);
    expect(result.slots).toHaveLength(1);
    expect(result.total).toBe(10);
  });

  it("ignores ATTACKS_BY effects stored on target", async () => {
    const bless = d20Modifier(D20ModifierScope.ATTACKS_BY).plus(2).withSource("Bless");
    const target = makeCreature({ id: "gob-1", name: "Goblin", effects: activeEffects().with(bless) });
    const result = await resolveWith({ test: { kind: "attack-roll" }, target }, [10]);
    expect(result.total).toBe(10);
  });

  it("forwards interceptor priority option", () => {
    expect(activeEffectsD20Interceptor({ priority: 10 }).priority).toBe(10);
  });

  it("supports custom context extract callback", async () => {
    const bless = d20Modifier(D20ModifierScope.ATTACKS_BY).plus(2).withSource("Bless");
    const actor = makeCreature({ effects: activeEffects().with(bless) });
    const resolver = new D20TestResolver<{ snap?: ActiveEffectD20Snapshot }>(sequenceRng([10]));
    resolver.register(activeEffectsD20Interceptor((ctx) => ctx.snap));
    expect((await resolver.resolve(d20Test({ snap: { test: { kind: "attack-roll" }, actor } }))).total).toBe(12);
  });

  it("leaves roll unchanged when custom extract returns undefined", async () => {
    const resolver = new D20TestResolver<{ snap?: ActiveEffectD20Snapshot }>(sequenceRng([10]));
    resolver.register(activeEffectsD20Interceptor((ctx) => ctx.snap));
    expect((await resolver.resolve(d20Test({}))).total).toBe(10);
  });
});
