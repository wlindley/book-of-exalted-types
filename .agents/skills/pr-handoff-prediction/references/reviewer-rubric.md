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
Never choose `Low` out of generic caution (such as "reviewer might ask for more tests" or "could prefer a different name"), and do not downgrade an otherwise clean PR solely for low-salience code micro-nits that historically do not draw comments (e.g., a local helper vs. an inlined check, co-locating a single-module helper inside its consuming module, benign sibling-class constructor symmetry such as defaulting `groups = []` on `RollResult` to match `DicePool`, an extra `Object.isFrozen` check in a JSON test, omitting validation duplicates already tested in a sibling PR, harmless `+ 0` normalization, or minor `RangeError`/`TypeError` choice on runtime-cast invalid inputs that already fail fast). Keep the `High` bar strict: if you can name a concrete hunk likely to prompt a clarifying or design question, rate **`Low`**; if you cannot, rate **`High`**.

## Empirical Comment Triggers (Weighted Lens Beyond `AGENTS.md`)

1. **Test granularity & cold-read legibility (highest weight — >50% of historical threads):** The reviewer inspects test files line by line. Even otherwise rule-compliant tests draw `"Explain this test"` or `"What's the bonus here?"` threads whenever a quick cold read cannot immediately verify the math, intent, or why two adjacent tests differ (enforce `AGENTS.md §3` and `§5` strictly here).
2. **Cold-read `"wait, why?"` terminology & plan-surprise friction:** Adjacent terms that sound like two distinct concepts (e.g., "roll slot" vs. "test slot"), or a test/hunk that *appears* to contradict an earlier design agreement on a quick read (even when consistent on closer inspection), reliably draw clarifying threads.
3. **Cross-module parity & stack hygiene:** Introducing a new testing pattern in one module, duplicating setup helpers across files (`AGENTS.md §3`), or spilling tests between stacked PRs (`AGENTS.md §4`) reliably draws `"Have we done this elsewhere?"`, `"Extract a shared helper"`, or `"Why is this test in this PR?"` threads.

## Major Decisions vs. Noise

- **Include in `Major decisions`:** Public API names, parameter order, error vs. clamping vs. no-op semantics, precedence/cancellation/tie-breaking rules, serialization shapes, module boundary/re-export choices, and non-obvious trade-offs not settled verbatim in chat.
- **Omit (noise):** Routine helper decomposition, formatting, and standard `AGENTS.md` defaults unless an atypical choice was made.

## Calibration Log

Updated during `Post-Merge Retrospective` (`AGENTS.md` §4). Keep cumulative totals in `Aggregate Accuracy` (never decrement when evicting older rows; historical pre-collapse `Medium` predictions are folded into `Low` in `Aggregate Accuracy` and scored under the binary rubric in `Recent PRs` while retaining their original labels) and keep at most the last 15 rows in `Recent PRs`. When a recurring miss graduates into a durable rule in `AGENTS.md`, prune the duplicated detail from this rubric.

### Aggregate Accuracy

| Predicted Tier | Total PRs | No-Comment Approvals | Substantive Comments |
| --- | ---: | ---: | ---: |
| `High` | 9 | 9 | 0 |
| `Low` (incl. pre-collapse `Medium`) | 9 | 3 | 6 |

### Recent PRs (Max 15)

| PR | Predicted | Actual Outcome | Calibration | Key Takeaway |
| --- | --- | --- | --- | --- |
| #73 | `High` | No-comment | Hit | Focused `!== undefined` parity fix with mirrored `TypeError` tests merged cleanly with no comments. |
| #74 | `High` | No-comment | Hit | Focused test-hygiene cleanup (non-default override, sibling `TypeError` symmetry, guarded `isFrozen` split) merged cleanly. |
| #76 | `High` | No-comment (`LGTM`) | Hit | Focused default-parameter PR mirroring `withDefaultHalfProficiency` merged cleanly. |
| #77 | `Medium` | 3 substantive threads | Hit | All 3 threads were test cold-read clarity (`fromCR` hiding math, unclear adjacent test, overflow title), not cited `-0`/`assertPlainObject` nits. |
| #78 | `Medium` | 1 substantive thread | Hit | Drew test-helper readability thread on sequential nested objects (`load({ ... }, { ... })`), not predicted error-type nuance. |
| #79 | `Medium` | 6 substantive threads | Hit | Hidden helper default `pb`, `EV` abbreviation, unclear test math/titles, and duplicated test helpers drove broad feedback. |
| #80 | `High` | No-comment (`LGTM`) | Hit | Tight single-method PR with symmetric tests and non-default override check merged cleanly. |
| #81 | `Medium` | 2 substantive threads | Hit | Exact hunk hit: flagged 5 unrelated PR #79 expected-value tests bundled into PR #81; both threads targeted those tests. |
| #83 | `High` | No-comment (`LGTM`) | Hit | Mechanical 84-call-site migration to shared `abilityCheckProfile` with explicit `pb` merged cleanly. |
| #85 | `High` | No-comment | Hit | Tight single-method array widening (`Skill \| readonly Skill[]`) with README parity and single-purpose tests merged cleanly. |
| #87 | `High` | No-comment (`LGTM`) | Hit | Tight 43-line `normalizeName` fix with symmetric tests and README parity merged cleanly. |
| #88 | `High` | No-comment (`LGTM`) | Hit | Pure prod refactor extracting `assertObject` (0 test edits) merged cleanly. |
| #89 | `High` | No-comment (`LGTM`) | Hit | Minimal 3-line pure prod refactor reusing `assertOneOf` merged cleanly. |
| #90 | `Low` | 1 clarifying thread | Hit | Clarifying question on `dice-pool.ts:82` was caused by mobile diff formatting; predicted `assertSign` module placement did not draw a comment. |
| #91 | `Low` | No-comment (`LGTM`) | Over-cautious | Benign sibling-class symmetry (`groups = []` matching `DicePool`) and sparse `rolls` `RangeError` vs. `TypeError` did not draw comments. |
