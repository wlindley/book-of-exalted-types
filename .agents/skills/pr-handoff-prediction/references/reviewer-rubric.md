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
Never choose `Low` out of generic caution (such as "reviewer might ask for more tests" or "could prefer a different name"), and do not downgrade an otherwise clean PR solely for low-salience code micro-nits that historically do not draw comments (e.g., a local helper vs. an inlined check, co-locating a single-module helper inside its consuming module, co-extracting a tiny ~10-line shared helper alongside its first new consumer, small internal refactors with clean tests like `#178` despite a minor unused internal type export or sync-bodied `async` observer callback, a slight LOC overrun (~320 LOC) on an otherwise clean, focused interceptor PR like `#191`, benign sibling-class constructor symmetry such as defaulting `groups = []` on `RollResult` to match `DicePool`, grouping closely related property/behavior checks on a simple newly-exported utility class or a tight, clearly readable two-case pairing on newly-added checks like `#132`/`#134`—as opposed to packing 3+ distinct behaviors into one test—or an extra `Object.isFrozen` check in a JSON test, omitting validation duplicates already tested in a sibling PR, checking representative tuple indices and length rather than listing every element in `toEqualTypeOf`, or harmless `+ 0` normalization). Keep the `High` bar strict: if you can name a concrete hunk likely to prompt a clarifying or design question, rate **`Low`**; if you cannot, rate **`High`**.

## Empirical Comment Triggers (Weighted Lens Beyond `AGENTS.md`)

1. **Test granularity, file cohesion & cold-read legibility (highest weight — >50% of historical threads):** The reviewer inspects test files line by line. Mixing unrelated features into one `<x>-and-<y>.test.ts` file (`#133`, `#135`, `#167`), packing 3+ distinct behaviors into a single test (`#138`, `#177`), array-packing unrelated assertions into `expect([a, b, c]).toEqual([...])` (`#177`, `#179`, `#180`), over-claiming `"all"` or negative-scope coverage while checking only 1 item (`#135`, `#177`, `#180`), or duplicating lower-level module invariant tests (`#171`) reliably draw comments, as do tests whose math, intent, or difference from adjacent tests is not immediately obvious on a cold read (enforce `AGENTS.md §3` and `§5` strictly here).
2. **Cold-read `"wait, why?"` terminology, filename ambiguity, sibling-API inconsistency & plan-surprise friction:** Adjacent terms that sound like two distinct concepts (e.g., "roll slot" vs. "test slot"), near-homonym sibling filenames whose ownership is unclear (`saving-throw.ts` vs. `saving-throws.ts` in `#133`), sibling-method parameter-style inconsistency on the same class (`withCondition(cond, { source })` vs. `withImmunity(cond, source)` in `#166`, or boolean-flag `withX(boolean)` instead of `withX()`/`withoutX()` in `#200`), arbitrary `>= 1` vs. `>= 0` numeric lower bounds (`#186`, `#187`), **any** runtime JS-defensive check or `as never`/`as unknown as` test for constraints TypeScript already enforces (`AGENTS.md §2` — `"Why do we need this? Shouldn't the type system protect us?"`; both `High` misses `#96` and `#110` hit this exact trigger), or a test/hunk that *appears* to contradict an earlier design agreement or domain rule on a quick read (`#175` origin-less `Frightened`), reliably draw clarifying threads.
3. **Cross-module parity, untested extractions & stack hygiene:** Introducing a new testing pattern in one module, duplicating setup helpers across files (`AGENTS.md §3`), extracting a newly public/internal helper or method in a refactoring PR without direct unit tests in the same PR (`#149`), or spilling tests/fixes into a later or catch-all polish PR (`AGENTS.md §4`, `#159`) reliably draws `"Have we done this elsewhere?"`, `"Extract a shared helper"`, `"New code should have tests in the same PR"`, or `"Why is this test in this PR?"` threads.

## Major Decisions vs. Noise

