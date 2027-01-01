import { describe, expect, it } from "vitest";
import { Ability, ProficiencyBonus } from "../abilities/index.js";
import { D20TestResolver, RolledTargetOutcome, SkippedTargetOutcome } from "../d20-test/index.js";
import {
  DEATH_SAVE_DC, SavingThrowProfile, concentrationSavingThrow, deathSavingThrow, savingThrow,
} from "../saving-throws/index.js";
import { AbilityCheckTag, Skill, abilityCheck, skillCheck } from "../skills/index.js";
import { abilityCheckProfile } from "../testing/ability-check.js";
import { abilityScores } from "../testing/ability-scores.js";
import { sequenceRng } from "../testing/sequence-rng.js";
import { Condition, type ConditionD20Snapshot, conditionD20Interceptor, conditions } from "./index.js";

function makeResolver(rolls: readonly number[]) {
  const resolver = new D20TestResolver<ConditionD20Snapshot>(sequenceRng(rolls));
  resolver.register(conditionD20Interceptor());
  return resolver;
}

const saves = new SavingThrowProfile({ abilities: abilityScores(), proficiencyBonus: new ProficiencyBonus(2) });

describe("conditionD20Interceptor (ability checks, saves, and Exhaustion)", () => {
  it("applies Exhaustion penalty to Death Saves", async () => {
    const death = saves.d20Test(deathSavingThrow());
    const outcome = await makeResolver([12]).resolveAgainst(
      death.withContext({ test: death.context, actor: { conditions: conditions().withExhaustion(2) } }),
      DEATH_SAVE_DC,
    );
    expect(outcome.rolled).toBe(true);
    expect((outcome as RolledTargetOutcome<ConditionD20Snapshot>).result.total).toBe(8);
    expect(outcome.succeeded).toBe(false);
  });

  it.each([
    [Condition.BLINDED, AbilityCheckTag.SIGHT, "Blinded"],
    [Condition.DEAFENED, AbilityCheckTag.HEARING, "Deafened"],
  ] as const)("auto-fails %s checks when %s", async (cond, tag, label) => {
    const check = abilityCheckProfile().d20Test(skillCheck(Skill.PERCEPTION).withTag(tag));
    const outcome = await makeResolver([20]).resolveAgainst(
      check.withContext({ test: check.context, actor: { conditions: conditions().withCondition(cond) } }),
      5,
    );
    expect(outcome.rolled).toBe(false);
    expect((outcome as SkippedTargetOutcome<ConditionD20Snapshot>).forced.source).toBe(label);
  });

  it("skips short-circuiting on standalone resolve while still applying modifiers", async () => {
    const spot = abilityCheckProfile().d20Test(skillCheck(Skill.PERCEPTION).withTag(AbilityCheckTag.SIGHT));
    const result = await makeResolver([12]).resolve(
      spot.withContext({ test: spot.context, actor: { conditions: conditions().withCondition(Condition.BLINDED).withExhaustion(1) } }),
    );
    expect(result.total).toBe(10);
  });

  it("applies Disadvantage on ability checks when Poisoned", async () => {
    const check = abilityCheckProfile().d20Test(skillCheck(Skill.ATHLETICS));
    const result = await makeResolver([17, 4]).resolve(
      check.withContext({ test: check.context, actor: { conditions: conditions().withCondition(Condition.POISONED) } }),
    );
    expect(result.rawD20).toBe(4);
  });

  it("applies Disadvantage when Frightened while a fear origin is in visibleOriginIds", async () => {
    const check = abilityCheckProfile().d20Test(skillCheck(Skill.ATHLETICS));
    const frightened = conditions().withCondition(Condition.FRIGHTENED, { originId: "dragon-1" });
    expect((await makeResolver([17, 4]).resolve(check.withContext({ test: check.context, actor: { conditions: frightened }, visibleOriginIds: ["dragon-1"] }))).rawD20).toBe(4);
    expect((await makeResolver([17, 4]).resolve(check.withContext({ test: check.context, actor: { conditions: frightened }, visibleOriginIds: ["goblin-1"] }))).rawD20).toBe(17);
  });

  it("applies Initiative Disadvantage when Incapacitated", async () => {
    const init = abilityCheckProfile().d20Test(abilityCheck(Ability.DEX).withTag(AbilityCheckTag.INITIATIVE));
    const result = await makeResolver([17, 4]).resolve(
      init.withContext({ test: init.context, actor: { conditions: conditions().withCondition(Condition.INCAPACITATED) } }),
    );
    expect(result.rawD20).toBe(4);
  });

  it("applies Initiative Advantage when Invisible", async () => {
    const init = abilityCheckProfile().d20Test(abilityCheck(Ability.DEX).withTag(AbilityCheckTag.INITIATIVE));
    const result = await makeResolver([4, 17]).resolve(
      init.withContext({ test: init.context, actor: { conditions: conditions().withCondition(Condition.INVISIBLE) } }),
    );
    expect(result.rawD20).toBe(17);
  });

  it("grants social check Advantage only to the charmer of a Charmed target", async () => {
    const persuade = abilityCheckProfile().d20Test(skillCheck(Skill.PERSUASION).withTag(AbilityCheckTag.SOCIAL));
    const charmed = conditions().withCondition(Condition.CHARMED, { originId: "bard-1" });
    expect((await makeResolver([4, 17]).resolve(persuade.withContext({ test: persuade.context, actor: { id: "bard-1", conditions: conditions() }, target: { conditions: charmed } }))).rawD20).toBe(17);
    expect((await makeResolver([4, 17]).resolve(persuade.withContext({ test: persuade.context, actor: { id: "fighter-1", conditions: conditions() }, target: { conditions: charmed } }))).rawD20).toBe(4);
  });

  it.each([
    [Condition.PARALYZED, "Paralyzed"], [Condition.PETRIFIED, "Petrified"],
    [Condition.STUNNED, "Stunned"], [Condition.UNCONSCIOUS, "Unconscious"],
  ] as const)("auto-fails STR and DEX saves when %s", async (cond, label) => {
    for (const ability of [Ability.STR, Ability.DEX]) {
      const save = saves.d20Test(savingThrow(ability));
      const outcome = await makeResolver([20]).resolveAgainst(
        save.withContext({ test: save.context, actor: { conditions: conditions().withCondition(cond) } }),
        10,
      );
      expect(outcome.rolled).toBe(false);
      expect((outcome as SkippedTargetOutcome<ConditionD20Snapshot>).forced.source).toBe(label);
    }
  });

  it.each([
    savingThrow(Ability.CON), savingThrow(Ability.INT), savingThrow(Ability.WIS),
    savingThrow(Ability.CHA), concentrationSavingThrow(), deathSavingThrow(),
  ])("does not auto-fail non-STR/DEX saves when Unconscious", async (prompt) => {
    const test = saves.d20Test(prompt);
    const outcome = await makeResolver([15]).resolveAgainst(
      test.withContext({ test: test.context, actor: { conditions: conditions().withCondition(Condition.UNCONSCIOUS) } }),
      10,
    );
    expect(outcome.rolled).toBe(true);
  });

  it("applies Disadvantage only to DEX saves when Restrained", async () => {
    const restrained = conditions().withCondition(Condition.RESTRAINED);
    const dex = saves.d20Test(savingThrow(Ability.DEX));
    expect((await makeResolver([17, 4]).resolve(dex.withContext({ test: dex.context, actor: { conditions: restrained } }))).rawD20).toBe(4);
    for (const prompt of [
      savingThrow(Ability.STR), savingThrow(Ability.CON), savingThrow(Ability.INT),
      savingThrow(Ability.WIS), savingThrow(Ability.CHA), concentrationSavingThrow(), deathSavingThrow(),
    ]) {
      const test = saves.d20Test(prompt);
      expect((await makeResolver([17, 4]).resolve(test.withContext({ test: test.context, actor: { conditions: restrained } }))).rawD20).toBe(17);
    }
  });

  it("leaves tests unchanged when actor is omitted from the snapshot", async () => {
    const check = abilityCheckProfile().d20Test(skillCheck(Skill.ATHLETICS));
    expect((await makeResolver([14]).resolve(check.withContext({ test: check.context }))).total).toBe(14);
  });

  it("supports a custom context extractor and skips undefined snapshots", async () => {
    type CustomCtx = { readonly snap?: ConditionD20Snapshot };
    const check = abilityCheckProfile().d20Test(skillCheck(Skill.ATHLETICS));
    const resolver = new D20TestResolver<CustomCtx>(sequenceRng([17, 4]));
    resolver.register(conditionD20Interceptor((ctx) => ctx.snap));
    expect((await resolver.resolve(check.withContext({}))).rawD20).toBe(17);
    const r2 = new D20TestResolver<CustomCtx>(sequenceRng([17, 4]));
    r2.register(conditionD20Interceptor((ctx) => ctx.snap));
    expect((await r2.resolve(check.withContext({ snap: { test: check.context, actor: { conditions: conditions().withCondition(Condition.POISONED) } } }))).rawD20).toBe(4);
  });

  it("honors the priority option relative to other interceptors", async () => {
    const order: string[] = [];
    const resolver = new D20TestResolver<ConditionD20Snapshot>(sequenceRng([17, 4]));
    resolver.register({ priority: 15, beforeRoll: (e) => { order.push(`high:${e.test.hasDisadvantage}`); } });
    resolver.register({ priority: 5, beforeRoll: (e) => { order.push(`low:${e.test.hasDisadvantage}`); } });
    resolver.register(conditionD20Interceptor({ priority: 10 }));
    const check = abilityCheckProfile().d20Test(skillCheck(Skill.ATHLETICS));
    await resolver.resolve(check.withContext({ test: check.context, actor: { conditions: conditions().withCondition(Condition.POISONED) } }));
    expect(order).toEqual(["high:false", "low:true"]);
  });

  it("rejects non-finite priority eagerly when creating the interceptor", () => {
    expect(() => conditionD20Interceptor({ priority: Number.NaN })).toThrow(RangeError);
  });
});
