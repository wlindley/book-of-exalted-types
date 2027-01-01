import { assertD20Face, assertSafeIntegerAtLeast } from "../internal/validation.js";
import { assertSlotIndex } from "./validation.js";

export interface D20RerollRule {
  readonly kind?: string;
  readonly source?: string;
  selectSlotsToReroll(
    values: readonly number[],
    selectedSlotIndex: number,
  ): readonly number[];
}

export interface RerollFacesOptions {
  readonly maxRerolls?: number;
  readonly source?: string;
}

export class RerollFacesRule implements D20RerollRule {
  readonly kind = "reroll-faces" as const;
  readonly faces: readonly number[];
  readonly maxRerolls: number;
  readonly source?: string;

  constructor(faces: readonly number[], options: RerollFacesOptions = {}) {
    if (faces.length === 0) {
      throw new RangeError("faces must contain at least one d20 face");
    }
    const unique: number[] = [];
    for (const face of faces) {
      assertD20Face(face, "face");
      if (!unique.includes(face)) {
        unique.push(face);
      }
    }
    const maxRerolls = options.maxRerolls ?? 1;
    assertSafeIntegerAtLeast(maxRerolls, 1, "maxRerolls");
    this.faces = Object.freeze(unique);
    this.maxRerolls = maxRerolls;
    if (options.source !== undefined) {
      this.source = options.source;
    }
    Object.freeze(this);
  }

  selectSlotsToReroll(
    values: readonly number[],
    selectedSlotIndex: number,
  ): readonly number[] {
    assertSlotIndex(selectedSlotIndex, values.length);
    const matching: number[] = [];
    for (let i = 0; i < values.length; i++) {
      if (this.faces.includes(values[i]!)) {
        matching.push(i);
      }
    }
    const prioritized = matching.includes(selectedSlotIndex)
      ? [selectedSlotIndex, ...matching.filter((i) => i !== selectedSlotIndex)]
      : matching;
    return prioritized.slice(0, this.maxRerolls);
  }
}
