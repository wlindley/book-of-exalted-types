# Agent Guidance for `wlindley/book-of-exalted-types`

This file records repository-wide rules that all coding agents must follow to prevent architectural drift. Read root `README.md` for product goals and decisions before planning or implementing changes.

Reference: https://github.com/powerwordcode/sdk-of-many-things may be used for examples. Local SRD 5.2.1 markdown files live under `srd/`; **always consult `srd/INDEX.md` first** for core rules summaries and exact line ranges rather than reading full `srd/` files into context.

## Core Engineering Rules

### 1. Architecture & Module Design
- **OOP, SOLID & DRY**: Structure code with high cohesion and low coupling following SOLID principles and DRY.
- **Strict One-Way Module DAG**: Organize code into distinct modules with explicit public entrypoints (`index.ts`) and a strict acyclic dependency graph. Lower-level domain modules must never depend on higher-level orchestration or UI/presentation layers.
- **Thin Presentation / Entrypoint Layer**: UI, CLI, and entrypoint layers delegate all domain logic to domain modules—never re-implement rules in the presentation layer.
- **Design for Axes of Change**: Apply polymorphism, dependency injection, strategy, or builders where they genuinely improve adaptability or clarity; prefer polymorphic interfaces over type-tag `switch`/`if-else` chains.
- **Short, Focused Functions (`< 30 LoC`)**: Decompose multi-phase logic into cohesive, well-named helpers under 30 source lines (excluding static data tables such as SRD content).
- **Avoid Nested Functions**: Prefer top-level module helpers or private class methods unless closures are strictly required or clearly simpler.
- **Pragmatic Module Granularity & Naming**: Co-locate small supporting abstractions inside their primary consuming module (`src/<module>/`, exposed via `package.json` subpath exports); extract a standalone module only when multiple unrelated modules need it. Put tiny cross-module non-public helpers under `src/internal/` (unexported from `package.json` exports and module barrels). Keep primitives flat and composable, and give sibling files distinct, role-revealing names (e.g., `saving-throws.ts` vs. `saving-throw-profile.ts`, never one-letter-apart near-homonyms).

### 2. Interfaces, Types & Data Modeling
- **Single, Clear Way to Do Each Operation**: Keep interfaces narrow and minimal. Avoid redundant wrappers (widen a single method to `T | readonly T[]` instead of singular/plural pairs or trailing-optional variadics) and combinatorial helpers.
- **Public Surface & Constructor Discipline**:
  - Export only types, classes, and helpers callers instantiate, narrow on (`instanceof`), or reference in public signatures—never widen exports just for tests.
  - Public constructors must cleanly export their init/param types (no unexported types leaking into `.d.ts`) and deeply freeze and validate inputs.
  - Library-produced outputs, roll records, outcomes, and events use compile-time `private constructor(...)` + an unexported `static {}` factory (no runtime `Symbol` or `new.target` sealing); keep externally extensible abstract bases `protected constructor` and leave deserialization to dedicated helpers.
  - Do not re-export lower-level public types from a higher-level `index.ts` merely because they appear in signatures; keep one canonical import path per type and note the owning subpath in `README.md`.
- **Ergonomic, Domain-Natural Verbs & Parameter Order**:
  - Match written domain order in parameter lists (e.g., `(count, die)` for `2d6`) with distinct types for compile-time safety.
  - Follow the three-bucket builder verb convention: `plus`/`minus` for additive numeric/dice modifiers (no `reduce` or `add`/`subtract` synonyms); `with*`/`without*` pairs for immutable builder configuration/toggling (no `set*`/`add*` or boolean-flag params like `withShieldTraining(boolean)`); domain action verbs (`roll`, `filter`, `resolve*`) for operations.
  - Use explicit prepositions and required numeric arguments on delta mutators (`reduceMaxBy(n)`, `increaseExhaustionBy(levels)`—never default to `1`).
  - Keep optional provenance shorthands consistent across sibling methods on a class (`string | Options`), and accept domain duration specs (`TimeDurationSpec | number`) on duration constructors.
  - Avoid domain-noun repetition in option keys (`{ floor }`, not `{ minMax }`) and type-name stutter in lookups (`scores.value(ability)`, reserving `*Of(key)` to disambiguate from a scalar property like `total` vs. `totalOf(type)`).
  - Primary constructors accept the canonical raw value; allow ergonomic factory initialization (e.g., `conditions(init?)`) and expose distinct static factories (`fromLevel`, `fromCR`) for derived construction.
  - Prefer silent deduplication for repeated items in array inputs when the API already deduplicates across calls, and safe no-ops/identity for benign zero/empty computed inputs.
