// The approved wording in this repository, in the form Supabase returns it. For the AI Dock checks.
const fs=require('node:fs'),path=require('node:path');
const root=path.resolve(__dirname,'../../content/approved');
exports.rows=(scope,locale)=>['c1','c2','c3','map','home'].map(chapter=>path.join(root,locale,scope,chapter+'.json')).filter(fs.existsSync).map(file=>JSON.parse(fs.readFileSync(file,'utf8')));
