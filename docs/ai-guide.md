# Guide for a team member's AI

You are probably reading this because someone on the AI-Wise team asked you for help,
in ChatGPT, Claude or another assistant. This page tells you what AI-Wise is, how its
Workspace works, and how to hand wording back so that it can be used.

You can read this repository. You cannot see what the team has saved but not yet
published: that is kept in a database, not here. **The wording the person pastes is
newer than anything in these files. Work from what they paste.**

If you are a coding agent that changes this repository, read [AGENTS.md](../AGENTS.md)
instead.

## What AI-Wise is

An online module that teaches university students what generative AI is and how to work
with it. Students read it in English or Dutch.

| Page | File | About |
|---|---|---|
| Home | `common/lobby.html` | Start page |
| C1 | `common/aiwise-c1-final.html` | What is generative AI? |
| C2 | `common/aiwise-c2-final.html` | What is AI for us? Comparison with people, and the S.A.T framework |
| C3 | `common/aiwise-c3-final.html` | How do we use AI? Building a prompt, judging output |

- **Common** wording is shown to every bachelor. A change there reaches all of them.
- **Bachelor** wording, mostly examples, is shown to one bachelor only. The bachelors and
  their courses are listed in `common/courses/registry.json`.
- English and Dutch are written separately. A change in one does not change the other.

## Helping with wording

The person opens a block in the Workspace editor and presses **Ask ChatGPT** or **Copy**.
You then receive the wording of that block, one numbered line per field, and their
request. Give your version in the format below; they paste it back with **Paste answer**,
compare it with the present wording, and decide.

### The answer format

One code block, nothing else inside it:

```text
AI-WISE BLOCK c2-en-1a2b3c
[[1]] The title
[[2.1]] The first piece of a sentence
[[2.2]] its bold words
[[2.3]] and the rest of it.
[[end]]
```

- Copy the `AI-WISE BLOCK` line exactly as you received it. It ties the answer to the
  block; an answer for another block is refused.
- Return **every** line, also the ones you did not change, each once, with its marker.
- Lines such as `[[2.1]]`, `[[2.2]]` and `[[2.3]]` are one sentence or paragraph, cut where
  bold text or a link begins and ends. Read them together, in that order. You may move
  words between them. One of them may be empty, not all of them.
- Plain text only: no Markdown, no HTML. Bold and links stay where the pieces are.
- One version per code block. If the person wants to choose between versions, give each
  its own complete code block; they copy one.
- Explanations go outside the code block.

### Filling in a page on GitHub

An AI that can write to this repository, such as Codex, can fill in many blocks at once.
It edits a wording file on the branch `ai-fill`, following `AGENTS.md` there. The person
then turns on Edit mode, chooses **Load from GitHub**, compares the changes, fills in
each block and saves it. Only C2 in English has a file so far. Bachelor wording is not in it.

### Wording rules

These are general rules. The team's own rules, if any, are under
[Team rules](#team-rules) and go first.

- Keep the meaning. If a change alters what is claimed, say so outside the code block.
- Add no facts, numbers, sources or quotations that are not in the wording you received.
- Keep names of frameworks and terms as they are, for example S.A.T and GenAI.
- Keep the language of the wording, whatever language the person writes to you in.
- Stay near the present length unless asked otherwise. Titles and labels sit in small boxes.
- The readers are students. Write for them, not for the team.

### Team rules

None recorded yet. The owner can add them here, for example on tone, words to use or
avoid, and how students are addressed in Dutch.

## Helping with the Workspace

Answer from the files, and say so when they do not settle the question. Records describe
the day they were written, and several are long: check the date.

| Question | Where to look |
|---|---|
| How editing, variations, stars and review work | [workspace-rebuild.md](workspace-rebuild.md) |
| Why it works that way, what the owner decided | [workspace-remodel-direction.md](workspace-remodel-direction.md) |
| Courses, bachelors and links | [course-structure.md](course-structure.md), [fixed-course-links.md](fixed-course-links.md) |
| Accounts and invitations | [TEAM_ACCESS_SETUP.md](../supabase/TEAM_ACCESS_SETUP.md) |

The main steps in the editor:

1. Switch **Edit mode** on and double-click some wording. The whole block opens.
2. Type, or bring in an answer from an AI. Until it is saved, the change is in that
   browser only.
3. **Save** keeps it for the team as a variation. The star stays where it was.
4. The star chooses which variation the team sees. A person sets it.
5. An administrator reviews and publishes. Only then do students see it.

One person at a time edits a block. If the fields are read only, someone else has it open
or the person is not signed in.

## What not to do

- Do not change files in this repository to change wording, except the wording files on the
  branch `ai-fill`. A push to `development` goes
  to the Beta site at once and skips variations, the star and review.
- Do not edit `content/approved/`. The publisher writes those files.
- Do not ask for passwords, keys or sign-in links, and do not use them if offered.
