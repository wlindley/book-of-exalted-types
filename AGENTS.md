# Agent Guidance for `wlindley/book-of-exalted-types`

This file records repository-wide rules that all coding agents must follow to prevent architectural drift. Read root `README.md` for product goals and decisions before planning or implementing changes.

Reference: https://github.com/powerwordcode/sdk-of-many-things may be used for examples. Local SRD 5.2.1 markdown files live under `srd/`; **always consult `srd/INDEX.md` first** for core rules summaries and exact line ranges rather than reading full `srd/` files into context.

## Core Engineering Rules

### 1. Architecture & Module Design
- **OOP, SOLID & DRY**: Structure code with high cohesion and low coupling following SOLID principles and DRY.
- **Strict One-Way Module DAG**: Organize code into distinct modules with explicit `index.ts` entrypoints and an acyclic dependency graph; lower-level domain modules must never depend on higher-level orchestration or UI layers.
- **Thin Presentation / Entrypoint Layer**: Delegate all domain logic to domain modules—never re-implement rules in UI/CLI entrypoints.
- **Design for Axes of Change**: Apply polymorphism, DI, strategy, or builders where they genuinely improve clarity; prefer polymorphic interfaces over type-tag `switch`/`if-else` chains.
- **Short, Focused Functions (`< 30 LoC`) & No Nested Functions**: Decompose multi-phase logic into cohesive top-level helpers or private class methods under 30 source lines (excluding static SRD data tables), avoiding nested functions unless closures are clearly simpler.
- **Pragmatic Module Granularity & Naming**: Co-locate supporting abstractions in their primary module (`src/<module>/`, exposed via `package.json` subpath exports); extract a standalone module only when multiple unrelated modules need it. Put tiny cross-module non-public helpers in `src/internal/` (unexported). Give sibling files distinct, role-revealing names (`saving-throws.ts` vs. `saving-throw-profile.ts`, never near-homonyms).

### 2. Interfaces, Types & Data Modeling
- **Single, Clear Way to Do Each Operation**: Keep interfaces narrow and minimal. Widen a single method to `T | readonly T[]` instead of singular/plural pairs or trailing-optional variadics, and avoid redundant wrappers or combinatorial helpers.
- **Public Surface & Constructor Discipline**:
  - Export only types, classes, and helpers callers instantiate, narrow on (`instanceof`), or reference in public signatures—never widen exports for tests.
  - Public constructors must export their init/param types (no unexported types leaking into `.d.ts`) and deeply freeze and validate inputs.
  - Library-produced outputs, roll records, outcomes, and events use `private constructor(...)` + an unexported `static {}` factory (no `Symbol`/`new.target` sealing); keep externally extensible bases `protected constructor`.
  - Never re-export lower-level public types from a higher-level `index.ts`; keep one canonical import path per type and note the owning subpath in `README.md`.
- **Ergonomic, Domain-Natural Verbs & Construction**:
  - Match written domain order in parameter lists (e.g., `(count, die)` for `2d6`) with distinct types for compile-time safety.
  - Three-bucket builder verbs: `plus`/`minus` for additive numeric/dice modifiers; `with*`/`without*` pairs for immutable configuration/toggling (no `set*`/`add*` or boolean-flag params like `withShieldTraining(boolean)`); domain verbs (`roll`, `filter`, `resolve*`) for operations.
  - Use explicit prepositions and required numeric args on delta mutators (`reduceMaxBy(n)`, never default to `1`).
  - Keep optional provenance shorthands (`string | Options`) consistent across sibling methods, and accept `TimeDurationSpec | number` on duration constructors.
  - Avoid domain-noun repetition in option keys (`{ floor }`, not `{ minMax }`) and type-name stutter in lookups (`scores.value(ability)`, reserving `*Of(key)` to disambiguate from a scalar property).
  - For empty-start builder containers, use a 0-arg factory (`skills()`, `conditions()`, `loadout()`) to start empty and chain builders—no optional `init?` bag on factories—reserving `new Class(init)` (required `init`) for snapshot/JSON deserialization. Positional shorthands (`speed(30)`, `hitPoints(28)`) and derived static factories (`fromLevel`, `fromCR`) are distinct ergonomic entrypoints.
  - Silently deduplicate repeated array items when the API deduplicates across calls, and return `this`/no-op for benign zero/empty computed inputs.
