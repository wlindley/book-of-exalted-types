import { describe, expect, it } from "vitest";
import { Ability } from "../abilities/index.js";
import { D20TestResolver, d20Test } from "../d20-test/index.js";
import { Tool } from "../equipment/index.js";
import { SavingThrowProfile, deathSavingThrow, savingThrow } from "../saving-throws/index.js";
import { AbilityCheckProfile, Skill, skillCheck } from "../skills/index.js";
import { makeCreature } from "../testing/creature.js";
import { sequenceRng } from "../testing/sequence-rng.js";
import {
  D20ModifierScope, activeEffects, activeEffectsD20Interceptor, compositeEffect,
  d20Modifier, speed, zeroSpeedModifier,
  type ActiveEffectD20Snapshot,
} from "./index.js";

async function resolveWith(snapshot: ActiveEffectD20Snapshot, rngValues: readonly number[]) {
  const resolver = new D20TestResolver<ActiveEffectD20Snapshot>(sequenceRng(rngValues));
  resolver.register(activeEffectsD20Interceptor());
  return resolver.resolve(d20Test(snapshot));
}

describe("activeEffectsD20Interceptor filters", () => {
  it("applies ability-filtered save advantage on matching DEX saves (Dodge)", async () => {
    const dodge = compositeEffect(d20Modifier(D20ModifierScope.SAVES).withAbilities(Ability.DEX).withAdvantage()).withSource("Dodge");
    const actor = makeCreature({ effects: activeEffects().with(dodge) });
    const test = new SavingThrowProfile(actor).d20Test(savingThrow(Ability.DEX)).context;
    expect((await resolveWith({ test, actor }, [4, 17])).total).toBe(17);
  });

  it("skips ability-filtered save modifiers on non-matching ability saves", async () => {
    const dexAdv = d20Modifier(D20ModifierScope.SAVES).withAbilities(Ability.DEX).withAdvantage().withSource("Dodge");
    const actor = makeCreature({ effects: activeEffects().with(dexAdv) });
    const test = new SavingThrowProfile(actor).d20Test(savingThrow(Ability.CON)).context;
    expect((await resolveWith({ test, actor }, [10])).total).toBe(10);
  });

  it("skips ability-filtered save modifiers on Death Saves", async () => {
    const dexAdv = d20Modifier(D20ModifierScope.SAVES).withAbilities(Ability.DEX).withAdvantage().withSource("Dodge");
    const actor = makeCreature({ effects: activeEffects().with(dexAdv) });
    const test = new SavingThrowProfile(actor).d20Test(deathSavingThrow()).context;
    expect((await resolveWith({ test, actor }, [10])).total).toBe(10);
  });

  it("applies ability-filtered attack modifiers on matching attack ability", async () => {
    const reckless = d20Modifier(D20ModifierScope.ATTACKS_BY).withAbilities(Ability.STR).withAdvantage().withSource("Reckless");
    const actor = makeCreature({ effects: activeEffects().with(reckless) });
    expect((await resolveWith({ test: { kind: "attack-roll", ability: Ability.STR }, actor }, [4, 17])).total).toBe(17);
  });

  it("applies skill-filtered Help advantage on matching skill checks", async () => {
    const help = d20Modifier(D20ModifierScope.ABILITY_CHECKS).withSkills(Skill.STEALTH).withAdvantage().withSource("Help");
    const actor = makeCreature({ effects: activeEffects().with(help) });
    const test = new AbilityCheckProfile(actor).d20Test(skillCheck(Skill.STEALTH)).context;
    expect((await resolveWith({ test, actor }, [4, 17])).total).toBe(17);
  });

  it("skips skill-filtered modifier on a different skill check", async () => {
    const help = d20Modifier(D20ModifierScope.ABILITY_CHECKS).withSkills(Skill.STEALTH).withAdvantage().withSource("Help");
    const actor = makeCreature({ effects: activeEffects().with(help) });
    const test = new AbilityCheckProfile(actor).d20Test(skillCheck(Skill.ATHLETICS)).context;
    expect((await resolveWith({ test, actor }, [10])).total).toBe(10);
  });

  it("skips skill-filtered modifier on non-ability-check rolls", async () => {
    const skillAttack = d20Modifier(D20ModifierScope.ATTACKS_BY).withSkills(Skill.STEALTH).withAdvantage();
    const actor = makeCreature({ effects: activeEffects().with(skillAttack) });
    expect((await resolveWith({ test: { kind: "attack-roll" }, actor }, [10])).total).toBe(10);
  });

  it("applies tool-filtered Help advantage on matching tool ability checks", async () => {
    const help = d20Modifier(D20ModifierScope.ABILITY_CHECKS).withTools(Tool.THIEVES_TOOLS).withAdvantage().withSource("Help");
    const actor = makeCreature({ effects: activeEffects().with(help) });
    const test = new AbilityCheckProfile(actor).d20Test(skillCheck(Skill.SLEIGHT_OF_HAND)).context;
    expect((await resolveWith({ test, actor, tool: Tool.THIEVES_TOOLS }, [4, 17])).total).toBe(17);
  });

  it("skips tool-filtered modifier when snapshot omits tool", async () => {
    const help = d20Modifier(D20ModifierScope.ABILITY_CHECKS).withTools(Tool.THIEVES_TOOLS).withAdvantage().withSource("Help");
    const actor = makeCreature({ effects: activeEffects().with(help) });
    const test = new AbilityCheckProfile(actor).d20Test(skillCheck(Skill.SLEIGHT_OF_HAND)).context;
    expect((await resolveWith({ test, actor }, [10])).total).toBe(10);
  });

  it("skips tool-filtered modifier on non-ability-check rolls even when tool is passed", async () => {
    const toolAttack = d20Modifier(D20ModifierScope.ATTACKS_BY).withTools(Tool.THIEVES_TOOLS).withAdvantage();
    const actor = makeCreature({ effects: activeEffects().with(toolAttack) });
    expect((await resolveWith({ test: { kind: "attack-roll" }, actor, tool: Tool.THIEVES_TOOLS }, [10])).total).toBe(10);
  });

  it("applies Vex advantage against the matching targetId", async () => {
    const vex = d20Modifier(D20ModifierScope.ATTACKS_BY).withAdvantage().withTarget("gob-1").withSource("Vex");
    const actor = makeCreature({ effects: activeEffects().with(vex) });
    const target = makeCreature({ id: "gob-1", name: "Goblin" });
    expect((await resolveWith({ test: { kind: "attack-roll" }, actor, target }, [4, 17])).total).toBe(17);
  });

  it("skips Vex advantage against a non-matching targetId", async () => {
    const vex = d20Modifier(D20ModifierScope.ATTACKS_BY).withAdvantage().withTarget("gob-1").withSource("Vex");
    const actor = makeCreature({ effects: activeEffects().with(vex) });
    const target = makeCreature({ id: "orc-1", name: "Orc" });
    expect((await resolveWith({ test: { kind: "attack-roll" }, actor, target }, [10])).total).toBe(10);
  });

  it("applies Help attack advantage when attacker differs from excludeActorId", async () => {
    const help = d20Modifier(D20ModifierScope.ATTACKS_AGAINST).withAdvantage().withExcludedActor("pc-1").withSource("Help");
    const actor = makeCreature({ id: "pc-2", name: "Merisiel" });
    const target = makeCreature({ id: "gob-1", name: "Goblin", effects: activeEffects().with(help) });
    expect((await resolveWith({ test: { kind: "attack-roll" }, actor, target }, [4, 17])).total).toBe(17);
  });

  it("skips Help attack advantage when attacker matches excludeActorId", async () => {
    const help = d20Modifier(D20ModifierScope.ATTACKS_AGAINST).withAdvantage().withExcludedActor("pc-1").withSource("Help");
    const actor = makeCreature({ id: "pc-1" });
    const target = makeCreature({ id: "gob-1", name: "Goblin", effects: activeEffects().with(help) });
    expect((await resolveWith({ test: { kind: "attack-roll" }, actor, target }, [10])).total).toBe(10);
  });

  it("applies requireTargetCanSee disadvantage when targetCanSeeActor is true", async () => {
    const dodge = d20Modifier(D20ModifierScope.ATTACKS_AGAINST).withDisadvantage().withRequireTargetCanSee().withSource("Dodge");
    const target = makeCreature({ effects: activeEffects().with(dodge) });
    expect((await resolveWith({ test: { kind: "attack-roll" }, target, targetCanSeeActor: true }, [17, 4])).total).toBe(4);
  });

  it("applies requireTargetCanSee disadvantage when targetCanSeeActor is omitted", async () => {
    const dodge = d20Modifier(D20ModifierScope.ATTACKS_AGAINST).withDisadvantage().withRequireTargetCanSee().withSource("Dodge");
    const target = makeCreature({ effects: activeEffects().with(dodge) });
    expect((await resolveWith({ test: { kind: "attack-roll" }, target }, [17, 4])).total).toBe(4);
  });

  it("skips requireTargetCanSee disadvantage when targetCanSeeActor is false", async () => {
    const dodge = d20Modifier(D20ModifierScope.ATTACKS_AGAINST).withDisadvantage().withRequireTargetCanSee().withSource("Dodge");
    const target = makeCreature({ effects: activeEffects().with(dodge) });
    expect((await resolveWith({ test: { kind: "attack-roll" }, target, targetCanSeeActor: false }, [10])).total).toBe(10);
  });

  it("applies requireActiveSpeed disadvantage when target has active fly speed with 0 walk speed", async () => {
    const dodge = d20Modifier(D20ModifierScope.ATTACKS_AGAINST).withDisadvantage().withRequireActiveSpeed().withSource("Dodge");
    const target = makeCreature({ speed: speed(0).withFly(30), effects: activeEffects().with(dodge) });
    expect((await resolveWith({ test: { kind: "attack-roll" }, target }, [17, 4])).total).toBe(4);
  });

  it("applies requireActiveSpeed disadvantage when subject omits effectiveSpeed", async () => {
    const dodge = d20Modifier(D20ModifierScope.ATTACKS_AGAINST).withDisadvantage().withRequireActiveSpeed().withSource("Dodge");
    const target = { effects: activeEffects().with(dodge) };
    expect((await resolveWith({ test: { kind: "attack-roll" }, target }, [17, 4])).total).toBe(4);
  });

  it("skips requireActiveSpeed disadvantage when all target speeds are 0", async () => {
    const dodge = d20Modifier(D20ModifierScope.ATTACKS_AGAINST).withDisadvantage().withRequireActiveSpeed().withSource("Dodge");
    const target = makeCreature({ speed: speed(30), effects: activeEffects().with([dodge, zeroSpeedModifier()]) });
    expect((await resolveWith({ test: { kind: "attack-roll" }, target }, [10])).total).toBe(10);
  });
});
