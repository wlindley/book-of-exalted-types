import { Ability } from "../abilities/index.js";

export const ALL_SAVES = "all" as const;
export const CONCENTRATION_SAVE = "concentration" as const;

export type SaveProficiencyTarget = Ability;
export type SaveProficiencyScope = SaveProficiencyTarget | typeof ALL_SAVES;
export type SaveTarget = Ability | typeof CONCENTRATION_SAVE;
export type SaveScope = SaveTarget | typeof ALL_SAVES;

export function matchesSaveScope(scope: SaveScope, target: SaveTarget): boolean {
  return (
    scope === ALL_SAVES ||
    scope === target ||
    (target === CONCENTRATION_SAVE && scope === Ability.CON)
  );
}