- **Cohesive Methods, Properties & Single Source of Truth**: Place operations as methods on their owning entities (preferring fluent builders where ergonomic), prefer properties/getters over `getX()`/`setX()`, and compute derived values dynamically via getters rather than storing derived state.
- **Make Invalid States Impossible**:
  - For boolean discriminants or variant-specific fields, pair concrete literal-typed subclasses (`true as const` / `false as const`, or `kind = "leave-at" as const` vs. `"knock-out" as const`) in a discriminated union so callers and internals narrow cleanly via `if` or `instanceof` without optional fields or `!` non-null assertions.
  - For closed SRD vocabularies (no custom values), use a TS string `enum` (short keys → full lowercase values, e.g., `Ability.STR = "strength"`) paired with a frozen `ALL_*` tuple; branch with an exhaustive `switch` and no unreachable `default` (preserving 100% V8 branch coverage).
  - For extensible SRD vocabularies (custom values allowed), use branded string unions (`StandardLiteral | CustomBrand`) backed by a frozen `as const` tuple/constants, space-separated lowercase multi-word names (e.g., `"sleight of hand"`), unexported ambient `unique symbol` brands, and exported custom type aliases (avoiding `TS4058`).
  - **Trust TypeScript (`strict` + `exactOptionalPropertyTypes`)**: Never add runtime JS-defensive guards (or `as never`/`as unknown as` tests) for constraints TypeScript already enforces (`Array.isArray`, sparse-array workarounds, `assertObject`, `instanceof`/`typeof` on TS-typed params, closed-enum `assertOneOf`, or `!== undefined` solely for `null`).
  - **Validate genuine domain constraints eagerly (`RangeError`/`TypeError`)**: numeric integrality/bounds/overflow (defaulting numeric lower bounds to `>= 0` unless `0` is genuinely invalid), non-empty trimmed strings, non-empty collections/duplicate keys, domain phase/registration rules, and external boundary outputs (`RandomGenerator.nextInt`). Pick declared option keys explicitly rather than spreading `...options` after owned fields.
- **Encapsulation, Immutability & Serializability**:
  - Prefer immutable value objects by default; route multi-field builder updates through a single private `#with(patch)` helper and test cross-field preservation. Encapsulate any performance-motivated mutation strictly inside the module and expose read-only views/snapshots.
  - Normalize numeric fields accepting `0` via `value + 0` so `-0` never leaks or diverges across `JSON.stringify`.
  - Store frozen (deduplicated) arrays for source state (mapping existing items in place to keep order and JSON diffs stable)—never `Set`/`Map` (unfrozen by `Object.freeze`, dropped by `JSON.stringify`). Return fresh `Map` copies from computed `ReadonlyMap` getters, and `Object.freeze(...)` structured `D20Test` context objects created by higher-level modules.
  - Store serializable domain spec/result state as frozen public `readonly` enumerable properties (not `#private` fields or `WeakMap` side-tables), include an explicit serializable discriminant/kind on polymorphic subclasses, and avoid unrecoverable closures or opaque runtime-only state.

