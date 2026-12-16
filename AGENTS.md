# Filling in AI-Wise wording

This branch, `ai-fill`, holds wording and nothing else. It is never deployed and is never
merged into `development`. You change wording here; a person loads it in the AI-Wise
Workspace, compares it, and saves it. You are doing what a person does when typing in the
editor, up to the moment of saving.

## Files

| File | Use |
|---|---|
| `c2-en.txt` | C2, English. **The file you edit** |
| `original/c2-en.txt` | The page as it was when the files were made. **Never change it**: it shows which lines you changed |

Only these pages exist so far. If you are asked for another page or language, say that
there is no file for it. Do not make one: the block codes come from the page itself.

## What to change

```text
# C2 · section · block            where it is, for you to read
# 1: Title; 2.1, 2.2 (bold): …    what the lines are
AI-WISE BLOCK c2-en-1a2b3c        leave exactly as it is
[[1]] The title                   change only the text after the marker
[[2.1]] The first piece
[[2.2]] its bold words
[[end]]                           leave exactly as it is
```

- Change only the text after a `[[number]]`. Keep one line per marker.
- Change only what was asked for. Leave every other line exactly as it is, also where you
  see something you would improve; mention that instead.
- Lines such as `[[2.1]]` and `[[2.2]]` are one sentence or paragraph, cut where bold text
  or a link begins and ends. Read them together, in that order. You may move words between
  them. One may be empty, not all of them.
- Do not add, remove, repeat or reorder blocks or markers.
- Plain text only: no Markdown, no HTML.

## Wording

- Keep the meaning. Add no facts, numbers, sources or quotations. If a change alters what
  is claimed, say so in your summary.
- Keep names of frameworks and terms as they are, for example S.A.T and GenAI.
- Keep the language of the file. Stay near the present length unless asked otherwise.
- The readers are university students. This wording is shown to every bachelor.
- Background and the team's own rules: [ai-guide.md](https://github.com/AIWise-EUR/AIWiseModule_Beta/blob/development/docs/ai-guide.md).

## Before you finish

1. `git diff` shows changes in the file you edit only, and only after markers.
2. Commit to `ai-fill`, or open a pull request with `ai-fill` as its base. **Never push to
   `development` or any other branch, and never open a pull request against them.**
3. Tell the person which blocks you changed and what to do next: in the Workspace editor,
   open the page, turn on Edit mode, then choose Load from GitHub. A pull request has to be merged into
   `ai-fill` first.
