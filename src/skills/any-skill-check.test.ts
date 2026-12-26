import { describe, expect, it } from "vitest";
import { Ability } from "../abilities/index.js";
import { D20TestResolver, type RolledTargetOutcome } from "../d20-test/index.js";
import { abilityCheckProfile } from "../testing/ability-check.js";
import { sequenceRng } from "../testing/sequence-rng.js";
import {
  AnySkillCheck, ProficiencyTier, Skill, SkillCheck, abilityCheck, anySkillCheck, skill, skillCheck, skills,
  type AbilityCheckContext, type AnySkillCheckCandidate, type ToolProficiency,
} from "./index.js";

describe("AnySkillCheck", () => {
  it("deeply freezes AnySkillCheck and its checks array", () => {
    const check = anySkillCheck([Skill.ACROBATICS, Skill.ATHLETICS]);
    expect(Object.isFrozen(check)).toBe(true);
    expect(Object.isFrozen(check.checks)).toBe(true);
  });

  it("normalizes Skill strings to SkillCheck entries while keeping SkillCheck instances", () => {
    const existing = skillCheck(Skill.ATHLETICS, Ability.DEX);
    const check = anySkillCheck([Skill.ACROBATICS, existing]);
    expect(check.kind).toBe("any-skill");
    expect(check.checks[0]).toBeInstanceOf(SkillCheck);
    expect(check.checks[0]).toEqual(skillCheck(Skill.ACROBATICS));
    expect(check.checks[1]).toBe(existing);
  });

  it("selects the higher-bonus skill across different default abilities", () => {
    const profile = abilityCheckProfile({
      abilities: { [Ability.STR]: 12, [Ability.DEX]: 16 },
      skills: skills().withProficiency(Skill.ATHLETICS),
      pb: 3,
    });
    const test = profile.d20Test(anySkillCheck([Skill.ACROBATICS, Skill.ATHLETICS]));
    expect(test.context).toStrictEqual({
      kind: "ability-check", ability: Ability.STR, skill: Skill.ATHLETICS,
      proficiencyTier: ProficiencyTier.PROFICIENT,
    });
  });

  it("preserves per-candidate ability overrides", () => {
    const profile = abilityCheckProfile({ abilities: { [Ability.STR]: 18, [Ability.CHA]: 10 } });
    const test = profile.d20Test(anySkillCheck([Skill.PERSUASION, skillCheck(Skill.INTIMIDATION, Ability.STR)]));
    expect(test.context.skill).toBe(Skill.INTIMIDATION);
    expect(test.context.ability).toBe(Ability.STR);
  });

  it("evaluates a single-candidate AnySkillCheck in d20Test", () => {
    const profile = abilityCheckProfile({ abilities: { [Ability.DEX]: 14 } });
    expect(profile.d20Test(anySkillCheck([Skill.ACROBATICS])).context.skill).toBe(Skill.ACROBATICS);
  });

  it("evaluates a single-candidate AnySkillCheck in passiveScore", () => {
    const profile = abilityCheckProfile({ abilities: { [Ability.DEX]: 14 } });
    expect(profile.passiveScore(anySkillCheck([Skill.ACROBATICS]))).toBe(12);
  });

  it("ranks advantage above a +3 flat bonus", () => {
    const profile = abilityCheckProfile({ skills: skills().withAdvantage(Skill.ACROBATICS).plus(Skill.ATHLETICS, 3) });
    expect(profile.d20Test(anySkillCheck([Skill.ATHLETICS, Skill.ACROBATICS])).context.skill).toBe(Skill.ACROBATICS);
  });

  it("ranks advantage below a +4 flat bonus", () => {
    const profile = abilityCheckProfile({ skills: skills().withAdvantage(Skill.ACROBATICS).plus(Skill.ATHLETICS, 4) });
    expect(profile.d20Test(anySkillCheck([Skill.ACROBATICS, Skill.ATHLETICS])).context.skill).toBe(Skill.ATHLETICS);
  });

  it("ranks a +3 disadvantaged candidate below a straight candidate", () => {
    const profile = abilityCheckProfile({ skills: skills().withDisadvantage(Skill.ATHLETICS).plus(Skill.ATHLETICS, 3) });
    expect(profile.d20Test(anySkillCheck([Skill.ATHLETICS, Skill.ACROBATICS])).context.skill).toBe(Skill.ACROBATICS);
  });

  it("ranks a +4 disadvantaged candidate above a straight candidate", () => {
    const profile = abilityCheckProfile({ skills: skills().withDisadvantage(Skill.ATHLETICS).plus(Skill.ATHLETICS, 4) });
    expect(profile.d20Test(anySkillCheck([Skill.ACROBATICS, Skill.ATHLETICS])).context.skill).toBe(Skill.ATHLETICS);
  });

  it("selects a candidate whose per-candidate tool+skill synergy advantage yields a higher expected value", () => {
    const profile = abilityCheckProfile({
      pb: 2, skills: skills().withProficiency(Skill.INVESTIGATION).plus(Skill.PERCEPTION, 5),
    });
    const test = profile.d20Test(
      anySkillCheck([Skill.PERCEPTION, skillCheck(Skill.INVESTIGATION).withToolProficiency("Thieves' Tools")]),
    );
    expect(test.context.skill).toBe(Skill.INVESTIGATION);
    expect(test.hasAdvantage).toBe(true);
  });

  it("ranks straight floor 10 above a +2 flat bonus", () => {
    const profile = abilityCheckProfile({ skills: skills().withFloor(Skill.PERSUASION, 10).plus(Skill.DECEPTION, 2) });
    expect(profile.d20Test(anySkillCheck([Skill.DECEPTION, Skill.PERSUASION])).context.skill).toBe(Skill.PERSUASION);
  });

  it("ranks straight floor 10 below a +3 flat bonus", () => {
    const profile = abilityCheckProfile({ skills: skills().withFloor(Skill.PERSUASION, 10).plus(Skill.DECEPTION, 3) });
    expect(profile.d20Test(anySkillCheck([Skill.PERSUASION, Skill.DECEPTION])).context.skill).toBe(Skill.DECEPTION);
  });

  it("breaks exact expected value ties by candidate declaration order", () => {
    const profile = abilityCheckProfile({ skills: skills().withFloor(Skill.PERSUASION, 16).plus(Skill.DECEPTION, 6) });
    expect(profile.d20Test(anySkillCheck([Skill.PERSUASION, Skill.DECEPTION])).context.skill).toBe(Skill.PERSUASION);
    expect(profile.d20Test(anySkillCheck([Skill.DECEPTION, Skill.PERSUASION])).context.skill).toBe(Skill.DECEPTION);
  });

  it("computes passiveScore using the highest passive candidate when advantage beats a higher rolled expected value", () => {
    const profile = abilityCheckProfile({ skills: skills().withAdvantage(Skill.PERCEPTION).plus(Skill.INVESTIGATION, 4) });
    expect(profile.passiveScore(anySkillCheck([Skill.INVESTIGATION, Skill.PERCEPTION]))).toBe(15);
  });

  it("computes passiveScore using the highest passive candidate when straight beats a disadvantaged higher rolled expected value", () => {
    const profile = abilityCheckProfile({ skills: skills().withDisadvantage(Skill.ATHLETICS).plus(Skill.ATHLETICS, 4) });
    expect(profile.passiveScore(anySkillCheck([Skill.ATHLETICS, Skill.ACROBATICS]))).toBe(10);
  });

  it("resolves the selected multi-skill check end-to-end through D20TestResolver", async () => {
    const profile = abilityCheckProfile({ abilities: { [Ability.STR]: 16, [Ability.DEX]: 10 } });
    const test = profile.d20Test(anySkillCheck([Skill.ACROBATICS, Skill.ATHLETICS]));
    const outcome = await new D20TestResolver<AbilityCheckContext>(sequenceRng([12])).resolveAgainst(test, 15);
    expect(outcome.rolled).toBe(true);
    expect((outcome as RolledTargetOutcome<AbilityCheckContext>).result.total).toBe(15);
    expect(outcome.test.context.skill).toBe(Skill.ATHLETICS);
  });

  it("throws RangeError eagerly for an unregistered custom skill in d20Test", () => {
    const profile = abilityCheckProfile({ abilities: { [Ability.STR]: 20 } });
    expect(() => profile.d20Test(anySkillCheck([Skill.ATHLETICS, skill("Sailing")]))).toThrow(RangeError);
  });

  it("throws RangeError eagerly for an unregistered custom skill in passiveScore", () => {
    const profile = abilityCheckProfile({ abilities: { [Ability.STR]: 20 } });
    expect(() => profile.passiveScore(anySkillCheck([Skill.ATHLETICS, skill("Sailing")]))).toThrow(RangeError);
  });

  it("round-trips AnySkillCheck cleanly through JSON", () => {
    const original = anySkillCheck([
      Skill.ACROBATICS, skillCheck(Skill.ATHLETICS, Ability.DEX).withToolProficiency("Rope"),
    ]);
    const parsed = JSON.parse(JSON.stringify(original)) as {
      kind: "any-skill";
      checks: { skill: Skill; ability?: Ability; toolProficiency?: ToolProficiency }[];
    };
    expect(parsed).toStrictEqual({
      kind: "any-skill",
      checks: [
        { kind: "skill", skill: "acrobatics" },
        { kind: "skill", skill: "athletics", ability: "dexterity", toolProficiency: { source: "Rope" } },
      ],
    });
    expect(
      new AnySkillCheck(parsed.checks.map((c) => new SkillCheck(c.skill, c.ability, c.toolProficiency))),
    ).toEqual(original);
  });

  it("throws TypeError when checks is not an array", () => {
    expect(() => new AnySkillCheck(null as unknown as readonly AnySkillCheckCandidate[])).toThrow(TypeError);
  });

  it("throws RangeError when checks is empty", () => {
    expect(() => anySkillCheck([])).toThrow(RangeError);
  });

  it("throws TypeError when checks contains a sparse array hole", () => {
    expect(() => new AnySkillCheck(new Array<AnySkillCheckCandidate>(1))).toThrow(TypeError);
  });

  it("throws TypeError when a candidate is not a Skill or SkillCheck", () => {
    expect(() => anySkillCheck([abilityCheck(Ability.STR) as unknown as AnySkillCheckCandidate])).toThrow(TypeError);
  });

  it("applies labeled withToolProficiency to all candidates while preserving ability overrides", () => {
    const check = anySkillCheck([
      skillCheck(Skill.INVESTIGATION, Ability.STR),
      Skill.SLEIGHT_OF_HAND,
    ]).withToolProficiency("Thieves' Tools");
    expect(check.checks).toEqual([
      skillCheck(Skill.INVESTIGATION, Ability.STR).withToolProficiency("Thieves' Tools"),
      skillCheck(Skill.SLEIGHT_OF_HAND).withToolProficiency("Thieves' Tools"),
    ]);
  });

  it("applies unlabeled withToolProficiency and grants SRD tool+skill synergy to proficient candidates", () => {
    const profile = abilityCheckProfile({
      abilities: { [Ability.DEX]: 14, [Ability.INT]: 10 },
      skills: skills().withProficiency(Skill.INVESTIGATION),
      pb: 2,
    });
    const test = profile.d20Test(
      anySkillCheck([Skill.SLEIGHT_OF_HAND, Skill.INVESTIGATION]).withToolProficiency(),
    );
    expect(test.context.skill).toBe(Skill.INVESTIGATION);
    expect(test.context.toolProficiency).toStrictEqual({});
    expect(test.hasAdvantage).toBe(true);
  });

  it("overwrites existing per-candidate toolProficiency with a new labeled toolProficiency", () => {
    const check = anySkillCheck([
      skillCheck(Skill.INVESTIGATION).withToolProficiency("Magnifying Glass"),
      Skill.SLEIGHT_OF_HAND,
    ]).withToolProficiency("Thieves' Tools");
    expect(check.checks).toEqual([
      skillCheck(Skill.INVESTIGATION).withToolProficiency("Thieves' Tools"),
      skillCheck(Skill.SLEIGHT_OF_HAND).withToolProficiency("Thieves' Tools"),
    ]);
  });

  it("overwrites existing labeled toolProficiency with an unlabeled toolProficiency while preserving ability", () => {
    const check = anySkillCheck([
      skillCheck(Skill.INVESTIGATION, Ability.STR).withToolProficiency("Magnifying Glass"),
    ]).withToolProficiency();
    expect(check.checks).toEqual([skillCheck(Skill.INVESTIGATION, Ability.STR).withToolProficiency()]);
    expect(check.checks[0]?.toolProficiency).toStrictEqual({});
  });

  it("returns the same frozen instance on no-op labeled withToolProficiency", () => {
    const check = anySkillCheck([Skill.INVESTIGATION, Skill.SLEIGHT_OF_HAND]).withToolProficiency(
      "Thieves' Tools",
    );
    expect(check.withToolProficiency("Thieves' Tools")).toBe(check);
  });

  it("returns the same frozen instance on no-op unlabeled withToolProficiency", () => {
    const check = anySkillCheck([Skill.INVESTIGATION, Skill.SLEIGHT_OF_HAND]).withToolProficiency();
    expect(check.withToolProficiency()).toBe(check);
  });

  it("applies a shared ability override to bare Skill candidates", () => {
    const profile = abilityCheckProfile({
      abilities: { [Ability.STR]: 16, [Ability.DEX]: 8 },
      skills: skills().withProficiency(Skill.ACROBATICS),
      pb: 2,
    });
    const test = profile.d20Test(anySkillCheck([Skill.ACROBATICS, Skill.ATHLETICS], Ability.STR));
    expect(test.context.ability).toBe(Ability.STR);
    expect(test.context.skill).toBe(Skill.ACROBATICS);
  });

  it("overwrites a differing child SkillCheck ability with shared ability while preserving toolProficiency", () => {
    const check = anySkillCheck(
      [skillCheck(Skill.ACROBATICS, Ability.DEX).withToolProficiency("Rope")],
      Ability.STR,
    );
    expect(check.checks[0]).toEqual(skillCheck(Skill.ACROBATICS, Ability.STR).withToolProficiency("Rope"));
  });

  it("keeps the same frozen SkillCheck instance when child ability already matches shared ability", () => {
    const existing = skillCheck(Skill.ATHLETICS, Ability.STR);
    const check = anySkillCheck([existing], Ability.STR);
    expect(check.checks[0]).toBe(existing);
  });

  it("throws RangeError when shared ability is invalid", () => {
    expect(() => anySkillCheck([Skill.ACROBATICS], "luck" as Ability)).toThrow(RangeError);
  });

  it("throws RangeError when shared ability is null", () => {
    expect(() => anySkillCheck([Skill.ACROBATICS], null as unknown as Ability)).toThrow(RangeError);
  });
});
