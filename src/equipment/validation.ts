import { assertSafeIntegerAtLeast } from "../internal/validation.js";

export function validateOptionalCostCp(costCp: number | undefined): number | undefined {
  if (costCp === undefined) return undefined;
  assertSafeIntegerAtLeast(costCp, 0, "costCp");
  return costCp + 0;
}
