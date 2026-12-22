// Static checks for the New workspace tutorial fixes of 2026-12-21 (Claude). The browser run is Codex's practice.browser.cjs.
const assert=require('node:assert/strict');
const {readFileSync}=require('node:fs');
const read=path=>readFileSync(path,'utf8');
const view=read('lab/group-view.js'), page=read('workspace/practice.html'), script=read('workspace/practice.js');
// A sample read before actions.js arrives has no page copy to add a card from.
assert.match(view,/if \(\(window\.AIWiseWorkspaceRecovery \|\| practice\) && document\.readyState === 'loading'\)/,'practice waits for every script');
assert.ok(page.indexOf('group-view.js')<page.indexOf('actions.js'),'actions.js still loads after the view, so the wait is needed');
// Undo must be able to step back over a restored practice save.
assert.match(view,/restore\(saved, keep\)/);
assert.match(script,/lab\.session\.restore\(structuredClone\(version\.sample\),true\)/);
// Show edits is a switch, not a dialog.
assert.match(script,/toggle\.onclick=\(\)=>show\(!showing\)/);
assert.doesNotMatch(script,/Practice edits','All changes/);
// The changed files reach browsers that cached the first release.
for(const name of ['group-view.js?v=practice-4','actions.js?v=practice-2','side-area.js?v=practice-2','practice.js?v=5','practice.css?v=5'])assert.ok(page.includes(name),name);
console.log('PASS practice fixes');
