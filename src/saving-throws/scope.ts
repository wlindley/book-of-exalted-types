import type { Ability } from "../abilities/index.js";

export const ALL_SAVES = "all" as const;

export type SaveProficiencyTarget = Ability;
export type SaveProficiencyScope = SaveProficiencyTarget | typeof ALL_SAVES;
export type SaveTarget = Ability;
export type SaveScope = SaveTarget | typeof ALL_SAVES;
