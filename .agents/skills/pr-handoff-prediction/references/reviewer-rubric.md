# Reviewer Calibration Rubric (`wlindley/book-of-exalted-types`)

Empirical rubric distilled from PRs #2–#63 (43 merged PRs: 32 zero-comment approvals, 11 with review threads) to calibrate predictions of whether `wlindley` will approve a PR with no substantive review comments.

This rubric complements `AGENTS.md` without duplicating its rules. Always evaluate against `AGENTS.md` (`1. Architecture & Module Design`, `2. Interfaces, Types & Data Modeling`, `3. Testing & TDD`, `4. Refactoring & Commit Discipline`, `5. Documentation & Code Clarity`) and apply the empirical weighting and cold-read lens below.

## Outcome & Calibration Definitions

- **No-comment approval:** PR merges with zero inline review threads and no review questions or change requests (a plain `"LGTM"` comment or pure typo nit counts as a no-comment approval).
- **Substantive comment:** Any inline review thread, `"wait, why?"` question, request to split/clarify/add tests, naming/API critique, or cross-module consistency question—even if resolved by explanation without code edits.
- **Calibration scoring per predicted tier:**
  - `High`: **Hit** = no-comment approval; **Miss** = substantive comment(s).
  - `Medium`: **Hit** = 1–2 targeted clarifying/minor review comments; **Over-cautious** = no-comment approval; **Under-predicted** = broad rework or 3+ substantive threads.
  - `Low`: **Hit** = substantive comment(s); **Miss** = no-comment approval.

## Anchored Prediction Tiers & Anti-Hedging Rules

### `High`
Use when **all** of the following hold:
- Matches `AGENTS.md` (`§1`–`§5`) and, when applicable, established sibling-module patterns (`dice`, `damage`, `d20-test`, `abilities`, `skills`).
- Every new/modified test is single-purpose, symmetric across sibling paths, and immediately legible on a cold read.
- Zero unexplained divergences from verbatim approved chat examples/decisions (`No approved chat examples or decisions supplied in packet.` satisfies this criterion when the change itself needs no unsettled API choices).
- No specific diff hunk is likely to trigger a `"wait, why?"` question.

### `Medium`
Use when the PR complies with `AGENTS.md` and approved chat agreements, **and** you can cite **1–2 isolated hunks** where a cold reader might pause for a brief clarifying question or weigh an unsettled domain/API/cross-module trade-off (e.g., an SRD-unspecified rule interaction or a subtle edge-case setup that genuinely takes effort to decode).

- **Anti-hedging rule:** Never choose `Medium` out of generic caution (such as "reviewer might ask for more tests" or "could prefer a different name"), and do not downgrade an otherwise clean, single-behavior PR solely for low-salience micro-nits (e.g., an extra `Object.isFrozen` check in a JSON test, omitting validation duplicates already tested in a sibling PR, or a harmless `+ 0` normalization). If you cannot name a specific hunk with genuine cold-read friction or an unsettled domain/API choice, rate **`High`**.

### `Low`
Triggered by **any single disqualifier**:
- Unexplained divergence from verbatim approved chat examples or decisions.
- Violation of `AGENTS.md` (`§1`–`§5`)—especially `§3` test-granularity/symmetry/non-vacuity rules, `§2` public API/ergonomics/serializability rules, `§4` PR size/slicing rules, or `§5` `README.md`/`index.ts` parity.
- A test whose math or setup requires reverse-engineering on a cold read (not merely a brief pause), or an unsettled/awkward public API shape or cross-module inconsistency likely to prompt design discussion.

## Empirical Comment Triggers (Weighted Lens Beyond `AGENTS.md`)

1. **Test granularity & cold-read legibility (highest weight — >50% of historical threads):** The reviewer inspects test files line by line. Even rule-compliant tests draw `"Explain this test"` or `"Does this mean X is mutable?"` threads when subtle structural-typing edge cases, sign semantics, or immutable no-op identity checks (`toBe`) are not immediately self-evident from the test title and inline setup.
2. **Cold-read `"wait, why?"` terminology & plan-surprise friction:** Adjacent terms that sound like two distinct concepts (e.g., "roll slot" vs. "test slot"), or a test/hunk that *appears* to contradict an earlier design agreement on a quick read (even when consistent on closer inspection), reliably draw clarifying threads.
3. **Cross-module parity questions:** Introducing a new testing pattern or convention in one module often triggers `"Have we put this on the other modules too?"` unless parity or scope is obvious.

## Major Decisions vs. Noise

- **Include in `Major decisions`:** Public API names, parameter order, error vs. clamping vs. no-op semantics, precedence/cancellation/tie-breaking rules, serialization shapes, module boundary/re-export choices, and non-obvious trade-offs not settled verbatim in chat.
- **Omit (noise):** Routine helper decomposition, formatting, and standard `AGENTS.md` defaults unless an atypical choice was made.

## Calibration Log

Updated during `Post-Merge Retrospective` (`AGENTS.md` §4). Keep cumulative totals in `Aggregate Accuracy` (never decrement when evicting older rows) and keep at most the last 15 rows in `Recent PRs`. When a recurring miss graduates into a durable rule in `AGENTS.md`, prune the duplicated detail from this rubric.

### Aggregate Accuracy

| Predicted Tier | Total PRs | No-Comment Approvals | Substantive Comments |
| --- | ---: | ---: | ---: |
| `High` | 2 | 2 | 0 |
| `Medium` | 3 | 2 | 1 |
| `Low` | 0 | 0 | 0 |

### Recent PRs (Max 15)

| PR | Predicted | Actual Outcome | Calibration | Key Takeaway |
| --- | --- | --- | --- | --- |
| #66 | `Medium` | No-comment (`LGTM`) | Over-cautious | Minor `isFrozen` check in JSON test & accurate `HALF`/PB assertion did not draw comments. |
| #68 | `Medium` | No-comment (`LGTM`) | Over-cautious | Omitting duplicate sibling `TypeError` cases & `Ability.INT` override test did not draw comments. |
| #67 | `Medium` | 1 clarifying thread | Hit | Flagged SRD-unspecified passive floor + Disadvantage order; drew exact consistency question on `ability-check.test.ts:1009`. |
| #73 | `High` | No-comment | Hit | Focused `!== undefined` parity fix with mirrored `TypeError` tests merged cleanly with no comments. |
| #74 | `High` | No-comment | Hit | Focused test-hygiene cleanup (non-default override, sibling `TypeError` symmetry, guarded `isFrozen` split) merged cleanly. |
