import { describe, expect, it } from "vitest";
import {
  ShapeShiftEquipmentMode,
  ShapeShiftProficiencyMode,
  ShapeShiftRule,
  TemporaryHpChoice,
  type ShapeShiftRuleInit,
} from "./index.js";

describe("ShapeShiftRule", () => {
  it("applies default policy fields and freezes the instance", () => {
    const rule = new ShapeShiftRule();
    expect(rule.retainCreatureType).toBe(true);
    expect(rule.retainMentalAbilities).toBe(false);
    expect(rule.proficiencyMode).toBe(ShapeShiftProficiencyMode.REPLACE);
    expect(rule.equipmentMode).toBe(ShapeShiftEquipmentMode.REPLACE);
    expect(rule.temporaryHp).toBe("none");
    expect(rule.temporaryHpChoice).toBe(TemporaryHpChoice.HIGHER);
    expect(rule.grantTemporaryHpOnReshift).toBe(true);
    expect(rule.clearTemporaryOnRevert).toBe(false);
    expect(rule.endsAtZeroTemporaryHp).toBe(false);
    expect(rule.source).toBeUndefined();
    expect(Object.isFrozen(rule)).toBe(true);
  });

  it("configures POLYMORPH preset for SRD 5.2.1", () => {
    expect(ShapeShiftRule.POLYMORPH.retainCreatureType).toBe(true);
    expect(ShapeShiftRule.POLYMORPH.retainMentalAbilities).toBe(false);
    expect(ShapeShiftRule.POLYMORPH.proficiencyMode).toBe(ShapeShiftProficiencyMode.REPLACE);
    expect(ShapeShiftRule.POLYMORPH.equipmentMode).toBe(ShapeShiftEquipmentMode.REPLACE);
    expect(ShapeShiftRule.POLYMORPH.temporaryHp).toBe("form-max");
    expect(ShapeShiftRule.POLYMORPH.temporaryHpChoice).toBe(TemporaryHpChoice.HIGHER);
    expect(ShapeShiftRule.POLYMORPH.grantTemporaryHpOnReshift).toBe(true);
    expect(ShapeShiftRule.POLYMORPH.clearTemporaryOnRevert).toBe(true);
    expect(ShapeShiftRule.POLYMORPH.endsAtZeroTemporaryHp).toBe(true);
    expect(ShapeShiftRule.POLYMORPH.source).toBe("Polymorph");
  });

  it("configures TRUE_POLYMORPH preset for SRD 5.2.1", () => {
    expect(ShapeShiftRule.TRUE_POLYMORPH.retainCreatureType).toBe(false);
    expect(ShapeShiftRule.TRUE_POLYMORPH.retainMentalAbilities).toBe(false);
    expect(ShapeShiftRule.TRUE_POLYMORPH.proficiencyMode).toBe(ShapeShiftProficiencyMode.REPLACE);
    expect(ShapeShiftRule.TRUE_POLYMORPH.equipmentMode).toBe(ShapeShiftEquipmentMode.REPLACE);
    expect(ShapeShiftRule.TRUE_POLYMORPH.temporaryHp).toBe("form-max");
    expect(ShapeShiftRule.TRUE_POLYMORPH.temporaryHpChoice).toBe(TemporaryHpChoice.HIGHER);
    expect(ShapeShiftRule.TRUE_POLYMORPH.grantTemporaryHpOnReshift).toBe(true);
    expect(ShapeShiftRule.TRUE_POLYMORPH.clearTemporaryOnRevert).toBe(true);
    expect(ShapeShiftRule.TRUE_POLYMORPH.endsAtZeroTemporaryHp).toBe(false);
    expect(ShapeShiftRule.TRUE_POLYMORPH.source).toBe("True Polymorph");
  });

  it("normalizes -0 numeric temporaryHp to +0", () => {
    const rule = new ShapeShiftRule({ temporaryHp: -0 });
    expect(Object.is(rule.temporaryHp, 0)).toBe(true);
  });

  it("rejects grantTemporaryHpOnReshift false without a source", () => {
    expect(() => new ShapeShiftRule({ grantTemporaryHpOnReshift: false })).toThrow(RangeError);
  });

  it("rejects grantTemporaryHpOnReshift false with a blank source", () => {
    expect(() => new ShapeShiftRule({ grantTemporaryHpOnReshift: false, source: "   " })).toThrow(RangeError);
  });

  it("trims source when grantTemporaryHpOnReshift is false", () => {
    const rule = new ShapeShiftRule({ grantTemporaryHpOnReshift: false, source: "  Shapechange  " });
    expect(rule.source).toBe("Shapechange");
  });

  it.each([-1, 1.5, Number.NaN, Number.POSITIVE_INFINITY])(
    "rejects invalid numeric temporaryHp %s",
    (temporaryHp) => {
      expect(() => new ShapeShiftRule({ temporaryHp })).toThrow(RangeError);
    },
  );

  it("round-trips through JSON serialization and constructor", () => {
    const rule = new ShapeShiftRule({
      retainCreatureType: false,
      retainMentalAbilities: true,
      proficiencyMode: ShapeShiftProficiencyMode.MERGE_HIGHER,
      equipmentMode: ShapeShiftEquipmentMode.KEEP,
      temporaryHp: 15,
      temporaryHpChoice: TemporaryHpChoice.REPLACE,
      grantTemporaryHpOnReshift: false,
      clearTemporaryOnRevert: true,
      endsAtZeroTemporaryHp: true,
      source: "Custom Shift",
    });
    const parsed = JSON.parse(JSON.stringify(rule)) as ShapeShiftRuleInit;
    expect(new ShapeShiftRule(parsed)).toEqual(rule);
  });
});
