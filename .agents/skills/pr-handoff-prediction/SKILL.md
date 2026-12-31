---
name: pr-handoff-prediction
description: >-
  Use this skill on initial handoff of a code, test, or build/CI/package config
  PR or PR stack in book-of-exalted-types — strictly AFTER Pre-Handoff
  Clean-Room PR Review fixes are integrated and CI is green — to run a single
  read-only clean-room subagent that predicts zero-comment approval likelihood
  and summarizes major decisions and chat-example divergences, then posts each
  comment verbatim to GitHub. Do not use during pre-handoff code review, on
  pure prose/doc or .agents/ workflow PRs, or on post-review fix rounds unless
  explicitly requested.
---

# Post-CI Clean-Room Handoff Prediction

Run a strictly observational clean-room subagent across a completed PR or PR
stack and post its unedited handoff comment on each PR before handing off to
the reviewer.

## When to Run & When to Skip

- **Skip (takes precedence):** Any PR touching **only** markdown/prose documentation (e.g., `README.md`, `src/*/README.md`, `AGENTS.md`, `srd/`) and/or `.agents/` workflow/rubric files.
- **Run:** Initial handoff of any other PR (touching non-doc files under `src/`, tests, or build/CI/package configuration such as `package.json`, `tsconfig*.json`, `vitest.config.ts`, `.github/workflows/*`), strictly **after** `Pre-Handoff Clean-Room PR Review` fixes are complete and CI checks are green on the pinned PR head commit. This includes **newly created PRs resulting from splitting an existing PR** (each new split PR has no prior prediction comment and counts as an initial handoff; skip unchanged rebased replacements of PRs that already received `LGTM`).
- **Do not re-run** on subsequent review-fix rounds on an existing PR that already has a prediction comment, unless explicitly asked.

## Observational & Anti-Gaming Rules

1. **No post-prediction edits or looping:** After running this subagent, never modify code, tests, docs, or PR descriptions to improve the rating, and never re-run the subagent to chase a higher tier.
2. **Verbatim posting only:** Never edit, soften, summarize, or omit content from the subagent's returned comment blocks.
3. **No re-roll on posting failure:** If a GitHub API call fails, inspect existing issue comments first (to avoid double-posting after a timeout/5xx) and retry posting the **exact same** subagent output without re-invoking the subagent.
4. **Neutral packet only:** Exclude parent rationalizations, defenses, PR descriptions, and anchoring statements such as "already passed pre-handoff review" or "CI is green."
5. **No native subagent fallback:** If the runtime lacks a native read-only subagent tool, do not spawn nested CLI subprocesses (such as `agy`) and do not run the prediction in the biased parent context; state explicitly at handoff that clean-room handoff prediction was unavailable.

## Procedure

### 1. Verify Stack Order, CI & Pinned SHAs

Inspect each PR in base-to-tip stack order and confirm green CI (`statusCheckRollup`), exact `baseRefOid`/`headRefOid`, and stack contiguity (`PR[i].headRefOid == PR[i+1].baseRefOid` for stacked PRs):

```bash
gh pr view <N> --json number,title,baseRefName,headRefName,baseRefOid,headRefOid,statusCheckRollup
```

If GraphQL reads return `HTTP 403`, inspect via REST (`gh api repos/wlindley/book-of-exalted-types/pulls/<N>`).

Ensure every referenced commit exists locally (`git fetch origin pull/<N>/head` and base branch if needed) so three-dot `git diff <base_sha>...<head_sha>` resolves every PR cleanly without relying on the checked-out working tree.

### 2. Assemble the Strictly Neutral Packet

Construct a neutral prompt for the clean-room subagent containing **only**:

1. Paths the subagent must read:
   - [subagent-prompt.md](./references/subagent-prompt.md) (`.agents/skills/pr-handoff-prediction/references/subagent-prompt.md`)
   - [reviewer-rubric.md](./references/reviewer-rubric.md) (`.agents/skills/pr-handoff-prediction/references/reviewer-rubric.md`)
   - `AGENTS.md` (explicitly marked as **evaluation criteria only**)
2. Ordered PR stack entries (base-to-tip): PR number, title, `baseRefName -> headRefName`, and verified `<base_sha>...<head_sha>` three-dot diff range.
   - If the runtime's read-only subagent cannot run local `git diff`, include the raw `git diff <base_sha>...<head_sha>` output verbatim per PR.
3. **Verbatim** user-approved design examples and explicit user-approved decisions/amendments in quoted blocks:
   - Source these verbatim from the persisted design artifact (`<Artifact Directory Path>/*-design.md`) and/or the canonical approved-design comment on the tracking GitHub issue first (so context compaction never truncates them; if both exist and ever differ, prefer whichever reflects the latest user-approved amendments), supplementing from chat only for any user-approved amendments not yet recorded there.
   - Copy verbatim with zero paraphrasing, stripping unrelated conversational banter.
   - Never include unilateral agent choices as user-approved decisions.
   - If the change had no prior approved design examples or decisions, write `None`.

### 3. Invoke One Read-Only Clean-Room Subagent

Invoke **one** strictly read-only clean-room subagent covering the entire PR stack using a Claude pro-tier model (e.g., Opus, or the highest-tier Claude/`pro` model available in the runtime, matching `Pre-Handoff Clean-Room PR Review` in `AGENTS.md`). Instruct it to follow [subagent-prompt.md](./references/subagent-prompt.md) and return only the delimited comment blocks with no outer code fences.

### 4. Validate Output & Post Verbatim

Before posting, verify that the subagent output:
- Has no outer markdown code fence wrapping the blocks and no trailing commentary.
- Matches `^<!-- PR #(\d+) -->$` line-anchored exactly once for every PR in the stack (1:1 match on count and PR numbers, with no missing or duplicate blocks).
- Contains for each PR: `### Handoff Review Prediction`, an exact tier (`High` or `Low`), `**Rationale:**`, `**Major decisions**`, and `**Divergences from approved chat examples**`.

If formatting or required schema fields are malformed, re-prompt that **same** subagent once to fix formatting only without changing its evaluation (if the runtime cannot send a follow-up to the same subagent, report the formatting failure at handoff rather than silently re-rolling).

Split on line-anchored `^<!-- PR #(\d+) -->$` and post each PR's trimmed body verbatim:

```bash
gh pr comment <N> --body-file - <<'EOF'
<exact comment body for PR #N>
EOF
```

If GraphQL writes return `HTTP 403`, fall back to the REST issues-comments endpoint (never `/pulls/<N>/comments`):

```bash
gh api -X POST repos/wlindley/book-of-exalted-types/issues/<N>/comments -F body=@- --jq .html_url <<'EOF'
<exact comment body for PR #N>
EOF
```

Before retrying any failed POST, check `gh api repos/wlindley/book-of-exalted-types/issues/<N>/comments` so a transient timeout after creation never double-posts. Report the posted comment URL(s) to the user at handoff.
