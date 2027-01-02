# book-of-exalted-types

A TypeScript implementation of the 5th edition D&D rules (SRD 5.2.1), designed as a headless, strongly typed rules engine for VTTs, dungeon crawlers, CLIs, and simulation tools.

## Product Decisions & Architecture

- **Immutable, JSON-Serializable Game State**: All domain specs, entities, roll records, and outcomes are frozen value objects with enumerable data properties so callers can snapshot, save/load, undo, or diff state at any step.
- **Strict One-Way Module DAG & Narrow Subject Interfaces**: Lower-level modules define narrow structural `*Subject` interfaces (`AbilityCheckSubject`, `SavingThrowSubject`, `DefenseSubject`) that higher-level aggregates (`Creature`) implement—lower modules never depend on higher layers.
- **Async Interceptor-Driven Resolvers**: Resolution pipelines (`D20TestResolver`, `DefenseResolver`, and higher-level `CombatResolver` / `TrapResolver`) use priority-ordered async interceptors so reactions, spells, conditions, and class features plug in cleanly without hardcoded `switch` chains. Stateless resolvers return frozen audit outcomes, while stateful resolvers return frozen `{ previous, next, ... }` transition records for logging and animation.
- **Effects & Conditions as Composable Interceptors**: Conditions (e.g., `Prone`, `Poisoned`, `Paralyzed`, `Exhaustion`), Weapon Masteries (`Sap`, `Vex`), and temporary buffs express their rules via composable interceptor factories and serializable duration/expiry triggers.
- **Optional Spatial Seam**: Rules that depend on distance, reach, cover, or visibility (e.g., Opportunity Attacks, 5-ft auto-crits on Paralyzed/Unconscious targets, ranged attacks in close combat) query a narrow, optional spatial interface so both grid-based engines and theater-of-the-mind callers are supported without hardcoding a map representation.
- **Content Pack Config vs. Runtime Save Serialization**: Classes, subclasses, species, backgrounds, feats, spells, monsters, and features are data-driven using a versioned, authoring-friendly **Content Pack Config** format decoupled from runtime save serialization. External rules sources (SRD 5.2.1, homebrew, 3rd-party compendiums) convert to this pack format so callers can load whichever packs they want into a layered registry (with namespaced IDs and override semantics), while bespoke rules (~5% of mechanics such as *Shield*, *Counterspell*, *Portent*, or *Savage Attacker*) bind stateless code handlers by ID so saved state stores only canonical IDs and serializable instance data.

## Modules

### Implemented
- [`book-of-exalted-types/dice`](./src/dice/README.md) — Polyhedral dice, fluent dice pools, roll results, and random number generation.
- [`book-of-exalted-types/damage`](./src/damage/README.md) — Branded damage types/tags, multi-type damage pools, roll-level reductions, and filtered damage results.
- [`book-of-exalted-types/d20-test`](./src/d20-test/README.md) — Serializable D20 Test specifications, results, target/opposed outcomes, and async interceptor-driven resolution.
- [`book-of-exalted-types/abilities`](./src/abilities/README.md) — The six D&D abilities, immutable ability scores with modifier computation, and level/CR-derived proficiency bonuses.
- [`book-of-exalted-types/skills`](./src/skills/README.md) — Branded standard and custom skills, proficiency tiers, and ability check builders producing `D20Test` specifications.
- [`book-of-exalted-types/saving-throws`](./src/saving-throws/README.md) — Saving throw proficiencies, prompts, and `D20Test` builders with auto-fail support.
- [`book-of-exalted-types/defenses`](./src/defenses/README.md) — Hit Points, damage defenses, and async defense resolution.
- [`book-of-exalted-types/duration`](./src/duration/README.md) — Immutable, JSON-serializable effect durations (`IndefiniteDuration`, `TimeDuration`, `TurnDuration`, `RestDuration`, `ConcentrationDuration`) and `TimedEffect` contract.
- [`book-of-exalted-types/conditions`](./src/conditions/README.md) — Branded SRD 5.2.1 conditions, immunities, Exhaustion, and resolver interceptors.
- [`book-of-exalted-types/equipment`](./src/equipment/README.md) — SRD 5.2.1 weapons, armor, shields, tools, AC calculation, proficiencies, and D20 interceptors.
- [`book-of-exalted-types/creatures`](./src/creatures/README.md) — Unified `Creature` and `GameObject` entities, speeds, senses, loadouts, active effects, concentration, stat-block construction, and shape-shifting.

### Planned Roadmap (DAG Order)
1. **`combat`** — Initiative/Surprise, turn/round order, action economy (Action, Bonus Action, Reaction, Movement), attacks, and `Encounter` + `CombatResolver`.
2. **`exploration`** — Reusable `Trap` and `Hazard` specs, `TrapResolver`, and Short/Long Rest orchestration.
3. **`spells`** — Spell definitions, spell slots, Concentration, casting rules, and Areas of Effect.
4. **`packs`** — Versioned Content Pack config schema, pack loader/compiler, layered `RulesRegistry` (namespaced IDs, overrides, stateless handler bindings), and loadable rules packs (e.g., SRD 5.2.1 classes, subclasses, species, backgrounds, feats, spells, and monsters).
5. **`characters`** — Serializable `CharacterBuild` progression (leveling, multiclassing, feat/ASI prerequisites & choices) and pure derivation into immutable `Creature` snapshots.

## Directional API Vision

The snippets below illustrate the target caller ergonomics once the higher-level modules are built (names and exact shapes remain flexible as each module is designed).

### Simple Combat

