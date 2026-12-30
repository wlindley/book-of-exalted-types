import { describe, expect, it } from "vitest";
import { Ability } from "../abilities/index.js";
import { abilityCheckProfile } from "../testing/ability-check.js";
import {
  AbilityCheckTag, AnySkillCheck, RawAbilityCheck, STANDARD_ABILITY_CHECK_TAGS, Skill,
  SkillCheck, abilityCheck, abilityCheckTag, anySkillCheck, isStandardAbilityCheckTag, skillCheck,
} from "./index.js";

describe("AbilityCheckTag", () => {
  it("exposes all four standard tags as frozen lowercase strings", () => {
    expect(Object.isFrozen(AbilityCheckTag)).toBe(true);
    expect(Object.isFrozen(STANDARD_ABILITY_CHECK_TAGS)).toBe(true);
    expect(STANDARD_ABILITY_CHECK_TAGS).toEqual(["sight", "hearing", "initiative", "social"]);
  });

  it("normalizes custom tag names", () => {
    expect(abilityCheckTag("  Keen   Smell  ")).toBe("keen smell");
  });

  it("rejects empty or whitespace-only tag names", () => {
    expect(() => abilityCheckTag("   ")).toThrow(RangeError);
  });

  it("identifies standard tags with isStandardAbilityCheckTag", () => {
    expect(isStandardAbilityCheckTag(AbilityCheckTag.SIGHT)).toBe(true);
  });

  it("identifies custom tags as non-standard with isStandardAbilityCheckTag", () => {
    expect(isStandardAbilityCheckTag(abilityCheckTag("Smell"))).toBe(false);
  });
});

describe("RawAbilityCheck tags", () => {
  it("defaults tags to a frozen empty array", () => {
    const check = abilityCheck(Ability.DEX);
    expect(check.tags).toEqual([]);
    expect(Object.isFrozen(check.tags)).toBe(true);
  });

  it("attaches a single tag with withTag", () => {
    expect(abilityCheck(Ability.DEX).withTag(AbilityCheckTag.INITIATIVE).tags).toEqual([AbilityCheckTag.INITIATIVE]);
  });

  it("attaches multiple tags in a single withTag call", () => {
    const check = abilityCheck(Ability.WIS).withTag([AbilityCheckTag.SIGHT, AbilityCheckTag.HEARING]);
    expect(check.tags).toEqual([AbilityCheckTag.SIGHT, AbilityCheckTag.HEARING]);
  });

  it("deduplicates repeated tags while preserving insertion order", () => {
    const check = abilityCheck(Ability.WIS).withTag(AbilityCheckTag.SIGHT).withTag([AbilityCheckTag.HEARING, AbilityCheckTag.SIGHT]);
    expect(check.tags).toEqual([AbilityCheckTag.SIGHT, AbilityCheckTag.HEARING]);
  });

  it("returns the same frozen instance when withTag receives an empty array", () => {
    const check = abilityCheck(Ability.DEX).withTag(AbilityCheckTag.INITIATIVE);
    expect(check.withTag([])).toBe(check);
  });

  it("returns the same frozen instance when withTag adds only existing tags", () => {
    const check = abilityCheck(Ability.DEX).withTag(AbilityCheckTag.INITIATIVE);
    expect(check.withTag(AbilityCheckTag.INITIATIVE)).toBe(check);
  });

  it("preserves toolProficiency across withTag", () => {
    expect(abilityCheck(Ability.DEX).withToolProficiency("Thieves' Tools").withTag(AbilityCheckTag.SIGHT).toolProficiency).toEqual({
      source: "Thieves' Tools",
    });
  });

  it("preserves tags across withToolProficiency", () => {
    expect(abilityCheck(Ability.DEX).withTag(AbilityCheckTag.SIGHT).withToolProficiency("Thieves' Tools").tags).toEqual([
      AbilityCheckTag.SIGHT,
    ]);
  });

  it("round-trips tagged RawAbilityCheck through JSON and constructor", () => {
    const original = new RawAbilityCheck(Ability.WIS, undefined, [AbilityCheckTag.HEARING]);
    const parsed = JSON.parse(JSON.stringify(original));
    expect(new RawAbilityCheck(parsed.ability, parsed.toolProficiency, parsed.tags)).toEqual(original);
  });

  it("emits frozen tags on AbilityCheckContext for raw ability checks", () => {
    const test = abilityCheckProfile().d20Test(abilityCheck(Ability.DEX).withTag(AbilityCheckTag.INITIATIVE));
    expect(test.context.tags).toEqual([AbilityCheckTag.INITIATIVE]);
    expect(Object.isFrozen(test.context.tags)).toBe(true);
  });
});

