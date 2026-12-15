/**
 * course-loader.js
 * Fills course specific slots. common/courses/registry.json lists the
 * bachelors and their courses. A course is addressed as
 * "<bachelor>.<course>" (for example "psychology.aws1"); its examples come
 * from the bachelor's content file, so every course of a bachelor shows the
 * same examples.
 *
 * Which course:
 *   0. data-force-course on <html> (single-course deployments; wins over everything)
 *   1. ?course=<id> in the URL (also remembered for later pages)
 *   2. previously remembered course (localStorage)
 *   3. data-default-course on <html>, else "aws1"
 * Earlier ids ("aws1", "ped", "other") are listed as aliases in the registry
 * and resolve to their course.
 *
 * Slots:
 *   <el data-slot="course.short_name"></el>              text slot, filled with textContent
 *   <el data-slot="c2.examples" data-slot-type="carousel"> list slot, rendered by a renderer
 *
 * The loader also injects the course chooser UI on every page that
 * includes it: a fixed "Course" pill (bottom left) and a modal listing
 * the courses from the registry. The modal opens automatically on
 * a first visit (no remembered course, none in the URL). Opt out per
 * page with  <html data-no-course-ui>; a forced course never shows it.
 *
 * When every slot is filled the loader sets window.AIWISE_COURSE and
 * dispatches "aiwise:course-loaded" on document. Page scripts that
 * depend on slot content (e.g. the carousel) should wait for that.
 */
