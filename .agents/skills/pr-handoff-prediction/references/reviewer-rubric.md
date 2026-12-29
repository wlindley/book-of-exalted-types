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
Never choose `Low` out of generic caution (such as "reviewer might ask for more tests" or "could prefer a different name"), and do not downgrade an otherwise clean PR solely for low-salience code micro-nits that historically do not draw comments (e.g., a local helper vs. an inlined check, co-locating a single-module helper inside its consuming module, co-extracting a tiny ~10-line shared helper alongside its first new consumer, benign sibling-class constructor symmetry such as defaulting `groups = []` on `RollResult` to match `DicePool`, grouping closely related property/behavior checks on a simple newly-exported utility class or a tight, clearly readable two-case pairing on newly-added checks like `#132`/`#134`—as opposed to packing 3+ distinct behaviors into one test—or an extra `Object.isFrozen` check in a JSON test, omitting validation duplicates already tested in a sibling PR, checking representative tuple indices and length rather than listing every element in `toEqualTypeOf`, or harmless `+ 0` normalization). Keep the `High` bar strict: if you can name a concrete hunk likely to prompt a clarifying or design question, rate **`Low`**; if you cannot, rate **`High`**.

## Empirical Comment Triggers (Weighted Lens Beyond `AGENTS.md`)

1. **Test granularity, file cohesion & cold-read legibility (highest weight — >50% of historical threads):** The reviewer inspects test files line by line. Mixing unrelated features into one `<x>-and-<y>.test.ts` file (`#133`, `#135`), packing 3+ distinct behaviors into a single test (`#138`), or over-claiming negative-scope coverage in a test title without asserting every excluded case (`#135`) reliably draw comments, as do tests whose math, intent, or difference from adjacent tests is not immediately obvious on a cold read (enforce `AGENTS.md §3` and `§5` strictly here).
2. **Cold-read `"wait, why?"` terminology, filename ambiguity, type-redundancy & plan-surprise friction:** Adjacent terms that sound like two distinct concepts (e.g., "roll slot" vs. "test slot"), near-homonym sibling filenames whose ownership is unclear (`saving-throw.ts` vs. `saving-throws.ts` in `#133`), **any** runtime JS-defensive check or `as never`/`as unknown as` test for constraints TypeScript already enforces (`AGENTS.md §2` — `"Why do we need this? Shouldn't the type system protect us?"`; both `High` misses `#96` and `#110` hit this exact trigger), or a test/hunk that *appears* to contradict an earlier design agreement on a quick read (even when consistent on closer inspection), reliably draw clarifying threads.
3. **Cross-module parity & stack hygiene:** Introducing a new testing pattern in one module, duplicating setup helpers across files (`AGENTS.md §3`), or spilling tests between stacked PRs (`AGENTS.md §4`) reliably draws `"Have we done this elsewhere?"`, `"Extract a shared helper"`, or `"Why is this test in this PR?"` threads.

## Major Decisions vs. Noise

- **Include in `Major decisions`:** Public API names, parameter order, error vs. clamping vs. no-op semantics, precedence/cancellation/tie-breaking rules, serialization shapes, module boundary/re-export choices, and non-obvious trade-offs not settled verbatim in chat.
- **Omit (noise):** Routine helper decomposition, formatting, and standard `AGENTS.md` defaults unless an atypical choice was made.

## Calibration Log

Updated during `Post-Merge Retrospective` (`AGENTS.md` §4). Keep cumulative totals in `Aggregate Accuracy` (never decrement when evicting older rows; historical pre-collapse `Medium` predictions are folded into `Low` in `Aggregate Accuracy` and scored under the binary rubric in `Recent PRs` while retaining their original labels) and keep at most the last 15 rows in `Recent PRs`. When a recurring miss graduates into a durable rule in `AGENTS.md`, prune the duplicated detail from this rubric.

### Aggregate Accuracy

| Predicted Tier | Total PRs | No-Comment Approvals | Substantive Comments |
| --- | ---: | ---: | ---: |
| `High` | 38 | 36 | 2 |
| `Low` (incl. pre-collapse `Medium`) | 18 | 8 | 10 |

### Recent PRs (Max 15)

| PR | Predicted | Actual Outcome | Calibration | Key Takeaway |
| --- | --- | --- | --- | --- |
| #125 | `High` | No-comment (`LGTM`) | Hit | Focused `skills` core cleanup dropping enum/object guards and dead internal helpers merged cleanly. |
| #126 | `High` | No-comment (`LGTM`) | Hit | Minimal `normalizeName` cleanup dropping `typeof` string guard and non-string cast tests merged cleanly. |
| #129 | `High` | No-comment (`LGTM`) | Hit | Clean `AbilityScoreLookup` and `PartialAbilityScores` mirroring `AbilityScores` merged cleanly. |
| #130 | `High` | No-comment (`LGTM`) | Hit | Surgical `D20Test.forcedOutcome` addition matching `d20-test` patterns merged cleanly. |
| #131 | `High` | No-comment (`LGTM`) | Hit | Minimal `D20Test.evaluator` addition with clean precedence tests merged cleanly. |
| #132 | `Low` | No-comment (`LGTM`) | Over-cautious | Tight two-case pairing on newly-added `PartialAbilityScores` / no-op checks in skeleton PR did not draw comments. |
| #133 | `Low` | Substantive comments | Hit | Mixed-concept `all-and-voluntary.test.ts`, coverage question, and `saving-throw.ts` vs. `saving-throws.ts` ownership drew comments. |
| #134 | `Low` | No-comment (`LGTM`) | Over-cautious | Tight constructor normalization and cross-field test pairing did not draw comments on its own. |
| #135 | `Low` | Substantive comments | Hit | Over-claimed Gnomish Cunning negative-scope title, mixed `advantage-and-floors.test.ts`, and asymmetric sibling coverage drew comments. |
| #136 | `High` | No-comment (`LGTM`) | Hit | Focused `SavingThrows.fromStatBlock` mirror of `Skills.fromStatBlock` merged cleanly. |
| #137 | `Low` | Substantive comment | Hit | Truncated approved examples prompted reviewer verification snippet (now prevented structurally by persisted design records in `#145`); otherwise `LGTM`. |
| #138 | `Low` | Substantive comments | Hit | 4 multi-behavior bundled tests (3+ behaviors each) and omitted-abilities death save rationale drew 5 inline threads plus example verification. |
| #139 | `High` | No-comment (`LGTM`) | Hit | Small, crisp `DeathSaves` state tracker with `stabilize`/`reset` and focused tests merged cleanly. |
| #140 | `High` | No-comment (`LGTM`) | Hit | Minimal `DeathSaves.applyDamage` slice with symmetric tests merged cleanly. |
| #141 | `High` | No-comment (`LGTM`) | Hit | Clean `DeathSaveTransition` (private constructor + `static {}`) and `applySave` slice merged cleanly. |
