// Fixed fixtures. Never read a project URL, course catalogue, login or recovery record.
(() => {
  'use strict';
  const sample = document.querySelector('#practice-sample');
  const registry = {bachelors:[{id:'sample',name:'Practice'}],
    courses:[{id:'lesson',bachelor:'sample',short_name:'Sample',name:'Sample lesson'}]};
  function catalog(doc) {
    return [...doc.querySelectorAll('.hero, h3, .fn-card')].map((node,i)=>{
      const nodes = [...node.querySelectorAll('h2,p,.card-tag,.fn-card-title,.fn-card-body')].map(el=>el.firstChild);
      if (node.matches('h3')) nodes.push(node.firstChild);
      const fields = Object.fromEntries(nodes.map((n,k)=>['field'+k,n.nodeValue]));
      return {node,nodes,fields,path:'sample.block-'+i,title:nodes[0].nodeValue};
    });
  }
  const slots = Object.fromEntries(catalog(sample.content).map(b=>[b.path,b.fields]));
  // WebKit also suppresses parent-installed DOM listeners when the frame
  // sandbox disables scripts. Enforce a script-free sample via its own CSP
  // instead. Keep form submissions, popups and top navigation sandboxed.
  // Only this trusted, fixed template may be used as the source.
  const source = `<!doctype html><html lang="en"><head>
    <meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'none'; style-src 'unsafe-inline'; connect-src 'none'; frame-src 'none'; form-action 'none'; base-uri 'none'">
    </head><body>${sample.innerHTML}</body></html>`;
  document.querySelector('#lab-frame').sandbox.add('allow-scripts');
  window.AIWisePractice = {source,
    catalog,inputs:[registry,{c2:{slots}}]};
})();
