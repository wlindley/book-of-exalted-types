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
Never choose `Low` out of generic caution (such as "reviewer might ask for more tests" or "could prefer a different name"), and do not downgrade an otherwise clean PR solely for low-salience code micro-nits that historically do not draw comments (e.g., a local helper vs. an inlined check, co-locating a single-module helper inside its consuming module, co-extracting a tiny ~10-line shared helper alongside its first new consumer, benign sibling-class constructor symmetry such as defaulting `groups = []` on `RollResult` to match `DicePool`, grouping closely related property/behavior checks on a simple newly-exported utility class or an extra `Object.isFrozen` check in a JSON test, omitting validation duplicates already tested in a sibling PR, checking representative tuple indices and length rather than listing every element in `toEqualTypeOf`, or harmless `+ 0` normalization). Keep the `High` bar strict: if you can name a concrete hunk likely to prompt a clarifying or design question, rate **`Low`**; if you cannot, rate **`High`**.

## Empirical Comment Triggers (Weighted Lens Beyond `AGENTS.md`)

1. **Test granularity & cold-read legibility (highest weight — >50% of historical threads):** The reviewer inspects test files line by line. Even otherwise rule-compliant tests draw `"Explain this test"` or `"What's the bonus here?"` threads whenever a quick cold read cannot immediately verify the math, intent, or why two adjacent tests differ (enforce `AGENTS.md §3` and `§5` strictly here).
2. **Cold-read `"wait, why?"` terminology, type-redundancy & plan-surprise friction:** Adjacent terms that sound like two distinct concepts (e.g., "roll slot" vs. "test slot"), **any** runtime JS-defensive check or `as never`/`as unknown as` test for constraints TypeScript already enforces (`AGENTS.md §2` — `"Why do we need this? Shouldn't the type system protect us?"`; both `High` misses #96 and #110 hit this exact trigger), or a test/hunk that *appears* to contradict an earlier design agreement on a quick read (even when consistent on closer inspection), reliably draw clarifying threads.
3. **Cross-module parity & stack hygiene:** Introducing a new testing pattern in one module, duplicating setup helpers across files (`AGENTS.md §3`), or spilling tests between stacked PRs (`AGENTS.md §4`) reliably draws `"Have we done this elsewhere?"`, `"Extract a shared helper"`, or `"Why is this test in this PR?"` threads.

## Major Decisions vs. Noise

- **Include in `Major decisions`:** Public API names, parameter order, error vs. clamping vs. no-op semantics, precedence/cancellation/tie-breaking rules, serialization shapes, module boundary/re-export choices, and non-obvious trade-offs not settled verbatim in chat.
- **Omit (noise):** Routine helper decomposition, formatting, and standard `AGENTS.md` defaults unless an atypical choice was made.

## Calibration Log

Updated during `Post-Merge Retrospective` (`AGENTS.md` §4). Keep cumulative totals in `Aggregate Accuracy` (never decrement when evicting older rows; historical pre-collapse `Medium` predictions are folded into `Low` in `Aggregate Accuracy` and scored under the binary rubric in `Recent PRs` while retaining their original labels) and keep at most the last 15 rows in `Recent PRs`. When a recurring miss graduates into a durable rule in `AGENTS.md`, prune the duplicated detail from this rubric.

### Aggregate Accuracy

| Predicted Tier | Total PRs | No-Comment Approvals | Substantive Comments |
| --- | ---: | ---: | ---: |
| `High` | 31 | 29 | 2 |
| `Low` (incl. pre-collapse `Medium`) | 12 | 6 | 6 |

### Recent PRs (Max 15)

| PR | Predicted | Actual Outcome | Calibration | Key Takeaway |
| --- | --- | --- | --- | --- |
| #106 | `High` | No-comment (`LGTM`) | Hit | Small outcome subclass private constructors + unexport `OpposedOriginFlags` PR merged cleanly. |
| #107 | `High` | No-comment (`LGTM`) | Hit | Small lifecycle event private constructors PR merged cleanly. |
| #108 | `High` | No-comment (`LGTM`, later dropped) | Hit | Approved on review (`LGTM`); later closed when policy shifted to drop TS-enforced runtime checks. |
| #109 | `High` | No-comment (`LGTM`, later dropped) | Hit | Approved on review (`LGTM`); later closed when policy shifted to drop TS-enforced runtime checks. |
| #110 | `High` | 2 substantive threads (closed) | Miss | Runtime `null` rejection tests (`as never`/`as unknown as`) drew `"Can we disallow it with the type system?"`, triggering repo-wide drop of JS defensiveness. |
| #111 | `High` | No-comment (`LGTM`) | Hit | Tight single-concern test cleanup replacing `if (outcome.rolled)` guards merged cleanly. |
| #112 | `Low` | No-comment (`LGTM`) | Over-cautious | Checking representative indices (`0`, `17`) and `length` on `STANDARD_SKILLS` tuple instead of full 18-element `toEqualTypeOf` did not draw a comment. |
| #113 | `High` | No-comment (`LGTM`) | Hit | Small pure prod refactor switching `EvaluatedCheck` to a single `bigint` source of truth merged cleanly. |
| #120 | `High` | No-comment (`LGTM`) | Hit | Minimal `abilities` cleanup dropping `assertAbility` and type-cast tests merged cleanly. |
| #121 | `High` | No-comment (`LGTM`) | Hit | Focused `dice` cleanup dropping JS-defensive guards and type-cast tests merged cleanly. |
| #122 | `High` | No-comment (`LGTM`) | Hit | Focused `damage` cleanup dropping JS-defensive guards and type-cast tests merged cleanly. |
| #123 | `High` | No-comment (`LGTM`) | Hit | Focused `d20-test` cleanup dropping array guards and dead `assertArray` merged cleanly. |
| #124 | `High` | No-comment (`LGTM`) | Hit | Focused `skills` ability-check cleanup dropping JS-defensive guards merged cleanly. |
| #125 | `High` | No-comment (`LGTM`) | Hit | Focused `skills` core cleanup dropping enum/object guards and dead internal helpers merged cleanly. |
| #126 | `High` | No-comment (`LGTM`) | Hit | Minimal `normalizeName` cleanup dropping `typeof` string guard and non-string cast tests merged cleanly. |