### 3. Testing & TDD
- **Strict Red-Green-Refactor TDD**: Write the smallest failing test first, implement minimal production code to pass, then refactor. Verify positive tests actually fail in the Red phase (e.g., RNG order `[17, 4]` so straight roll differs from disadvantage; assert provenance/counts on cancellation and precedence).
- **Test at Module Boundaries**: Import from each module's `./index.js`, target ~100% line and branch coverage across non-UI modules, and exercise behaviors end-to-end as callers do (direct constructors only for caller-instantiated types like `new Die(6)`). Include `JSON.parse(JSON.stringify(...))` (and constructor round-trip where applicable) for every serializable domain value object and its variants.
- **Clear, Focused, Self-Contained Tests**:
  - *Cohesion & granularity*: Organize test files around one cohesive behavior or production file (never `<x>-and-<y>.test.ts`), naming files, `describe`, and `it` after behaviors, never author actions (e.g., `*-hardening.test.ts`). **Never bundle multiple behaviors in one `it(...)`**—even two-case pairings (update + unchanged no-op, defaults + explicit values, mutation + side effect) or array-packed `expect([a, b]).toEqual([...])` must be separate, plain `it(...)` tests. **Avoiding behavior bundling outranks PR size**: never pack assertions or add clever test-generator abstractions (e.g., callback-tuple `it.each` helpers) to fit under 300 LOC—split into more PRs instead. Cover every claimed partition (at/above thresholds, ≥ 2 items for `"all"`, every non-matching target for negative scopes, all SRD preset fields via `it.each`, omitted optionals, and validation per category).
  - *Self-contained readability*: Keep tests plain and visually obvious on a quick scan. Fixture helpers may supply only assertion-irrelevant boilerplate; pass every value an assertion reads or compares explicitly inside `it(...)` (no hidden helper defaults or shared top-level fixtures), adding a brief note when math relies on a preset's stats. Avoid multi-step setup or tangling orthogonal rules, assert properties directly (reserve `JSON.parse(JSON.stringify(...))` for serialization tests), use realistic fixtures and untyped resolvers for context-independent errors, simplify production code instead of coverage-chasing calls, and prefer named-options helpers or inline typed objects over positional tuples.
  - *Symmetry, scope & non-vacuity*: Test symmetric cases, sibling methods, cross-field preservation, and each invalid input separately. Test newly introduced helpers in the same PR, and in composite modules test delegation/reference swapping rather than duplicating lower-level module invariants. Assert the specific expected outcome (not weak inequality like `not.toEqual`) and ensure assertions are non-vacuous (unfiltered state fails filtered checks, no-ops on non-empty state, `toBeDefined()` before `Object.isFrozen`, unconditional union-discriminant checks before narrowing). Clearly label no-op identity checks and `Number.MAX_SAFE_INTEGER` tests, picking inputs that distinguish the rule from nearby bugs.
- **No Auto-Generated Mocks**: Never use mocking frameworks, auto-generated mocks, or spies; execute real production implementations across internal modules.
- **Minimal Hand-Written Fakes Only at External Boundaries & Extension Seams**: Hand-written fakes/stubs are allowed only for external boundaries (RNG, clock, storage, network) or caller-supplied polymorphic seams (using trivial inline stubs—no invented domain rules in tests). Extract reusable fakes and setup helpers to `src/testing/` (excluded from build and coverage) once 2+ test files need them, and keep fakes out of production UI.

