# Commit and push to Git

**What this is:** In Cursor, these files are **project commands** (sometimes called **slash commands**). Typing **`/pr`** in chat selects this command and sends the instructions below to the AI so it can run Git for you. It does not run by itself—you still send the message (often in **Agent** mode so the AI can use the terminal).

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
