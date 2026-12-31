---
name: codebase-review-refactor
description: >-
  Use this skill when the user asks for a codebase-wide review and refactor pass
  to identify inconsistencies, subtle validation/state bugs, or unnecessary
  complexity (and optionally audit AGENTS.md for bloat), then execute approved
  fixes as a clean stack of small PRs.
---

# Codebase Review & Refactor Pass

Run a structured, multi-module audit, align with the user on scope, and execute
approved changes as a stack of small, single-concern PRs.

## Phase 1: Parallel Audit & Baseline Check

1. **Verify baseline**: Run the repo's typecheck, build, and coverage test suite
   (e.g., `npm run typecheck && npm run build && npm run test:coverage`) and
   check git author identity (`user.name` / `user.email` matching `git log`).
2. **Audit `AGENTS.md` (if requested or near budget)**: Check byte size against
   the repo's limit (e.g., `< 18 KB` to avoid auto-load truncation). Identify
   wall-of-text mega-bullets, accumulated PR-specific anecdotes, and
   cross-section duplication.
3. **Launch parallel read-only audits**: Partition `src/` into 2–4 logical
   module slices and invoke read-only `research` subagents in parallel. Have
   each slice check:
   - **Validation, normalization & state bugs**: eager validation before
     interceptors or early `continue` skips, `-0` normalization (`+ 0`),
     safe-integer overflow checks, stored derived fields vs. getters, direct
     validation on public value-object methods.
   - **Cross-module API & naming consistency**: near-homonym sibling filenames
     across *all* modules (check every sibling module symmetrically), boolean
     flags vs. `with*`/`without*` pairs, single vs. array input parity, silent
     deduplication, optional `init?` on factory helpers, preset list parity,
     and resolved-event property naming.
   - **Internal duplication & complexity**: duplicated validation/interceptor
     helpers that belong in `src/internal/`, single-caller utility files,
     trivial 1-line wrappers, redundant pre-building before `#with(patch)`,
     and intra-module circular imports.
   - **Test & doc hygiene**: bundled `<x>-and-<y>.test.ts` files, misplaced
     shared test helpers in `src/testing/`, `README.md` ↔ `index.ts` 1:1
     parity, and unused doc imports.
4. **Spot-check top findings** directly in source files to eliminate false
   positives (e.g., verifying whether a suggested branch guard would be
   unreachable under 100% V8 branch coverage).

## Phase 2: Present Findings & Get Approval

Present a concise, prioritized summary grouped into:
1. **Validation, Normalization & State Bugs**
2. **Cross-Module API & Naming Inconsistencies** (explicitly call out breaking
   changes)
3. **Internal Simplifications & Test/Doc Hygiene**
4. **`AGENTS.md` Condensation Opportunities** (if audited)

Stop and get user approval on which items (especially breaking API changes) to
execute before editing files.

## Phase 3: Execute as a Clean PR Stack

1. **Isolate docs/config PRs**: Branch `AGENTS.md` condensation directly off
   `main` so it can merge independently of the code stack.
2. **Order the code stack bottom-up** (keep each PR single-concern and within
   repo LOC caps, e.g., ≤ 200 LOC/commit, ≤ 300 LOC/PR):
   - PR 1: Internal helper consolidation (separate production refactor commit
     from new helper unit-test commit).
   - PR 2: Eager validation, `-0` normalization, and overflow bug fixes.
   - PR 3..N: Module consistency & API alignment PRs (one module or tightly
     coupled pair per PR, updating `README.md` in the same PR).
   - Final PR: Filename renames (verifying *every* sibling module for parallel
     near-homonyms) and test-helper/file splits.
3. **Pitfalls to avoid while implementing**:
   - Avoid optional fields + `!` non-null assertions—use concrete
     discriminated-union subclasses (`kind = "..." as const`).
   - Avoid redundant fallback/ternary branches inside `#with(patch)` helpers
     that break 100% V8 branch coverage.
   - Assert properties directly in behavioral tests instead of round-tripping
     through `JSON.parse(JSON.stringify(...))` (reserve JSON round-trips for
     dedicated serialization tests).
4. **Verify full suite**: Run `typecheck`, `build`, and `test:coverage` at the
   stack tip and confirm 100% coverage across all files.

## Phase 4: Clean-Room Review, Handoff & Review Follow-Through

1. **Pre-handoff clean-room review**: Run a read-only `pro`-tier subagent
   across all PR diffs in the stack to catch missed docs, bundled assertions,
   non-null assertions, or missed sibling modules. Integrate fixes into their
   *originating* PRs and cascade-rebase (`git rebase --onto`).
2. **Verify GitHub CI**: Confirm every PR in the stack is green.
3. **Post-CI handoff prediction**: If the repo uses `pr-handoff-prediction`,
   run it on initial handoff of code/test PRs (skip pure prose/doc PRs) and
   post comments verbatim.
4. **Rebase-safe review follow-through**: Before amending and rebasing after
   review comments or earlier merges, run `git fetch origin` and check
   `gh pr view --json mergeable,baseRefOid,headRefOid` across the stack so
   rebases target the live remote parent SHA (avoiding drift when GitHub Stacks
   auto-rebases earlier PRs).
5. **Post-merge retrospective**: Once merged, pull `main`, compare handoff
   predictions against actual outcomes, and propose concise `AGENTS.md` and
   rubric updates for approval without exceeding `AGENTS.md` size limits.
