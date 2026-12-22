// The New workspace tutorial guide: for each thing the editor does, what to press, what comes of it, and a try on the sample.
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const read=name=>fs.readFileSync(path.join(__dirname,'..',name),'utf8');
const page=read('practice.html'), code=read('practice.js'), css=read('practice.css');

// Public name and bookmarked path stay consistent at both entry points.
for(const file of ['index.html','editor.html']){
  assert.match(read(file),/<a href="practice.html"[^>]*>New workspace tutorial ↗<\/a>/);
}
assert.match(page,/<title>New workspace tutorial · AI-Wise Workspace<\/title>/);
assert.match(page,/<small>New workspace tutorial<\/small>/);

// The guide stands beside the sample, inside the same row, and can be brought back after hiding.
assert.match(page,/<iframe id="lab-frame"[^>]*><\/iframe>\s*<aside id="practice-guide" aria-label="New workspace tutorial"><\/aside>\s*<button type="button" id="practice-guide-open" hidden>Guide<\/button>/);
assert.match(css,/#practice-guide\{[^}]*flex:0 0 300px/);
assert.match(css,/#practice-guide\[hidden\]\{display:none\}/);

// One step for each thing to learn, in the order an author meets them.
const keys=[...code.matchAll(/\{key:'([a-z]+)',title:'/g)].map(match=>match[1]);
assert.deepEqual(keys,['words','undo','add','move','off','show','save','restore','review']);

// Every step says how, shows a result, and points at something to press.
const steps=code.slice(code.indexOf('const steps=['),code.indexOf('const finished='));
for(const key of keys){
  const step=steps.slice(steps.indexOf("{key:'"+key+"'"));
  const own=step.slice(0,step.indexOf('}',step.indexOf('example:'))+1);
  for(const part of ['how:[','target:()=>','example:['])assert.ok(own.includes(part),key+' '+part);
}

// A step is done by doing it on the sample: the practice actions report, and the list of operations is read.
for(const key of ['save','restore','review','show'])assert.ok(code.includes("done('"+key+"')"),key);
assert.ok(code.includes("for(const type of ['words','add','move','off'])"));
assert.ok(code.includes("by('lab-undo').addEventListener('click',()=>done('undo'))"));

// Nothing of the guide is kept after the tab: no storage.
assert.ok(!/localStorage|sessionStorage|indexedDB/.test(code));

// The pointer never takes a click, and stands still for people who ask for less motion.
assert.match(css,/\.practice-ring\{[^}]*pointer-events:none/);
assert.match(css,/prefers-reduced-motion:reduce\)\{\.practice-ring\{animation:none\}\}/);
console.log('practice guide: ok');
