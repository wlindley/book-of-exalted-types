import { assertSafeIntegerAtLeast } from "../internal/validation.js";
import { sense, type Sense } from "./sense-type.js";

export interface SenseEntry {
  readonly sense: Sense;
  readonly range: number;
}

export interface SensesInit {
  readonly entries?: readonly SenseEntry[];
}

const EMPTY_ENTRIES: readonly SenseEntry[] = Object.freeze([]);

function freezeEntry(target: Sense, range: number): SenseEntry {
  assertSafeIntegerAtLeast(range, 1, "Sense range");
  return Object.freeze({ sense: sense(target), range });
}

function normalizeEntries(entries: readonly SenseEntry[] | undefined): readonly SenseEntry[] {
  if (entries === undefined || entries.length === 0) return EMPTY_ENTRIES;
  const result: SenseEntry[] = [];
  for (const entry of entries) {
    const normalized = freezeEntry(entry.sense, entry.range);
    const index = result.findIndex((item) => item.sense === normalized.sense);
    if (index === -1) {
      result.push(normalized);
    } else {
      result[index] = normalized;
    }
  }
  return Object.freeze(result);
}

export class Senses {
  readonly entries: readonly SenseEntry[];

  constructor(init: SensesInit = {}) {
    this.entries = normalizeEntries(init.entries);
    Object.freeze(this);
  }

  has(target: Sense): boolean {
    const normalized = sense(target);
    return this.entries.some((entry) => entry.sense === normalized);
  }

  rangeOf(target: Sense): number {
    const normalized = sense(target);
    const found = this.entries.find((entry) => entry.sense === normalized);
    return found !== undefined ? found.range : 0;
  }

  with(target: Sense, range: number): Senses {
    const entry = freezeEntry(target, range);
    const index = this.entries.findIndex((item) => item.sense === entry.sense);
    const existing = index !== -1 ? this.entries[index] : undefined;
    if (existing !== undefined && existing.range === entry.range) {
      return this;
    }
    const next = [...this.entries];
    if (index === -1) {
      next.push(entry);
    } else {
      next[index] = entry;
    }
    return new Senses({ entries: next });
  }

  without(target: Sense): Senses {
    const normalized = sense(target);
    if (!this.entries.some((entry) => entry.sense === normalized)) {
      return this;
    }
    return new Senses({ entries: this.entries.filter((entry) => entry.sense !== normalized) });
  }
}

const EMPTY_SENSES = new Senses();

export function senses(init?: SensesInit): Senses {
  return init === undefined ? EMPTY_SENSES : new Senses(init);
}
