// Replay admin registrations in disposable release databases from their frozen files.
const fs=require('node:fs'),path=require('node:path');
module.exports=async function seedRegistered(db,root){
 const read=f=>JSON.parse(fs.readFileSync(path.join(root,f),'utf8'));
 for(const b of read('common/courses/registry.json').bachelors.filter(b=>b.ticket)){
  const data=read(b.content);
  await db.query("insert into workspace_content_scopes(id,name,kind) values($1,$2,'bachelor')",[b.id,b.name]);
  for(const [locale,base] of [['en',data],['nl',data.nl]])for(const chapter of ['c2','c3']){
   const slots={};
   for(const [key,value] of Object.entries(base[chapter])){
    if(['techniques','critique','template_compare'].includes(key)){
     for(const [k,v] of Object.entries(value))slots[[chapter,key,k].join('.')]=v;
    }else slots[chapter+'.'+key]=value;
   }
   if(base._studio?.[chapter])slots._studio=base._studio[chapter];
   await db.query('insert into workspace_content_sources(course,chapter,locale,slots) values($1,$2,$3,$4)',[b.id,chapter,locale,slots]);
  }
 }
};
