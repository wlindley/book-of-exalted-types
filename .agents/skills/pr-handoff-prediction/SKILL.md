---
name: pr-handoff-prediction
description: >-
  Use this skill on initial handoff of a code, test, or build/CI config PR or
  PR stack in book-of-exalted-types — strictly AFTER Pre-Handoff Clean-Room PR
  Review fixes are integrated and CI is green — to run a single read-only
  clean-room subagent that predicts zero-comment approval likelihood and
  summarizes major decisions and chat-example divergences, then posts each
  comment verbatim to GitHub. Do not use during pre-handoff code review, on
  pure prose/doc or .agents/ workflow PRs, or on post-review fix rounds unless
  explicitly requested.
---

# Post-CI Clean-Room Handoff Prediction

Run a strictly observational clean-room subagent across a completed PR or PR
stack and post its unedited handoff comment on each PR before handing off to
the reviewer.

## When to Run & When to Skip

- **Run** on initial handoff of any PR touching source code, tests, or build/CI/package configuration (`src/`, `package.json`, `tsconfig*.json`, `vitest.config.ts`, `.github/workflows/*`), strictly **after** `Pre-Handoff Clean-Room PR Review` fixes are complete and CI checks are green.
- **Skip** PRs touching **only** pure prose/documentation (`README.md`, `AGENTS.md`, `srd/`, etc.) and/or `.agents/` workflow/rubric files.
- **Do not re-run** on subsequent review-fix rounds after human feedback unless explicitly asked.

## Observational & Anti-Gaming Rules

1. **No post-prediction edits or looping:** After running this subagent, never modify code, tests, docs, or PR descriptions to improve the rating, and never re-run the subagent to chase a higher tier.
2. **Verbatim posting only:** Never edit, soften, summarize, or omit content from the subagent's returned comment blocks.
3. **No re-roll on posting failure:** If a GitHub API call fails, retry posting the exact same subagent output without re-invoking the subagent.
4. **Neutral packet only:** Do not include parent rationalizations, defenses, or anchoring statements such as "already passed pre-handoff review" or "CI is green."
5. **No native subagent fallback:** If the runtime lacks a native read-only subagent tool, do not spawn nested CLI subprocesses (such as `agy`) and do not run the prediction in the biased parent context; state explicitly at handoff that clean-room handoff prediction was unavailable.

## Procedure

### 1. Verify Stack Order & Pinned SHAs

List the PRs in base-to-tip stack order and verify each PR's exact `baseRefOid` and `headRefOid` on GitHub:

```bash
gh pr view <N> --json number,title,baseRefName,headRefName,baseRefOid,headRefOid
```

Ensure all referenced commits exist locally (`git fetch origin` if needed) so read-only `git diff <base_sha>..<head_sha>` resolves every PR cleanly without relying on the checked-out working tree.

### 2. Assemble the Neutral Packet

Construct a neutral prompt for the clean-room subagent containing **only**:

1. Paths the subagent must read:
   - `.agents/skills/pr-handoff-prediction/references/subagent-prompt.md`
   - `.agents/skills/pr-handoff-prediction/references/reviewer-rubric.md`
   - `AGENTS.md` (explicitly marked as **evaluation criteria only**)
2. Ordered PR stack entries (base-to-tip): PR number, title, `baseRefName -> headRefName`, and verified `<base_sha>..<head_sha>` range.
   - If the runtime's read-only subagent cannot run local `git diff`, include the raw `git diff <base_sha>..<head_sha>` output verbatim per PR.
3. **Verbatim** user-approved chat examples and explicit user-approved design decisions/amendments from this conversation in quoted blocks:
   - Copy verbatim with zero paraphrasing.
   - Never include unilateral agent choices as user-approved decisions.
   - If the change had no prior approved chat examples/decisions, write `None`.

### 3. Invoke One Read-Only Clean-Room Subagent

Invoke **one** strictly read-only clean-room subagent covering the entire PR stack using the highest-tier / `pro` model available (matching `Pre-Handoff Clean-Room PR Review` in `AGENTS.md`). Instruct it to follow `.agents/skills/pr-handoff-prediction/references/subagent-prompt.md` and return only the delimited comment blocks.

### 4. Validate Output & Post Verbatim

Before posting, verify that the subagent output contains:
- Exactly one `<!-- PR #<N> -->` block for every PR in the stack (1:1 match on count and PR numbers, with no missing or duplicate blocks).
- Each required section (`### Handoff Review Prediction`, likelihood tier, rationale, `Major decisions`, `Divergences from approved chat examples`).

If and only if delimiter formatting is broken (missing/malformed markers), ask the same subagent once to re-emit the exact same evaluation with valid `<!-- PR #<N> -->` delimiters.

Split on `<!-- PR #<N> -->` and post each PR's trimmed body verbatim:

```bash
gh pr comment <N> --body-file - <<'EOF'
<exact comment body for PR #N>
EOF
```

If GraphQL writes return `HTTP 403`, fall back to the REST issues-comments endpoint (never `/pulls/<N>/comments`):

```bash
gh api -X POST repos/wlindley/book-of-exalted-types/issues/<N>/comments -F body=@- <<'EOF'
<exact comment body for PR #N>
EOF
```

Report the posted comment URL(s) to the user at handoff.