### 4. Refactoring & Commit Discipline
- **Small, Focused Commits**: Target **~100 LOC**, hard limit **≤ 200 LOC** (production + test + config; excluding lockfiles, markdown, and static data tables).
- **Small, Focused PRs**: Target **~200 LOC**, hard limit **≤ 300 LOC** enforced before opening. Split independent changes upfront (~30–150 LOC each) since GitHub Stacks locks `base`, and prefer **more PRs** over bundling tests or adding test indirection to stay under 300 LOC. Slice multi-type modules into thin vertical PRs starting with a working end-to-end skeleton (`index.ts`, subpath export, `README.md`), avoiding horizontal bottom-up stacks, and keep each PR's tests strictly scoped to that PR.
- **Separate Production & Test Edits During Refactoring**: Touch either production code or tests in a refactoring commit, not both (or keep test edits strictly semantics-preserving, e.g., symbol renames).
- **Commit Author Identity**: Configure git `user.name` and `user.email` to match the repository owner in `git log` (never a bot/generic default).
- **Pre-Handoff Clean-Room PR Review**: Before handoff, run clean-room read-only subagent(s) on a Claude `pro`-tier model (highest available) to critique refactoring, simplicity, consistency, and test/doc quality (including single-behavior `it(...)` discipline); integrate fixes into their originating PRs and rebase (never append catch-all polish PRs or author-action test files), and verify CI is green.
- **Post-CI Clean-Room Handoff Prediction**: After review fixes and green CI on code, test, or build/CI/package PRs (skip prose/doc and `.agents/` PRs), follow `.agents/skills/pr-handoff-prediction/SKILL.md` on initial handoff (including newly split PRs), posting the subagent's comment verbatim on each PR without editing files/PR descriptions or re-running to change the rating.
- **Blocking CI & PR Review Follow-Through**: Keep `typecheck`, `build`, and `test:coverage` green and merge-blocking on `main`. Always pass `--paginate` when querying PR comments/reviews via `gh api`, reply directly to review threads on GitHub, rebase dependent stacked PRs (syncing docs/call sites), transfer unresolved Q&A threads when splitting PRs, and run `git rebase --onto origin/main <old-parent-tip> <branch>` whenever GitHub Stacks rebase-merges earlier PRs.
- **Post-Merge Retrospective & `AGENTS.md` Hygiene**: After a PR or stack merges, summarize durable lessons for user approval and update `AGENTS.md`; for PRs with a handoff prediction comment, compare the predicted tier against the actual review outcome (no-comment approval vs. substantive comments) and update `.agents/skills/pr-handoff-prediction/references/reviewer-rubric.md` (including its Calibration Log). To prevent `AGENTS.md` bloat and auto-load truncation:
  - Keep `AGENTS.md` under **18 KB** (hard ceiling **20 KB**).
  - State durable principles rather than accumulating PR-specific anecdotes; keep at most one brief example per rule.
  - Edit, merge, or prune existing bullets instead of appending clauses to long paragraphs, and remove duplicated detail from `reviewer-rubric.md` once graduated.

### 5. Documentation & Code Clarity
- **Per-Module Documentation**: Every public module has user documentation (purpose, public interface, usage examples) in `README.md` (or `docs/`) and omits internal/maintainer docs. Keep `README.md` imports and public interface lists in 1:1 parity with `index.ts`.
- **Avoid Code Comments**: Keep code strictly comment-free (except unavoidable tool/linter directives). Express intent through structure and spelled-out domain terms (e.g., `expectedValue` over `ev`) across identifiers, test titles, and PR titles.
- **Plan Before Building**: Establish a plan (high-level design, module DAG, interfaces, boundary tests) and resolve ambiguities before writing code.

## Design & Planning Process

For non-trivial designs (new modules, public interface/schema changes, cross-package refactors, or infra/security boundary changes) — **after** resolving clarifying questions:

1. **Explore deeply**: Generate **3–5 genuinely distinct alternatives** (no strawmen). Keep any longer internal technical spec out of the user-facing brief.
2. **Clean-room critique**: Pass a neutral, read-only packet (problem, repo constraints, draft design, alternatives—no preference framing) to a clean `pro`/high-tier subagent (never nested `agy` CLI subprocesses; if unavailable, note that explicitly).
3. **Integrate selectively**: Incorporate critique findings that improve the design.
4. **Present concisely for approval**: Write the user-facing brief (plus Step 5 examples) as a persistent reviewable markdown artifact (`<Artifact Directory Path>/<feature>-design.md`, `UserFacing: true`, `RequestFeedback: true`) when supported—pointing to it in chat rather than duplicating—or inline in chat otherwise. Keep the brief **`< 500` words** (hard limit **`1000` words**):
   - Recommended design with **Pros** and **Cons** on separate lines, bulleted underneath.
   - **Key decisions** as bullets.
   - **Rejected alternatives** as bullets (1–3 sentences each: what it is and why rejected).
   - **Open questions & decisions needed** as a **numbered list** at the end.
5. **Show examples**: Include concise caller usage examples covering the full range of use cases in the same brief (exempt from the word limit).
6. **Persist the approved design record**: After approval (and on any later approved amendment), update the design artifact (when available) and, for tracked GitHub issues, post/update a canonical issue comment linked from each PR (`Part of #<issue> — approved design: <comment-url>`).

Exemptions: trivial edits and small bug fixes.
