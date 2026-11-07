// EDUARDO(1): language switch, SYNOPSIS flag filters and project rendering.
// Project data comes from data/projects.js, which a GitHub Actions job
// regenerates every day from the GitHub API (see scripts/sync_projects.py).
(function () {
  "use strict";

  document.documentElement.classList.add("js");

  var DATA = window.PORTFOLIO || { projects: [], generatedAt: null };
  var PROJECTS = DATA.projects;

  var STRINGS = {
    en: {
      skip: "Skip to projects",
      manual: "General Commands Manual",
      tagline: "junior software engineer who builds systems in C and C++, trained at 42 Madrid.",
      hint: "Each flag is a filter. Pick one or more to narrow the projects below.",
      desc1: "I like understanding computers from the inside out: how memory is laid out, how processes talk to each other, and what actually happens when two threads want the same resource.",
      desc2: "At 42 Madrid there are no teachers and no lectures. You learn by building and by having your code reviewed by other students every week. So far I have written a shell, a multithreaded simulation, a raycasting engine and a containerized web stack, all from scratch.",
      desc3: "I debug with Valgrind, GDB and sanitizers, and I pick up new tools quickly when a project needs them.",
      status: "Open to work.",
      status2: "I am looking for my first role as a junior software engineer, on a team that values solid engineering and mentorship.",
      notes1: "This page keeps itself up to date. Every day a GitHub Actions workflow I wrote reads my public repositories through the GitHub API, merges them with the descriptions I maintain by hand, and redeploys the site to GitHub Pages. A new repository of mine shows up here the next morning without me touching this page; forks appear once I describe them.",
      notes2: "The pipeline is a small Python script with no dependencies, plus one workflow file. Both are in this site's repository.",
      notesWorkflow: "Read the workflow",
      notesScript: "Read the sync script",
      notesRun: "See the latest run",
      seeEmail: "email, the fastest way to reach me",
      seeGithub: "all source code",
      seeSchool: "the school",
      source: "Source code",
      live: "Live site",
      more: "More projects",
      noDesc: "No description yet.",
      pushed: "Last commit",
      synced: function (d) { return "Last synced " + d; },
      syncedLong: function (d, auto) {
        return auto ? "Last automatic sync: " + d + "." : "Last sync: " + d + ", run by hand. The scheduled job will take over once the site is deployed.";
      },
      neverSynced: "Project data has not been generated yet. Run scripts/sync_projects.py.",
      countAll: function (n) { return n + " projects"; },
      countSome: function (n, t) { return "Showing " + n + " of " + t + " projects"; }
    },
    es: {
      skip: "Saltar a los proyectos",
      manual: "Manual de órdenes generales",
      tagline: "ingeniero de software junior que construye sistemas en C y C++, formado en 42 Madrid.",
      hint: "Cada flag es un filtro. Elige uno o varios para acotar los proyectos de abajo.",
      desc1: "Me gusta entender los ordenadores desde dentro: cómo se organiza la memoria, cómo se comunican los procesos y qué pasa de verdad cuando dos hilos quieren el mismo recurso.",
      desc2: "En 42 Madrid no hay profesores ni clases. Se aprende construyendo y con revisiones de código entre compañeros cada semana. Hasta ahora he escrito una shell, una simulación multihilo, un motor de raycasting y una infraestructura web en contenedores, todo desde cero.",
      desc3: "Depuro con Valgrind, GDB y sanitizers, y aprendo herramientas nuevas rápido cuando un proyecto lo pide.",
      status: "Disponible para trabajar.",
      status2: "Busco mi primer puesto como ingeniero de software junior, en un equipo que valore la ingeniería sólida y la mentoría.",
      notes1: "Esta página se mantiene sola. Cada día, un workflow de GitHub Actions que escribí lee mis repositorios públicos con la API de GitHub, los combina con las descripciones que mantengo a mano y vuelve a desplegar la web en GitHub Pages. Un repositorio nuevo mío aparece aquí a la mañana siguiente sin que yo toque esta página; los forks aparecen cuando los describo.",
      notes2: "El proceso es un script de Python sin dependencias más un único fichero de workflow. Los dos están en el repositorio de esta web.",
      notesWorkflow: "Ver el workflow",
      notesScript: "Ver el script de sincronización",
      notesRun: "Ver la última ejecución",
      seeEmail: "correo, la forma más rápida de contactarme",
      seeGithub: "todo el código fuente",
      seeSchool: "la escuela",
      source: "Código fuente",
      live: "Ver en vivo",
      more: "Más proyectos",
      noDesc: "Sin descripción todavía.",
      pushed: "Último commit",
      synced: function (d) { return "Sincronizado el " + d; },
      syncedLong: function (d, auto) {
        return auto ? "Última sincronización automática: " + d + "." : "Última sincronización: " + d + ", ejecutada a mano. La tarea programada tomará el relevo cuando la web esté desplegada.";
      },
      neverSynced: "Aún no se han generado los datos de los proyectos. Ejecuta scripts/sync_projects.py.",
      countAll: function (n) { return n + " proyectos"; },
      countSome: function (n, t) { return "Mostrando " + n + " de " + t + " proyectos"; }
    }
  };

  var list = document.getElementById("project-list");
  var countEl = document.getElementById("count");
  var flags = Array.prototype.slice.call(document.querySelectorAll(".flag"));
  var langButtons = Array.prototype.slice.call(document.querySelectorAll("[data-lang]"));

  var state = { lang: initialLang(), active: [] };

  function initialLang() {
    try {
      var saved = localStorage.getItem("lang");
      if (saved === "en" || saved === "es") return saved;
    } catch (e) { /* storage unavailable */ }
    return (navigator.language || "en").toLowerCase().indexOf("es") === 0 ? "es" : "en";
  }

  function formatDate(iso, withDay) {
    if (!iso) return null;
    var d = new Date(iso);
    if (isNaN(d)) return null;
    var opts = withDay
      ? { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" }
      : { month: "short", year: "numeric", timeZone: "UTC" };
    return new Intl.DateTimeFormat(state.lang === "es" ? "es-ES" : "en-GB", opts).format(d);
  }

  function el(tag, cls, text) {
    var node = document.createElement(tag);
    if (cls) node.className = cls;
    if (text != null) node.textContent = text;
    return node;
  }

  // label: accessible name when the visible text repeats (e.g. 15 "Source code" links).
  function link(href, text, label) {
    var a = el("a", null, text);
    a.href = href;
    if (label) a.setAttribute("aria-label", label);
    return a;
  }

  function renderProjects() {
    var t = STRINGS[state.lang];
    var filtering = state.active.length > 0;
    var shown = 0;
    list.textContent = "";

    var featured = el("dl", "projects");
    var rest = el("dl", "projects");
    var label = el("p", "group-label", t.more);
    var hasRest = PROJECTS.some(function (p) { return !p.featured; });
    label.hidden = filtering || !hasRest;
    list.appendChild(featured);
    list.appendChild(label);
    list.appendChild(rest);

    PROJECTS.forEach(function (p) {
      var match = !filtering || p.tags.some(function (tag) { return state.active.indexOf(tag) !== -1; });
      if (match) shown++;

      var item = el("div", "project");
      item.hidden = !match;

      var dt = el("dt");
      dt.appendChild(el("span", "project-name", p.repo));
      dt.appendChild(el("span", "project-meta", p.meta[state.lang]));

      var dd = el("dd");
      var desc = p[state.lang];
      dd.appendChild(el("p", desc ? null : "project-nodesc", desc || t.noDesc));

      var links = el("div", "project-links");
      links.appendChild(link(p.url, t.source, t.source + ": " + p.repo));
      if (p.live) links.appendChild(link(p.live, t.live, t.live + ": " + p.repo));
      var pushed = formatDate(p.pushedAt, false);
      if (pushed) {
        var when = el("span", "project-date", t.pushed + " " + pushed);
        links.appendChild(when);
      }
      dd.appendChild(links);

      item.appendChild(dt);
      item.appendChild(dd);
      (p.featured ? featured : rest).appendChild(item);
    });

    countEl.textContent = filtering ? t.countSome(shown, PROJECTS.length) : t.countAll(PROJECTS.length);
  }

  function renderSync() {
    var t = STRINGS[state.lang];
    var day = formatDate(DATA.generatedAt, true);
    var auto = DATA.generatedBy === "github-actions";
    document.getElementById("sync-status").textContent = day ? t.syncedLong(day, auto) : t.neverSynced;
    document.getElementById("updated").textContent = day ? t.synced(day) : "";

    var run = document.getElementById("sync-run");
    run.hidden = !DATA.runUrl;
    if (DATA.runUrl) run.querySelector("a").href = DATA.runUrl;
  }

  function applyLang(lang) {
    state.lang = lang;
    var t = STRINGS[lang];
    document.documentElement.lang = lang;
    document.querySelectorAll("[data-i18n]").forEach(function (node) {
      var value = t[node.getAttribute("data-i18n")];
      if (typeof value === "string") node.textContent = value;
    });
    langButtons.forEach(function (b) {
      b.setAttribute("aria-pressed", String(b.getAttribute("data-lang") === lang));
    });
    try { localStorage.setItem("lang", lang); } catch (e) { /* storage unavailable */ }
    renderProjects();
    renderSync();
  }

  flags.forEach(function (btn) {
    btn.addEventListener("click", function () {
      var flag = btn.getAttribute("data-flag");
      var on = btn.getAttribute("aria-pressed") !== "true";
      btn.setAttribute("aria-pressed", String(on));
      state.active = on
        ? state.active.concat(flag)
        : state.active.filter(function (f) { return f !== flag; });
      renderProjects();
    });
  });

  langButtons.forEach(function (btn) {
    btn.addEventListener("click", function () { applyLang(btn.getAttribute("data-lang")); });
  });

  applyLang(state.lang);
  typeTitle();

  // Types "$ man eduardo", then the name, like a terminal opening this page.
  function typeTitle() {
    var reduce = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    var prompt = document.querySelector(".prompt");
    var name = document.querySelector(".name");
    if (!prompt || !name) return;

    // Screen readers get the plain name; the per-letter spans are visual only.
    var fullName = name.textContent;
    name.setAttribute("aria-label", fullName);

    var promptChars = split(prompt);
    var nameChars = split(name);
    nameChars.forEach(function (c) { c.setAttribute("aria-hidden", "true"); });

    if (reduce) {
      promptChars.concat(nameChars).forEach(function (c) { c.classList.add("on"); });
      return;
    }

    var root = document.documentElement;
    root.classList.add("typing", "typing-active");

    var queue = promptChars.map(function (c) { return { el: c, wait: 45 }; });
    nameChars.forEach(function (c, i) { queue.push({ el: c, wait: i === 0 ? 380 : 60 }); });

    var last = null;
    (function step(i) {
      if (i >= queue.length) {
        root.classList.remove("typing-active"); // caret starts blinking, then settles
        return;
      }
      setTimeout(function () {
        if (last) last.classList.remove("caret");
        last = queue[i].el;
        last.classList.add("on", "caret");
        step(i + 1);
      }, queue[i].wait);
    })(0);
  }

  // Wraps every character of an element's text nodes in a span, keeping child elements.
  function split(node) {
    var chars = [];
    Array.prototype.slice.call(node.childNodes).forEach(function (child) {
      if (child.nodeType === 1) { chars = chars.concat(split(child)); return; }
      if (child.nodeType !== 3) return;
      var frag = document.createDocumentFragment();
      Array.from(child.textContent).forEach(function (ch) {
        var s = document.createElement("span");
        s.className = "ch";
        s.textContent = ch;
        frag.appendChild(s);
        chars.push(s);
      });
      node.replaceChild(frag, child);
    });
    return chars;
  }
})();
