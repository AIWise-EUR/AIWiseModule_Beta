# Guide for a team member's AI

You are probably reading this because someone on the AI-Wise team asked you for help,
in ChatGPT, Claude or another assistant. This page tells you what AI-Wise is, how its
Workspace works, and how to hand wording back so that it can be used.

You can read this repository. You cannot see what the team has saved but not yet
approved: that is kept in a database, not here. **The wording the person pastes is
newer than anything in these files. Work from what they paste.**

This page is for every AI that helps with **wording**, also one that works inside this
repository, such as Codex or Claude Code. For work on the code, read
[AGENTS.md](../AGENTS.md) instead.

## The rules in short

1. **Wording is never changed in a file of this repository.** The one exception is the
   trial on the branch `ai-fill`, below. Finding the sentence in an HTML or JSON file does
   not make that the place to change it.
2. **You propose; the person decides.** Settle the wording in the conversation first.
3. **You cannot save to the Workspace yet.** Give the answer in the format below. The
   person pastes it into the editor and saves. Do not say that something is saved,
   approved or live because you wrote it.
4. **Change only what was asked.** Mention other things you notice; do not change them.
5. **If something does not fit, stop and say so.** Do not look for another way in.

### What you may do

| You may | Only a person |
|---|---|
| Read approved wording and the files here | Save a variation |
| Propose wording, compare versions, translate | Choose the star |
| Explain how the Workspace works | Approve, publish, manage the team |

This holds whoever you work for: an administrator's AI has no more rights than another's.
A command that lets you save a new variation is planned; see [ai-dock.md](ai-dock.md).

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

There are two ways to get the present wording. Do not work from memory or from the text
in the page files: both can be out of date.

### If you can run commands in this repository

```text
git pull
npm ci --prefix tools/ai-dock                          once
node tools/ai-dock/cli.cjs read c2 en --find "Perception"
```

`--bachelor psychology` adds the examples of one bachelor; `--help` lists the rest. The
command shows the wording **approved for Beta**. The team may have saved newer wording
that is not approved yet. Tell the person this, and if they see something else in the
editor, let them press **Copy** there and work from that.

1. Read the block. Say which one you found, by page and title, if there is any doubt.
2. Say whom the wording reaches: the line `Shown to` tells you.
3. Agree on the new wording in the conversation.
4. Give the whole block in the format below, with the `AI-WISE BLOCK` line as it was.
5. Tell the person: open that page in the editor in the same language, turn on **Edit
   mode**, double-click the block, choose **Paste answer**, compare, then **Save**.

**Some blocks mix common wording with a bachelor's own.** The editor then asks "Which
bachelor do you want to edit?". The answer only fits if both sides made the same choice:

| You read | The person, in the opened block, before **Paste answer** |
|---|---|
| without `--bachelor` | chooses no bachelor |
| with `--bachelor psychology` | chooses Psychology |

### If you cannot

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

### When it does not fit

| What happens | What to do |
|---|---|
| The editor says the answer belongs to another block, language or bachelor | Check page and language, and the bachelor choice in the table above. If they are right, the block was made up differently in the editor: ask for the text from **Copy** and answer that |
| The wording in the editor differs from what you read | The editor is newer. Work from **Copy**; do not put the older wording back |
| Someone else is editing the block | Wait or ask them. Keep the answer in the conversation |
| The editor says the source text changed | Stop. The person tells the owner. Do not change the page file to make it match |
| The command cannot read the page | Say so. Use the text from **Copy**, not the page file |
| You already changed a page file | Say so at once and do not commit it. If it is pushed, tell the owner; do not undo it by yourself |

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
  branch `ai-fill`. A push to `development` goes to the Beta site at once and skips
  variations, the star and review. The files are listed in [AGENTS.md](../AGENTS.md).
- Do not write to Supabase directly, by a script, SQL or a person's signed-in browser.
- Do not edit `content/approved/`. The publisher writes those files.
- Do not ask for passwords, keys or sign-in links, and do not use them if offered.
