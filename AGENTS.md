# Agent Guidance for `wlindley/book-of-exalted-types`

This file records repository-wide rules that all automated and interactive coding agents must follow to prevent architectural drift. Read root README.md for product-level goals and product decisions before planning or implementing changes.

Reference: https://github.com/powerwordcode/sdk-of-many-things may be used as a source of examples to draw from. Local SRD 5.2.1 markdown files live under `srd/`; **always consult `srd/INDEX.md` first** for core rules summaries and exact line ranges/search patterns rather than reading full `srd/` files into context.

## Core Engineering Rules

### 1. Architecture & Module Design
- **OOP, SOLID & DRY**: Structure code with high cohesion and low coupling following SOLID principles (Single Responsibility, Open/Closed, Liskov Substitution, Interface Segregation, Dependency Inversion) and DRY.
- **Strict One-Way Module DAG**: Organize code into distinct modules with explicit public entrypoints and a strict acyclic dependency graph (DAG). Lower-level domain modules must never depend on higher-level orchestration or UI/presentation layers.
- **Thin Presentation / Entrypoint Layer**: UI, CLI, and application entrypoint layers must delegate all business/domain logic to domain modules—never re-implement domain rules in the presentation layer.
- **Design for Axes of Change**: Identify likely axes of future change and apply design patterns (polymorphism, dependency injection, strategy, builders, etc.) where they genuinely improve reuse, adaptability, or clarity. Prefer polymorphic interfaces over type-tag `switch`/`if-else` chains.
- **Short, Focused Functions (`< 30 LoC`)**: Keep functions and methods concise (`< 30` source lines of code) by decomposing multi-phase logic into cohesive, well-named helpers (excluding static data tables and declarative data definitions such as SRD content).
- **Avoid Nested Functions**: Avoid defining functions inside other functions unless closures are strictly required or genuinely simplify/improve clarity; prefer top-level module helpers or private class methods.
- **Pragmatic Module Granularity & Composition**: Co-locate small supporting abstractions inside their primary consuming module (`src/<module>/`, exposed via `package.json` subpath exports) rather than creating tiny top-level modules prematurely; extract a standalone module only when multiple unrelated modules need it independently. Keep lower-level primitives flat and composable rather than adding speculative nesting.

### 2. Interfaces, Types & Data Modeling
- **Single, Clear Way to Do Each Operation**: Keep interfaces narrow, simple, and minimal. Avoid redundant convenience wrappers (e.g., a single-item helper when a general method handles `1`) and avoid fusing unrelated operations into combinatorial helpers.
- **Ergonomic, Domain-Natural Verbs & Parameter Order**: Match natural/written domain order in parameter lists (e.g., `(count, die)` for `2d6`) while using distinct types to preserve compile-time safety. Prefer concise, non-synonymous verbs across an interface (avoiding near-synonym pairs like `add`/`subtract` alongside `plus`/`minus` that create autocomplete confusion), allow ergonomic factory initialization when it reduces ceremony, and prefer safe no-ops/identity behavior over throwing for benign zero/empty computed inputs when appropriate to the domain.
- **Cohesive Methods & Fluent/Builder APIs**: Place operations as member methods on their owning domain entities rather than sprawling free functions, and prefer fluent/builder interfaces where they simplify call sites.
- **Properties Over `get*()`/`set*()`**: Where the language supports properties or getters, prefer them over `getX()`/`setX()` methods.
- **Single Source of Truth (No Stored Derived State)**: Compute derived values (totals, counts, margins, aggregates) dynamically via getters/properties from the underlying source data rather than storing them separately where they can drift out of sync.
- **Make Invalid States Impossible**: Use the language's type system (enums, algebraic/union types, value objects, non-optional fields with explicit defaults, integer/domain types where available) to prevent invalid states. For SRD vocabularies that also allow custom values (such as `DamageType` or `DamageTag`), prefer branded string unions (`StandardLiteral | CustomBrand`) backed by a frozen `as const` standard tuple as single source of truth, unexported ambient `unique symbol` brands, and exported custom type aliases (preventing `TS4058` declaration-emit errors when callers narrow out standard literals). When a constraint cannot be expressed cleanly in the type system, validate it pragmatically at critical entry boundaries with dedicated tests.
- **Encapsulation & Immutability**: Prefer immutable value objects and domain entities by default. When mutability is warranted for performance (e.g., tight simulation loops), encapsulate mutation strictly inside the module and expose read-only views or snapshots across boundaries. Remember that `Object.freeze()` does not freeze `Set`/`Map` at runtime and `JSON.stringify()` drops their entries—store frozen (deduplicated) arrays for source state and return fresh `Map` copies (never cached instances) from computed `ReadonlyMap` getters.
- **Design for Serializability**: Assume virtually all domain entities, value objects, and game state will need to be serialized and deserialized to support saving and loading game state. Avoid modeling choices that make state inherently non-serializable (such as embedding unrecoverable closures or opaque runtime-only state in domain data), while leaving the specific serialization mechanism open for now.

