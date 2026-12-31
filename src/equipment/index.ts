export {
  ALL_ARMOR_CATEGORIES,
  Armor,
  ArmorCategory,
  type ArmorInit,
} from "./armor.js";
export { Shield, type ShieldInit } from "./shield.js";
export {
  calculateArmorClass,
  type ArmorClassBonus,
  type ArmorClassFormula,
  type ArmorClassOptions,
  type ArmorClassResult,
} from "./armor-class.js";
export {
  STANDARD_WEAPON_MASTERIES,
  WeaponMastery,
  isStandardWeaponMastery,
  weaponMastery,
  type CustomWeaponMastery,
  type StandardWeaponMastery,
} from "./weapon-mastery.js";
export {
  ALL_WEAPON_CATEGORIES,
  ALL_WEAPON_RANGE_KINDS,
  STANDARD_WEAPON_PROPERTIES,
  Weapon,
  WeaponCategory,
  WeaponProperty,
  WeaponRangeKind,
  isStandardWeaponProperty,
  weaponProperty,
  type CustomWeaponProperty,
  type StandardWeaponProperty,
  type TwoHandedMode,
  type WeaponInit,
  type WeaponRange,
} from "./weapon.js";
export {
  STANDARD_TOOLS,
  Tool,
  isStandardTool,
  tool,
  toolAbilityOf,
  type CustomTool,
  type StandardTool,
} from "./tool.js";
export {
  EquipmentProficiencies,
  applyToolProficiency,
  equipmentProficiencies,
  type EquipmentProficienciesInit,
  type WeaponTarget,
} from "./proficiencies.js";
export {
  equipmentD20Interceptor,
  type EquipmentAttackContext,
  type EquipmentD20Snapshot,
  type EquipmentInterceptorOptions,
} from "./d20-interceptor.js";
