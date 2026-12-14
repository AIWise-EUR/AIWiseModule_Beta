// Dashboard deployment: see supabase/WORKSPACE_COURSES_SETUP.md. No service-role key needed.
import { Buffer } from 'node:buffer';
import { createPrivateKey, sign } from 'node:crypto';

const OWNER = 'AIWise-EUR', REPO = 'AIWiseModule_Beta', BRANCH = 'development';
const BASE = `/repos/${OWNER}/${REPO}`, PATH = 'common/courses/registry.json';
const SHA = /^[a-f0-9]{40}$/, ID = /^[a-z][a-z0-9-]{0,39}$/;
const reserved = new Set(['new', 'edit', 'common', 'constructor', 'prototype']);
class CourseError extends Error {
  code: string; status: number; field: string;
  constructor(code: string, status = 400, field = '') { super(code); this.code = code; this.status = status; this.field = field; }
}
type Course = {bachelor: string; id: string; short_name: string; name: string};
type Dependencies = {env: (name: string) => string | undefined; fetch: typeof fetch; now: () => number};
const label = (value: unknown, max: number) => typeof value === 'string' && value.trim() === value && value.length > 0 && value.length <= max && !/[\u0000-\u001f\u007f]/.test(value);
export function courseInput(value: any): Course {
  if (!value || typeof value !== 'object' || Array.isArray(value) || Object.keys(value).sort().join(',') !== 'bachelor,id,name,short_name') throw new CourseError('invalid_request');
  if ((typeof value.bachelor !== 'string' || !ID.test(value.bachelor))) throw new CourseError('bachelor_required', 400, 'bachelor');
  if ((typeof value.id !== 'string' || !ID.test(value.id)) || reserved.has(value.id)) throw new CourseError('invalid_course_id', 400, 'id');
  if (!label(value.short_name, 40)) throw new CourseError('invalid_short_name', 400, 'short_name');
  if (!label(value.name, 160)) throw new CourseError('invalid_course_name', 400, 'name');
  return value;
}
function validateRegistry(raw: any) {
  const bachelors = new Set(), courses = new Set();
  if (raw?.schema !== 1 || !Array.isArray(raw.bachelors) || !raw.bachelors.length || !Array.isArray(raw.courses)) throw new CourseError('invalid_registry', 502);
  for (const b of raw.bachelors) {
    if ((typeof b?.id !== 'string' || !ID.test(b.id)) || b.id === 'common' || bachelors.has(b.id) || !label(b.name, 160) || !label(b.content, 160)) throw new CourseError('invalid_registry', 502);
    bachelors.add(b.id);
  }
  for (const c of raw.courses) {
    const key = c?.bachelor + '.' + c?.id;
    if (!bachelors.has(c?.bachelor) || (typeof c?.id !== 'string' || !ID.test(c.id)) || courses.has(key) || !label(c?.name, 160) || !label(c?.short_name, 160)) throw new CourseError('invalid_registry', 502);
    courses.add(key);
  }
  return raw;
}
// Rebuild nested renderer data from the same four validated rows the DB activates.
export function exampleFile(rows: any[], course: Course) {
  const data: any = {course:{id:course.bachelor,short_name:course.short_name,full_name:course.name},nl:{}};
  if (!Array.isArray(rows) || rows.length !== 4) throw new CourseError('source_unavailable');
  for (const {chapter,locale,slots} of rows) {
    const root = locale === 'nl' ? data.nl : data;
    if (!['en','nl'].includes(locale) || !['c2','c3'].includes(chapter) || root[chapter]) throw new CourseError('source_unavailable');
    root[chapter] = {};
    for (const [key,value] of Object.entries(slots)) {
      if (key === '_studio') { (root._studio ??= {})[chapter] = value; continue; }
      const path = key.split('.');
      if (path.length < 2 || path[0] !== chapter || path.some(k=>!/^[a-z][a-z0-9_]*$/.test(k) || reserved.has(k))) throw new CourseError('source_unavailable');
      let parent = root;
      for (const k of path.slice(0,-1)) parent = parent[k] ??= {};
      parent[path.at(-1)!] = value;
    }
  }
  return JSON.stringify(data,null,2)+'\n';
}
export function createHandler(deps: Dependencies) {
  async function request(url: string, init: RequestInit = {}) {
    try { return await deps.fetch(url, {...init, redirect: 'error', signal: AbortSignal.timeout(10000)}); }
    catch { throw new CourseError('connection_unavailable', 503); }
  }
  return async (req: Request): Promise<Response> => {
    const origin = req.headers.get('Origin');
    const headers: Record<string, string> = {'Content-Type': 'application/json', 'Cache-Control': 'no-store', Vary: 'Origin'};
    if (origin === 'https://aiwise-eur.github.io' || origin === 'https://supabase.com') Object.assign(headers, {
      'Access-Control-Allow-Origin': origin, 'Access-Control-Allow-Headers': 'authorization,apikey,content-type,x-client-info', 'Access-Control-Allow-Methods': 'POST,OPTIONS',
    });
    const reply = (body: unknown, status = 200) => new Response(JSON.stringify(body), {status, headers});
    if (origin && !headers['Access-Control-Allow-Origin']) return reply({ok: false, code: 'origin_not_allowed'}, 403);
    if (req.method === 'OPTIONS') return new Response(null, {status: 204, headers});
    if (req.method !== 'POST') return reply({ok: false, code: 'method_not_allowed'}, 405);
    let token = '';
    try {
      const url = deps.env('SUPABASE_URL')?.replace(/\/$/, '');
      let publicKey = deps.env('SUPABASE_ANON_KEY');
      try { publicKey = JSON.parse(deps.env('SUPABASE_PUBLISHABLE_KEYS') || '{}').default || publicKey; } catch { /* Legacy runtime. */ }
      if (!url || !/^https:\/\/[a-z0-9]+\.supabase\.co$/.test(url) || !publicKey) throw new CourseError('setup_required', 503);
      const authorization = req.headers.get('Authorization') || '';
      if (!/^Bearer [\w-]+\.[\w-]+\.[\w-]+$/i.test(authorization)) throw new CourseError('sign_in_required', 401);
      const userHeaders = {apikey: publicKey, Authorization: authorization, 'Content-Type': 'application/json'};
      async function requireAdmin() {
        const auth = await request(url + '/auth/v1/user', {headers: userHeaders});
        if (!auth.ok) throw new CourseError('sign_in_required', 401);
        const user = await auth.json();
        if (!user?.id || user.is_anonymous) throw new CourseError('sign_in_required', 401);
        const role = await request(url + '/rest/v1/rpc/workspace_role', {method: 'POST', headers: userHeaders, body: '{}'});
        if (!role.ok || await role.json() !== 'admin') throw new CourseError('administrator_required', 403);
      }
      await requireAdmin();
      const text = await req.text();
      if (text.length > 3000) throw new CourseError('invalid_request');
      let input;
      try { input = JSON.parse(text); } catch { throw new CourseError('invalid_request'); }
      if (!input || !['load', 'create', 'update', 'provision'].includes(input.action)) throw new CourseError('invalid_request');
      const mutation = input.action !== 'load', provision = input.action === 'provision';
      if (Object.keys(input).sort().join(',') !== (provision ? 'action,course,expected_sha,mode,source,title' : mutation ? 'action,course,expected_sha' : 'action')) throw new CourseError('invalid_request');
      const course = mutation ? courseInput(input.course) : null;
      if (mutation && !SHA.test(input.expected_sha || '')) throw new CourseError('refresh_required', 409);
      async function github(path: string, init: RequestInit = {}, jwt = '') {
        const res = await request('https://api.github.com' + path, {...init, headers: {
          Accept: 'application/vnd.github+json', Authorization: 'Bearer ' + (jwt || token),
          'X-GitHub-Api-Version': '2026-03-10', 'User-Agent': 'AIWise-Course-Registry', 'Content-Type': 'application/json',
        }});
        if (!res.ok) throw new CourseError([409, 422].includes(res.status) ? 'registry_conflict' : 'github_unavailable', [409, 422].includes(res.status) ? 409 : 503);
        return res.status === 204 ? null : res.json();
      }
      const clientId = deps.env('AIWISE_GITHUB_CLIENT_ID')?.trim();
      const pem = deps.env('AIWISE_GITHUB_PRIVATE_KEY')?.trim().replace(/\\n/g, '\n');
      if (!clientId || !pem) throw new CourseError('setup_required', 503);
      let jwt;
      try {
        const key = createPrivateKey(pem), now = Math.floor(deps.now() / 1000);
        if (key.asymmetricKeyType !== 'rsa') throw Error();
        const encode = (v: unknown) => Buffer.from(JSON.stringify(v)).toString('base64url');
        const unsigned = `${encode({alg: 'RS256', typ: 'JWT'})}.${encode({iss: clientId, iat: now - 60, exp: now + 540})}`;
        jwt = unsigned + '.' + sign('RSA-SHA256', Buffer.from(unsigned), key).toString('base64url');
      } catch { throw new CourseError('setup_required', 503); }
      const install = await github(`/orgs/${OWNER}/installation`, {}, jwt);
      if (!Number.isSafeInteger(install?.id) || install.id <= 0 || install.account?.login?.toLowerCase() !== OWNER.toLowerCase() || install.account?.type !== 'Organization' || install.suspended_at || install.permissions?.contents !== 'write') throw new CourseError('setup_required', 503);
      const access = await github(`/app/installations/${install.id}/access_tokens`, {method: 'POST', body: JSON.stringify({repositories: [REPO], permissions: {contents: 'write'}})}, jwt);
      if (typeof access?.token !== 'string' || !access.token) throw new CourseError('github_unavailable', 503);
      token = access.token;
      // Read the head first. A concurrent update makes the final non-force ref update fail.
      const head = provision ? await github(BASE + '/commits/' + BRANCH) : null;
      const blob = await github(`${BASE}/contents/${PATH}?ref=${BRANCH}`);
      if (!SHA.test(blob?.sha) || blob.encoding !== 'base64' || typeof blob.content !== 'string' || blob.content.length > 1400000) throw new CourseError('invalid_registry', 502);
      let raw;
      try { raw = validateRegistry(JSON.parse(Buffer.from(blob.content, 'base64').toString('utf8'))); }
      catch { throw new CourseError('invalid_registry', 502); }
      async function examples(payload: object) {
        const res = await request(url + '/rest/v1/rpc/workspace_register_examples', {
          method:'POST',headers:userHeaders,body:JSON.stringify({p_request:payload})
        });
        if (!res.ok) throw new CourseError(res.status===404?'examples_setup':'source_unavailable',409);
        return res.json();
      }
      async function activate(id:string,ticket:string) {
        try {
          if ((await examples({action:'activate',id,ticket})).active !== true) throw Error();
        } catch { throw new CourseError('activation_pending',503); }
      }
      let ready=false;
      if (!course) {
        // A lost response after committing to GitHub can be repaired by Refresh.
        try {
          const status=await examples({action:'status'});
          ready=status?.version===1;
          for (const b of raw.bachelors) if (b.ticket && status?.pending?.includes(b.ticket)) await activate(b.id,b.ticket);
        } catch (error) {
          if (error instanceof CourseError && error.code==='activation_pending') throw error;
        }
      }
      const result = (sha: string, commit: string | null = null) => ({ok: true, capability: 'workspace-courses-v1', examples:ready, registry: raw, sha, commit});
      if (!course) return reply(result(blob.sha));
      if (provision) {
        const id=course.bachelor;
        if (id!==course.id || reserved.has(id) || !label(input.title,80) ||
          !['independent','copy'].includes(input.mode) || (input.mode==='independent' && input.source!=='general') ||
          !raw.bachelors.some((b:any)=>b.id===input.source)) throw new CourseError('invalid_request');
        const prior=raw.bachelors.find((b:any)=>b.id===id);
        if (prior?.ticket && prior.name===input.title && prior.seed===input.source && prior.mode===input.mode &&
            raw.courses.some((c:any)=>c.bachelor===id && c.id===id && c.name===course.name && c.short_name===course.short_name)) {
          await activate(id,prior.ticket);
          return reply(result(blob.sha));
        }
        if (prior || raw.bachelors.some((b:any)=>b.aliases?.includes(id)) || raw.courses.some((c:any)=>c.aliases?.includes(id)))
          throw new CourseError('scope_exists',409,'id');
        if (input.expected_sha!==blob.sha || !SHA.test(head?.sha) || !SHA.test(head?.commit?.tree?.sha)) throw new CourseError('registry_conflict',409);
        await requireAdmin();
        const {ticket,rows}=await examples({action:'prepare',id,title:input.title,source:input.source,mode:input.mode});
        if (!/^[a-f0-9-]{36}$/.test(ticket)) throw new CourseError('source_unavailable');
        const content='course-specific/registered/'+ticket+'.json';
        raw.bachelors.push({id,name:input.title,content,aliases:[],ticket,seed:input.source,mode:input.mode});
        raw.courses.push(course);
        const post=(path:string,body:object,method='POST')=>github(BASE+'/git/'+path,{method,body:JSON.stringify(body)});
        const {sha}=await post('blobs',{content:JSON.stringify(raw,null,2)+'\n',encoding:'utf-8'});
        if (!SHA.test(sha)) throw new CourseError('save_unconfirmed',502);
        const tree=await post('trees',{base_tree:head.commit.tree.sha,tree:[
          {path:PATH,mode:'100644',type:'blob',sha},
          {path:content,mode:'100644',type:'blob',content:exampleFile(rows,course)}
        ]});
        if (!SHA.test(tree?.sha) || !SHA.test(sha)) throw new CourseError('save_unconfirmed',502);
        const commit=await post('commits',{message:'Register course with independent examples',tree:tree.sha,parents:[head.sha]});
        if (!SHA.test(commit?.sha)) throw new CourseError('save_unconfirmed',502);
        await requireAdmin();
        const saved=await post('refs/heads/'+BRANCH,{sha:commit.sha,force:false},'PATCH');
        if (saved?.object?.sha!==commit.sha) throw new CourseError('save_unconfirmed',502);
        await activate(id,ticket);
        return reply(result(sha,commit.sha));
      }
      if (!raw.bachelors.some((b: any) => b.id === course.bachelor)) throw new CourseError('unknown_bachelor', 400, 'bachelor');
      const existing = raw.courses.find((c: any) => c.bachelor === course.bachelor && c.id === course.id);
      // Lost-response retries are safe; preserve existing aliases and activity metadata.
      if (existing?.name === course.name && existing.short_name === course.short_name) return reply(result(blob.sha));
      if (input.expected_sha !== blob.sha) throw new CourseError('registry_conflict', 409);
      if (input.action === 'create' && existing) throw new CourseError('course_exists', 409, 'id');
      if (input.action === 'update' && !existing) throw new CourseError('course_missing', 409);
      if (existing) Object.assign(existing, {name: course.name, short_name: course.short_name});
      else raw.courses.push(course);
      await requireAdmin();
      const saved = await github(`${BASE}/contents/${PATH}`, {method: 'PUT', body: JSON.stringify({
        message: input.action === 'create' ? 'Register Workspace course' : 'Update Workspace course names',
        branch: BRANCH, sha: blob.sha, content: Buffer.from(JSON.stringify(raw, null, 2) + '\n').toString('base64'),
      })});
      if (!SHA.test(saved?.content?.sha) || !SHA.test(saved?.commit?.sha)) throw new CourseError('save_unconfirmed', 502);
      return reply(result(saved.content.sha, saved.commit.sha));
    } catch (e) {
      const error = e instanceof CourseError ? e : new CourseError('connection_unavailable', 503);
      return reply({ok: false, code: error.code, field: error.field}, error.status);
    } finally {
      if (token) try { await request('https://api.github.com/installation/token', {method: 'DELETE', headers: {Authorization: 'Bearer ' + token, 'X-GitHub-Api-Version': '2026-03-10'}}); } catch { /* Short-lived installation token. */ }
    }
  };
}
if (typeof Deno !== 'undefined') Deno.serve(createHandler({env: name => Deno.env.get(name), fetch, now: Date.now}));
