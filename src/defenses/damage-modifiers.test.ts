import { describe, expect, it } from "vitest";
import { dice } from "../dice/index.js";
import { DamageTag, DamageType, damage, damageTag } from "../damage/index.js";
import { flatDamage } from "../testing/damage-helpers.js";
import { sequenceRng } from "../testing/sequence-rng.js";
import {
  ALL_DAMAGE,
  DamageDefenses,
  DefenseResolver,
  damageDefenses,
  hitPoints,
} from "./index.js";

describe("DamageDefenses tag-scoping and flat adjustments", () => {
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

  it("evaluates tag-scoped Resistance separately from non-matching components of the same type", async () => {
    const resistance = damageDefenses().withResistance(DamageType.SLASHING, {
      requireTags: [DamageTag.WEAPON],
      excludeTags: [DamageTag.SILVERED],
    });
    const mixed = damage(dice().plus(7), DamageType.SLASHING, { tags: [DamageTag.WEAPON] })
      .plus(dice().plus(5), DamageType.SLASHING, { tags: [DamageTag.WEAPON, DamageTag.SILVERED] })
      .roll(sequenceRng([]));
    const res = await new DefenseResolver().resolveDamage({ hitPoints: hitPoints(40), damageDefenses: resistance }, mixed);
    expect(res.defended.totalOf(DamageType.SLASHING)).toBe(8);
  });

  it("evaluates tag-scoped Vulnerability separately from non-matching components of the same type", async () => {
    const vulnerability = damageDefenses().withVulnerability(DamageType.FIRE, { requireTags: [DamageTag.SPELL] });
    const mixed = damage(dice().plus(6), DamageType.FIRE, { tags: [DamageTag.SPELL] })
      .plus(dice().plus(5), DamageType.FIRE, { tags: [DamageTag.WEAPON] })
      .roll(sequenceRng([]));
    const res = await new DefenseResolver().resolveDamage({ hitPoints: hitPoints(40), damageDefenses: vulnerability }, mixed);
    expect(res.defended.totalOf(DamageType.FIRE)).toBe(17);
  });

  it("sums same-type damage components before applying Resistance so rounding down happens once", async () => {
    const resistant = damageDefenses().withResistance(DamageType.SLASHING);
    const attack = damage(dice().plus(7), DamageType.SLASHING, { tags: [DamageTag.WEAPON] })
      .plus(dice().plus(5), DamageType.SLASHING, { tags: [DamageTag.SNEAK_ATTACK] })
      .roll(sequenceRng([]));
    const res = await new DefenseResolver().resolveDamage({ hitPoints: hitPoints(40), damageDefenses: resistant }, attack);
    expect(res.defended.total).toBe(6);
  });

  it("caps multi-scope flat minus as a single pool across matching non-immune buckets", async () => {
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

  it("defers Stage 1 clamping until all flat adjustments finish on single-bucket damage", async () => {
    const defenses = damageDefenses().minus(DamageType.FIRE, 2).plus(DamageType.FIRE, 5);
    const res = await new DefenseResolver().resolveDamage(
      { hitPoints: hitPoints(20), damageDefenses: defenses },
      flatDamage(1, DamageType.FIRE),
    );
    expect(res.defended.total).toBe(4);
  });

  it("defers Stage 1 clamping until all flat adjustments finish on multi-bucket damage", async () => {
    const defenses = damageDefenses().minus(ALL_DAMAGE, 2).plus(ALL_DAMAGE, 5);
    const mixed = damage(dice().plus(1), DamageType.FIRE).plus(dice().plus(0), DamageType.COLD).roll(sequenceRng([]));
    const res = await new DefenseResolver().resolveDamage({ hitPoints: hitPoints(20), damageDefenses: defenses }, mixed);
    expect(res.defended.total).toBe(4);
  });

  it("supports signed plus and minus adjustments", async () => {
    const defenses = damageDefenses().plus(DamageType.FIRE, 3).minus(DamageType.FIRE, -2);
    const res = await new DefenseResolver().resolveDamage(
      { hitPoints: hitPoints(30), damageDefenses: defenses },
      flatDamage(10, DamageType.FIRE),
    );
    expect(res.defended.total).toBe(15);
  });

  it("treats zero value or empty scopes in plus/minus as no-ops returning the same frozen instance", () => {
    const base = damageDefenses().plus(DamageType.FIRE, 3);
    expect(base.plus(DamageType.FIRE, 0)).toBe(base);
    expect(base.minus(DamageType.FIRE, 0)).toBe(base);
    expect(base.plus([], 3)).toBe(base);
  });

  it("omits zero-value and empty-scope adjustment entries in constructor", () => {
    const defenses = new DamageDefenses({
      adjustments: [{ scopes: [DamageType.FIRE], value: 0 }, { scopes: [], value: 5 }],
    });
    expect(defenses.adjustments).toEqual([]);
  });

  it("deduplicates repeated tags in requireTags and excludeTags", () => {
    const defenses = damageDefenses().withResistance(DamageType.FIRE, {
      requireTags: [DamageTag.MAGICAL, DamageTag.MAGICAL],
    });
    expect(defenses.resistances[0]).toEqual({ scope: DamageType.FIRE, requireTags: [DamageTag.MAGICAL] });
  });

  it("normalizes whitespace and casing on defense tags", () => {
    const defenses = damageDefenses().withResistance(DamageType.FIRE, {
      requireTags: [damageTag("  Magical ")],
    });
    expect(defenses.resistances[0]).toEqual({ scope: DamageType.FIRE, requireTags: [DamageTag.MAGICAL] });
  });

  it("omits empty requireTags and excludeTags arrays from stored defense entries", () => {
    const defenses = damageDefenses().withResistance(DamageType.FIRE, {
      requireTags: [],
      excludeTags: [],
    });
    expect(defenses.resistances[0]).toEqual({ scope: DamageType.FIRE });
  });

  it("rejects overlapping requireTags and excludeTags on defenses", () => {
    expect(() =>
      damageDefenses().withResistance(DamageType.FIRE, { requireTags: [DamageTag.MAGICAL], excludeTags: [DamageTag.MAGICAL] }),
    ).toThrow(RangeError);
  });

  it("rejects overlapping tags in plus even when value is 0", () => {
    expect(() =>
      damageDefenses().plus(DamageType.FIRE, 0, { requireTags: [DamageTag.MAGICAL], excludeTags: [DamageTag.MAGICAL] }),
    ).toThrow(RangeError);
  });

  it("rejects overlapping tags in plus even when scopes are empty", () => {
    expect(() =>
      damageDefenses().plus([], 3, { requireTags: [DamageTag.MAGICAL], excludeTags: [DamageTag.MAGICAL] }),
    ).toThrow(RangeError);
  });

  it("rejects overlapping tags in constructor adjustments even when value is 0", () => {
    expect(() =>
      new DamageDefenses({
        adjustments: [{ scopes: [DamageType.FIRE], value: 0, requireTags: [DamageTag.MAGICAL], excludeTags: [DamageTag.MAGICAL] }],
      }),
    ).toThrow(RangeError);
  });

  it("rejects overlapping tags in constructor adjustments even when scopes are empty", () => {
    expect(() =>
      new DamageDefenses({
        adjustments: [{ scopes: [], value: 5, requireTags: [DamageTag.MAGICAL], excludeTags: [DamageTag.MAGICAL] }],
      }),
    ).toThrow(RangeError);
  });

  it("accepts a source string shorthand in plus", () => {
    const defenses = damageDefenses().plus(DamageType.FIRE, 2, "Hex");
    expect(defenses.adjustments).toEqual([{ scopes: [DamageType.FIRE], value: 2, source: "Hex" }]);
  });

  it("accepts a source string shorthand in minus", () => {
    const defenses = damageDefenses().minus(DamageType.SLASHING, 3, "Heavy Armor Master");
    expect(defenses.adjustments).toEqual([
      { scopes: [DamageType.SLASHING], value: -3, source: "Heavy Armor Master" },
    ]);
  });

  it("skips a defense when its required tags are absent", async () => {
    const defenses = damageDefenses().withResistance(DamageType.SLASHING, { requireTags: [DamageTag.WEAPON] });
    const spellHit = damage(dice().plus(8), DamageType.SLASHING, { tags: [DamageTag.SPELL] }).roll(sequenceRng([]));
    const res = await new DefenseResolver().resolveDamage({ hitPoints: hitPoints(30), damageDefenses: defenses }, spellHit);
    expect(res.defended.totalOf(DamageType.SLASHING)).toBe(8);
  });

  it("stops deducting across remaining buckets once a reduction pool is exhausted", async () => {
    const defenses = damageDefenses().minus(ALL_DAMAGE, 3);
    const mixed = damage(dice().plus(5), DamageType.SLASHING).plus(dice().plus(4), DamageType.FIRE).roll(sequenceRng([]));
    const res = await new DefenseResolver().resolveDamage({ hitPoints: hitPoints(30), damageDefenses: defenses }, mixed);
    expect(res.defended.totalOf(DamageType.SLASHING)).toBe(2);
    expect(res.defended.totalOf(DamageType.FIRE)).toBe(4);
  });
});