```ts
import { Ability, AbilityScores, ProficiencyBonus } from "book-of-exalted-types/abilities";
import { CombatResolver, encounter, weaponAttack } from "book-of-exalted-types/combat";
import { creature } from "book-of-exalted-types/creatures";
import { hitPoints, ZeroHpRule } from "book-of-exalted-types/defenses";
import { SystemRandom } from "book-of-exalted-types/dice";
import { Armor, Shield, Weapon } from "book-of-exalted-types/equipment";
import { savingThrows } from "book-of-exalted-types/saving-throws";
import { Skill, skills } from "book-of-exalted-types/skills";
import { SRD_MONSTERS } from "book-of-exalted-types/srd";

const fighter = creature({
  id: "pc-1",
  name: "Valeros",
  abilities: new AbilityScores({
    strength: 16,
    dexterity: 12,
    constitution: 14,
    intelligence: 10,
    wisdom: 11,
    charisma: 10,
  }),
  proficiencyBonus: ProficiencyBonus.fromLevel(3),
  hitPoints: hitPoints(28, { zeroHpRule: ZeroHpRule.DEATH_SAVES }),
  savingThrows: savingThrows().withProficiency([Ability.STR, Ability.CON]),
  skills: skills().withProficiency([Skill.ATHLETICS, Skill.PERCEPTION]),
  armor: Armor.CHAIN_MAIL,
  shield: Shield.STANDARD,
  weapons: [Weapon.LONGSWORD],
  weaponMasteries: [Weapon.LONGSWORD],
});

const goblin = SRD_MONSTERS.goblinWarrior.instantiate({ id: "gob-1" });
const combat = new CombatResolver(new SystemRandom());

combat.register({
  async reactionOpportunity(event) {
    if (event.trigger.kind === "creature-leaving-reach" && event.reactor.id === "pc-1") {
      return event.take(weaponAttack(Weapon.LONGSWORD, { targetId: event.trigger.moverId }));
    }
  },
});

let state = await combat.start(encounter([fighter, goblin]).withSurprised(["gob-1"]));

while (!state.isOver) {
  if (state.activeCreature.id === "pc-1") {
    const attack = await combat.resolveAction(
      state,
      weaponAttack(Weapon.LONGSWORD, { targetId: "gob-1", useMastery: true }),
    );
    state = attack.next;
  } else {
    state = (await combat.resolveMove(state, { distance: 30, leavingReachOf: ["pc-1"] })).next;
  }

  if (!state.isOver) {
    state = (await combat.endTurn(state)).next;
  }
}

const savedSnapshot = JSON.stringify(state);
```

### Finding and Disabling a Trap

```ts
import { Ability, AbilityScores, ProficiencyBonus } from "book-of-exalted-types/abilities";
import { Condition } from "book-of-exalted-types/conditions";
import { creature } from "book-of-exalted-types/creatures";
import { DamageType, damage } from "book-of-exalted-types/damage";
import { hitPoints } from "book-of-exalted-types/defenses";
import { D6, SystemRandom, dice } from "book-of-exalted-types/dice";
import { Tool } from "book-of-exalted-types/equipment";
import { TrapResolver, trap } from "book-of-exalted-types/exploration";
import { savingThrow, savingThrows } from "book-of-exalted-types/saving-throws";
import { anySkillCheck, ProficiencyTier, Skill, skillCheck, skills } from "book-of-exalted-types/skills";

const rogue = creature({
  id: "pc-2",
  name: "Merisiel",
  abilities: new AbilityScores({
    strength: 10,
    dexterity: 18,
    constitution: 12,
    intelligence: 14,
    wisdom: 13,
    charisma: 12,
  }),
  proficiencyBonus: ProficiencyBonus.fromLevel(5),
  hitPoints: hitPoints(33),
  savingThrows: savingThrows().withProficiency([Ability.DEX, Ability.INT]),
  skills: skills()
    .withProficiency(Skill.PERCEPTION, ProficiencyTier.PROFICIENT)
    .withProficiency(Skill.INVESTIGATION, ProficiencyTier.EXPERTISE)
    .withProficiency(Skill.SLEIGHT_OF_HAND, ProficiencyTier.EXPERTISE),
  tools: [Tool.THIEVES_TOOLS],
});

let dartTrap = trap({
  id: "trap-hall-1",
  name: "Poison Dart Trap",
  detect: { check: anySkillCheck([Skill.PERCEPTION, Skill.INVESTIGATION]), dc: 15 },
  disarm: {
    check: skillCheck(Skill.SLEIGHT_OF_HAND),
    requiredTool: Tool.THIEVES_TOOLS,
    dc: 15,
    triggerOnFailBy: 5,
  },
  trigger: {
    save: savingThrow(Ability.DEX),
    dc: 15,
    onFail: {
      damage: damage(dice(2, D6), DamageType.PIERCING).plus(dice(2, D6), DamageType.POISON),
      conditions: [{ condition: Condition.POISONED, duration: { minutes: 1 } }],
    },
    onSuccess: { damageMultiplier: 0.5 },
  },
});

const traps = new TrapResolver(new SystemRandom());
const passiveSpot = traps.checkPassiveDetection(rogue, dartTrap);
const detection = passiveSpot.detected ? passiveSpot : await traps.search(rogue, dartTrap);

if (detection.detected) {
  dartTrap = detection.next;
  const disarm = await traps.disarm(rogue, dartTrap);
  dartTrap = disarm.next;
}
```

## License

This work includes material from the System Reference Document 5.2.1 (“SRD 5.2.1”) by Wizards of the Coast LLC, available at https://www.dndbeyond.com/srd. The SRD 5.2.1 is licensed under the Creative Commons Attribution 4.0 International License, available at https://creativecommons.org/licenses/by/4.0/ legalcode.