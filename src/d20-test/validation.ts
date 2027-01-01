import { assertIntegerInRange } from "../internal/validation.js";

export function assertSlotIndex(index: number, length: number): void {
  assertIntegerInRange(index, 0, length - 1, "slotIndex");
}