- **Cohesive Methods, Properties & Single Source of Truth**: Place operations on their owning entities (preferring fluent builders), prefer properties/getters over `getX()`/`setX()`, and compute derived values via getters rather than storing derived state.
- **Make Invalid States Impossible**:
  - Pair concrete literal-typed subclasses (`kind = "leave-at" as const` vs. `"knock-out" as const`) in a discriminated union so narrowing works via `if`/`instanceof` without optional fields or `!` non-null assertions.
  - Closed SRD vocabularies: TS string `enum` (short keys → full lowercase values, e.g., `Ability.STR = "strength"`) + frozen `ALL_*` tuple, branched via exhaustive `switch` with no unreachable `default`.
  - Extensible SRD vocabularies: branded string unions (`StandardLiteral | CustomBrand`) backed by a frozen `as const` tuple/constants, space-separated lowercase names, unexported ambient `unique symbol` brands, and exported custom type aliases.
  - **Trust TypeScript (`strict` + `exactOptionalPropertyTypes`)**: Never add runtime JS-defensive guards (or `as never`/`as unknown as` tests) for TS-enforced constraints (`Array.isArray`, `assertObject`, `instanceof`/`typeof`, closed-enum `assertOneOf`, or `!== undefined` solely for `null`).
  - **Validate genuine domain constraints eagerly (`RangeError`/`TypeError`)**: numeric integrality/bounds/overflow (defaulting lower bounds to `>= 0` unless `0` is invalid), non-empty trimmed strings, non-empty collections/duplicate keys, domain phase/registration rules, and external boundary outputs (`RandomGenerator.nextInt`). Pick declared option keys explicitly rather than spreading `...options` after owned fields.
- **Encapsulation, Immutability & Serializability**:
  - Prefer immutable value objects; route multi-field builder updates through a single private `#with(patch)` helper. Encapsulate performance-motivated mutation strictly inside the module.
  - Normalize numeric fields accepting `0` via `value + 0` so `-0` never leaks across `JSON.stringify`.
  - Store frozen (deduplicated) arrays for source state (mapping in place to keep order/JSON diffs stable)—never `Set`/`Map`. Return fresh `Map` copies from computed `ReadonlyMap` getters, and `Object.freeze(...)` structured `D20Test` contexts.
  - Store serializable domain state as frozen public `readonly` enumerable properties (no `#private` fields, `WeakMap` side-tables, or closures) with an explicit serializable `kind`/discriminant on polymorphic subclasses.

### 3. Testing & TDD
- **Strict Red-Green-Refactor TDD**: Write the smallest failing test first, implement minimal code to pass, then refactor. Verify positive tests fail in Red (e.g., RNG `[17, 4]` so straight roll differs from disadvantage; assert provenance/counts on cancellation).
- **Test at Module Boundaries**: Import from each module's `./index.js`, target ~100% line and branch coverage across non-UI modules, and exercise behaviors as callers do. Include dedicated `JSON.parse(JSON.stringify(...))` (and constructor round-trip where applicable) tests for every serializable domain object and variant.
- **Clear, Focused, Self-Contained Tests**:
  - *Cohesion & granularity*: One cohesive behavior or production file per test file (never `<x>-and-<y>.test.ts`), naming files, `describe`, and `it` after behaviors, never author actions (`*-hardening.test.ts`). **Never bundle multiple behaviors in one `it(...)`**—even two-case pairings (update + unchanged no-op, defaults + explicit values, mutation + side effect) or array-packed `expect([a, b]).toEqual([...])` must be separate, plain `it(...)` tests. **Avoiding behavior bundling outranks PR size**: never pack assertions or add clever test-generator helpers (e.g., callback-tuple `it.each`) to fit under 300 LOC—split into more PRs instead. Cover every claimed partition (threshold boundaries, ≥ 2 items for `"all"`, every non-matching negative target, all SRD preset fields via `it.each`, omitted optionals, validation per category).
  - *Self-contained readability*: Keep tests plain and visually obvious on a quick scan. Avoid `if` statements or narrowing guards inside tests (construct typed fixtures directly rather than unpacking nullable values with `if (x === undefined) return;`). Fixture helpers supply only assertion-irrelevant boilerplate; pass every value an assertion reads or compares inline in `it(...)` (no hidden defaults or shared top-level fixtures), noting hidden preset stats when math depends on them. Assert properties directly in behavioral tests (reserve JSON round-trips for serialization tests), simplify production code instead of coverage-chasing calls, and prefer named-options helpers over positional tuples.
  - *Symmetry, scope & non-vacuity*: Test symmetric cases, sibling methods, cross-field preservation, and each invalid input separately. Test new helpers in the same PR, and in composite modules test delegation/reference swapping rather than duplicating lower-level invariants. Assert specific expected outcomes (not weak `not.toEqual`), make assertions non-vacuous (unfiltered fails filtered, no-ops on non-empty state, `toBeDefined()` before `Object.isFrozen`, unconditional discriminant checks before narrowing), and clearly label no-op identity and `Number.MAX_SAFE_INTEGER` tests.
