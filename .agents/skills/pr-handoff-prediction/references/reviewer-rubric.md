# Reviewer Calibration Rubric (`wlindley/book-of-exalted-types`)

Empirical rubric distilled from PRs #2–#63 (43 merged PRs: 32 zero-comment approvals, 11 with review threads) to calibrate predictions of whether `wlindley` will approve a PR with no substantive review comments.

This rubric complements `AGENTS.md` without duplicating its rules. Always evaluate against `AGENTS.md` (`1. Architecture & Module Design`, `2. Interfaces, Types & Data Modeling`, `3. Testing & TDD`, `4. Refactoring & Commit Discipline`, `5. Documentation & Code Clarity`) and apply the empirical weighting and cold-read lens below.

## Outcome & Calibration Definitions

- **No-comment approval:** PR merges with zero inline review threads and no review questions or change requests (a plain `"LGTM"` comment or pure typo nit counts as a no-comment approval).
- **Substantive comment:** Any inline review thread, `"wait, why?"` question, request to split/clarify/add tests, naming/API critique, or cross-module consistency question—even if resolved by explanation without code edits.
- **Calibration scoring per predicted tier:**
  - `High`: **Hit** = no-comment approval; **Miss** = substantive comment(s).
  - `Low`: **Hit** = substantive comment(s); **Over-cautious** = no-comment approval.

## Anchored Prediction Tiers & Anti-Hedging Rules

### `High`
Use when **all** of the following hold:
- Matches `AGENTS.md` (`§1`–`§5`) and, when applicable, established sibling-module patterns (`dice`, `damage`, `d20-test`, `abilities`, `skills`).
- Every new/modified test is single-purpose, symmetric across sibling paths, and immediately legible on a cold read.
- Zero unexplained divergences from verbatim approved chat examples/decisions (`No approved chat examples or decisions supplied in packet.` satisfies this criterion when the change itself needs no unsettled API choices).
- No specific diff hunk is likely to trigger a `"wait, why?"` question.

### `Low`
Use when **any** of the following hold:
- Unexplained divergence from verbatim approved chat examples or decisions.
- Violation of `AGENTS.md` (`§1`–`§5`)—especially `§3` test-granularity/self-containment/symmetry/non-vacuity rules, `§2` public API/ergonomics/serializability rules, `§4` PR size/slicing/test-scoping rules, or `§5` `README.md`/`index.ts` parity and clear naming.
- One or more concrete diff hunks with genuine cold-read friction or an unsettled domain, API, or cross-module trade-off.

In `**Rationale:**`, distinguish whether `Low` reflects a single isolated hunk to double-check or broader test-clarity/design friction.

### Anti-Hedging Rule
Never choose `Low` out of generic caution (such as "reviewer might ask for more tests" or "could prefer a different name"), and do not downgrade an otherwise clean PR solely for low-salience code micro-nits that historically do not draw comments (e.g., a local helper vs. an inlined check, co-locating a single-module helper inside its consuming module, co-extracting a tiny ~10-line shared helper alongside its first new consumer, small internal refactors with clean tests like `#178` despite a minor unused internal type export or sync-bodied `async` observer callback, a slight LOC overrun (~320 LOC) on an otherwise clean, focused interceptor PR like `#191`, benign sibling-class constructor symmetry such as defaulting `groups = []` on `RollResult` to match `DicePool`, an extra `Object.isFrozen` check in a JSON test, omitting validation duplicates already tested in a sibling PR, checking representative tuple indices and length rather than listing every element in `toEqualTypeOf`, or harmless `+ 0` normalization). Keep the `High` bar strict: if you can name a concrete hunk likely to prompt a clarifying or design question, rate **`Low`**; if you cannot, rate **`High`**.

## Empirical Comment Triggers (Weighted Lens Beyond `AGENTS.md`)

1. **Test granularity, file cohesion & cold-read legibility (highest weight — >50% of historical threads):** The reviewer inspects test files line by line. **Any** multi-behavior bundling in a single `it(...)`—even two behaviors such as update + unchanged no-op, defaults + explicit values, or mutation + clearing a companion flag (`#220`, `#223`, `#224`, `#225`, `#226`, `#230`)—is a `Low` trigger, as are `if` statements / narrowing guards inside tests (`#245`), clever test-generator helpers (`#224`), fixture-hidden assertion values (`#224`, `#229`, `#230`), weak inequality assertions (`not.toEqual` in `#230`), array-packed `expect([a, b]).toEqual([...])` (`#177`–`#180`), `<x>-and-<y>.test.ts` files (`#133`, `#135`, `#167`), over-claimed `"all"`/negative-scope coverage (`#135`, `#177`, `#180`), duplicating lower-level module tests in composite modules (`#171`, `#222`, `#224`), or tests whose math or intent is not immediately obvious on a quick read (`AGENTS.md §3`, `§5`).
2. **Cold-read `"wait, why?"` terminology, filename ambiguity, sibling-API inconsistency & plan-surprise friction:** Adjacent terms that sound like two distinct concepts (e.g., "roll slot" vs. "test slot"), near-homonym sibling filenames whose ownership is unclear (`saving-throw.ts` vs. `saving-throws.ts` in `#133`), sibling-method parameter-style inconsistency on the same class (`withCondition(cond, { source })` vs. `withImmunity(cond, source)` in `#166`, or boolean-flag `withX(boolean)` instead of `withX()`/`withoutX()` in `#200`), arbitrary `>= 1` vs. `>= 0` numeric lower bounds (`#186`, `#187`), **any** runtime JS-defensive check or `as never`/`as unknown as` test for constraints TypeScript already enforces (`AGENTS.md §2` — `"Why do we need this? Shouldn't the type system protect us?"`; both `High` misses `#96` and `#110` hit this exact trigger), or a test/hunk that *appears* to contradict an earlier design agreement or domain rule on a quick read (`#175` origin-less `Frightened`, `#240` `"rejects blank originId in withoutCondition"` reading as if `originId` were required), reliably draw clarifying threads.
3. **Cross-module parity, untested extractions & stack hygiene:** Introducing a new testing pattern in one module, duplicating setup helpers across files (`AGENTS.md §3`), extracting a newly public/internal helper or method in a refactoring PR without direct unit tests in the same PR (`#149`), or spilling tests/fixes into a later or catch-all polish PR (`AGENTS.md §4`, `#159`) reliably draws `"Have we done this elsewhere?"`, `"Extract a shared helper"`, `"New code should have tests in the same PR"`, or `"Why is this test in this PR?"` threads.

