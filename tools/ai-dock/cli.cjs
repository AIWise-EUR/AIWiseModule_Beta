#!/usr/bin/env node
/* AI Dock, for the AI of a team member. Reads only; see docs/ai-dock.md. */
'use strict';
const {parseArgs} = require('node:util'), {read, LANGUAGES} = require('./page.cjs');

const HELP = `Reads the wording of a module page. Changes nothing.

  node tools/ai-dock/cli.cjs read <page> [language] [options]

  page                 home, c1, c2 or c3
  language             en (default) or nl
  --bachelor <id>      also the examples of one bachelor: psychology,
                       pedagogical-sciences, dpas or general
  --find <words>       only blocks that contain these words
  --json               for scripts: with the id and hash of every item

This is the wording approved for Beta. Variations the team saved but that are not
approved yet are not in it: they need a sign-in, which is not built yet.
Also left out: the larger examples and labels that the editor opens in a form of
their own, such as the C2 example cards and the S.A.T example.`;

const squash = value => value.replace(/\s+/g, ' ').trim().toLowerCase();
const textOf = block => squash(block.parts.map(part => part.pieces.map(piece => piece.text).join(' ')).join(' '));

function print(page) {
  const lines = ['# AI-Wise · ' + page.place + ' · ' + LANGUAGES[page.language] + ' · ' + (page.bachelor || 'wording shared by every bachelor'),
    '# Approved for Beta. Unapproved team variations are not included.', ...page.notices.map(notice => '# Note: ' + notice), ''];
  for (const block of page.blocks) {
    lines.push('# ' + block.place, '# Shown to: ' + block.audience);
    for (const {name, pieces} of block.parts) lines.push('# ' + pieces.map(piece => piece.id + (piece.look ? ' (' + piece.look + ')' : '')).join(', ') + ': ' + name);
    lines.push('AI-WISE BLOCK ' + block.code, ...block.parts.flatMap(part => part.pieces.map(piece => '[[' + piece.id + ']] ' + piece.text)), '[[end]]', '');
  }
  return lines.join('\n');
}

async function main(args) {
  const {values, positionals} = parseArgs({args, allowPositionals: true, options: {bachelor: {type: 'string'}, find: {type: 'string'}, json: {type: 'boolean'}, help: {type: 'boolean', short: 'h'}}});
  const [command, chapter, language, ...rest] = positionals;
  if (values.help || !command) return HELP;
  if (command !== 'read') throw Error('Unknown command: ' + command + '. Only read exists so far.');
  if (!chapter || rest.length) throw Error('Name one page, for example: read c2 en');
  const page = await read({chapter: chapter.toLowerCase(), language: language?.toLowerCase(), bachelor: values.bachelor});
  if (values.find !== undefined) {
    const wanted = squash(values.find);
    if (!wanted) throw Error('--find needs some words.');
    page.blocks = page.blocks.filter(block => textOf(block).includes(wanted));
    if (!page.blocks.length) throw Error('No block on this page contains “' + values.find + '”.' + (values.bachelor ? '' : ' Examples are only read with --bachelor.'));
  }
  return values.json ? JSON.stringify(page, null, 2) : print(page);
}

module.exports = {main, print};
if (require.main === module) main(process.argv.slice(2)).then(text => process.stdout.write(text + '\n'), error => { console.error(error.message); process.exitCode = 1; });
