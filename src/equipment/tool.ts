import { Ability } from "../abilities/index.js";
import { normalizeName } from "../internal/normalize.js";

export const Tool = Object.freeze({
  ALCHEMISTS_SUPPLIES: "alchemist's supplies",
  BREWERS_SUPPLIES: "brewer's supplies",
  CALLIGRAPHERS_SUPPLIES: "calligrapher's supplies",
  CARPENTERS_TOOLS: "carpenter's tools",
  CARTOGRAPHERS_TOOLS: "cartographer's tools",
  COBBLERS_TOOLS: "cobbler's tools",
  COOKS_UTENSILS: "cook's utensils",
  GLASSBLOWERS_TOOLS: "glassblower's tools",
  JEWELERS_TOOLS: "jeweler's tools",
  LEATHERWORKERS_TOOLS: "leatherworker's tools",
  MASONS_TOOLS: "mason's tools",
  PAINTERS_SUPPLIES: "painter's supplies",
  POTTERS_TOOLS: "potter's tools",
  SMITHS_TOOLS: "smith's tools",
  TINKERS_TOOLS: "tinker's tools",
  WEAVERS_TOOLS: "weaver's tools",
  WOODCARVERS_TOOLS: "woodcarver's tools",
  DISGUISE_KIT: "disguise kit",
  FORGERY_KIT: "forgery kit",
  DICE: "dice",
  DRAGONCHESS: "dragonchess",
  PLAYING_CARDS: "playing cards",
  THREE_DRAGON_ANTE: "three-dragon ante",
  HERBALISM_KIT: "herbalism kit",
  BAGPIPES: "bagpipes",
  DRUM: "drum",
  DULCIMER: "dulcimer",
  FLUTE: "flute",
  HORN: "horn",
  LUTE: "lute",
  LYRE: "lyre",
  PAN_FLUTE: "pan flute",
  SHAWM: "shawm",
  VIOL: "viol",
  NAVIGATORS_TOOLS: "navigator's tools",
  POISONERS_KIT: "poisoner's kit",
  THIEVES_TOOLS: "thieves' tools",
} as const);

export const STANDARD_TOOLS = Object.freeze([
  Tool.ALCHEMISTS_SUPPLIES,
  Tool.BREWERS_SUPPLIES,
  Tool.CALLIGRAPHERS_SUPPLIES,
  Tool.CARPENTERS_TOOLS,
  Tool.CARTOGRAPHERS_TOOLS,
  Tool.COBBLERS_TOOLS,
  Tool.COOKS_UTENSILS,
  Tool.GLASSBLOWERS_TOOLS,
  Tool.JEWELERS_TOOLS,
  Tool.LEATHERWORKERS_TOOLS,
  Tool.MASONS_TOOLS,
  Tool.PAINTERS_SUPPLIES,
  Tool.POTTERS_TOOLS,
  Tool.SMITHS_TOOLS,
  Tool.TINKERS_TOOLS,
  Tool.WEAVERS_TOOLS,
  Tool.WOODCARVERS_TOOLS,
  Tool.DISGUISE_KIT,
  Tool.FORGERY_KIT,
  Tool.DICE,
  Tool.DRAGONCHESS,
  Tool.PLAYING_CARDS,
  Tool.THREE_DRAGON_ANTE,
  Tool.HERBALISM_KIT,
  Tool.BAGPIPES,
  Tool.DRUM,
  Tool.DULCIMER,
  Tool.FLUTE,
  Tool.HORN,
  Tool.LUTE,
  Tool.LYRE,
  Tool.PAN_FLUTE,
  Tool.SHAWM,
  Tool.VIOL,
  Tool.NAVIGATORS_TOOLS,
  Tool.POISONERS_KIT,
  Tool.THIEVES_TOOLS,
] as const);

export type StandardTool = (typeof STANDARD_TOOLS)[number];

declare const toolBrand: unique symbol;

export type CustomTool = string & {
  readonly [toolBrand]: "Tool";
};

export type Tool = StandardTool | CustomTool;

const TOOL_ABILITIES: Readonly<Record<StandardTool, Ability>> = Object.freeze({
  [Tool.ALCHEMISTS_SUPPLIES]: Ability.INT,
  [Tool.BREWERS_SUPPLIES]: Ability.INT,
  [Tool.CALLIGRAPHERS_SUPPLIES]: Ability.DEX,
  [Tool.CARPENTERS_TOOLS]: Ability.STR,
  [Tool.CARTOGRAPHERS_TOOLS]: Ability.WIS,
  [Tool.COBBLERS_TOOLS]: Ability.DEX,
  [Tool.COOKS_UTENSILS]: Ability.WIS,
  [Tool.GLASSBLOWERS_TOOLS]: Ability.INT,
  [Tool.JEWELERS_TOOLS]: Ability.INT,
  [Tool.LEATHERWORKERS_TOOLS]: Ability.DEX,
  [Tool.MASONS_TOOLS]: Ability.STR,
  [Tool.PAINTERS_SUPPLIES]: Ability.WIS,
  [Tool.POTTERS_TOOLS]: Ability.INT,
  [Tool.SMITHS_TOOLS]: Ability.STR,
  [Tool.TINKERS_TOOLS]: Ability.DEX,
  [Tool.WEAVERS_TOOLS]: Ability.DEX,
  [Tool.WOODCARVERS_TOOLS]: Ability.DEX,
  [Tool.DISGUISE_KIT]: Ability.CHA,
  [Tool.FORGERY_KIT]: Ability.DEX,
  [Tool.DICE]: Ability.WIS,
  [Tool.DRAGONCHESS]: Ability.WIS,
  [Tool.PLAYING_CARDS]: Ability.WIS,
  [Tool.THREE_DRAGON_ANTE]: Ability.WIS,
  [Tool.HERBALISM_KIT]: Ability.INT,
  [Tool.BAGPIPES]: Ability.CHA,
  [Tool.DRUM]: Ability.CHA,
  [Tool.DULCIMER]: Ability.CHA,
  [Tool.FLUTE]: Ability.CHA,
  [Tool.HORN]: Ability.CHA,
  [Tool.LUTE]: Ability.CHA,
  [Tool.LYRE]: Ability.CHA,
  [Tool.PAN_FLUTE]: Ability.CHA,
  [Tool.SHAWM]: Ability.CHA,
  [Tool.VIOL]: Ability.CHA,
  [Tool.NAVIGATORS_TOOLS]: Ability.WIS,
  [Tool.POISONERS_KIT]: Ability.INT,
  [Tool.THIEVES_TOOLS]: Ability.DEX,
});

const STANDARD_TOOL_SET: ReadonlySet<string> = new Set(STANDARD_TOOLS);

export function tool(name: string): Tool {
  return normalizeName(name, "Tool") as Tool;
}

export function isStandardTool(value: Tool): value is StandardTool {
  return STANDARD_TOOL_SET.has(value);
}

export function toolAbilityOf(value: StandardTool): Ability;
export function toolAbilityOf(value: Tool): Ability | undefined;
export function toolAbilityOf(value: Tool): Ability | undefined {
  return isStandardTool(value) ? TOOL_ABILITIES[value] : undefined;
}
