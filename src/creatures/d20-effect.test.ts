import { describe, expect, it } from "vitest";
import { Ability } from "../abilities/index.js";
import { D4, Die, dice } from "../dice/index.js";
import { Tool, tool } from "../equipment/index.js";
import { Skill, skill } from "../skills/index.js";
import {
  ALL_D20_MODIFIER_SCOPES, ActiveEffectKind, D20ModifierEffect, D20ModifierScope, d20Modifier,
} from "./index.js";

describe("D20ModifierEffect", () => {
  it("exports frozen ALL_D20_MODIFIER_SCOPES", () => {
    expect(Object.isFrozen(ALL_D20_MODIFIER_SCOPES)).toBe(true);
    expect(ALL_D20_MODIFIER_SCOPES).toEqual([
      D20ModifierScope.ATTACKS_BY, D20ModifierScope.ATTACKS_AGAINST,
      D20ModifierScope.SAVES, D20ModifierScope.ABILITY_CHECKS,
    ]);
  });

  it("defaults flags to false and bonus to an empty DicePool", () => {
    const effect = d20Modifier(D20ModifierScope.SAVES);
    expect(effect).toBeInstanceOf(D20ModifierEffect);
    expect(Object.isFrozen(effect)).toBe(true);
    expect(effect.advantage).toBe(false);
    expect(effect.disadvantage).toBe(false);
    expect(effect.bonus).toEqual(dice());
    expect(effect.requireTargetCanSee).toBe(false);
    expect(effect.requireActiveSpeed).toBe(false);
    expect(effect.consumeOnUse).toBe(false);
  });

  it("adds DicePool bonuses via plus for effects like Bless", () => {
    const bless = d20Modifier(D20ModifierScope.SAVES).plus(dice(1, D4)).withSource("Bless");
    expect(bless.kind).toBe(ActiveEffectKind.D20_MODIFIER);
    expect(bless.bonus).toEqual(dice(1, D4));
    expect(bless.source).toBe("Bless");
  });

  it("subtracts DicePool bonuses via minus for effects like Bane", () => {
    const bane = d20Modifier(D20ModifierScope.SAVES).minus(dice(1, D4).plus(1)).withSource("Bane");
    expect(bane.bonus).toEqual(dice().minus(1, D4).minus(1));
  });

  it("adds flat integer bonuses via plus", () => { expect(d20Modifier(D20ModifierScope.ATTACKS_BY).plus(2).bonus.modifiers).toEqual([2]); });
  it("subtracts flat integer penalties via minus", () => { expect(d20Modifier(D20ModifierScope.ATTACKS_BY).minus(1).bonus.modifiers).toEqual([-1]); });

  it("returns this from plus(0) (no-op identity)", () => { const e = d20Modifier(D20ModifierScope.ATTACKS_BY); expect(e.plus(0)).toBe(e); });
  it("returns this from minus(0) (no-op identity)", () => { const e = d20Modifier(D20ModifierScope.ATTACKS_BY); expect(e.minus(0)).toBe(e); });
  it("returns this from plus(empty DicePool) (no-op identity)", () => { const e = d20Modifier(D20ModifierScope.ATTACKS_BY); expect(e.plus(dice())).toBe(e); });
  it("returns this from minus(empty DicePool) (no-op identity)", () => { const e = d20Modifier(D20ModifierScope.ATTACKS_BY); expect(e.minus(dice())).toBe(e); });

  it("configures Dodge-style defensive Disadvantage with visibility and speed requirements", () => {
    const dodge = d20Modifier(D20ModifierScope.ATTACKS_AGAINST)
      .withDisadvantage().withRequireTargetCanSee().withRequireActiveSpeed().withSource("Dodge");
    expect(dodge.disadvantage).toBe(true);
    expect(dodge.requireTargetCanSee).toBe(true);
    expect(dodge.requireActiveSpeed).toBe(true);
  });

  it("configures Vex-style targeted Advantage consumed on next attack", () => {
    const vex = d20Modifier(D20ModifierScope.ATTACKS_BY).withAdvantage().withTarget("  gob-1 ").withConsumeOnUse();
    expect(vex.advantage).toBe(true);
    expect(vex.targetId).toBe("gob-1");
    expect(vex.consumeOnUse).toBe(true);
  });

  it("configures Help-style skill/tool check Advantage excluding the helper and deduplicating filters", () => {
    const help = d20Modifier(D20ModifierScope.ABILITY_CHECKS)
      .withAdvantage()
      .withAbilities([Ability.DEX, Ability.DEX])
      .withSkills([skill("  Stealth "), Skill.STEALTH])
      .withTools([tool("  Thieves'  Tools "), Tool.THIEVES_TOOLS])
      .withExcludedActor("  helper-1 ")
      .withConsumeOnUse();
    expect(help.abilities).toEqual([Ability.DEX]);
    expect(help.skills).toEqual([Skill.STEALTH]);
    expect(help.tools).toEqual([Tool.THIEVES_TOOLS]);
    expect(help.excludeActorId).toBe("helper-1");
  });

  it("returns this on redundant withAdvantage (no-op identity)", () => { const e = d20Modifier(D20ModifierScope.SAVES).withAdvantage(); expect(e.withAdvantage()).toBe(e); });
  it("returns this on redundant withDisadvantage (no-op identity)", () => { const e = d20Modifier(D20ModifierScope.SAVES).withDisadvantage(); expect(e.withDisadvantage()).toBe(e); });
  it("returns this on redundant withRequireTargetCanSee (no-op identity)", () => { const e = d20Modifier(D20ModifierScope.SAVES).withRequireTargetCanSee(); expect(e.withRequireTargetCanSee()).toBe(e); });
  it("returns this on redundant withRequireActiveSpeed (no-op identity)", () => { const e = d20Modifier(D20ModifierScope.SAVES).withRequireActiveSpeed(); expect(e.withRequireActiveSpeed()).toBe(e); });
  it("returns this on redundant withConsumeOnUse (no-op identity)", () => { const e = d20Modifier(D20ModifierScope.SAVES).withConsumeOnUse(); expect(e.withConsumeOnUse()).toBe(e); });

  it("rejects empty abilities filter array", () => { expect(() => d20Modifier(D20ModifierScope.SAVES).withAbilities([])).toThrow(RangeError); });
  it("rejects empty skills filter array", () => { expect(() => d20Modifier(D20ModifierScope.ABILITY_CHECKS).withSkills([])).toThrow(RangeError); });
  it("rejects empty tools filter array", () => { expect(() => d20Modifier(D20ModifierScope.ABILITY_CHECKS).withTools([])).toThrow(RangeError); });
  it("rejects blank targetId", () => { expect(() => d20Modifier(D20ModifierScope.ATTACKS_BY).withTarget("   ")).toThrow(RangeError); });
  it("rejects blank excludeActorId", () => { expect(() => d20Modifier(D20ModifierScope.ABILITY_CHECKS).withExcludedActor("   ")).toThrow(RangeError); });

  it("treats identical configured D20ModifierEffects as equal", () => {
    const a = d20Modifier(D20ModifierScope.SAVES).withAbilities(Ability.DEX).plus(dice(1, D4));
    const b = d20Modifier(D20ModifierScope.SAVES).withAbilities(Ability.DEX).plus(dice(1, D4));
    expect(a.equals(b)).toBe(true);
  });
  it("treats D20ModifierEffects with different ability filters as unequal", () => {
    const a = d20Modifier(D20ModifierScope.SAVES).withAbilities(Ability.DEX);
    const b = d20Modifier(D20ModifierScope.SAVES).withAbilities(Ability.CON);
    expect(a.equals(b)).toBe(false);
  });
  it("treats identical bare D20ModifierEffects as equal", () => {
    expect(d20Modifier(D20ModifierScope.SAVES).equals(d20Modifier(D20ModifierScope.SAVES))).toBe(true);
  });

  it("round-trips D20ModifierEffect and its DicePool through JSON and constructor", () => {
    const original = d20Modifier(D20ModifierScope.SAVES)
      .plus(dice(1, D4).plus(2))
      .withAbilities(Ability.DEX)
      .withSource("Bless");
    const restored = new D20ModifierEffect(JSON.parse(JSON.stringify(original)));
    expect(restored).toEqual(original);
    expect(restored.bonus.groups[0]?.die).toBeInstanceOf(Die);
  });
});