- **No Auto-Generated Mocks; Minimal Boundary Fakes Only**: Never use mocking frameworks, auto-generated mocks, or spies; run real internal modules. Hand-written fakes/stubs are allowed only at external boundaries (RNG, clock, storage, network) or caller-supplied polymorphic seams (trivial inline stubs, no invented domain rules); extract shared fakes/helpers to `src/testing/` once 2+ test files need them, and keep fakes out of production UI.

### 4. Refactoring & Commit Discipline
- **Small, Focused Commits**: Target **~100 LOC**, hard limit **≤ 200 LOC** (production + test + config; excluding lockfiles, markdown, and static data tables).
- **Small, Focused PRs**: Target **~200 LOC**, hard limit **≤ 300 LOC** enforced before opening. Split independent changes upfront (~30–150 LOC each) since GitHub Stacks locks `base`, and prefer **more PRs** over bundling tests or adding test indirection. Slice multi-type modules into thin vertical PRs starting with a working end-to-end skeleton (`index.ts`, subpath export, `README.md`), keeping each PR's tests strictly scoped to that PR.
- **Separate Production & Test Edits During Refactoring**: Touch either production code or tests per refactoring commit (or keep test edits strictly semantics-preserving, e.g., symbol renames).
- **Commit Author Identity**: Match git `user.name` and `user.email` to the repository owner in `git log`.
- **Pre-Handoff Clean-Room PR Review**: Before handoff, run clean-room read-only subagent(s) on a Claude `pro`-tier model (highest available) to critique simplicity, consistency, and test/doc quality; integrate fixes into their originating PRs and rebase (never append catch-all polish PRs), and verify green CI.
- **Post-CI Clean-Room Handoff Prediction**: After review fixes and green CI on code, test, or build/CI/package PRs (skip prose/doc and `.agents/` PRs), follow `.agents/skills/pr-handoff-prediction/SKILL.md` on initial handoff (including newly split PRs), posting the comment verbatim without editing files/PR descriptions or re-running.
- **Blocking CI & PR Review Follow-Through**: Keep `typecheck`, `build`, and `test:coverage` green on `main`. Always pass `--paginate` to `gh api` for PR comments/reviews, reply directly on GitHub, rebase dependent stacked PRs (syncing docs/call sites), transfer unresolved Q&A threads on splits, and run `git rebase --onto origin/main <old-parent-tip> <branch>` after GitHub Stacks rebase-merges earlier PRs.
- **Post-Merge Retrospective & `AGENTS.md` Hygiene**: After a PR/stack merges, summarize durable lessons for approval and update `AGENTS.md`; compare handoff predictions against actual outcomes and update `.agents/skills/pr-handoff-prediction/references/reviewer-rubric.md` (including Calibration Log). Keep `AGENTS.md` under **18 KB** (hard ceiling **20 KB**), state durable principles with at most one brief example, and edit/merge/prune existing bullets rather than appending clauses.

### 5. Documentation & Code Clarity
- **Per-Module Documentation**: Every public module has user docs (purpose, public interface, usage examples) in `README.md` (omitting internal/maintainer docs) with 1:1 `README.md` ↔ `index.ts` parity.
- **Avoid Code Comments**: Keep code comment-free (except unavoidable tool/linter directives); express intent via structure and spelled-out domain terms (`expectedValue` over `ev`).
- **Plan Before Building**: Establish a plan (design, module DAG, interfaces, boundary tests) and resolve ambiguities before writing code.

## Design & Planning Process

For non-trivial designs (new modules, public interface/schema changes, cross-package refactors, or infra/security boundary changes) — **after** resolving clarifying questions:

1. **Explore deeply**: Generate **3–5 genuinely distinct alternatives** (no strawmen); keep any longer technical spec out of the user-facing brief.
2. **Clean-room critique**: Pass a neutral, read-only packet (problem, repo constraints, draft design, alternatives—no preference framing) to a clean `pro`/high-tier subagent (never nested `agy` CLI subprocesses; note if unavailable).
3. **Integrate selectively**: Incorporate improvements from the critique.
4. **Present concisely for approval**: Write the brief (plus Step 5 examples) as a reviewable artifact (`<Artifact Directory Path>/<feature>-design.md`, `UserFacing: true`, `RequestFeedback: true`) when supported—pointing to it in chat—or inline otherwise. Keep the brief **`< 500` words** (hard limit **`1000` words**):
   - Recommended design with **Pros** and **Cons** on separate lines, bulleted underneath.
   - **Key decisions** as bullets.
   - **Rejected alternatives** as bullets (1–3 sentences each: what it is and why rejected).
   - **Open questions & decisions needed** as a **numbered list** at the end.
5. **Show examples**: Include concise caller usage examples covering all use cases in the same brief (exempt from word limit).
6. **Persist the approved design record**: After approval (and any amendment), update the design artifact and, for tracked issues, post/update a canonical issue comment linked from each PR (`Part of #<issue> — approved design: <comment-url>`).

Exemptions: trivial edits and small bug fixes.