describe("SkillCheck tags", () => {
  it("emits tags on AbilityCheckContext for tagged skill checks", () => {
    const test = abilityCheckProfile().d20Test(skillCheck(Skill.PERCEPTION).withTag([AbilityCheckTag.SIGHT, AbilityCheckTag.HEARING]));
    expect(test.context.tags).toEqual([AbilityCheckTag.SIGHT, AbilityCheckTag.HEARING]);
  });

  it("returns the same frozen instance when withTag adds no new tags", () => {
    const check = skillCheck(Skill.PERSUASION).withTag(AbilityCheckTag.SOCIAL);
    expect(check.withTag(AbilityCheckTag.SOCIAL)).toBe(check);
  });

  it("preserves ability override across withTag", () => {
    expect(skillCheck(Skill.INVESTIGATION, Ability.STR).withTag(AbilityCheckTag.SIGHT).ability).toBe(Ability.STR);
  });

  it("preserves toolProficiency across withTag", () => {
    expect(skillCheck(Skill.INVESTIGATION).withToolProficiency("Magnifying Glass").withTag(AbilityCheckTag.SIGHT).toolProficiency).toEqual({
      source: "Magnifying Glass",
    });
  });

  it("preserves tags across withToolProficiency", () => {
    expect(skillCheck(Skill.PERCEPTION).withTag(AbilityCheckTag.SIGHT).withToolProficiency("Spyglass").tags).toEqual([
      AbilityCheckTag.SIGHT,
    ]);
  });

  it("round-trips tagged SkillCheck through JSON and constructor", () => {
    const original = new SkillCheck(Skill.PERCEPTION, Ability.INT, { source: "Spyglass" }, [AbilityCheckTag.SIGHT]);
    const parsed = JSON.parse(JSON.stringify(original));
    expect(new SkillCheck(parsed.skill, parsed.ability, parsed.toolProficiency, parsed.tags)).toEqual(original);
  });
});

describe("AnySkillCheck tags", () => {
  it("propagates withTag to every candidate while preserving per-candidate overrides", () => {
    const check = anySkillCheck([
      skillCheck(Skill.PERCEPTION, Ability.INT).withToolProficiency("Spyglass"), Skill.INVESTIGATION,
    ]).withTag([AbilityCheckTag.SIGHT, AbilityCheckTag.HEARING]);
    expect(check.checks[0]!.ability).toBe(Ability.INT);
    expect(check.checks[0]!.toolProficiency).toEqual({ source: "Spyglass" });
    expect(check.checks[0]!.tags).toEqual([AbilityCheckTag.SIGHT, AbilityCheckTag.HEARING]);
    expect(check.checks[1]!.tags).toEqual([AbilityCheckTag.SIGHT, AbilityCheckTag.HEARING]);
  });

  it("preserves candidate tags when AnySkillCheck overrides ability", () => {
    const check = new AnySkillCheck([skillCheck(Skill.PERCEPTION).withTag(AbilityCheckTag.SIGHT)], Ability.INT);
    expect(check.checks[0]!.tags).toEqual([AbilityCheckTag.SIGHT]);
  });

  it("preserves candidate tags across AnySkillCheck withToolProficiency", () => {
    const check = anySkillCheck([Skill.PERCEPTION]).withTag(AbilityCheckTag.SIGHT).withToolProficiency("Spyglass");
    expect(check.checks[0]!.tags).toEqual([AbilityCheckTag.SIGHT]);
  });

  it("returns the same frozen instance when withTag adds no new tags", () => {
    const check = anySkillCheck([Skill.PERCEPTION, Skill.INVESTIGATION]).withTag(AbilityCheckTag.SIGHT);
    expect(check.withTag(AbilityCheckTag.SIGHT)).toBe(check);
  });

  it("round-trips tagged AnySkillCheck through JSON and constructor", () => {
    const original = anySkillCheck([Skill.PERCEPTION, Skill.INVESTIGATION]).withTag(AbilityCheckTag.SIGHT);
    const parsed = JSON.parse(JSON.stringify(original));
    expect(new AnySkillCheck(parsed.checks.map((c: SkillCheck) => new SkillCheck(c.skill, c.ability, c.toolProficiency, c.tags)))).toEqual(original);
  });
});