### 3. Testing & TDD
- **Strict Red-Green-Refactor TDD**: Write the smallest/simplest failing test first, implement the minimal production code to make it pass, then refactor while keeping tests green.
- **Test at Module Boundaries**: Write automated tests against each module's public boundary, targeting ~100% line and branch coverage across all non-UI/non-entrypoint modules (covering every public type, method, property, and error condition). Exercise result types through the module's primary caller-facing API (e.g., fluent builders/factories like `damage(...).roll(rng)`) rather than directly invoking result constructors in tests.
- **Clear, Focused, Self-Contained Tests**: Each test should verify a single behavior (do not bundle unrelated features, distinct no-ops, or type/frozen checks with behavioral tests), be self-contained, cover symmetric cases (e.g., both sides of an interaction), test each invalid input separately, and avoid duplicating validation tests already covered by lower-level types. Ensure assertions are non-vacuous (would actually fail if the behavior under test were omitted or broken, e.g., unfiltered state must not already satisfy filtered assertions) and choose test inputs that distinguish the intended rule from nearby bugs (e.g., multiple entries when verifying per-group clamping or filtering).
- **No Auto-Generated Mocks**: Never use mocking frameworks, auto-generated mocks, or spies. Tests must execute real production implementations across internal modules.
- **Minimal Hand-Written Fakes Only at External Boundaries**: Simple, hand-written fakes or stubs are permitted **only** to isolate external boundaries outside the codebase (e.g., RNG, system clock, local/persistent storage, filesystem, network/API calls). Keep test-only fakes out of production UI controls.

### 4. Refactoring & Commit Discipline
- **Small, Focused Commits**: Target **~100 lines of code** per commit with a **hard limit of ≤ 200 LOC** (counting added/modified production code, test code, and config files; excluding lockfiles, markdown documentation, and static data tables/files such as SRD content or JSON data).
- **Small, Focused PRs**: Keep PRs small, too. Each PR should be focused on a single change. Usually it will have 1-3 commits and target < 300 LOC. Both individual PRs and stacks of PRs should be structured to optimize for ease of human review; avoid splitting a result-only PR ahead of its builder when doing so would force direct result-constructor tests.
- **Separate Production & Test Edits During Refactoring**: When refactoring, modify either production code or tests in a given commit, not both. Ideally, domain refactorings require no test changes; if a commit must touch both, keep test edits minimal and strictly semantics-preserving (such as symbol renames).
- **Commit Author Identity**: Before committing, ensure git `user.name` and `user.email` are configured to match the repository owner's identity from `git log` rather than a generic or bot default (such as `noreply@github.com`).
- **Blocking CI & PR Review Follow-Through**: Keep CI checks (`typecheck`, `build`, `test:coverage`) green and merge-blocking on `main`. When addressing inline PR review comments, update the PR, reply directly to review questions on GitHub, and verify CI passes.
- **Post-Merge Retrospective**: Automatically after a PR or stack of PRs is merged, review the conversation and PR feedback for durable lessons about coding, interface design, or workflow, summarize proposed updates in bullet points for the user, and update `AGENTS.md` once approved.

### 5. Documentation & Code Clarity
- **Per-Module Documentation**: Every public-facing module should include **User documentation** (purpose, public interface, usage examples) in the module's `README.md` (or `docs/`), and omit **Developer / Maintainer documentation** (internal design, invariants, architecture). Always update the relevant User documentation whenever adding, modifying, or removing a public interface.
- **Avoid Code Comments**: Keep code strictly comment-free (except unavoidable tool or linter directives). Communicate design and intent through code structure (classes, functions, variables, etc.), and place user-facing documentation in module `README.md` (or `docs/`) files.
- **Plan Before Building**: For non-trivial projects or features, establish a plan (high-level design, module DAG, module interfaces, and boundary test cases) and resolve ambiguities before writing code.

## Design & Planning Process

For non-trivial designs (new modules, public interface/schema changes, cross-package refactors, or infra/security boundary changes) — **after** resolving any clarifying questions:

1. **Explore deeply**: Think through all details and generate **at least 3 genuinely distinct alternatives** (aiming for 3–5, no strawmen). You may draft a longer internal technical spec (module DAG, interfaces, boundary test cases) for implementation, but do not present that longer spec for user review.
2. **Clean-room critique**: Pass a neutral, read-only packet (problem, repo constraints, draft design, and alternatives — without preference framing) to a **clean subagent** using the runtime's `pro`/high-tier model to critique and recommend improvements. Never spawn nested `agy` CLI subprocesses; if no native subagent tool is available, state explicitly in the brief that clean-room critique was unavailable.
3. **Integrate selectively**: Evaluate the critique and incorporate what improves the design.
4. **Present concisely for approval**: Keep the user-facing design brief **`< 500` words** (for particularly complex designs it may exceed 500 words, but keep it as concise as possible with a **hard upper limit of `1000` words**):
   - Recommended design with **pros and cons**.
   - **Key decisions** as bullet points.
   - **Rejected alternatives** as bullet points (1–3 sentences each: what it is and why it was rejected).
   - **Open questions & decisions needed** combined at the end as a **numbered list** so the user can reply by number.
5. **Show examples**: When designing a new public-facing interface, include examples of how that interface will be used by callers. Make sure the examples cover the full range of use cases. These examples should also be kept concise, but are exempt from the word limit.

Exemptions: trivial edits and small bug fixes.
