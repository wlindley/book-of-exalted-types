import { describe, expect, it } from "vitest";
import { dice } from "../dice/index.js";
import { DamageType, damage, damageType } from "../damage/index.js";
import { flatDamage } from "../testing/damage-helpers.js";
import { sequenceRng } from "../testing/sequence-rng.js";
import {
  ALL_DAMAGE,
  DamageDefenses,
  DefendedDamage,
  DefenseResolver,
  damageDefenses,
  hitPoints,
  objectDefenses,
} from "./index.js";

describe("DamageDefenses core (Immunity, Resistance, Vulnerability)", () => {
  it("returns frozen empty and object default singletons", () => {
    expect(damageDefenses()).toBe(damageDefenses());
    expect(damageDefenses()).toBeInstanceOf(DamageDefenses);
    expect(Object.isFrozen(damageDefenses())).toBe(true);
    expect(objectDefenses()).toBe(objectDefenses());
    expect(objectDefenses().immunities.map((entry) => entry.scope)).toEqual([DamageType.POISON, DamageType.PSYCHIC]);
  });

  it("applies Immunity to force 0 damage even when Resistance and Vulnerability also match", async () => {
    const defenses = damageDefenses()
      .withImmunity(DamageType.FIRE, { source: "Red Dragon" })
      .withResistance(ALL_DAMAGE)
      .withVulnerability(DamageType.FIRE);
    const res = await new DefenseResolver().resolveDamage(
      { hitPoints: hitPoints(30), damageDefenses: defenses },
      flatDamage(25, DamageType.FIRE),
    );
    expect(res.defended).toBeInstanceOf(DefendedDamage);
    expect(Object.isFrozen(res.defended)).toBe(true);
    expect(res.defended.total).toBe(0);
    expect(res.defended.totalOf(DamageType.FIRE)).toBe(0);
    expect(res.defended.components[0]).toEqual({
      type: DamageType.FIRE, raw: 25, immune: true, resisted: false, vulnerable: false, final: 0,
    });
    expect(res.next.current).toBe(30);
  });

  it("halves damage (rounding down) for Resistance without stacking duplicate sources", async () => {
    const defenses = damageDefenses().withResistance(ALL_DAMAGE).withResistance(DamageType.FIRE);
    const res = await new DefenseResolver().resolveDamage(
      { hitPoints: hitPoints(50), damageDefenses: defenses },
      flatDamage(23, DamageType.FIRE),
    );
    expect(res.defended.total).toBe(11);
    expect(res.defended.byType.get(DamageType.FIRE)).toBe(11);
    expect(res.defended.totalOf(DamageType.COLD)).toBe(0);
  });

  it("doubles damage for Vulnerability without stacking duplicate sources", async () => {
    const defenses = damageDefenses().withVulnerability([DamageType.FIRE, DamageType.COLD]).withVulnerability(DamageType.FIRE);
    const res = await new DefenseResolver().resolveDamage(
      { hitPoints: hitPoints(50), damageDefenses: defenses },
      flatDamage(11, DamageType.FIRE),
    );
    expect(res.defended.total).toBe(22);
    expect(res.next.current).toBe(28);
  });

  it("applies Resistance before Vulnerability so odd totals round down before doubling", async () => {
    const defenses = damageDefenses().withResistance(DamageType.FIRE).withVulnerability(DamageType.FIRE);
    const res = await new DefenseResolver().resolveDamage(
      { hitPoints: hitPoints(50), damageDefenses: defenses },
      flatDamage(23, DamageType.FIRE),
    );
    expect(res.defended.total).toBe(22);
  });

  it("applies Stage 1 flat minus before Stage 2 Resistance and Stage 3 Vulnerability", async () => {
    const defenses = damageDefenses()
      .minus(ALL_DAMAGE, 5, { source: "Protective Aura" })
      .withResistance(ALL_DAMAGE)
      .withVulnerability(DamageType.FIRE);
    const res = await new DefenseResolver().resolveDamage(
      { hitPoints: hitPoints(50), damageDefenses: defenses },
      flatDamage(28, DamageType.FIRE),
    );
    expect(res.defended.total).toBe(22);
    expect(res.next.current).toBe(28);
  });

  it("applies Stage 1 multiplier per bucket before flat reductions and Stage 2 Resistance", async () => {
    const defenses = damageDefenses()
      .minus(DamageType.FIRE, 3)
      .withResistance(DamageType.FIRE);
    const res = await new DefenseResolver().resolveDamage(
      { hitPoints: hitPoints(40), damageDefenses: defenses },
      flatDamage(27, DamageType.FIRE),
      { multiplier: 0.5 },
    );
    expect(res.defended.total).toBe(5);
  });

  it.each([-1, Number.NaN, Number.POSITIVE_INFINITY])("rejects invalid Stage 1 multiplier %s", async (bad) => {
    await expect(
      new DefenseResolver().resolveDamage({ hitPoints: hitPoints(10) }, flatDamage(5, DamageType.FIRE), { multiplier: bad }),
    ).rejects.toThrow(RangeError);
  });

  it("deducts untyped DamageResult reductions across non-immune types in insertion order before Resistance", async () => {
    const defenses = damageDefenses().withImmunity(DamageType.POISON).withResistance(DamageType.FIRE);
    const pool = damage(dice().plus(10), DamageType.POISON).plus(dice().plus(15), DamageType.FIRE).minus(4).roll(sequenceRng([]));
    const res = await new DefenseResolver().resolveDamage({ hitPoints: hitPoints(30), damageDefenses: defenses }, pool);
    expect(res.defended.totalOf(DamageType.POISON)).toBe(0);
    expect(res.defended.totalOf(DamageType.FIRE)).toBe(5);
    expect(res.defended.total).toBe(5);
  });

  it("treats empty scope arrays as no-ops returning the same frozen instance", () => {
    const base = damageDefenses().withImmunity(DamageType.POISON).withResistance(DamageType.FIRE).withVulnerability(DamageType.COLD);
    expect(base.withImmunity([])).toBe(base);
    expect(base.withResistance([])).toBe(base);
    expect(base.withVulnerability([])).toBe(base);
  });

  it("preserves existing defense entries across subsequent builder methods", () => {
    const defenses = damageDefenses()
      .withImmunity(DamageType.POISON)
      .withResistance(DamageType.FIRE)
      .withVulnerability(DamageType.COLD)
      .withImmunity(DamageType.ACID);
    expect(defenses.immunities.map((entry) => entry.scope)).toEqual([DamageType.POISON, DamageType.ACID]);
    expect(defenses.resistances.map((entry) => entry.scope)).toEqual([DamageType.FIRE]);
    expect(defenses.vulnerabilities.map((entry) => entry.scope)).toEqual([DamageType.COLD]);
  });

  it("deduplicates repeated scopes in withImmunity", () => {
    const defenses = damageDefenses().withImmunity([DamageType.FIRE, DamageType.FIRE]);
    expect(defenses.immunities.map((entry) => entry.scope)).toEqual([DamageType.FIRE]);
  });

  it("deduplicates repeated scopes in withResistance", () => {
    const defenses = damageDefenses().withResistance([DamageType.FIRE, DamageType.FIRE]);
    expect(defenses.resistances.map((entry) => entry.scope)).toEqual([DamageType.FIRE]);
  });

  it("deduplicates repeated scopes in withVulnerability", () => {
    const defenses = damageDefenses().withVulnerability([DamageType.FIRE, DamageType.FIRE]);
    expect(defenses.vulnerabilities.map((entry) => entry.scope)).toEqual([DamageType.FIRE]);
  });

  it("rejects safe-integer overflow when Vulnerability doubles damage", async () => {
    const defenses = damageDefenses().withVulnerability(DamageType.FIRE);
    await expect(
      new DefenseResolver().resolveDamage(
        { hitPoints: hitPoints(10), damageDefenses: defenses },
        flatDamage(Math.floor(Number.MAX_SAFE_INTEGER / 2) + 1, DamageType.FIRE),
      ),
    ).rejects.toThrow(RangeError);
  });

  it("supports custom damage types for Immunity", async () => {
    const hellfire = damageType("Hellfire");
    const res = await new DefenseResolver().resolveDamage(
      { hitPoints: hitPoints(20), damageDefenses: damageDefenses().withImmunity(hellfire) },
      flatDamage(9, hellfire),
    );
    expect(res.defended.total).toBe(0);
  });

  it("supports custom damage types for Resistance", async () => {
    const hellfire = damageType("Hellfire");
    const res = await new DefenseResolver().resolveDamage(
      { hitPoints: hitPoints(20), damageDefenses: damageDefenses().withResistance(hellfire) },
      flatDamage(9, hellfire),
    );
    expect(res.defended.total).toBe(4);
  });

  it("supports custom damage types for Vulnerability", async () => {
    const hellfire = damageType("Hellfire");
    const res = await new DefenseResolver().resolveDamage(
      { hitPoints: hitPoints(20), damageDefenses: damageDefenses().withVulnerability(hellfire) },
      flatDamage(9, hellfire),
    );
    expect(res.defended.total).toBe(18);
  });

  it("round-trips DamageDefenses cleanly through JSON and its constructor", () => {
    const defenses = damageDefenses()
      .withImmunity(DamageType.POISON, { source: "Construct" })
      .withResistance(DamageType.FIRE, { source: "Infernal Ward" })
      .withVulnerability(DamageType.COLD);
    const parsed = JSON.parse(JSON.stringify(defenses));
    expect(parsed).toEqual({
      immunities: [{ scope: "poison", source: "Construct" }],
      resistances: [{ scope: "fire", source: "Infernal Ward" }],
      vulnerabilities: [{ scope: "cold" }],
      adjustments: [],
    });
    expect(new DamageDefenses(parsed)).toEqual(defenses);
  });

  it("accepts a source string shorthand in withImmunity", () => {
    const defenses = damageDefenses().withImmunity(DamageType.POISON, "Construct");
    expect(defenses.immunities).toEqual([{ scope: DamageType.POISON, source: "Construct" }]);
  });

  it("accepts a source string shorthand in withResistance", () => {
    const defenses = damageDefenses().withResistance(DamageType.FIRE, "Infernal Ward");
    expect(defenses.resistances).toEqual([{ scope: DamageType.FIRE, source: "Infernal Ward" }]);
  });

  it("accepts a source string shorthand in withVulnerability", () => {
    const defenses = damageDefenses().withVulnerability(DamageType.COLD, "Frost Curse");
    expect(defenses.vulnerabilities).toEqual([{ scope: DamageType.COLD, source: "Frost Curse" }]);
  });
});
