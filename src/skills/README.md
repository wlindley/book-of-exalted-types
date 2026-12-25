# `book-of-exalted-types/skills`

Immutable, serializable D&D 5e (SRD 5.2.1) skills and proficiency tiers.

## Imports

```ts
import {
  Skill,
  STANDARD_SKILLS,
  skill,
  isStandardSkill,
  defaultAbilityOf,
  ProficiencyTier,
  Skills,
  skills,
  type StandardSkill,
  type CustomSkill,
  type SkillProficiencyEntry,
  type SkillsInit,
} from "book-of-exalted-types/skills";
```

## Public Interface

### `Skill`, `STANDARD_SKILLS`, & `skill()`
Branded string union covering all 18 SRD 5.2.1 standard skills (space-separated lowercase names) plus custom skills.

- `Skill`: Frozen constants `Skill.ACROBATICS` through `Skill.SURVIVAL` (including `Skill.ANIMAL_HANDLING` = `"animal handling"` and `Skill.SLEIGHT_OF_HAND` = `"sleight of hand"`). Also exported as the `Skill` union type (`StandardSkill | CustomSkill`).
- `STANDARD_SKILLS`: Frozen tuple of all 18 `StandardSkill` literals.
- `skill(name: string): Skill`: Trims and lowercases `name` and returns it as a `Skill`. Throws `RangeError` if empty after trimming.
- `isStandardSkill(value: Skill): value is StandardSkill`: Type guard checking whether `value` is one of the 18 SRD 5.2.1 skills.
- `defaultAbilityOf(value: StandardSkill): Ability`: Returns the SRD default `Ability` for a standard skill. Throws `RangeError` for an unknown runtime skill.

### `ProficiencyTier` & `Skills`
Immutable, JSON-serializable proficiency configuration usable for both player characters and monsters.

- `ProficiencyTier`: Closed string enum with `NONE` (`"none"`), `PROFICIENT` (`"proficient"`), and `EXPERTISE` (`"expertise"`).
- `skills()`: Returns an empty frozen `Skills` instance.
- `new Skills(init?: SkillsInit)`: Constructs a deeply frozen `Skills` instance (`SkillsInit`: `{ readonly proficiencies?: readonly SkillProficiencyEntry[] }`). Throws `RangeError` for duplicate skills, invalid tiers, or empty skill names; omits `NONE` entries.
- `skillSet.proficiencies: readonly SkillProficiencyEntry[]`: Frozen list of non-`NONE` `{ skill, tier }` entries.
- `skillSet.proficiency(target: Skill): ProficiencyTier`: Returns the proficiency tier for `target` (default `ProficiencyTier.NONE`). Throws `RangeError` for an empty skill name.
- `skillSet.withProficiency(target: Skill, tier: ProficiencyTier): Skills`: Returns a new `Skills` with `target` updated to `tier` (removing the entry on `NONE`), or returns the same frozen instance if unchanged. Throws `RangeError` for an empty skill name or unknown runtime tier.

## Examples

```ts
import {
  ProficiencyTier,
  Skill,
  defaultAbilityOf,
  skill,
  skills,
} from "book-of-exalted-types/skills";

defaultAbilityOf(Skill.STEALTH); // Ability.DEX

const sailing = skill("Sailing"); // "sailing"

const rogueSkills = skills()
  .withProficiency(Skill.STEALTH, ProficiencyTier.EXPERTISE)
  .withProficiency(Skill.PERCEPTION, ProficiencyTier.PROFICIENT)
  .withProficiency(sailing, ProficiencyTier.PROFICIENT);

rogueSkills.proficiency(Skill.STEALTH);    // ProficiencyTier.EXPERTISE
rogueSkills.proficiency(Skill.ATHLETICS);  // ProficiencyTier.NONE
```
