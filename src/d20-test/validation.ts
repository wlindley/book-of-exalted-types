import { assertIntegerInRange } from "../internal/validation.js";

export function assertSlotIndex(index: number, length: number): void {
  assertIntegerInRange(index, 0, length - 1, "slotIndex");
}

export function assertD20Face(value: number, name: string): void {
  assertIntegerInRange(value, 1, 20, name);
}
