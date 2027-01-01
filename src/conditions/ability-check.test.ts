import { describe, expect, it } from "vitest";
import { Ability } from "../abilities/index.js";
import { AbilityCheckTag, Skill, abilityCheck, anySkillCheck, skillCheck, skills } from "../skills/index.js";
import { abilityCheckProfile } from "../testing/ability-check.js";
import { Condition, abilityCheckWithConditions, conditions, passiveScoreWithConditions } from "./index.js";

describe("passiveScoreWithConditions", () => {
  it("reduces passive score by Poisoned Disadvantage and Exhaustion", () => {
    const profile = abilityCheckProfile({
      abilities: { [Ability.WIS]: 16 },
      pb: 3,
      skills: skills().withProficiency(Skill.PERCEPTION),
    });
    const score = passiveScoreWithConditions(profile, skillCheck(Skill.PERCEPTION), {
      actor: { conditions: conditions().withCondition(Condition.POISONED).withExhaustion(1) },
    });
    expect(score).toBe(9);
  });

  it("increases passive Initiative score by 5 when Invisible", () => {
    const profile = abilityCheckProfile({ abilities: { [Ability.DEX]: 14 } });
    expect(
      passiveScoreWithConditions(profile, abilityCheck(Ability.DEX).withTag(AbilityCheckTag.INITIATIVE), {
        actor: { conditions: conditions().withCondition(Condition.INVISIBLE) },
      }),
    ).toBe(17);
  });

  it("clamps condition-reduced passive base at the active d20 floor", () => {
    const profile = abilityCheckProfile({ skills: skills().withFloor(Skill.PERSUASION, 10, "Silver Tongue") });
    expect(
      passiveScoreWithConditions(profile, skillCheck(Skill.PERSUASION), {
        actor: { conditions: conditions().withCondition(Condition.POISONED) },
      }),
    ).toBe(10);
  });

  it.each([
    [Condition.BLINDED, AbilityCheckTag.SIGHT],
    [Condition.DEAFENED, AbilityCheckTag.HEARING],
  ] as const)("returns undefined for %s passive checks tagged %s", (cond, tag) => {
    expect(
      passiveScoreWithConditions(abilityCheckProfile(), skillCheck(Skill.PERCEPTION).withTag(tag), {
        actor: { conditions: conditions().withCondition(cond) },
      }),
    ).toBeUndefined();
  });

  it("skips auto-failed candidates in AnySkillCheck", () => {
    const profile = abilityCheckProfile({
      abilities: { [Ability.WIS]: 18, [Ability.INT]: 12 },
      pb: 2,
      skills: skills().withProficiency(Skill.PERCEPTION),
    });
    const mixed = anySkillCheck([skillCheck(Skill.PERCEPTION).withTag(AbilityCheckTag.SIGHT), skillCheck(Skill.INVESTIGATION)]);
    expect(passiveScoreWithConditions(profile, mixed, { actor: { conditions: conditions().withCondition(Condition.BLINDED) } })).toBe(11);
  });

  it("returns undefined when every AnySkillCheck candidate auto-fails", () => {
    const allSight = anySkillCheck([
      skillCheck(Skill.PERCEPTION).withTag(AbilityCheckTag.SIGHT),
      skillCheck(Skill.INVESTIGATION).withTag(AbilityCheckTag.SIGHT),
    ]);
    expect(passiveScoreWithConditions(abilityCheckProfile(), allSight, { actor: { conditions: conditions().withCondition(Condition.BLINDED) } })).toBeUndefined();
  });

  it("picks the highest passive score across viable AnySkillCheck candidates", () => {
    const profile = abilityCheckProfile({ abilities: { [Ability.INT]: 10, [Ability.WIS]: 16 } });
    expect(passiveScoreWithConditions(profile, anySkillCheck([Skill.INVESTIGATION, Skill.PERCEPTION]), { actor: { conditions: conditions() } })).toBe(13);
  });
});

