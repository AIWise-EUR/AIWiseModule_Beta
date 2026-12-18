/* Administrator-only, read-only view of what the Workspace needs from Supabase and
   GitHub. Nothing here writes, approves, retries or publishes. Each result carries
   a stable code so a problem can be reported without describing the screen. */
(() => {
  'use strict';
  const esc = value => String(value ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const repo = 'https://github.com/AIWise-EUR/AIWiseModule_Beta';
  const note = file => ({label: 'supabase/' + file, href: repo + '/blob/development/supabase/' + file});
  const record = file => ({label: 'docs/' + file, href: repo + '/blob/development/docs/' + file});
  const owner = 'SQL and Edge Functions are applied by the project owner in the Supabase dashboard.';

  // One entry per flag in workspace_studio_capabilities(): what stops working without it.
  const features = [
    {flag: 'blocks', name: 'Boxes and text formatting', affects: 'Adding boxes and formatting text in the editor.', note: 'STUDIO_BLOCKS_SETUP.md'},
    {flag: 'sat_phases', name: 'S.A.T cycle editing', affects: 'Adding and deleting S.A.T cycles in Course examples.', note: 'SAT_PHASE_EDITING_SETUP.md'},
    {flag: 'approval_merge', name: 'Item-by-item approval', affects: 'Comparing changes in Final review.', note: 'CONTROL_TOWER_APPROVAL_SETUP.md'},
    {flag: 'example_boxes', name: 'Boxes per example', affects: 'The fourth section and added boxes on individual C2 examples.', note: 'EXAMPLE_BOXES_SETUP.md'},
    {flag: 'bidirectional_layout', name: 'English and Dutch layout sync', affects: 'Structural edits from the Dutch editor and two-language approval.', note: 'BIDIRECTIONAL_LAYOUT_SETUP.md'},
  ];
  const missingCodes = ['PGRST202', 'PGRST205', '42883', '42P01', '42703'];

  // Turns any failure into one of four causes a person can act on.
  function cause(error) {
    const status = error?.context?.status ?? error?.status;
    if (missingCodes.includes(error?.code) || status === 404) return 'not-installed';
    if (error?.code === '42501' || status === 401 || status === 403) return 'no-access';
    if (error?.name === 'AbortError' || error?.name === 'TypeError' || /network|fetch|timed out/i.test(error?.message || '')) return 'unreachable';
    return 'unexpected';
  }
  const causeText = {
    'not-installed': 'The server part is not installed.',
    'no-access': 'The server refused this account.',
    'unreachable': 'The server could not be reached from this browser.',
    'unexpected': 'The server gave an unexpected answer.',
  };
  const ok = (code, title, detail) => ({code, title, status: 'ok', detail});
  const problem = (code, title, detail, action, link) => ({code, title, status: 'problem', detail, action, link});
  const unknown = (code, title, detail, action) => ({code, title, status: 'unknown', detail, action});
  // A check that cannot reach its source is "unknown", never "ok" and never a setup problem.
  function failed(code, title, error, installed) {
    const why = cause(error);
    if (why === 'not-installed' && installed) return problem(code + '.' + why, title, causeText[why], installed.action + ' ' + owner, installed.link);
    if (why === 'no-access') return problem(code + '.' + why, title, causeText[why], 'Reopen your account to confirm administrator access, then run the checks again.');
    return unknown(code + '.' + why, title, causeText[why], 'Check the connection and run the checks again. If it persists, send this report to the project owner.');
  }

  /* Checks take an `io` object so they can run against a simulated backend in tests:
     rpc(name) and rows(table, columns, filter) resolve to data or reject with the
     server's error; invoke(name, body), json(url), text(url), registry(), page(). */
  async function connection(io) {
    const title = 'Supabase is reachable';
    try { await io.connection(); return ok('connection', title, 'The project answers with the public browser key.'); }
    catch (error) { return unknown('connection.unreachable', title, error?.message || causeText.unreachable, 'Check your connection and run the checks again. Nothing below can be trusted until this passes.'); }
  }

  async function capabilities(io) {
    let report;
    try { report = await io.rpc('workspace_studio_capabilities'); }
    catch (error) {
      return features.map(f => failed('capability.' + f.flag, f.name, error, {action: 'Apply ' + f.note.replace('.md', '.sql') + ' as described in the setup note.', link: note(f.note)}));
    }
    return features.map(f => {
      const code = 'capability.' + f.flag;
      if (report?.[f.flag] === 1) return ok(code, f.name, 'Switched on.');
      const absent = !report || !Object.hasOwn(report, f.flag);
      return problem(code + (absent ? '.absent' : '.off'), f.name,
        (absent ? 'The capability report has no entry for this. An older setup script was probably run after a newer one and replaced the whole report. ' : 'Switched off: the server part it depends on is not installed. ') + 'Affected: ' + f.affects,
        'Follow the setup note. ' + owner, note(f.note));
    });
  }

  async function scopes(io) {
    const title = 'Bachelors match the course registry';
    try {
      const rows = await io.rows('workspace_content_scopes', 'id,kind,name,retired');
      const live = rows.filter(r => r.kind === 'bachelor' && !r.retired).map(r => r.id + ' = ' + r.name).sort();
      const listed = io.registry().bachelors.map(b => b.id + ' = ' + b.name).sort();
      if (!rows.some(r => r.id === 'common')) return problem('scopes.common-missing', title, 'The database has no "common" content area.', 'Apply CONTENT_SCOPES_SETUP.sql. ' + owner, note('CONTENT_SCOPES_SETUP.md'));
      const onlyRegistry = listed.filter(x => !live.includes(x)), onlyDatabase = live.filter(x => !listed.includes(x));
      if (!onlyRegistry.length && !onlyDatabase.length) return ok('scopes', title, live.length + ' bachelors: ' + live.map(x => x.split(' = ')[1]).join(', ') + '.');
      return problem('scopes.mismatch', title,
        [onlyRegistry.length ? 'In the registry but not the database: ' + onlyRegistry.join(', ') + '.' : '', onlyDatabase.length ? 'In the database but not the registry: ' + onlyDatabase.join(', ') + '.' : ''].filter(Boolean).join(' '),
        'A bachelor needs both a registry entry and a database content area before anyone can edit it. See the bachelor – course record. ' + owner, record('course-structure.md'));
    } catch (error) { return failed('scopes', title, error, {action: 'Apply CONTENT_SCOPES_SETUP.sql.', link: note('CONTENT_SCOPES_SETUP.md')}); }
  }

  async function catalogs(io) {
    const title = 'Every content area has English and Dutch source text';
    try {
      const rows = await io.rows('workspace_content_sources', 'course,chapter,locale');
      const have = new Set(rows.map(r => r.course + '/' + r.chapter + '/' + r.locale));
      const areas = ['common/c1', 'common/c2', 'common/c3', 'common/map', ...io.registry().bachelors.flatMap(b => [b.id + '/c2', b.id + '/c3'])];
      const missing = areas.flatMap(area => ['en', 'nl'].map(locale => area + '/' + locale)).filter(key => !have.has(key));
      if (!missing.length) return ok('catalogs', title, areas.length * 2 + ' source catalogs found.');
      return problem('catalogs.missing', title, 'No source text on the server for: ' + missing.join(', ') + '. The editor cannot open these.',
        'A new bachelor needs its source rows added with the same setup that created its content area. ' + owner, note('WORKSPACE_READINESS_SETUP.md'));
    } catch (error) { return failed('catalogs', title, error, {action: 'Apply SHARED_STUDIO_SETUP.md.', link: note('SHARED_STUDIO_SETUP.md')}); }
  }

  async function betaSync(io) {
    const title = 'Approved content reaches GitHub and Beta';
    try {
      const enabled = await io.rpc('workspace_github_status');
      if (!enabled) return problem('beta-sync.disabled', title, 'Automatic Beta sync is switched off, so approvals stay in the database and never reach the Beta site.', 'Follow the publishing setup note. ' + owner, note('GITHUB_PUBLISHING_SETUP.md'));
      const stuck = await io.rows('workspace_github_jobs', 'submission_id,status,error_code,deployment_status', {status: ['failed']});
      if (stuck.length) return problem('beta-sync.failed-jobs', title, stuck.length + (stuck.length === 1 ? ' approved copy has' : ' approved copies have') + ' not reached GitHub' + (stuck[0].error_code ? ' (' + stuck[0].error_code + ')' : '') + '.',
        'Open the request in Review history and use Retry under Beta sync. If it fails again, check the GitHub-Publish function; its name is case-sensitive.', note('GITHUB_PUBLISHING_SETUP.md'));
      return ok('beta-sync', title, 'Switched on; no failed copies.');
    } catch (error) { return failed('beta-sync', title, error, {action: 'Apply ENABLE_GITHUB_PUBLISHING.sql and deploy GitHub-Publish.', link: note('GITHUB_PUBLISHING_SETUP.md')}); }
  }

  async function studentPublishing(io) {
    const title = 'Publishing to students';
    try {
      return await io.rpc('workspace_release_status') === true
        ? ok('student-publishing', title, 'Switched on.')
        : problem('student-publishing.disabled', title, 'Switched off: a prepared Beta version cannot be released to the student site.', 'Follow the published releases setup note. ' + owner, note('PUBLISHED_RELEASES_SETUP.md'));
    } catch (error) { return failed('student-publishing', title, error, {action: 'Apply ENABLE_PUBLISHED_RELEASES.sql and deploy aiwise-release.', link: note('PUBLISHED_RELEASES_SETUP.md')}); }
  }

  async function courseRegistration(io) {
    const title = 'Add course service';
    const setup = {action: 'Deploy the workspace-courses function with Verify JWT enabled.', link: note('WORKSPACE_COURSES_SETUP.md')};
    try {
      const response = await io.invoke('workspace-courses', {action: 'load'});
      if (response?.ok && response.capability === 'workspace-courses-v1' && response.examples !== true)
        return problem('course-registration.examples',title,'Shared examples only. Independent registration is unavailable.',
          'Install the course registration SQL and deploy the updated workspace-courses function.',setup.link);
      if (response?.ok === true && response.capability === 'workspace-courses-v1') return ok('course-registration', title, 'Deployed and answering for this account.');
      return problem('course-registration.outdated', title, 'The service answered, but not in the form this Workspace expects.', setup.action + ' ' + owner, setup.link);
    } catch (error) { return failed('course-registration', title, error, setup); }
  }

  async function betaSite(io) {
    const title = 'Beta site shows the latest development branch';
    try {
      const head = (await io.json('https://api.github.com/repos/AIWise-EUR/AIWiseModule_Beta/commits/development')).sha;
      const runs = (await io.json('https://api.github.com/repos/AIWise-EUR/AIWiseModule_Beta/actions/runs?branch=development&head_sha=' + head + '&per_page=10')).workflow_runs || [];
      const run = runs.find(r => /pages.*(build|deploy)/i.test(r.name || ''));
      const short = String(head).slice(0, 7);
      if (!run || run.status !== 'completed') return unknown('beta-site.deploying', title, 'Commit ' + short + ' is still being deployed.', 'Wait a minute and run the checks again.');
      if (run.conclusion !== 'success') return problem('beta-site.deploy-failed', title, 'The deployment of commit ' + short + ' ended as "' + run.conclusion + '". The site still shows an earlier commit.', 'Open the run on GitHub to see why.', {label: 'Deployment run', href: repo + '/actions/runs/' + run.id});
      return ok('beta-site', title, 'Commit ' + short + ' is deployed.');
    } catch (error) {
      // GitHub limits unsigned requests per network address; that says nothing about the site.
      return unknown('beta-site.unreadable', title, 'GitHub did not answer (it limits how often an unsigned browser may ask).', 'Try again later, or look at the Actions tab of the Beta repository.');
    }
  }

  async function pageVersion(io) {
    const title = 'This tab runs the deployed Workspace';
    try {
      const versions = html => [...html.matchAll(/<script[^>]+src="([^"]+\?v=[^"]+)"/g)].map(m => m[1]).sort().join('|');
      const served = versions(await io.text(io.page().url)), loaded = io.page().scripts.filter(src => src.includes('?v=')).sort().join('|');
      return served === loaded ? ok('page-version', title, 'The scripts in this tab match the deployed page.')
        : problem('page-version.stale', title, 'This tab was opened before the latest deployment and is running older scripts.', 'Save any open draft, then reload the page.');
    } catch (error) { return unknown('page-version.unreadable', title, causeText.unreachable, 'Reload the page if anything behaves unexpectedly.'); }
  }

  async function wording(io) {
    const title = 'Text variations, stars and editing keys', file = note('WORDING_SETUP.md');
    try {
      const r = await io.rpc('workspace_wording', {p_request: {action: 'capabilities'}});
      if (r?.wording_options === 1 && r.keys !== 1) return problem('wording-options.keys', title, 'Wording is installed. Saves are not guarded by editing keys.', 'Apply WORDING_SETUP.sql. ' + owner, file);
      if (r?.wording_options === 1 && !(r.installer >= 2)) return problem('wording-options.installer', title, 'An earlier installer is in place.', 'Apply WORDING_SETUP.sql. ' + owner, file);
      return r?.wording_options === 1 && r?.revisions === 1 && r?.stars === 1
        ? ok('wording-options', title, 'Installed.')
        : problem('wording-options.outdated', title, 'The server feature is not ready.', 'Apply WORDING_SETUP.sql. ' + owner, file);
    } catch (error) { return failed('wording-options', title, error, {action: 'Apply WORDING_SETUP.sql.', link: file}); }
  }

  async function directReview(io) {
    const title='Direct approval', link=note('DIRECT_REVIEW_SETUP.md');
    const action='Apply DIRECT_REVIEW_SETUP.sql after Final review. '+owner;
    try {
      const r=await io.rpc('workspace_final_review',{p:{action:'status'}});
      return r?.direct_approval===1 ? ok('direct-review',title,'Approval goes straight to preview. Legacy submissions are disabled.') :
        problem('direct-review.outdated',title,'The earlier approval workflow is installed.',action,link);
    } catch(error) {return failed('direct-review',title,error,{action,link});}
  }
  async function finalReview(io) {
    const title='Final review', link=note('FINAL_REVIEW_SETUP.md');
    const action='Apply FINAL_REVIEW_SETUP.sql after editor review. '+owner;
    try {
      const r=await io.rpc('workspace_final_review',{p:{action:'status'}});
      return r?.final_review===1 ? ok('final-review',title,'Editor approval and publication checks installed.') :
        problem('final-review.outdated',title,'Direct approval is unavailable.',action,link);
    } catch(error) {return failed('final-review',title,error,{action,link});}
  }
  async function pageVersions(io) {
    const title='Page variations', link=note('PAGE_VERSIONS_SETUP.md');
    const action='Apply PAGE_VERSIONS_SETUP.sql. '+owner;
    try {
      const r=await io.rpc('workspace_page_versions',{p:{action:'status'}});
      return r?.page_versions===1 && r.separate_stars===1 ? ok('page-versions',title,'Installed.') :
        problem('page-versions.outdated',title,'Shared page variations are unavailable.',action,link);
    } catch(error) {return failed('page-versions',title,error,{action,link});}
  }

  // The module's first page (common/lobby.html) is Common content 'home' since 2026-12-13.
  async function homePage(io) {
    const title='Home page editing', link=note('HOME_PAGE_SETUP.md');
    try {
      const rows=await io.rows('workspace_content_sources','course,chapter,locale');
      if (['en','nl'].some(locale=>!rows.some(r=>r.course==='common'&&r.chapter==='home'&&r.locale===locale)))
        return problem('home-page.sources',title,'The home page has no source text on the server. It opens in the Editor, but changes stay in one browser.',
          'Deploy the two Edge Functions, then apply HOME_PAGE_SETUP.sql. '+owner,link);
      const wording=await io.rpc('workspace_wording',{p_request:{action:'capabilities'}});
      if (wording?.home!==1) return problem('home-page.wording',title,'Wording on the home page cannot be shared yet.','Apply WORDING_SETUP.sql again. '+owner,link);
      const pages=await io.rpc('workspace_page_versions',{p:{action:'status'}});
      if (pages?.home!==1) return problem('home-page.layouts',title,'Layouts of the home page cannot be shared yet.','Apply ARRANGEMENTS_SETUP.sql, then PAGE_VERSIONS_SETUP.sql, again. '+owner,link);
      return ok('home-page',title,'Installed. English wording and layouts; Dutch wording is not open yet.');
    } catch(error) {return failed('home-page',title,error,{action:'Apply HOME_PAGE_SETUP.sql.',link});}
  }

  async function closing(io) {
    const title='Wording closing and archive', file='WORDING_SETUP.md';
    try {
      const r=await io.rpc('workspace_wording_closing',{p:{action:'status'}});
      if(r?.closing===1 && r.overlay===false)return problem('wording-closing.overlay',title,'Preview and Publish no longer read prepared closing choices. A later installer replaced that query.','Apply WORDING_SETUP.sql. '+owner,note(file));
      return r?.closing===1 ? ok('wording-closing',title,'Installed.') :
        problem('wording-closing.outdated',title,'Closing is unavailable.',owner,note(file));
    } catch(error) {return failed('wording-closing',title,error,{action:'Apply WORDING_SETUP.sql.',link:note(file)});}
  }
  const groups = [
    ['Connection', [connection, pageVersion]],
    ['Editing features', [capabilities, wording, closing, pageVersions, homePage, finalReview, directReview]],
    ['Content areas', [scopes, catalogs]],
    ['Delivery', [betaSync, studentPublishing, betaSite]],
    ['Services', [courseRegistration]],
  ];
  // Runs every check; one that throws unexpectedly is reported, not allowed to hide the rest.
  async function run(io) {
    return Promise.all(groups.map(async ([name, checks]) => ({
      name,
      results: (await Promise.all(checks.map(check => check(io).catch(error => unknown('check.error', check.name, 'This check stopped unexpectedly: ' + (error?.message || error), 'Send this report to the project owner.'))))).flat(),
    })));
  }
  const labels = {ok: 'Ready', problem: 'Needs attention', unknown: 'Could not check'};
  function summary(sections) {
    const all = sections.flatMap(s => s.results), count = status => all.filter(r => r.status === status).length;
    return {total: all.length, ok: count('ok'), problem: count('problem'), unknown: count('unknown')};
  }
  // Plain text for pasting into a message to the project owner.
  function report(sections, when) {
    const s = summary(sections);
    return ['AI-Wise Workspace setup status · ' + when, s.ok + ' ready · ' + s.problem + ' need attention · ' + s.unknown + ' could not be checked', '',
      ...sections.flatMap(section => [section.name, ...section.results.map(r =>
        '  [' + labels[r.status] + '] ' + r.title + ' (' + r.code + ')' + (r.status === 'ok' ? '' : '\n      ' + r.detail + (r.action ? '\n      What to do: ' + r.action : '') + (r.link ? '\n      ' + r.link.href : ''))), ''])].join('\n').trim();
  }

  // The live backend, limited to reads. Used only by render(); tests pass their own.
  function liveIO(signal) {
    const client = () => window.AIWiseBackend.getClient();
    const unwrap = result => { if (result.error) throw result.error; return result.data; };
    const get = async (url, as) => { const response = await fetch(url, {cache: 'no-store', credentials: 'omit', signal}); if (!response.ok) throw Object.assign(Error('HTTP ' + response.status), {status: response.status}); return response[as](); };
    return {
      connection: () => window.AIWiseBackend.checkConnection(),
      rpc: async (name, args) => unwrap(await (await client()).rpc(name, args).abortSignal(signal)),
      rows: async (table, columns, filter = {}) => {
        let query = (await client()).from(table).select(columns);
        for (const [column, values] of Object.entries(filter)) query = query.in(column, values);
        return unwrap(await query.abortSignal(signal));
      },
      invoke: async (name, body) => {
        const {data, error} = await (await client()).functions.invoke(name, {body, timeout: 30000});
        if (error) throw error; return data;
      },
      json: url => get(url, 'json'), text: url => get(url, 'text'),
      registry: () => ({bachelors: window.AIWiseCourseRegistry.bachelors()}),
      page: () => ({url: location.pathname, scripts: [...document.scripts].map(s => s.getAttribute('src') || '')}),
    };
  }

  let session = null;
  const admin = () => { const a = window.AIWiseAuth.snapshot(); return a.status === 'member' && a.role === 'admin'; };
  function draw(s, sections) {
    const count = summary(sections), time = new Date().toLocaleTimeString([], {hour: '2-digit', minute: '2-digit'});
    s.sections = sections; s.when = new Date().toISOString().slice(0, 16).replace('T', ' ') + ' UTC';
    s.summary.textContent = count.problem ? count.problem + (count.problem === 1 ? ' item needs' : ' items need') + ' attention.' + (count.unknown ? ' ' + count.unknown + ' could not be checked.' : '')
      : count.unknown ? count.unknown + (count.unknown === 1 ? ' item' : ' items') + ' could not be checked; the other ' + count.ok + ' are ready.'
      : 'All ' + count.total + ' items are ready.';
    s.summary.dataset.state = count.problem ? 'problem' : count.unknown ? 'unknown' : 'ok';
    s.time.textContent = 'Checked at ' + time;
    s.list.innerHTML = sections.map(section => `<section class="setup-group"><h2>${esc(section.name)}</h2><ul>${section.results.map(r => `<li class="setup-item" data-state="${r.status}"><span class="setup-state">${labels[r.status]}</span><div><h3>${esc(r.title)}</h3><p>${esc(r.detail)}</p>${r.status === 'ok' ? '' : `${r.action ? `<p class="setup-action"><strong>What to do</strong> ${esc(r.action)}</p>` : ''}<p class="setup-meta">${r.link ? `<a href="${esc(r.link.href)}" target="_blank" rel="noopener noreferrer">${esc(r.link.label)} ↗</a> · ` : ''}<code>${esc(r.code)}</code></p>`}</div></li>`).join('')}</ul></section>`).join('');
    s.copy.disabled = false;
  }
  async function load(s) {
    if (s.busy) return;
    s.busy = true; s.again.disabled = true; s.copy.disabled = true; s.summary.textContent = 'Checking…'; delete s.summary.dataset.state;
    const abort = new AbortController(), timer = setTimeout(() => abort.abort(), 45000);
    try {
      const sections = await run(liveIO(abort.signal));
      if (session === s && admin()) draw(s, sections);
    } finally { clearTimeout(timer); s.busy = false; if (session === s) s.again.disabled = false; }
  }
  function render(shell) {
    dispose(); if (!admin()) return;
    shell(null, 'Setup status', '', `<p class="room-lead">What the Workspace needs from Supabase and GitHub, checked now. This page only reads; it changes nothing.</p>
      <div class="setup-bar"><p class="setup-summary" role="status" aria-live="polite" data-summary>Checking…</p><span class="setup-time" data-time></span><div class="toolbar"><button class="button" type="button" data-again>Check again</button><button class="button" type="button" data-copy disabled>Copy report</button></div></div>
      <div data-list></div>
      <p class="setup-foot">“Could not check” means the answer is unknown, not that something is wrong. Signed-in editing and approval are not exercised by these checks.</p>`);
    const root = document.getElementById('room'), q = selector => root.querySelector(selector);
    const s = session = {busy: false, summary: q('[data-summary]'), time: q('[data-time]'), list: q('[data-list]'), again: q('[data-again]'), copy: q('[data-copy]')};
    s.again.onclick = () => load(s);
    s.copy.onclick = async () => {
      const text = report(s.sections, s.when);
      try { await navigator.clipboard.writeText(text); s.copy.textContent = 'Copied'; }
      catch { window.prompt('Copy this report:', text); }
      setTimeout(() => { if (session === s) s.copy.textContent = 'Copy report'; }, 2000);
    };
    load(s);
  }
  function dispose() { session = null; }
  window.AIWiseSetupStatus = Object.freeze({render, dispose, canLeave: () => true, run, report, summary, features});
})();
