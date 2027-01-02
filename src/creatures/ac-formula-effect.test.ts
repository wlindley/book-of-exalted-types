import { describe, expect, it } from "vitest";
import { Ability } from "../abilities/index.js";
import { TimeDuration } from "../duration/index.js";
import { Armor, ArmorCategory, Shield, equipmentProficiencies } from "../equipment/index.js";
import { abilityScores } from "../testing/ability-scores.js";
import { makeCreature } from "../testing/creature.js";
import {
  AcFormulaEffect, ActiveEffectBase, ActiveEffectKind, ActiveEffects,
  acBonus, acFormula, activeEffects, loadout,
} from "./index.js";

describe("AcFormulaEffect", () => {
  it("builds a frozen AcFormulaEffect via fluent metadata methods", () => {
    const duration = new TimeDuration({ hours: 8 });
    const effect = acFormula({ base: 13, abilities: [Ability.DEX], requiresUnarmored: true })
      .withSource("Mage Armor")
      .withDuration(duration);
    expect(effect).toBeInstanceOf(AcFormulaEffect);
    expect(effect).toBeInstanceOf(ActiveEffectBase);
    expect(Object.isFrozen(effect)).toBe(true);
    expect(Object.isFrozen(effect.formula)).toBe(true);
    expect(Object.isFrozen(effect.formula.abilities)).toBe(true);
    expect(effect.kind).toBe(ActiveEffectKind.AC_FORMULA);
    expect(effect.source).toBe("Mage Armor");
  });

  it("defensively copies and normalizes the formula array", () => {
    const abilities = [Ability.DEX];
    const effect = acFormula({ base: 13, abilities });
    abilities.push(Ability.WIS);
    expect(effect.formula.abilities).toEqual([Ability.DEX]);
  });

  it("rejects negative formula.base", () => {
    expect(() => acFormula({ base: -1, abilities: [] })).toThrow(RangeError);
  });

  it("rejects negative formula.maxDexBonus", () => {
    expect(() => acFormula({ base: 12, abilities: [Ability.DEX], maxDexBonus: -1 })).toThrow(RangeError);
  });

  it("treats identical AcFormulaEffects as equal", () => {
    const a = acFormula({ base: 13, abilities: [Ability.DEX], requiresUnarmored: true }).withSource("Mage Armor");
    const b = acFormula({ base: 13, abilities: [Ability.DEX], requiresUnarmored: true }).withSource("Mage Armor");
    expect(a.equals(b)).toBe(true);
  });

  it("treats AcFormulaEffects with different formulas as unequal", () => {
    const a = acFormula({ base: 13, abilities: [Ability.DEX], requiresUnarmored: true }).withSource("Mage Armor");
    const b = acFormula({ base: 17, abilities: [] }).withSource("Barkskin");
    expect(a.equals(b)).toBe(false);
  });

  it("treats AcFormulaEffect and AcBonusEffect as unequal", () => {
    expect(acFormula({ base: 13, abilities: [Ability.DEX] }).equals(acBonus(5))).toBe(false);
  });

  it("defaults formula label to effect source in ActiveEffects.acFormulas", () => {
    const state = activeEffects().with([
      acBonus(5),
      acFormula({ base: 13, abilities: [Ability.DEX], requiresUnarmored: true }).withSource("Mage Armor"),
    ]);
    expect(state.acFormulas).toEqual([
      { base: 13, abilities: [Ability.DEX], requiresUnarmored: true, label: "Mage Armor" },
    ]);
  });

  it("preserves explicit formula label over effect source in ActiveEffects.acFormulas", () => {
    const state = activeEffects().with(
      acFormula({ base: 17, abilities: [], label: "Barkskin Floor" }).withSource("Barkskin"),
    );
    expect(state.acFormulas[0]?.label).toBe("Barkskin Floor");
  });

  it("applies Mage Armor formula to an unarmored Creature and stacks with Shield", () => {
    const wizard = makeCreature({
      abilities: abilityScores({ [Ability.DEX]: 16 }),
      effects: activeEffects().with([
        acFormula({ base: 13, abilities: [Ability.DEX], requiresUnarmored: true }).withSource("Mage Armor"),
        acBonus(5).withSource("Shield"),
      ]),
    });
    expect(wizard.armorClass).toBe(21);
    expect(wizard.armorClassBreakdown.source).toBe("Mage Armor");
  });

  it("ignores requiresUnarmored Mage Armor when Creature wears armor", () => {
    const fighter = makeCreature({
      abilities: abilityScores({ [Ability.DEX]: 14 }),
      loadout: loadout()
        .withProficiencies(equipmentProficiencies().withArmorTraining(ArmorCategory.LIGHT))
        .withArmor(Armor.LEATHER),
      effects: activeEffects().with(
        acFormula({ base: 13, abilities: [Ability.DEX], requiresUnarmored: true }).withSource("Mage Armor"),
      ),
    });
    expect(fighter.armorClass).toBe(13);
    expect(fighter.armorClassBreakdown.source).toBe("Leather Armor");
  });

  it("applies Barkskin formula when higher than worn armor and shield", () => {
    const druid = makeCreature({
      abilities: abilityScores({ [Ability.DEX]: 12 }),
      loadout: loadout()
        .withProficiencies(equipmentProficiencies().withArmorTraining(ArmorCategory.LIGHT).withShieldTraining())
        .withArmor(Armor.LEATHER)
        .withShield(Shield.STANDARD),
      effects: activeEffects().with(
        acFormula({ base: 17, abilities: [], allowsShield: false }).withSource("Barkskin"),
      ),
    });
    expect(druid.armorClass).toBe(17);
    expect(druid.armorClassBreakdown.source).toBe("Barkskin");
  });

  it("round-trips AcFormulaEffect through ActiveEffects JSON", () => {
    const original = activeEffects().with(
      acFormula({ base: 13, abilities: [Ability.DEX], requiresUnarmored: true })
        .withId("mage-armor")
        .withSource("Mage Armor")
        .withDuration(new TimeDuration({ hours: 8 })),
    );
    const parsed = JSON.parse(JSON.stringify(original));
    const restored = new ActiveEffects(parsed);
    expect(restored.entries[0]).toBeInstanceOf(AcFormulaEffect);
    expect(restored.entries[0]?.equals(original.entries[0]!)).toBe(true);
  });
});