## Major Decisions vs. Noise

- **Include in `Major decisions`:** Public API names, parameter order, error vs. clamping vs. no-op semantics, precedence/cancellation/tie-breaking rules, serialization shapes, module boundary/re-export choices, and non-obvious trade-offs not settled verbatim in chat.
- **Omit (noise):** Routine helper decomposition, formatting, and standard `AGENTS.md` defaults unless an atypical choice was made.

## Calibration Log

Updated during `Post-Merge Retrospective` (`AGENTS.md` §4). Keep cumulative totals in `Aggregate Accuracy` (never decrement when evicting older rows; historical pre-collapse `Medium` predictions are folded into `Low` in `Aggregate Accuracy` and scored under the binary rubric in `Recent PRs` while retaining their original labels) and keep at most the last 15 rows in `Recent PRs`. When a recurring miss graduates into a durable rule in `AGENTS.md`, prune the duplicated detail from this rubric.

### Aggregate Accuracy

| Predicted Tier | Total PRs | No-Comment Approvals | Substantive Comments |
| --- | ---: | ---: | ---: |
| `High` | 68 | 57 | 11 |
| `Low` (incl. pre-collapse `Medium`) | 51 | 13 | 38 |

### Recent PRs (Max 15)

| PR | Predicted | Actual Outcome | Calibration | Key Takeaway |
| --- | --- | --- | --- | --- |
| #227 | `High` | No-comment (`/approve`) | Hit | Clean SRD object tables with full `it.each` coverage merged without comments. |
| #228 | `High` | No-comment (`/approve`) | Hit | Minimal `ShapeShiftRule` value object and Polymorph presets merged without comments. |
| #229 | `Low` | Substantive comments | Hit | Fixture helpers (`makeDruid`/`makeWolf`) hid assertion-relevant values across the file. |
| #230 | `Low` | Substantive comments | Hit | Helper-hidden values, 2-in-1 tests, enum vs string-union question, and weak `not.toEqual` assertion drew threads. |
| #231 | `Low` | No-comment (`/approve`) | Over-cautious | Clean `SHAPECHANGE` preset merged without comments despite single-source reshift caveat. |
| #236 | `High` | No-comment (`/approve`) | Hit | Clean `src/internal/` consolidation split into prod + unit-test commits merged without comments. |
| #237 | `High` | No-comment (`/approve`) | Hit | Focused `d20-test` validation, shorthand, and test-hygiene fixes merged without comments. |
| #238 | `High` | No-comment (`/approve`) | Hit | Required constructor `init` and shared `abilityScores` helper migration merged without comments. |
| #239 | `High` | No-comment (`/approve`) | Hit | Clean `defenses` validation, 0-arg `damageDefenses()`, and removing `ZeroHpDecisionBase` leak merged without comments. |
| #240 | `Low` | Substantive comments | Hit | `"rejects blank originId in withoutCondition"` read ambiguously as requiring `originId`; resolved via explanation. |
| #241 | `Low` | No-comment (`/approve`) | Over-cautious | `ArmorClassResult` class, `BigInt` overflow guard, and `if (category === HEAVY)` merged without comments. |
| #242 | `High` | No-comment (`/approve`) | Hit | Surgical `Shield.SRD_ALL`, 0-arg `equipmentProficiencies()`, and `hasWeaponProficiency` rename merged without comments. |
| #243 | `High` | No-comment (`/approve`) | Hit | Clean `speed(walk?)` shorthand, 0-arg `senses()`, and root `README.md` update merged without comments. |
| #244 | `High` | No-comment (`/approve`) | Hit | Mechanical 0-arg `loadout()` migration and fluent `stat-block.ts` builder merged without comments. |
| #245 | `Low` | Substantive comments | Hit | `if (active === undefined) return;` narrowing guards inside `shape-shift-replace.test.ts` drew a fix request. |
