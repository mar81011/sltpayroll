# Commit and push to Git

**What this is:** In Cursor, these files are **project commands** (slash commands). **`/pr`** pastes this prompt so the AI can run Git for you in **Agent** mode.

**Why you still click "Run":** Cursor asks before running terminal commands (including `git`) so nothing runs without your approval. There is no setting to fully auto-run `/pr` without that step—that is by design for safety.

**If you want one command, no Run prompts:** use the script from the repo root instead:

```powershell
.\scripts\commit-push.ps1 "Your commit message"
```

or:

```text
npm run ship -- "Your commit message"
```

That runs entirely in your own terminal (PowerShell / npm), not through the AI.

---

Do the following in this repo:

1. Run `git status` and briefly summarize what changed.
2. Stage changes with `git add` (use `git add -A` for everything, or stage selectively if some files should not be committed).
3. Create **one** commit with a clear message (short subject line, imperative mood, e.g. `Add weekly incentives and 6-up payslip print`).
4. Run `git push` for the **current branch** to its upstream (usually `origin`).

**Guards**

- If there is **nothing to commit**, say so and **do not** create an empty commit.
- Do **not** commit secrets, local env files (e.g. `.env`), or unrelated scratch files; exclude them or ask first.
- If `git push` fails (no upstream, auth, conflicts), explain the error and what the user should do next.