(function () {
  var ROOT_URL = new URL("../", document.currentScript.src);
  var STORAGE_KEY = window.AIWisePublished ? "aiwise-published-course" : "aiwise-beta-course";
  var LEGACY_STORAGE_KEY = "aiwise-course";
  var needsCourseChoice = false;
  var DEFAULT_ID = document.documentElement.getAttribute("data-default-course") || "aws1";

  /* ── course id ─────────────────────────────────────────── */
  function pinnedCourse() {
    var forced = document.documentElement.getAttribute("data-force-course");
    if (forced) return forced;
    var params = new URLSearchParams(window.location.search);
    return params.get("fixed") === "1" ? params.get("course") || "__missing_course__" : "";
  }
  function resolveCourseId() {
    /* data-force-course on <html> pins the course for single-course
       deployments; URL and remembered choices are ignored */
    var forced = pinnedCourse();
    if (forced) return forced;
    var fromUrl = null;
    try { fromUrl = new URLSearchParams(window.location.search).get("course"); } catch (e) {}
    if (fromUrl) {
      return fromUrl;
    }
    try {
      var saved = localStorage.getItem(STORAGE_KEY) || localStorage.getItem(LEGACY_STORAGE_KEY);
      if (saved) return saved;
    } catch (e) {}
    return DEFAULT_ID;
  }

  /* ── path lookup: "c2.examples" → data.c2.examples ─────── */
  function getPath(obj, path) {
    var parts = path.split(".");
    var cur = obj;
    for (var i = 0; i < parts.length; i++) {
      if (cur == null) return undefined;
      cur = cur[parts[i]];
    }
    return cur;
  }

  var renderDoc = document;
  function copy(key,fallback) { return window.AIWiseCommonContent?.copy(renderDoc,key,fallback) ?? fallback; }
  /* ── small DOM helpers (all text goes through textContent) ─ */
  function el(tag, className, text) {
    var n = document.createElement(tag);
    if (className) n.className = className;
    if (text != null) n.textContent = text;
    return n;
  }

  /* ── renderers by data-slot-type ───────────────────────── */
  var RENDERERS = {

    /* C2 "what you think / what you type / how the model processes" cards */
    carousel: function (container, items) {
      container.innerHTML = "";
      var total = items.length;

      function layer(kind, label, node) {
        var wrap = el("div", "carousel-layer layer-" + kind);
        var lab = el("div", "carousel-layer-label");
        lab.appendChild(el("span", "dot"));
        var labelText=el("span",null,label);labelText.dataset.copyUse=kind;lab.appendChild(labelText);
        wrap.appendChild(lab);
        wrap.appendChild(node);
        return wrap;
      }

      items.forEach(function (item, i) {
        var slide = el("div", "carousel-slide");
        var card = el("div", "carousel-card");

        var header = el("div", "carousel-card-header");
        var counter=el("span", "card-num", copy("example","Example") + " " + (i + 1) + " " + copy("of","of") + " " + total);counter.dataset.exampleIndex=i+1;counter.dataset.exampleTotal=total;header.appendChild(counter);
        header.appendChild(document.createTextNode(" " + (item.title || "")));
        card.appendChild(header);

        var layers = el("div", "carousel-layers");

        layers.appendChild(layer("thinking", copy("thinking", "What you are actually thinking"),
          el("p", null, item.thinking || "")));

        var typingP = el("p");
        if (item.typing_note) {
          typingP.appendChild(el("em", null, item.typing_note));
          typingP.appendChild(document.createElement("br"));
        }
        typingP.appendChild(document.createTextNode(item.typing || ""));
        layers.appendChild(layer("typing", copy("typing", "What you type"), typingP));

        layers.appendChild(layer("processing", copy("processing", "How the model actually processes this"),
          el("p", null, item.processing || "")));

        var unknown = layer("unknown", window.AIWiseStudioBlocks?.unknownTitle(renderDoc.documentElement.lang) || "What the model doesn’t know", el("p", null, ""));
        unknown.classList.add("layer-processing");
        var unknownLabel=unknown.querySelector('.carousel-layer-label');
        unknownLabel.querySelector('[data-copy-use]').removeAttribute('data-copy-use');
        layers.appendChild(unknown);

        card.appendChild(layers);
        slide.appendChild(card);
        container.appendChild(slide);
      });
    },

    /* C3 technique-panel example: {bad?, good} strings; \n in good becomes <br> */
    "prompt-example": function (container, data) {
      container.innerHTML = "";
      function line(cls, prefix, text) {
        var d = el("div", cls);
        String(prefix + text).split("\n").forEach(function (part, i) {
          if (i) d.appendChild(document.createElement("br"));
          d.appendChild(document.createTextNode(part));
        });
        container.appendChild(d);
      }
      if (data.bad != null) line("ex-bad", "\u2717 ", data.bad);
      if (data.good != null) line("ex-good", "\u2713 ", data.good);
    },

    /* C3 Adopt/Modify/Discard worked example: {title, intro, items:[{text, tag, reason}]} */
    "amd-example": function (container, data) {
      container.innerHTML = "";
      container.appendChild(el("div", "amd-example-title", data.title || ""));
      var intro = el("p", null, data.intro || "");
      intro.setAttribute("style", "font-size:12.5px;color:var(--muted);margin-bottom:14px;line-height:1.6;");
      container.appendChild(intro);
      var TAG_LABELS = { adopt: copy("adopt","Adopt"), modify: copy("modify","Modify"), discard: copy("discard","Discard") };
      (data.items || []).forEach(function (item) {
        var row = el("div", "amd-item");
        row.appendChild(el("div", "amd-item-text", item.text || ""));
        var tag=el("span", "amd-tag amd-tag-" + item.tag, TAG_LABELS[item.tag] || item.tag);tag.dataset.copyUse=item.tag;row.appendChild(tag);
        row.appendChild(el("div", "amd-reason", item.reason || ""));
        container.appendChild(row);
      });
    },

    /* C2 S.A.T worked example: {phases:[{label, steps:[{actor, name, text}]}], note} */
    "sat-example": function (container, data) {
      container.innerHTML = "";
      (data.phases || []).forEach(function (phase, phaseIndex) {
        // Empty templates stay in saved data and the editor, but not on the module page.
        if (!(phase.steps || []).some(function (step) { return String(step.text || "").trim(); })) return;
        var group = el("div", "sat-phase");
        group.dataset.satPhase = String(phaseIndex);
        var kind = (phase.steps || []).some(function (step) { return step.actor === "team"; }) || /team/i.test(phase.label) ? "selfteam" : "selfai";
        group.appendChild(el("span", "sat-phase-label sat-phase-" + kind, phase.label));
        (phase.steps || []).forEach(function (step, stepIndex) {
          var row = el("div", "sat-step");
          row.dataset.satStep = String(stepIndex);
          var badge=el("span", "sat-step-badge sat-badge-" + step.actor, copy(step.actor,step.actor === "ai" ? "AI" : step.actor.charAt(0).toUpperCase() + step.actor.slice(1)));badge.dataset.copyUse=step.actor;row.appendChild(badge);
          var content = el("div", "sat-step-content");
          content.appendChild(el("span", "sat-step-name", step.name));
          content.appendChild(el("span", "sat-step-text", step.text || ""));
          row.appendChild(content);
          group.appendChild(row);
        });
        container.appendChild(group);
      });
      if (data.note) container.appendChild(el("div", "sat-example-note", data.note));
    },

    /* C3 Markdown code panel: [{heading, lines:[...]}] */
    "md-panel": function (container, sections) {
      container.innerHTML = "";
      sections.forEach(function (s, i) {
        if (i) container.appendChild(document.createTextNode("\n\n"));
        container.appendChild(el("span", "heading", "# " + s.heading));
        (s.lines || []).forEach(function (lineText) {
          container.appendChild(document.createTextNode("\n"));
          container.appendChild(el("span", "comment", lineText));
        });
      });
    },

    /* C3 XML code panel: [{tag, lines:[...]}] */
    "xml-panel": function (container, sections) {
      container.innerHTML = "";
      sections.forEach(function (s, i) {
        if (i) container.appendChild(document.createTextNode("\n\n"));
        container.appendChild(el("span", "tag", "<" + s.tag + ">"));
        container.appendChild(document.createTextNode("\n"));
        container.appendChild(el("span", "comment", (s.lines || []).join("\n")));
        container.appendChild(document.createTextNode("\n"));
        container.appendChild(el("span", "tag", "</" + s.tag + ">"));
      });
    }
  };

  /* ── fill every slot ───────────────────────────────────── */
  function fillSlots(data, root) {
    renderDoc = root || document;
    var slots = (root || document).querySelectorAll("[data-slot]");
    slots.forEach(function (node) {
      var path = node.getAttribute("data-slot");
      if ((path === "course.summary" || path === "course.start") && data.course?.bachelor !== "general") return;
      var value = getPath(data, path);
      var type = node.getAttribute("data-slot-type");

      if (value === undefined) {
        console.warn("[course-loader] no value for slot:", path);
        return;
      }
      if (type && RENDERERS[type]) {
        RENDERERS[type](node, value);
      } else if (typeof value === "string" || typeof value === "number") {
        node.textContent = String(value);
      } else {
        console.warn("[course-loader] slot has no renderer for its value:", path);
      }
    });
    window.AIWiseStudioBlocks?.course(renderDoc,data);
  }

  /* elements with data-requires-slot="<path>" are shown only when the
     course JSON actually has a value at that path */
  function toggleRequired(data, root) {
    (root || document).querySelectorAll("[data-requires-slot]").forEach(function (node) {
      var has = data && getPath(data, node.getAttribute("data-requires-slot")) !== undefined;
      node.hidden = !has;
    });
  }

  function announce(data, id) {
    window.AIWISE_COURSE = data;
    window.AIWISE_COURSE_ID = id;
    window.AIWISE_COURSE_READY = true;
    document.dispatchEvent(new CustomEvent("aiwise:course-loaded", { detail: { id: id, data: data } }));
  }

  /* ── load ──────────────────────────────────────────────── */

  // Match exact courses only. A different course in the same bachelor is not an alias.
  function findCourse(list, id) {
    for (var i = 0; i < list.length; i++) if (list[i].id === id) return list[i];
    for (var j = 0; j < list.length; j++) if ((list[j].aliases || []).indexOf(id) !== -1) return list[j];
    var legacy = {"psychology.aws1": "aws1", "pedagogical-sciences.inleiding": "ped"};
    var oldId = Object.prototype.hasOwnProperty.call(legacy, id) ? legacy[id] : null;
    if (oldId) for (var k = 0; k < list.length; k++) if (list[k].id === oldId) return list[k];
    return null;
  }

  function selectCourse(list, id) {
    var entry = findCourse(list, id);
    if (!entry && !window.AIWisePublished && !pinnedCourse()) entry = findCourse(list, DEFAULT_ID) || list[0];
    if (!entry) {
      var error = new Error("Course is not available in this published version.");
      error.courseUnavailable = true;
      throw error;
    }
    // Migrate only validated selections. Never change the shared legacy key or pinned pages.
    if (!pinnedCourse()) {
      try { localStorage.setItem(STORAGE_KEY, entry.id); } catch (e) {}
    }
    return entry.id;
  }

  function fetchCourse(id) {
    return fetchManifest().then(function (list) {
      var entry = findCourse(list, id);
      if (!entry) throw new Error("unknown course: " + id);
      return fetch(new URL(entry.content, ROOT_URL), { cache: "no-cache" })
        .then(function (r) {
          if (!r.ok) throw new Error("HTTP " + r.status);
          return r.json();
        })
        .then(function (data) {
          if (window.AIWiseLanguage?.current() === "nl" && data.nl) {
            data = data.nl;
            data.bundledDutch = true;
          }
          data.course = { id: entry.id, short_name: entry.short_name, full_name: entry.full_name, bachelor: entry.bachelor };
          return data;
        });
    });
  }

  function load(id, isFallback) {
    return Promise.resolve(window.AIWiseCommonReady).then(fetchManifest)
      .then(function (list) {
        id = selectCourse(list, id);
        return fetchCourse(id);
      })
      .then(function (data) {
        /* approved examples are stored per bachelor */
        return window.AIWiseBetaContent ? window.AIWiseBetaContent.read(data.course.bachelor,window.AIWiseLanguage?.current() || "en").then(function(rows) { var chapter=document.querySelector('[data-current-block]')?.dataset.currentBlock;
          if((!data.bundledDutch || window.AIWisePublished) && window.AIWiseLanguage?.current()==='nl' && ['c2','c3'].includes(chapter) && (!rows.some(r=>r.chapter===chapter)||rows.find(r=>r.chapter===chapter)?.fallback_locale==='en')) {
            var note=document.createElement('p');note.dataset.languageNotice='';note.setAttribute('role','status');note.textContent='Nederlands course examples are not approved yet. English examples are shown.';
            note.style.cssText='padding:12px;background:#fff3e8;color:#682b1b';document.querySelector('main')?.prepend(note);
          }
          return window.AIWiseBetaContent.apply(data, rows); }) : data;
      })
      .then(function (data) {
        document.getElementById("aiwise-beta-error")?.remove();
        document.getElementById("aiwise-course-unavailable")?.remove();
        if (data.course.bachelor !== "general") document.documentElement.removeAttribute("data-general");
        if (data.course.bachelor === "general") {
          document.documentElement.setAttribute("data-general", "");
          const dutch = window.AIWiseLanguage?.current() === "nl";
          const start = document.getElementById("general-start");
          if (start) {
            const card = start.closest("a");
            const info = document.getElementById("general-info");
            if (info) card.closest(".content").after(info.content);
            card.setAttribute("aria-labelledby", start.id);
            const heading = card.querySelector(".card-title");
            heading.setAttribute("role", "heading");
            heading.setAttribute("aria-level", "1");
          }
          data.course.start = dutch ? "Start de AI-oriëntatie" : "Start AI Orientation";
          data.course.summary = dutch
            ? "Ontdek hoe generatieve AI werkt, wanneer AI je kan helpen bij je studie en hoe je de antwoorden controleert. Je oefent met het kiezen van de onderdelen die je zelf wilt doen."
            : "Learn how generative AI works, when it can help you study and how to check its answers. You’ll practise deciding which parts of a task to do yourself.";
          document.querySelectorAll('.next-bar a[href*="sub-lobby"]').forEach(function(link) {
            link.style.display = "none";
            if (link.previousElementSibling?.matches(".next-bar-text")) link.previousElementSibling.style.display = "none";
          });
        }
        fillSlots(data);
        toggleRequired(data);
        announce(data, id);
      })
      .catch(function (err) {
        if (err.courseUnavailable) {
          needsCourseChoice = true;
          var note = document.getElementById("aiwise-course-unavailable");
          if (!note) { note = el("p", "aiwise-course-unavailable"); note.id = "aiwise-course-unavailable"; note.setAttribute("role", "status"); note.style.cssText = "padding:16px;background:#fff3cd;color:#663c00;margin:0"; document.body.prepend(note); }
          note.textContent = pinnedCourse() ? "This course link is not available in this version. Please ask your instructor for the correct link." : "This course is not available in this published version. Choose an available course using the course menu.";
          announce(null, null);
          return;
        }
        console.error("[course-loader] could not load course '" + id + "':", err);
        if (window.AIWiseBetaContent || pinnedCourse()) {
          var warning = document.getElementById("aiwise-beta-error");
          if (!warning) { warning=document.createElement("p"); warning.id="aiwise-beta-error"; warning.setAttribute("role","alert"); warning.style.cssText="position:fixed;top:0;left:0;right:0;z-index:9999;background:#fff3cd;color:#663c00;padding:16px;margin:0"; document.body.prepend(warning); }
          warning.textContent="Approved Beta content could not be loaded. Course examples may be unavailable. Reload to retry.";
        } else if (!isFallback && id !== DEFAULT_ID && !pinnedCourse()) return load(DEFAULT_ID, true);
        /* nothing loaded: still announce so pages do not hang */
        announce(null, null);
      });
  }

  /* ── course chooser UI (identical on every page) ───────── */
  var manifestCache = null;
  function fetchManifest() {
    if (manifestCache) return Promise.resolve(manifestCache);
    return fetch(new URL("common/courses/registry.json", ROOT_URL), { cache: "no-cache" })
      .then(function (r) {
        if (!r.ok) throw new Error("HTTP " + r.status);
        return r.json();
      })
      .then(function (registry) {
        var bachelors = {};
        registry.bachelors.forEach(function (b) { bachelors[b.id] = b; });
        manifestCache = registry.courses.map(function (c) {
          var b = bachelors[c.bachelor];
          return { id: c.bachelor + "." + c.id, short_name: c.short_name, full_name: b.name + " – " + c.name,
            bachelor: c.bachelor, bachelor_name: b.name, content: b.content, aliases: c.aliases || [] };
        });
        return manifestCache;
      });
  }

  var UI_CSS = "" +
    ".aiwise-course-switch{position:fixed;left:18px;bottom:18px;z-index:940;" +
      "display:inline-flex;align-items:center;gap:8px;font-family:'Inter',-apple-system,BlinkMacSystemFont,sans-serif;" +
      "padding:9px 16px;background:#2e6b4e;color:#fff;border:1px solid rgba(255,255,255,0.16);" +
      "border-radius:999px;box-shadow:0 6px 18px rgba(24,66,46,0.3);cursor:pointer;" +
      "transition:transform .15s ease,box-shadow .15s ease;}" +
    ".aiwise-course-switch:hover{transform:translateY(-1px);box-shadow:0 8px 22px rgba(24,66,46,0.42);}" +
    ".aiwise-course-switch .acs-label{font-size:9px;font-weight:600;letter-spacing:.14em;text-transform:uppercase;color:#b7e7cd;}" +
    ".aiwise-course-switch .acs-name{font-size:12.5px;font-weight:700;color:#fff;}" +
    ".aiwise-course-switch .acs-change{font-size:11px;font-weight:600;color:#b7e7cd;" +
      "text-decoration:underline;text-underline-offset:2px;margin-left:2px;}" +
    "@media (max-width:640px){.aiwise-course-switch{left:12px;bottom:12px;padding:8px 13px;}}" +
    ".aiwise-course-modal{position:fixed;inset:0;z-index:990;font-family:'Inter',-apple-system,BlinkMacSystemFont,sans-serif;}" +
    ".aiwise-course-modal[hidden]{display:none;}" +
    ".aiwise-course-modal .acm-backdrop{position:absolute;inset:0;background:rgba(2,47,53,0.62);backdrop-filter:blur(2px);}" +
    ".aiwise-course-modal .acm-card{position:absolute;top:50%;left:50%;transform:translate(-50%,-50%);" +
      "width:min(420px,calc(100vw - 40px));background:#fff;border-radius:14px;" +
      "box-shadow:0 24px 60px rgba(2,47,53,0.35);padding:30px 28px 26px;}" +
    ".aiwise-course-modal .acm-title{font-size:19px;font-weight:700;color:#0f2f33;margin:0 0 6px;}" +
    ".aiwise-course-modal .acm-desc{font-size:13px;color:#607375;line-height:1.6;margin:0 0 18px;}" +
    ".aiwise-course-modal .acm-options{display:flex;flex-direction:column;gap:8px;}" +
    ".aiwise-course-modal .acm-option{display:flex;align-items:baseline;gap:10px;width:100%;" +
      "font:inherit;padding:13px 16px;background:#f7faf9;border:1px solid #dce8e7;border-radius:10px;" +
      "cursor:pointer;text-align:left;transition:border-color .15s ease,background .15s ease;}" +
    ".aiwise-course-modal .acm-option:hover{border-color:#2b5d63;background:#fff;}" +
    ".aiwise-course-modal .acm-option strong{font-size:14px;font-weight:700;color:#0f2f33;min-width:52px;}" +
    ".aiwise-course-modal .acm-option span{font-size:12px;color:#607375;}" +
    ".aiwise-course-modal .acm-option.active{border-color:#2b5d63;background:#fff;box-shadow:inset 0 0 0 1px #2b5d63;}" +
    ".aiwise-course-modal .acm-option.active::after{content:'✓';margin-left:auto;color:#2b5d63;font-weight:700;}";

  function buildUI(list, firstVisit) {
    if (document.getElementById("aiwiseCourseSwitch") || document.getElementById("aiwiseCourseLabel")) return;

    var style = document.createElement("style");
    style.textContent = UI_CSS;
    document.head.appendChild(style);

    var currentId = window.AIWISE_COURSE_ID;
    var entry = null;
    list.forEach(function (c) { if (c.id === currentId) entry = c; });
    var currentName = entry ? (entry.bachelor_name || (entry.bachelor && entry.full_name.split(" – ")[0]) || entry.short_name)
      : (window.AIWISE_COURSE && window.AIWISE_COURSE.course && window.AIWISE_COURSE.course.short_name) || copy("choose-course", "Choose your course");

    if (pinnedCourse()) {
      if (!entry || entry.bachelor === "general") return;
      var badge = el("div", "aiwise-course-switch");
      badge.id = "aiwiseCourseLabel";
      badge.style.cssText = "cursor:default;transform:none";
      badge.appendChild(el("span", "acs-label", copy("course", "Course")));
      badge.appendChild(el("span", "acs-name", currentName));
      document.body.appendChild(badge);
      return;
    }

    /* pill */
    var pill = document.createElement("button");
    pill.type = "button";
    pill.id = "aiwiseCourseSwitch";
    pill.className = "aiwise-course-switch";
    pill.setAttribute("aria-haspopup", "dialog");
    pill.appendChild(el("span", "acs-label", copy("course",'Course')));
    pill.appendChild(el("span", "acs-name", currentName));
    pill.appendChild(el("span", "acs-change", copy("change",'Change')));
    document.body.appendChild(pill);

    /* modal */
    var modal = document.createElement("div");
    modal.className = "aiwise-course-modal";
    modal.setAttribute("role", "dialog");
    modal.setAttribute("aria-modal", "true");
    modal.setAttribute("aria-label", copy("choose-course",'Choose your course'));
    modal.hidden = true;

    var backdrop = el("div", "acm-backdrop");
    var card = el("div", "acm-card");
    card.appendChild(el("h2", "acm-title", copy("choose-course",'Choose your course')));
    card.appendChild(el("p", "acm-desc",
      copy("course-help",'AI-Wise adapts its examples, explanations, and prompt templates to your course. You can change this at any time.')));
    var options = el("div", "acm-options");
    list.forEach(function (c) {
      var btn = document.createElement("button");
      btn.type = "button";
      btn.className = "acm-option" + (c.id === currentId ? " active" : "");
      btn.appendChild(el("strong", null, c.short_name));
      btn.appendChild(el("span", null, c.full_name));
      btn.addEventListener("click", function () {
        if (c.id === currentId) { close(); return; }
        var reviewVersion = new URLSearchParams(window.location.search).get("review_version");
        window.location.href = window.location.pathname + "?course=" + encodeURIComponent(c.id) + (window.AIWiseLanguage?.current()==="nl"?"&lang=nl":"") + (reviewVersion?"&review_version="+encodeURIComponent(reviewVersion):"");
      });
      options.appendChild(btn);
    });
    card.appendChild(options);
    modal.appendChild(backdrop);
    modal.appendChild(card);
    document.body.appendChild(modal);

    var lastFocus = null;
    function open() {
      lastFocus = document.activeElement;
      modal.hidden = false;
      var active = modal.querySelector(".acm-option.active") || modal.querySelector(".acm-option");
      if (active) active.focus();
    }
    function close() {
      modal.hidden = true;
      if (lastFocus && lastFocus.focus) lastFocus.focus();
    }

    pill.addEventListener("click", open);
    backdrop.addEventListener("click", close);
    document.addEventListener("keydown", function (e) {
      if (e.key === "Escape" && !modal.hidden) close();
    });

    if (firstVisit) open();
  }

  function initUI(firstVisit) {
    if (document.documentElement.hasAttribute("data-no-course-ui")) return;
    fetchManifest()
      .then(function (list) {
        var build = function () { buildUI(list, firstVisit || needsCourseChoice); };
        if (window.AIWISE_COURSE_READY) build();
        else document.addEventListener("aiwise:course-loaded", build, { once: true });
      })
      .catch(function (err) {
        console.warn("[course-loader] course chooser disabled, no manifest:", err);
      });
  }

  function start() {
    /* Read before a validated selection is stored. Import old preferences once. */
    var firstVisit = false;
    try {
      var hasParam = new URLSearchParams(window.location.search).get("course");
      if (!hasParam) firstVisit = !(localStorage.getItem(STORAGE_KEY) || localStorage.getItem(LEGACY_STORAGE_KEY));
    } catch (e) {}
    window.AIWiseCourseReady = load(resolveCourseId(), false);
    initUI(firstVisit);
  }


  // Authoring reuses the module renderers without loading a course or changing preferences.
  if (document.currentScript.hasAttribute("data-render-only")) {
    window.AIWiseCourseRenderer = { fillSlots: fillSlots, toggleRequired: toggleRequired, carousel: RENDERERS.carousel };
    return;
  }

  // Hide course-only cards before asynchronous content loading.
  if (resolveCourseId() === "general.orientation") document.documentElement.setAttribute("data-general", "");
  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", start);
  } else {
    start();
  }
})();
