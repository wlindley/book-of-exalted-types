import { describe, expect, it } from "vitest";
import { dice } from "../dice/index.js";
import { DamageTag, DamageType, damage } from "../damage/index.js";
import { sequenceRng } from "../testing/sequence-rng.js";
import {
  ALL_DAMAGE,
  DamageDefenses,
  DefenseResolver,
  HitPoints,
  ZeroHpRule,
  damageDefenses,
  hitPoints,
  objectDefenses,
} from "./index.js";

describe("Defenses hardening and serialization round-trips", () => {
  it("preserves damageThreshold in DefendedDamage JSON serialization", async () => {
    const wall = objectDefenses().withDamageThreshold(15, "Stone Wall");
    const res = await new DefenseResolver().resolveDamage(
      { hitPoints: hitPoints(50), damageDefenses: wall },
      damage(dice().plus(12), DamageType.BLUDGEONING).roll(sequenceRng([])),
    );
    expect(res.defended.damageThreshold).toEqual({ value: 15, source: "Stone Wall" });
    expect(JSON.parse(JSON.stringify(res.defended)).damageThreshold).toEqual({ value: 15, source: "Stone Wall" });
  });

  it("defers clamping until end of Stage 1 so minus followed by plus computes exact arithmetic", async () => {
    const defenses = damageDefenses()
      .minus(DamageType.FIRE, 2)
      .plus(DamageType.FIRE, 5);
    const res = await new DefenseResolver().resolveDamage(
      { hitPoints: hitPoints(20), damageDefenses: defenses },
      damage(dice().plus(1), DamageType.FIRE).roll(sequenceRng([])),
    );
    expect(res.defended.total).toBe(4);
  });

  it("validates overlapping tags in DamageDefenses.plus even when value is 0 or scopes are empty", () => {
    expect(() =>
      damageDefenses().plus(DamageType.FIRE, 0, { requireTags: [DamageTag.MAGICAL], excludeTags: [DamageTag.MAGICAL] }),
    ).toThrow(RangeError);
    expect(() =>
      damageDefenses().plus([], 3, { requireTags: [DamageTag.MAGICAL], excludeTags: [DamageTag.MAGICAL] }),
    ).toThrow(RangeError);
  });

  it("round-trips HitPoints and DamageDefenses through JSON and constructors", () => {
    const hp = new HitPoints({ baseMax: 24, maxReduction: 4, current: 15, temporary: 6, zeroHpRule: ZeroHpRule.INSTANT_DEATH });
    expect(new HitPoints(JSON.parse(JSON.stringify(hp)))).toEqual(hp);

    const defenses = damageDefenses()
      .withImmunity(DamageType.POISON, { source: "Construct" })
      .withResistance(ALL_DAMAGE, { excludeTags: [DamageTag.MAGICAL], source: "Ward" })
      .withVulnerability(DamageType.FIRE)
      .minus(DamageType.SLASHING, 3, { requireTags: [DamageTag.WEAPON], source: "HAM" })
      .withDamageThreshold(10, "Wall");
    expect(new DamageDefenses(JSON.parse(JSON.stringify(defenses)))).toEqual(defenses);
  });

  it("serializes HealResolution cleanly to JSON", async () => {
    const res = await new DefenseResolver<{ readonly actorId: string }>().resolveHeal(
      { hitPoints: hitPoints(20, { current: 10 }) },
      6,
      { context: { actorId: "cleric" } },
    );
    expect(JSON.parse(JSON.stringify(res))).toEqual({
      previous: { baseMax: 20, maxReduction: 0, current: 10, temporary: 0, zeroHpRule: "death-saves" },
      next: { baseMax: 20, maxReduction: 0, current: 16, temporary: 0, zeroHpRule: "death-saves" },
      amount: 6,
      healed: 6,
      revived: false,
      context: { actorId: "cleric" },
    });
  });
});
