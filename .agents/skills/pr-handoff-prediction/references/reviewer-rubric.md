# Reviewer Calibration Rubric (`wlindley/book-of-exalted-types`)

Empirical rubric distilled from PRs #2–#63 (43 merged PRs: 32 zero-comment approvals, 11 with review threads) to calibrate predictions of whether `wlindley` will approve a PR with no substantive review comments.

This rubric complements `AGENTS.md` without duplicating its rules. Always evaluate against `AGENTS.md` sections (`1. Architecture & Module Design`, `2. Interfaces, Types & Data Modeling`, `3. Testing & TDD`, `4. Refactoring & Commit Discipline`, `5. Documentation & Code Clarity`) and apply the empirical weighting and cold-read lens below.

## Outcome Definition

- **No-comment approval (Hit for `High`):** PR merges with zero inline review threads and no review questions or change requests (a plain `"LGTM"` comment or pure typo nit still counts as a no-comment approval).
- **Substantive comment (Miss for `High`):** Any inline review thread, `"wait, why?"` question, request to split/clarify/add tests, naming/API critique, or cross-module consistency question—even if resolved by explanation without code edits.

## Anchored Prediction Tiers & Anti-Hedging Rules

### `High`
Use when **all** of the following hold:
- Matches `AGENTS.md` rules and established sibling-module patterns (`dice`, `damage`, `d20-test`, `abilities`, `skills`).
- Every new/modified test is single-purpose, symmetric across sibling methods/paths, and immediately legible on a cold read.
- Zero unexplained divergences from verbatim approved chat examples/decisions.
- No specific diff hunk is likely to trigger a `"wait, why?"` question.

### `Medium`
Use when the PR is broadly sound, **and** you can cite **1–2 specific diff hunks and the plausible question/nit** the reviewer would leave (for example: a subtle edge-case test whose setup takes effort to decode cold, a minor naming trade-off, or an unsettled secondary edge case).

- **Anti-hedging rule:** Never choose `Medium` out of generic caution (such as "reviewer might ask for another test" or "could prefer a different name"). If you cannot point to a concrete hunk and plausible reviewer question, rate **`High`**.

### `Low`
Triggered by **any single disqualifier**:
- Unexplained divergence from verbatim approved chat examples or explicit chat decisions.
- Test-structure red flag: bundled multi-case test, assertions going beyond what the test title states, conditional narrowing (`if`) inside a test, missing symmetric sibling test (e.g., `plus` without `minus`, `advantage` without `disadvantage`), shared fixture hiding asserted values, or a test whose math/setup requires reverse-engineering cold.
- Unsettled or awkward public API surface: stuttering method name, ambiguous interaction between builder methods, unmotivated divergence from sibling modules, or cross-module consistency gap.
- Clear violation of `AGENTS.md` (including PR > 300 LOC, horizontal bottom-up slicing, non-serializable state, production rules implemented inside test fakes, or `README.md` / `index.ts` mismatch).

## Empirical Comment Triggers (Weighted Lens Beyond `AGENTS.md`)

1. **Test granularity & cold-read clarity (highest frequency — >50% of historical threads):**
   - The reviewer closely reads test files line by line and reliably flags bundled scenarios, type/frozen checks mixed into behavior tests, missing symmetric sibling tests, or tests that look vacuous unless unfiltered vs. filtered contrast is explicit.
   - Even rule-compliant tests draw `"Explain this test"` or `"Does this mean X is mutable?"` comments if structural-typing edge cases, sign semantics, or immutable no-op identity checks (`toBe`) are not made self-evident by the test title and inline setup.
2. **Cold-read `"wait, why?"` terminology & expectation checks:**
   - Adjacent terms that sound like two concepts (e.g., "roll slot" vs. "test slot") draw clarifying questions.
   - Behavior that *appears* to contradict an earlier design agreement (even when consistent on closer inspection, such as a single-component test making group-level clamping look like component-level clamping) triggers `"Did the plan change?"` comments.
3. **API ergonomics & sibling-module parity:**
   - Look out for method-name stutter (`scores.scoreOf` vs. `scores.value`), overlapping builder options whose precedence/composition isn't obvious, and newly introduced conventions or test classes (e.g., serialization tests) that raise `"Have we put this on the other modules too?"` questions.

## Major Decisions vs. Noise

- **Include in `Major decisions`:** Public names, parameter order, return or error choices (`RangeError` vs. clamping vs. no-op), precedence/cancellation/tie-breaking rules, serialization shapes, module boundary or re-export choices, and non-obvious trade-offs not settled verbatim in chat.
- **Omit (noise):** Routine helper extraction, formatting, and standard `AGENTS.md` defaults (`Object.freeze`, `-0` normalization, strict TS settings) unless an atypical choice was made.

## Calibration Log

Updated during `Post-Merge Retrospective` (`AGENTS.md` §4). Keep aggregate counts and at most the last 15 PRs. When a recurring miss graduates into a durable rule in `AGENTS.md`, prune the duplicated detail from this rubric.

### Aggregate Accuracy

| Predicted Tier | Total PRs | No-Comment Approvals | Substantive Comments |
| --- | ---: | ---: | ---: |
| `High` | 0 | 0 | 0 |
| `Medium` | 0 | 0 | 0 |
| `Low` | 0 | 0 | 0 |

### Recent PRs (Max 15)

| PR | Predicted | Actual Outcome | Hit/Miss | Key Takeaway |
| --- | --- | --- | --- | --- |
