import { describe, expect, it } from "vitest";
import { Ability } from "../abilities/index.js";
import { D20TestResolver } from "../d20-test/index.js";
import { ProficiencyTier, Skill, abilityCheck, skillCheck, skills } from "../skills/index.js";
import { abilityCheckProfile } from "../testing/ability-check.js";
import { sequenceRng } from "../testing/sequence-rng.js";
import { Tool, applyToolProficiency, equipmentProficiencies } from "./index.js";

describe("applyToolProficiency", () => {
  it("grants tool plus skill synergy advantage when proficient in both tool and skill", async () => {
    const proficiencies = equipmentProficiencies().withTool(Tool.THIEVES_TOOLS);
    const check = applyToolProficiency(
      skillCheck(Skill.SLEIGHT_OF_HAND),
      Tool.THIEVES_TOOLS,
      proficiencies,
    );
    const profile = abilityCheckProfile({
      abilities: { [Ability.DEX]: 14 },
      pb: 3,
      skills: skills().withProficiency(Skill.SLEIGHT_OF_HAND, ProficiencyTier.PROFICIENT),
    });
    const test = profile.d20Test(check);
    const resolver = new D20TestResolver(sequenceRng([6, 15]));
    const result = await resolver.resolve(test);
    expect(test.hasAdvantage).toBe(true);
    expect(result.total).toBe(20);
  });

  it("adds proficiency bonus to a raw ability check when proficient in the tool", async () => {
    const proficiencies = equipmentProficiencies().withTool(Tool.THIEVES_TOOLS);
    const check = applyToolProficiency(
      abilityCheck(Ability.DEX),
      Tool.THIEVES_TOOLS,
      proficiencies,
    );
    const profile = abilityCheckProfile({ abilities: { [Ability.DEX]: 14 }, pb: 3 });
    const resolver = new D20TestResolver(sequenceRng([10]));
    const result = await resolver.resolve(profile.d20Test(check));
    expect(result.total).toBe(15);
  });

  it("returns the same check unchanged when not proficient in the tool", () => {
    const original = skillCheck(Skill.SLEIGHT_OF_HAND);
    const result = applyToolProficiency(original, Tool.THIEVES_TOOLS, equipmentProficiencies());
    expect(result).toBe(original);
  });
});