- **Include in `Major decisions`:** Public API names, parameter order, error vs. clamping vs. no-op semantics, precedence/cancellation/tie-breaking rules, serialization shapes, module boundary/re-export choices, and non-obvious trade-offs not settled verbatim in chat.
- **Omit (noise):** Routine helper decomposition, formatting, and standard `AGENTS.md` defaults unless an atypical choice was made.

## Calibration Log

Updated during `Post-Merge Retrospective` (`AGENTS.md` §4). Keep cumulative totals in `Aggregate Accuracy` (never decrement when evicting older rows; historical pre-collapse `Medium` predictions are folded into `Low` in `Aggregate Accuracy` and scored under the binary rubric in `Recent PRs` while retaining their original labels) and keep at most the last 15 rows in `Recent PRs`. When a recurring miss graduates into a durable rule in `AGENTS.md`, prune the duplicated detail from this rubric.

### Aggregate Accuracy

| Predicted Tier | Total PRs | No-Comment Approvals | Substantive Comments |
| --- | ---: | ---: | ---: |
| `High` | 52 | 45 | 7 |
| `Low` (incl. pre-collapse `Medium`) | 43 | 11 | 32 |

### Recent PRs (Max 15)

| PR | Predicted | Actual Outcome | Calibration | Key Takeaway |
| --- | --- | --- | --- | --- |
| #179 | `Low` | Substantive comments | Hit | Array-packed `expect([...]).toEqual([...])` assertions throughout `condition-resolver.test.ts` drew comments. |
| #180 | `Low` | Substantive comments | Hit | Array-packed `expect([...]).toEqual([...])` assertions and `"all"` checking only 1 effect drew comments. |
| #186 | `Low` | Substantive comments | Hit | Oversized PR (split into #186/#193/#194), `>= 1` vs `>= 0` bounds, omitted-field & `maxDexBonus` coverage, and preset AC comments. |
| #187 | `High` | Substantive comments (closed → #195) | Miss | `formula.base >= 1` vs `>= 0`, monster default unarmored AC, and Defense/Half Cover bonus questions drew threads. |
| #188 | `Low` | Substantive comments (closed → #196–#198) | Hit | Oversized PR requested to split; split PR #197 also led to converting `WeaponProperty` to a branded string union. |
| #189 | `High` | No-comment (`LGTM`, rebased → #199) | Hit | Clean, focused `Tool` & `toolAbilityOf` slice merged without comments. |
| #190 | `Low` | Substantive comments (closed → #200–#201) | Hit | Oversized PR requested to split; #200 also drew `withoutShieldTraining()`, explicit helper params, and stored-array assertions. |
| #191 | `Low` | No-comment (`LGTM`, rebased → #202) | Over-cautious | Clean `equipmentD20Interceptor` merged without comments despite ~328 non-doc LOC. |
| #208 | `High` | No-comment (`/approve`) | Hit | Clean internal helper/interceptor consolidation split into production + test commits merged without comments. |
| #209 | `High` | No-comment (`/approve`) | Hit | Focused eager-validation, `-0` normalization, and overflow bug fixes with single-behavior tests merged without comments. |
| #210 | `Low` | No-comment (`/approve`) | Over-cautious | `JSON.parse` boundary tests on typed command factories did not draw comments; derived getters and `outcome` rename merged cleanly. |
| #211 | `Low` | Substantive comments | Hit | Non-null assertion on optional `ZeroHpDecision.hitPoints` and unnecessary `JSON.parse(JSON.stringify(...))` in a behavioral test drew comments. |
| #212 | `High` | No-comment (`/approve`) | Hit | `withoutProficiency`, array `Skills.withAdvantage`/`withDisadvantage`, and silent deduplication merged without comments. |
| #213 | `High` | No-comment (`/approve`) | Hit | Minimal `Armor.SRD_ALL` preset list and README heading alignment merged without comments. |
| #214 | `Low` | Substantive comments | Hit | Renaming `condition.ts` and `saving-throw.ts` while omitting parallel `skill.ts` drew a cross-module consistency comment. |