describe("abilityCheckWithConditions", () => {
  it("sets forcedOutcome when a single check auto-fails", () => {
    const test = abilityCheckWithConditions(abilityCheckProfile(), skillCheck(Skill.PERCEPTION).withTag(AbilityCheckTag.SIGHT), {
      actor: { conditions: conditions().withCondition(Condition.BLINDED) },
    });
    expect(test.forcedOutcome).toEqual({ succeeded: false, source: "Blinded" });
  });

  it("applies condition modifiers to a raw ability check", () => {
    const test = abilityCheckWithConditions(abilityCheckProfile(), abilityCheck(Ability.DEX).withTag(AbilityCheckTag.INITIATIVE), {
      actor: { conditions: conditions().withCondition(Condition.INVISIBLE).withExhaustion(1) },
    });
    expect(test.hasAdvantage).toBe(true);
    expect(test.modifiers).toContainEqual({ kind: "flat", value: -2, source: "Exhaustion" });
  });

  it("skips auto-failed candidates in AnySkillCheck in favor of a viable candidate", () => {
    const profile = abilityCheckProfile({
      abilities: { [Ability.WIS]: 18, [Ability.INT]: 10 },
      pb: 2,
      skills: skills().withProficiency(Skill.PERCEPTION),
    });
    const test = abilityCheckWithConditions(
      profile,
      anySkillCheck([skillCheck(Skill.PERCEPTION).withTag(AbilityCheckTag.SIGHT), skillCheck(Skill.INVESTIGATION)]),
      { actor: { conditions: conditions().withCondition(Condition.BLINDED).withExhaustion(1) } },
    );
    expect(test.context.skill).toBe(Skill.INVESTIGATION);
    expect(test.forcedOutcome).toBeUndefined();
    expect(test.modifiers).toContainEqual({ kind: "flat", value: -2, source: "Exhaustion" });
  });

  it("returns the first auto-failed candidate when every AnySkillCheck candidate auto-fails", () => {
    const test = abilityCheckWithConditions(
      abilityCheckProfile(),
      anySkillCheck([
        skillCheck(Skill.PERCEPTION).withTag(AbilityCheckTag.SIGHT),
        skillCheck(Skill.INVESTIGATION).withTag(AbilityCheckTag.SIGHT),
      ]),
      { actor: { conditions: conditions().withCondition(Condition.BLINDED) } },
    );
    expect(test.context.skill).toBe(Skill.PERCEPTION);
    expect(test.forcedOutcome).toEqual({ succeeded: false, source: "Blinded" });
  });

  it("ranks viable AnySkillCheck candidates by post-condition expected value", () => {
    const profile = abilityCheckProfile({ abilities: { [Ability.STR]: 14, [Ability.CHA]: 10 } });
    const plainSubject = { abilities: profile.abilities, proficiencyBonus: profile.proficiencyBonus, skills: profile.skills };
    const check = anySkillCheck([skillCheck(Skill.ATHLETICS), skillCheck(Skill.PERSUASION).withTag(AbilityCheckTag.SOCIAL)]);
    expect(profile.d20Test(check).context.skill).toBe(Skill.ATHLETICS);
    const test = abilityCheckWithConditions(plainSubject, check, {
      actor: { id: "bard-1", conditions: conditions().withCondition(Condition.POISONED) },
      target: { conditions: conditions().withCondition(Condition.CHARMED, { originId: "bard-1" }) },
    });
    expect(test.context.skill).toBe(Skill.PERSUASION);
    expect(test.hasAdvantage).toBe(false);
    expect(test.hasDisadvantage).toBe(false);
  });

  it("keeps the first candidate when AnySkillCheck candidates tie after conditions", () => {
    const profile = abilityCheckProfile({ abilities: { [Ability.STR]: 12, [Ability.DEX]: 12 } });
    const test = abilityCheckWithConditions(profile, anySkillCheck([Skill.ATHLETICS, Skill.ACROBATICS]), {
      actor: { conditions: conditions().withExhaustion(1) },
    });
    expect(test.context.skill).toBe(Skill.ATHLETICS);
  });

  it("prefers a Charmed social candidate with net Advantage over an equal straight candidate", () => {
    const test = abilityCheckWithConditions(
      abilityCheckProfile(),
      anySkillCheck([skillCheck(Skill.ATHLETICS), skillCheck(Skill.PERSUASION).withTag(AbilityCheckTag.SOCIAL)]),
      {
        actor: { id: "bard-1", conditions: conditions() },
        target: { conditions: conditions().withCondition(Condition.CHARMED, { originId: "bard-1" }) },
      },
    );
    expect(test.context.skill).toBe(Skill.PERSUASION);
    expect(test.hasAdvantage).toBe(true);
  });

  it("accounts for d20 floors when ranking AnySkillCheck candidates under conditions", () => {
    const profile = abilityCheckProfile({ skills: skills().withFloor(Skill.PERSUASION, 10, "Silver Tongue") });
    const test = abilityCheckWithConditions(profile, anySkillCheck([Skill.ATHLETICS, Skill.PERSUASION]), {
      actor: { conditions: conditions().withCondition(Condition.POISONED) },
    });
    expect(test.context.skill).toBe(Skill.PERSUASION);
  });

  it("throws RangeError when passiveScoreWithConditions exceeds Number.MAX_SAFE_INTEGER", () => {
    const profile = abilityCheckProfile({
      skills: skills().plus(Skill.PERCEPTION, Number.MAX_SAFE_INTEGER, "Overflow"),
    });
    expect(() => passiveScoreWithConditions(profile, skillCheck(Skill.PERCEPTION), {})).toThrow(RangeError);
  });

  it("forwards visibleOriginIds so Frightened imposes Disadvantage when the origin is visible", () => {
    const test = abilityCheckWithConditions(abilityCheckProfile(), skillCheck(Skill.ATHLETICS), {
      actor: { conditions: conditions().withCondition(Condition.FRIGHTENED, { originId: "dragon-1" }) },
      visibleOriginIds: ["dragon-1"],
    });
    expect(test.hasDisadvantage).toBe(true);
  });

  it("ignores extra test property on wider snapshot objects", () => {
    const widerSnapshot = {
      test: { kind: "attack-roll" as const },
      actor: { conditions: conditions().withCondition(Condition.BLINDED) },
    };
    const test = abilityCheckWithConditions(
      abilityCheckProfile(),
      skillCheck(Skill.PERCEPTION).withTag(AbilityCheckTag.SIGHT),
      widerSnapshot,
    );
    expect(test.forcedOutcome).toEqual({ succeeded: false, source: "Blinded" });
  });
});
