import { describe, expect, it } from "vitest";
import { dice } from "../dice/index.js";
import { DamageTag, DamageType, damage } from "../damage/index.js";
import { sequenceRng } from "../testing/sequence-rng.js";
import {
  ALL_DAMAGE,
  DamageDefenses,
  DefenseResolver,
  damageDefenses,
  hitPoints,
} from "./index.js";

describe("DamageDefenses tag-scoping and flat adjustments", () => {
  it("applies SRD 5.2.1 order: aura -5, Resistance to all, Vulnerability to Fire (28 -> 22)", async () => {
    const defenses = damageDefenses()
      .minus(ALL_DAMAGE, 5, { source: "Protective Aura" })
      .withResistance(ALL_DAMAGE)
      .withVulnerability(DamageType.FIRE);
    const res = await new DefenseResolver().resolveDamage(
      { hitPoints: hitPoints(50), damageDefenses: defenses },
      damage(dice().plus(28), DamageType.FIRE).roll(sequenceRng([])),
    );
    expect(res.defended.total).toBe(22);
    expect(res.next.current).toBe(28);
  });

  it("evaluates tag-scoped Immunity separately from non-matching components of the same type", async () => {
    const werewolf = damageDefenses().withImmunity(
      [DamageType.BLUDGEONING, DamageType.PIERCING, DamageType.SLASHING],
      { requireTags: [DamageTag.WEAPON], excludeTags: [DamageTag.MAGICAL, DamageTag.SILVERED], source: "Lycanthrope" },
    );
    const mixed = damage(dice().plus(10), DamageType.SLASHING, { tags: [DamageTag.WEAPON] })
      .plus(dice().plus(6), DamageType.SLASHING, { tags: [DamageTag.WEAPON, DamageTag.SILVERED] })
      .roll(sequenceRng([]));
    const res = await new DefenseResolver().resolveDamage({ hitPoints: hitPoints(40), damageDefenses: werewolf }, mixed);
    expect(res.defended.totalOf(DamageType.SLASHING)).toBe(6);
    expect(res.defended.total).toBe(6);
  });

  it("sums same-type components with matching defenses before halving (weapon + sneak attack)", async () => {
    const resistant = damageDefenses().withResistance(DamageType.SLASHING);
    const attack = damage(dice().plus(7), DamageType.SLASHING, { tags: [DamageTag.WEAPON] })
      .plus(dice().plus(5), DamageType.SLASHING, { tags: [DamageTag.SNEAK_ATTACK] })
      .roll(sequenceRng([]));
    const res = await new DefenseResolver().resolveDamage({ hitPoints: hitPoints(40), damageDefenses: resistant }, attack);
    expect(res.defended.total).toBe(6);
  });

  it("caps multi-scope flat minus as a single pool across matching non-immune buckets (Heavy Armor Master)", async () => {
    const ham = damageDefenses().minus(
      [DamageType.BLUDGEONING, DamageType.PIERCING, DamageType.SLASHING],
      3,
      { requireTags: [DamageTag.WEAPON], source: "Heavy Armor Master" },
    );
    const attack = damage(dice().plus(2), DamageType.BLUDGEONING, { tags: [DamageTag.WEAPON] })
      .plus(dice().plus(4), DamageType.PIERCING, { tags: [DamageTag.WEAPON] })
      .roll(sequenceRng([]));
    const res = await new DefenseResolver().resolveDamage({ hitPoints: hitPoints(40), damageDefenses: ham }, attack);
    expect(res.defended.totalOf(DamageType.BLUDGEONING)).toBe(0);
    expect(res.defended.totalOf(DamageType.PIERCING)).toBe(3);
  });

  it("supports signed plus/minus adjustments, omits zero/empty entries, and rejects tag overlap", async () => {
    const base = damageDefenses().plus(DamageType.FIRE, 3).minus(DamageType.FIRE, -2);
    expect(base.plus(DamageType.FIRE, 0)).toBe(base);
    expect(base.minus(DamageType.FIRE, 0)).toBe(base);
    expect(base.plus([], 3)).toBe(base);
    expect(new DamageDefenses({ adjustments: [{ scopes: [DamageType.FIRE], value: 0 }, { scopes: [], value: 5 }] }).adjustments).toEqual([]);
    expect(() => damageDefenses().withResistance(DamageType.FIRE, { requireTags: ["magical"], excludeTags: ["magical"] })).toThrow(RangeError);
    const res = await new DefenseResolver().resolveDamage(
      { hitPoints: hitPoints(30), damageDefenses: base },
      damage(dice().plus(10), DamageType.FIRE).roll(sequenceRng([])),
    );
    expect(res.defended.total).toBe(15);
  });

  it("skips defenses when required tags are absent and stops deducting once a reduction pool is exhausted", async () => {
    const defenses = damageDefenses()
      .withResistance(DamageType.SLASHING, { requireTags: [DamageTag.WEAPON] })
      .minus(ALL_DAMAGE, 3);
    const hit = damage(dice().plus(5), DamageType.SLASHING, { tags: [DamageTag.SPELL] })
      .plus(dice().plus(4), DamageType.FIRE)
      .roll(sequenceRng([]));
    const res = await new DefenseResolver().resolveDamage({ hitPoints: hitPoints(30), damageDefenses: defenses }, hit);
    expect(res.defended.totalOf(DamageType.SLASHING)).toBe(2);
    expect(res.defended.totalOf(DamageType.FIRE)).toBe(4);
  });
});
