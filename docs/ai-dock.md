# AI Dock: a member's own AI saves to the Workspace

Working record and handoff between Claude and Codex. Started 2026-12-27.
Read [Status](#status) and [Who does what](#who-does-what) before you start a step.

**Built so far:** the read command, on the branch `claude/ai-dock-read`, not on
`development`; and the first version described under [What exists](#what-exists).

## The idea

A member talks to their own AI (Codex or Claude Code), settles the wording there, and
says "put it in". The AI saves it as a new variation. The Workspace shows it as that
member's AI. From there it is the same as an edit typed by hand: a person moves the
star, an administrator approves and publishes.

The owner's words: “각자의 ai 에서 텍스트나 이런 내용을 확정하고, 바로 그 대화창에서
플러그인해서”, shown in the Workspace as “누구의 ai”, “수동으로 편집을 하는 것과 같은
형식으로”; and “프론트 엔드로 사람이 하나 백엔드로 ai 가 하나”.

So the AI Dock is not a chat panel. It is a small command that the AI runs on the
member's computer.

## Decisions

"Owner" is what the owner said. "Proposed" is Claude's proposal in the same
conversation: explained to the owner, not objected to, not separately confirmed.

| # | Decision | Source |
|---|---|---|
| 1 | The conversation with one's own AI is where wording is settled; the Workspace is where it arrives | Owner |
| 2 | The result is a normal edit, labelled with whose AI made it | Owner |
| 3 | Start with Codex and Claude Code; ordinary ChatGPT chat is not a target | Owner raised it as the most reliable choice; Claude agreed |
| 4 | Save to Supabase through the function the editor uses, not by editing page files on GitHub | Proposed |
| 5 | A command in this repository. No MCP server in the first version | Proposed |
| 6 | The AI only adds new variations. It never overwrites one, moves a star, approves or publishes | Proposed |
| 7 | Wording only. Layout and labels come later | Proposed |
| 8 | When a save is refused, the AI stops, shows the difference and asks | Proposed |

## Why not edit the page files

The owner first described this as editing on GitHub. A saved edit is not on GitHub: the
Save button writes to Supabase and leaves the repository as it is. Changing wording in
`common/*.html` instead would:

- create no variation, so nobody's name, no star and no review;
- change the source text, so saved variations of that text no longer match and are
  refused with "Source text changed";
- deploy to Beta on push, while Beta reads approved wording from Supabase, so the change
  may not even show.

## How it fits together

```text
Person: editor, Save ──────────────┐
                                   ├─> workspace_wording ─> variation ─> star ─> approval
AI: command on the member's Mac/PC ┘   (Supabase)                       (people only)
```

GitHub hands out the command and the guide. Wording does not pass through GitHub.

Each member needs an active Workspace account, which editing members already have, and
Codex or Claude Code. They do not need a supabase.com account or write access to this
repository.

### What `workspace_wording` already does

Read from [WORDING_SETUP.sql](../supabase/WORDING_SETUP.sql) on 2026-12-27.

| Request | Answer |
|---|---|
| `page` | Saved options of one chapter, language and scope. No key needed |
| `load` | Options, version and star of one item |
| `acquire`, `status`, `touch`, `release` | The editing key of a block |
| `save` | Needs the key (`lease`), `version`, `base_hash`, `request_id` and `words`. An empty `option_id` makes a new option |
| `star` | Moves the star. **The AI must not reach this** |

An item is `chapter`, `locale`, `scope` and `item_key`. `base_hash` is the SHA-256 of
`[item id, field keys, original wording]`, made in the browser by `identity()` in
`workspace/wording-options.js`. The item ids come from `lab/group-model.js`. The command
has to arrive at the same ids and hashes.

### Conflicts

| Case | What happens | Exists |
|---|---|---|
| Someone else has the block open | No key, no save. The AI says who has it | Yes, on the server |
| The member has it open in their own editor | Same: a second key is not given, even to the same account | Yes, on the server |
| Someone saved during the conversation | Refused: "Someone changed this item". Read again, show the difference, ask | Refusal yes; the rest is for the command |
| The AI would overwrite wording | Always a new option; `option_id` stays empty | To build, also on the server |
| The page source changed | Refused: "Source text changed". The AI stops | Yes. Moving old variations to a new source is a separate, open problem |

A key lasts 30 minutes. The command takes it just before saving and always releases it,
also after a failure.

## Signing in, and telling the AI from the person

Use Supabase Auth as an OAuth 2.1 server with PKCE. The command opens the browser once,
the member signs in to the Workspace and allows the connection, and later saves need no
browser. The AI never sees the password.

A token issued this way carries a `client_id`; a normal Workspace sign-in has none
([Supabase: token security](https://supabase.com/docs/guides/auth/oauth-server/token-security)).
The server can therefore label the save as an AI's and refuse what an AI may not do. It
cannot tell Codex from Claude Code; the command sends that name itself.

- The OAuth server is in beta, on all plans, without a separate charge (Supabase docs,
  read 2026-12-27).
- It needs a consent page in the Workspace.
- **An OAuth token has the member's full rights unless the server says otherwise.** If
  an administrator connects an AI, every function and table that administrator can use is
  open to it. Hiding `star` in the command is not enough. Refuse tokens with a
  `client_id` everywhere except the calls listed below. This comes before any live use.
- Keep tokens in the system keychain or a file outside the repository. Never commit them.

### What the AI may do

| Allowed | Refused by the server |
|---|---|
| `capabilities`, `page`, `load` | `star` |
| `status`, `acquire`, `touch`, `release` | `revoke` |
| `save` with an empty `option_id` | `save` over an existing option |
| | Closing, approval, publishing, layouts, team management, everything else |

## The agreement between the two halves

So that both can be built at the same time. Change it here first, then in code.

1. The command calls `workspace_wording` with the same request the editor sends. No second
   writer.
2. `save` carries one extra field, `agent`: `codex` or `claude-code`. The server accepts
   it only on a token with a `client_id`.
3. Each option in the answers of `page` and `load` gains `ai`: `null` for a person,
   otherwise `{"agent": "codex"}`. The name of the member comes from the account, as now.
4. Until the server half exists, the command only reads.

The command, of which only `read` exists; the other names are not final:

```text
node tools/ai-dock/cli.cjs read c2 en        wording now, with numbers
node tools/ai-dock/cli.cjs login
node tools/ai-dock/cli.cjs save answer.txt   adds new variations
```

The text format is the one in [ai-guide.md](ai-guide.md#the-answer-format), which
`workspace/ai-dock.js` already reads and checks. Reuse it.

## Status

| # | Step | State |
|---|---|---|
| 1 | Concept, save path, conflict rules, references | Recorded here 2026-12-27; proposed points await the owner |
| 2 | Read command: same item ids, hashes and wording as the editor | Built 2026-12-27 (Claude) on `claude/ai-dock-read`; not reviewed, not on `development`; [notes](#the-read-command) |
| 3 | Server: label, allowed calls, refusal of everything else, tests | Not started |
| 4 | Sign-in: consent page and `login` | Postponed by the owner, 2026-12-27 |
| 5 | Save command against a disposable database | Not started; needs 2, 3 and 4 |
| 6 | "AI" label in the variations list and the home feed | Not started; needs 3 |
| 7 | Guides: split in `AGENTS.md`, permissions in `ai-guide.md`, `CLAUDE.md` | Written 2026-12-27 (Claude) on `claude/ai-dock-guides`; not reviewed, not on `development` |
| 8 | One block from start to finish with the owner's account | Not started; needs 5 and the owner's SQL |

## Who does what

Proposed on 2026-12-27 so that both can work at once. Steps 2 and 3 do not wait for each
other. Before starting, set the step to "In progress (name, date)" in the table above and
push that line. If a step is already taken, choose another.

| | Claude | Codex |
|---|---|---|
| Start with | Step 2, read command | Step 3, server |
| Then | Step 4, `login`; step 5 | Step 4, consent page; step 6 |
| Files | `tools/`, its tests | new `supabase/AI_DOCK_SETUP.sql` and `.md`, `supabase/tests/`, new consent page in `workspace/`, `workspace/version-cards.js`, `workspace/home-feed.js` |
| Later | Step 7 | |

- Branches: `claude/ai-dock-…` and `codex/ai-dock-…`, from the latest `development`.
- **Shared, one at a time:** this page, `AGENTS.md`, `docs/course-structure.md`,
  `workspace/ai-dock.js`, `workspace/wording-options.js`, `lab/group-model.js`. Say so
  under Status before changing one.
- Do not push unfinished work to `development`: it deploys at once.
- Step 3 changes a function that `WORDING_SETUP.sql` also defines. Running that file
  again must not remove the refusal. Settle in step 3 how, and test it.
- The owner applies SQL and dashboard settings. Neither agent does.

### Done means

- **Step 2:** for every wording item on the four pages, in English and Dutch, for each
  bachelor, the id and `base_hash` equal the editor's. A mismatch fails the test.
- **Step 3:** with an AI token of a member and of an administrator, each allowed call
  works and every other public function and table refuses. Without `client_id`, all
  behaves as before.
- **Step 5:** the five conflict cases above are tested, and the key is released after each.

## The read command

`tools/ai-dock/`, on the branch `claude/ai-dock-read`. Once: `npm ci --prefix
tools/ai-dock`. Then `read <page> [language]`, with `--bachelor <id>` for the examples of
one bachelor, `--find <words>` for one block, and `--json` for ids and hashes.

- It runs the page's own scripts on the page file in the local copy of the repository, and
  reads approved wording from Supabase with the public key, as the Beta site does. No
  sign-in. It sends nothing else and writes nothing.
- **It does not show variations the team saved but that are not approved.** That needs
  step 4. Until then an AI may be looking at older wording than the editor shows.
- Left out: examples and labels the editor opens in a form of their own (C2 cards, S.A.T).
- An old copy of the repository can give ids that no longer match. `git pull` first.
- Without a connection it stops. It does not fall back to the copy in `content/approved/`.
- `workspace/ai-dock.js` exports one more function, `describe`. Nothing else in the editor
  changed.

Checked: `workspace/tests/ai-dock-read.browser.cjs` opens the real editor in Chrome for 4
pages, 2 languages and 4 bachelors and compares id, hash, wording and numbering of 4,016
parts; all equal. With the hash changed on purpose, all 32 fail. It is part of
`checks/run-editor-browser.sh`. All 83 files of `checks/run-tests.sh` passed. Not checked:
Windows, a use by Codex, and the other browser checks.

## References on GitHub

Read on 2026-12-27: descriptions and selected files. Nothing was installed or run.

| Project | Take | Leave |
|---|---|---|
| [EmDash](https://github.com/emdash-cms/emdash), MIT | A CMS run by AI from the command line: `login`, `content get`, `content update --rev`, and a skill file that explains them. See `packages/core/src/cli` and `skills/emdash-cli/SKILL.md` | It publishes on save by default |
| [Proof SDK](https://github.com/EveryInc/proof-sdk), MIT | `by: "ai:codex"` on every write, base revision, idempotency key. `docs/PROVENANCE-SPEC-v2.md` separates who had the idea from who typed it | The editor and its server |
| [supabase-oauth-client](https://github.com/korkje/supabase-oauth-client), MIT | The order of the sign-in steps with Supabase as the OAuth server | The package: no visible use, so read it, do not depend on it |
| [clerk/cli-auth-example](https://github.com/clerk/cli-auth-example), no licence shown | The idea of a one-time local callback and keychain storage | Its code: do not copy without a licence |

If code is taken over, add it to [third-party.md](third-party.md).

## What exists

The first version, 2026-12-17: copy and paste between the editor and any AI, and a trial
for C2 English on the branch `ai-fill`. See [workspace-rebuild.md](workspace-rebuild.md).
Both stay as they are. Whether `ai-fill` is retired once saving works is open.

## Found while preparing this, not fixed

- `ai-guide.md` sends an AI that changes this repository to `AGENTS.md`, and `AGENTS.md`
  does not say that wording is not to be changed in the page files. Step 7.
- `supabase/TEAM_ACCESS_SETUP.md` says members cannot edit. `WORDING_SETUP.md` and the save
  function let active members save.
- `ai-guide.md` has no team rules yet, and little on the teaching aims. The owner supplies
  these. This repository is public.
- `development` has no branch protection, so written rules do not stop an AI that has
  write access.

## Open, for the owner

1. Are the proposed decisions 4 to 8 right?
2. Is the label "name · AI", or should it also name Codex or Claude Code?
3. When a person decided the wording and the AI only entered it, is it still marked AI?
   The proposal is yes: it shows how it came in.

## Log

- 2026-12-27 (Claude) Recorded the owner's concept, the save path, conflict rules,
  references and a division of work with Codex. No code, SQL or setting changed.
- 2026-12-27 (Claude) Step 2: the read command, commit `79ef07e` on `claude/ai-dock-read`.
  Saving is not in it. No SQL, function or setting changed.
- 2026-12-27 (Claude) Step 7: the wording rules, commit `08755e8` on `claude/ai-dock-guides`,
  which contains `claude/ai-dock-read`. The owner put sign-in off, so until then the
  person pastes the answer into the editor. Tried in the real editor with local data:
  an answer to a block that mixes common and bachelor wording is only accepted when the
  bachelor chosen in the popup is the one given to `read`; the guide says so.
