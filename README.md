# book-of-exalted-types

A TypeScript implementation of the 5th edition D&D rules (SRD 5.2.1).

## Modules

- [`book-of-exalted-types/dice`](./src/dice/README.md) — Polyhedral dice, fluent dice pools, roll results, and random number generation.
- [`book-of-exalted-types/damage`](./src/damage/README.md) — Branded damage types/tags, multi-type damage pools, roll-level reductions, and filtered damage results.
- [`book-of-exalted-types/d20-test`](./src/d20-test/README.md) — Serializable D20 Test specifications, results, target/opposed outcomes, and async interceptor-driven resolution.
- [`book-of-exalted-types/abilities`](./src/abilities/README.md) — The six D&D abilities, immutable ability scores with modifier computation, and level/CR-derived proficiency bonuses.
- [`book-of-exalted-types/skills`](./src/skills/README.md) — Branded standard and custom skills, proficiency tiers, and ability check builders producing `D20Test` specifications.
- [`book-of-exalted-types/saving-throws`](./src/saving-throws/README.md) — Saving throw proficiencies, prompts, and `D20Test` builders with auto-fail support.
- [`book-of-exalted-types/defenses`](./src/defenses/README.md) — Hit Points, damage defenses, and async defense resolution.

## License

This work includes material from the System Reference Document 5.2.1 (“SRD 5.2.1”) by Wizards of the Coast LLC, available at https://www.dndbeyond.com/srd. The SRD 5.2.1 is licensed under the Creative Commons Attribution 4.0 International License, available at https://creativecommons.org/licenses/by/4.0/ legalcode.