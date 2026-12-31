import { describe, expect, it } from "vitest";
import { Ability } from "../abilities/index.js";
import {
  STANDARD_TOOLS,
  Tool,
  isStandardTool,
  tool,
  toolAbilityOf,
} from "./index.js";

describe("Tool", () => {
  it("exposes all 37 SRD 5.2.1 standard tools", () => {
    expect(STANDARD_TOOLS).toHaveLength(37);
    expect(STANDARD_TOOLS).toContain(Tool.THIEVES_TOOLS);
    expect(STANDARD_TOOLS).toContain(Tool.SMITHS_TOOLS);
    expect(STANDARD_TOOLS).toContain(Tool.LUTE);
    expect(STANDARD_TOOLS).toContain(Tool.PLAYING_CARDS);
  });

  it("freezes STANDARD_TOOLS", () => {
    expect(STANDARD_TOOLS).toBeDefined();
    expect(Object.isFrozen(STANDARD_TOOLS)).toBe(true);
  });

  it("normalizes casing and whitespace in tool()", () => {
    expect(tool("  Thieves'  Tools ")).toBe(Tool.THIEVES_TOOLS);
  });

  it("identifies standard tools with isStandardTool", () => {
    expect(isStandardTool(Tool.HERBALISM_KIT)).toBe(true);
  });

  it("identifies custom tools as non-standard", () => {
    expect(isStandardTool(tool("airship controls"))).toBe(false);
  });

  it("returns the SRD 5.2.1 default ability for standard tools", () => {
    expect(toolAbilityOf(Tool.SMITHS_TOOLS)).toBe(Ability.STR);
    expect(toolAbilityOf(Tool.THIEVES_TOOLS)).toBe(Ability.DEX);
    expect(toolAbilityOf(Tool.ALCHEMISTS_SUPPLIES)).toBe(Ability.INT);
    expect(toolAbilityOf(Tool.COOKS_UTENSILS)).toBe(Ability.WIS);
    expect(toolAbilityOf(Tool.DISGUISE_KIT)).toBe(Ability.CHA);
    expect(toolAbilityOf(Tool.DRAGONCHESS)).toBe(Ability.WIS);
    expect(toolAbilityOf(Tool.BAGPIPES)).toBe(Ability.CHA);
  });

  it("returns undefined from toolAbilityOf for custom tools", () => {
    expect(toolAbilityOf(tool("airship controls"))).toBeUndefined();
  });

  it("rejects an empty tool name", () => {
    expect(() => tool("   ")).toThrow(RangeError);
  });
});
