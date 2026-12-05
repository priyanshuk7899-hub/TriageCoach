import { ProgressStore } from "./storage.js";
import { runCoachAnalysis } from "./ai-coach.js";
import { Universe3D, initInteractiveTilt, initScrollReveals } from "./scene3d.js";

const FALLBACK_LANGS = [
  {
    id: "python",
    name: "Python",
    accent: "#3b82f6",
    sampleBug: `def get_even_sum(nums):\n    total = 0\n    for i in range(len(nums)):\n        if nums[i] % 2 = 0:\n            total += nums[i]\n    return total`,
    chapters: [
      {
        id: "py-beg-1",
        level: "Beginner",
        code: "CH 01",
        topic: "Variables & Operators",
        title: "Variables, Types & '=' vs '=='",
        description: "Core assignment and comparison rules in Python.",
        explanation: "Single '=' assigns a value; '==' checks equality.",
        syntax: "x = 10\nis_ok = (x == 10)",
        example: "count = 4\nprint(count == 4)",
        useCases: ["Tracking counters and flags"],
        commonMistakes: ["Using '=' inside conditions"],
        mentalModel: "Assignment stores a value; comparison asks a question.",
        quiz: [
          { q: "Which operator compares equality?", options: ["=", "==", "!"], answer: 1 },
          { q: "What is type(5)?", options: ["int", "str", "list"], answer: 0 },
          { q: "Can '=' be used as comparison in Python?", options: ["Yes", "No", "Only in loops"], answer: 1 },
        ],
        practice: "Create a variable n = 6 and print whether n % 2 == 0.",
      },
    ],
  },
  { id: "java", name: "Java", accent: "#f97316", sampleBug: `int[] a = {1,2};\nfor(int i=0; i<=a.length; i++){}`, chapters: [] },
  { id: "html", name: "HTML", accent: "#e34f26", sampleBug: `<section><h2>Title\n<p>Unclosed</section>`, chapters: [] },
  { id: "css", name: "CSS", accent: "#38bdf8", sampleBug: `.box { width: 100%; padding: 20px; }`, chapters: [] },
  { id: "javascript", name: "JavaScript", accent: "#eab308", sampleBug: `if (x = 5) { console.log(x); }`, chapters: [] },
  { id: "cpp", name: "C/C++", accent: "#6366f1", sampleBug: `int a[3]={1,2,3};\nfor(int i=0;i<=3;i++){}`, chapters: [] },
];

const FALLBACK_CHALLENGES = {
  dailyChallenges: [
    { id: "d1", lang: "Python", title: "Even Check", prompt: "What does 8 % 2 == 0 evaluate to?", hint: "Remainder after dividing by 2.", expectedKeyword: "true" },
  ],
  bugArena: [
    { id: "b1", lang: "JS", code: "if (a = 1) {}", options: ["Assignment '=' inside condition", "Missing semicolon", "Invalid block"], answer: 0, explanation: "'=' assigns rather than compares." },
  ],
  outputPredictor: [
    { id: "p1", lang: "Python", code: "x = 3\nx += 2\nprint(x)", options: ["5", "32", "6"], answer: 0, explanation: "3 + 2 = 5." },
  ],
  flashcards: [
    { id: "f1", lang: "CSS", front: "What does border-box do?", back: "Includes padding and border inside declared width/height." },
  ],
  interviewPrep: [
    { id: "i1", lang: "JS", question: "Why use '===' over '=='?", guide: "Avoids implicit type coercion." },
  ],
};

const LANG_SUBTITLES = {
  python: "Dynamic & Expressive",
  java: "Static & Structured",
  html: "Semantic DOM",
  css: "Layout & Styling",
  javascript: "Interactive Web",
  cpp: "Systems & Memory",
};

const MODE_META = {
  bug: {
    heading: "Mode: Bug / Logic (No-Spoonfeed)",
    guard: "Fixed code blocks and ready-made solutions are blocked. You receive structured diagnostic clues so you fix the logic yourself.",
    labels: ["01 · Symptom / Error Decoder", "02 · Root Logic Suspect", "03 · Your Next Self-Test"],
  },
  concept: {
    heading: "Mode: Concept Breakdown",
    guard: "Plain-language mental model framing first — focused on clarity and self-checking without walls of text.",
    labels: ["01 · Plain-Language Meaning", "02 · How It Works Under the Hood", "03 · Quick Check Question"],
  },
  step: {
    heading: "Mode: Next Study Step",
    guard: "Action-first triage — one focused 5–10 minute checkpoint to move forward without overwhelm.",
    labels: ["01 · Priority Focus Area", "02 · Why This Comes First", "03 · 10-Minute Action Step"],
  },
  socratic: {
    heading: "Mode: Socratic Tutor",
    guard: "Guided questioning — reason through the tutor's prompts step by step instead of asking for ready-made code.",
    labels: ["01 · Guiding Question", "02 · Deeper Probe", "03 · Your Prediction Step"],
  },
};

function escapeHtml(str) {
  return String(str ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function getLogoSvg(langId) {
  switch (langId) {
    case "python":
      return `<svg class="lang-logo-svg" viewBox="0 0 32 32" fill="none" aria-hidden="true">
        <defs><linearGradient id="pyTop" x1="4" y1="4" x2="20" y2="16" gradientUnits="userSpaceOnUse"><stop stop-color="#60A5FA"/><stop offset="1" stop-color="#2563EB"/></linearGradient></defs>
        <rect x="4" y="4" width="16" height="11.5" rx="4.5" fill="url(#pyTop)"/>
        <circle cx="9.2" cy="8.2" r="1.5" fill="#F8FAFC"/>
        <rect x="12" y="16.5" width="16" height="11.5" rx="4.5" fill="#FACC15"/>
        <circle cx="22.8" cy="23.8" r="1.5" fill="#0F172A"/>
      </svg>`;
    case "java":
      return `<svg class="lang-logo-svg" viewBox="0 0 32 32" fill="none" aria-hidden="true">
        <path d="M13 6C13 8.5 16 9 16 11.5M18 5C18 7.5 21 8 21 10.5" stroke="#FB923C" stroke-width="1.8" stroke-linecap="round"/>
        <rect x="7" y="13.5" width="15" height="10" rx="3" fill="#F97316"/>
        <path d="M22 15.5H25C26.7 15.5 28 16.8 28 18.5C28 20.2 26.7 21.5 25 21.5H22" stroke="#EF4444" stroke-width="2.2"/>
        <rect x="6" y="25.2" width="18" height="2.6" rx="1.3" fill="#FACC15"/>
      </svg>`;
    case "html":
      return `<svg class="lang-logo-svg" viewBox="0 0 32 32" fill="none" aria-hidden="true">
        <path d="M6 4H26L24 25L16 28L8 25L6 4Z" fill="#E34F26"/>
        <path d="M16 4H26L24 25L16 28V4Z" fill="#F16529"/>
        <path d="M11 10H21L20.5 13.8H14.5L14.8 16.8H20L19.4 22.8L16 24L12.6 22.8L12.3 19.4H15L15.2 21L16 21.3L16.8 21L17.1 18.6H11.8L11 10Z" fill="#FFF7ED"/>
      </svg>`;
    case "css":
      return `<svg class="lang-logo-svg" viewBox="0 0 32 32" fill="none" aria-hidden="true">
        <path d="M6 4H26L24 25L16 28L8 25L6 4Z" fill="#264DE4"/>
        <path d="M16 4H26L24 25L16 28V4Z" fill="#2965F1"/>
        <path d="M11 10H21L20.5 13.8H14.5L14.8 16.8H20L19.3 22.8L16 24L12.7 22.8L12.4 19.4H15.1L15.3 21L16 21.3L16.8 21L17.1 18.6H11.9L11.5 16.3H17.3L17.5 14.3H11.3L11 10Z" fill="#E0F2FE"/>
      </svg>`;
    case "javascript":
      return `<svg class="lang-logo-svg" viewBox="0 0 32 32" fill="none" aria-hidden="true">
        <rect x="4" y="4" width="24" height="24" rx="6" fill="#EAB308"/>
        <text x="16" y="21.5" text-anchor="middle" fill="#090D16" font-size="12.5" font-weight="800" font-family="Plus Jakarta Sans, sans-serif">JS</text>
      </svg>`;
    default:
      return `<svg class="lang-logo-svg" viewBox="0 0 32 32" fill="none" aria-hidden="true">
        <polygon points="16,3 28,9.8 28,22.2 16,29 4,22.2 4,9.8" fill="#6366F1"/>
        <text x="16" y="20" text-anchor="middle" fill="#F8FAFC" font-size="9.5" font-weight="800" font-family="Plus Jakarta Sans, sans-serif">C++</text>
      </svg>`;
  }
}

// ============================================================================
// APPLICATION STATE
// ============================================================================
const state = ProgressStore.init();
let languagesData = FALLBACK_LANGS;
let challengesData = FALLBACK_CHALLENGES;

let currentThemeId = state.activeLang || "python";
let currentMode = "bug";
let currentLevelFilter = "All";
let currentChapterIndex = 0;

// Arena Multi-Question Indices (fixes hardcoded [0] bug!)
let dailyIdx = 0;
let bugIdx = 0;
let predIdx = 0;

// Visualizer & Study Tool States
let timerPresetMinutes = 25;
let timerTotalSeconds = 25 * 60;
let visStep = 0;
let visAutoInterval = null;
let flashIdx = 0;
let flashFlipped = false;
let flashLangFilter = "All";
let timerSeconds = timerTotalSeconds;
let timerInterval = null;
let resetConfirmTimer = null;

// 3D Ambient Engine
let universe3D = null;

// ============================================================================
// DOM REFERENCES (ALL ORIGINAL IDS PRESERVED)
// ============================================================================
const langThemeBar = document.getElementById("langThemeBar");
const activeThemePill = document.getElementById("activeThemePill");
const xpLevelBadge = document.getElementById("xpLevelBadge");
const headerXpFill = document.getElementById("headerXpFill");
const themeModeToggle = document.getElementById("themeModeToggle");
const themeModeLabel = document.getElementById("themeModeLabel");

const navTabs = document.querySelectorAll(".nav-tab");
const viewSections = document.querySelectorAll(".view-section");
const globalSearchInput = document.getElementById("globalSearchInput");
const searchResultsBox = document.getElementById("searchResultsBox");

const modePills = document.querySelectorAll(".mode-pill");
const doubtInput = document.getElementById("doubtInput");
const apiKeyInput = document.getElementById("apiKeyInput");
const trySampleBtn = document.getElementById("trySampleBtn");
const analyzeBtn = document.getElementById("analyzeBtn");
const clearBtn = document.getElementById("clearBtn");
const statusBadge = document.getElementById("statusBadge");
const modeHeading = document.getElementById("activeModeHeading");
const guardNotice = document.getElementById("guardNotice");
const coachCardsStack = document.getElementById("coachCardsStack");
const cardLabels = document.querySelectorAll("#coachCardsStack .card-tag");
const cardOneText = document.getElementById("cardOneText");
const cardTwoText = document.getElementById("cardTwoText");
const cardThreeText = document.getElementById("cardThreeText");

const bookChapterTitle = document.getElementById("bookChapterTitle");
const bookActiveBadge = document.getElementById("bookActiveBadge");
const chapterProgressSummary = document.getElementById("chapterProgressSummary");
const levelFilters = document.querySelectorAll(".level-pill");
const chapterListEl = document.getElementById("chapterList");
const readerChapterTag = document.getElementById("readerChapterTag");
const readerTopicTitle = document.getElementById("readerTopicTitle");
const readerDescription = document.getElementById("readerDescription");
const readerExplanation = document.getElementById("readerExplanation");
const readerSyntax = document.getElementById("readerSyntax");
const readerExample = document.getElementById("readerExample");
const readerUseCases = document.getElementById("readerUseCases");
const readerMistakes = document.getElementById("readerMistakes");
const readerTakeaway = document.getElementById("readerTakeaway");
const readerPractice = document.getElementById("readerPractice");
const quizQuestionsContainer = document.getElementById("quizQuestionsContainer");
const quizScoreBadge = document.getElementById("quizScoreBadge");
const quizFeedbackMsg = document.getElementById("quizFeedbackMsg");
const submitQuizBtn = document.getElementById("submitQuizBtn");
const bookmarkChapterBtn = document.getElementById("bookmarkChapterBtn");
const completeChapterBtn = document.getElementById("completeChapterBtn");
const coachChapterBtn = document.getElementById("coachChapterBtn");
const prevChapterBtn = document.getElementById("prevChapterBtn");
const nextChapterBtn = document.getElementById("nextChapterBtn");

const toastRegion = document.getElementById("toastRegion");

// ============================================================================
// UTILITY HELPERS
// ============================================================================
function showToast(message) {
  if (!toastRegion) return;
  const el = document.createElement("div");
  el.className = "toast-item";
  el.textContent = message;
  toastRegion.appendChild(el);
  setTimeout(() => {
    el.style.opacity = "0";
    el.style.transform = "translate3d(0, 8px, 0)";
    el.style.transition = "opacity 200ms ease, transform 200ms ease";
    setTimeout(() => el.remove(), 220);
  }, 2400);
}

function applyAppearance(mode) {
  const normalized = mode === "light" ? "light" : "dark";
  document.body.setAttribute("data-appearance", normalized);
  if (themeModeLabel) {
    themeModeLabel.textContent = normalized === "dark" ? "Light" : "Dark";
  }
  if (themeModeToggle) {
    themeModeToggle.setAttribute(
      "aria-label",
      normalized === "dark" ? "Switch to light theme" : "Switch to dark theme"
    );
  }
  if (universe3D) {
    universe3D.setTheme(currentThemeId, normalized);
  }
}

async function loadAllData() {
  const langIds = ["python", "java", "html", "css", "javascript", "cpp"];
  const loadedLangs = await Promise.all(
    langIds.map(async (id, idx) => {
      try {
        const res = await fetch(`data/${id}.json`);
        if (!res.ok) throw new Error("fetch failed");
        return await res.json();
      } catch {
        return FALLBACK_LANGS[idx];
      }
    })
  );
  languagesData = loadedLangs;

  try {
    const res = await fetch("data/challenges.json");
    if (res.ok) {
      challengesData = await res.json();
    }
  } catch {
    challengesData = FALLBACK_CHALLENGES;
  }
}

function getActiveLangObj() {
  return languagesData.find((l) => l.id === currentThemeId) || languagesData[0];
}

function getFilteredChapters() {
  const langObj = getActiveLangObj();
  const list = langObj.chapters || [];
  if (currentLevelFilter === "All") return list;
  return list.filter((ch) => ch.level === currentLevelFilter);
}

function getChapterKey(ch, langId = getActiveLangObj().id) {
  return `${langId}:${ch.id}`;
}

function resolveChapterKey(key) {
  const [langId, chapId] = String(key).split(":");
  const lang = languagesData.find((l) => l.id === langId);
  if (!lang) return { langId, label: key, chapter: null };
  const idx = (lang.chapters || []).findIndex((c) => c.id === chapId);
  const ch = idx >= 0 ? lang.chapters[idx] : null;
  return {
    langId: lang.id,
    langName: lang.name,
    chapterIndex: idx,
    chapter: ch,
    label: ch ? `${lang.name} · ${ch.code}: ${ch.title}` : key,
  };
}

function switchView(viewName) {
  stopVisualizerAutoPlay();
  navTabs.forEach((tab) => {
    const isMatch = tab.dataset.view === viewName;
    tab.classList.toggle("active", isMatch);
    tab.setAttribute("aria-selected", String(isMatch));
  });
  viewSections.forEach((sec) => {
    sec.classList.toggle("active", sec.id === `view-${viewName}`);
  });
  if (viewName === "dashboard") renderDashboard();
  if (viewName === "arenas") renderArenas();
  if (viewName === "visualizer") renderVisualizer();
  if (viewName === "study-tools") renderStudyTools();
}

function openChapterDirect(langId, chapterId) {
  currentLevelFilter = "All";
  levelFilters.forEach((p) => p.classList.toggle("active", p.dataset.level === "All"));
  applyLanguageTheme(langId);
  const langObj = getActiveLangObj();
  const idx = (langObj.chapters || []).findIndex((c) => c.id === chapterId);
  if (idx >= 0) {
    currentChapterIndex = idx;
    renderBook();
  }
  switchView("coach");
  document.getElementById("fundamentals-book")?.scrollIntoView({ behavior: "smooth", block: "start" });
}

function refreshXPBadge() {
  const prog = ProgressStore.getLevelProgress();
  xpLevelBadge.textContent = `Lv.${prog.level} · ${state.xp} XP · ${state.streak}d streak`;
  if (headerXpFill) {
    headerXpFill.style.width = `${prog.percent}%`;
  }
}

// ============================================================================
// LANGUAGE SWITCHER
// ============================================================================
function renderLanguageBar() {
  langThemeBar.innerHTML = languagesData
    .map((lang) => {
      const active = lang.id === currentThemeId;
      const sub = LANG_SUBTITLES[lang.id] || "Interactive Track";
      return `
        <button
          type="button"
          class="lang-tile ${active ? "active" : ""}"
          data-lang-id="${escapeHtml(lang.id)}"
          data-tilt
          data-tilt-max="6"
          role="tab"
          aria-selected="${active}"
          style="--tile-accent: ${escapeHtml(lang.accent)};"
        >
          <span class="lang-emblem-3d">${getLogoSvg(lang.id)}</span>
          <span class="lang-tile-copy">
            <span class="lang-tile-name">${escapeHtml(lang.name)}</span>
            <span class="lang-tile-sub">${escapeHtml(sub)}</span>
          </span>
        </button>
      `;
    })
    .join("");

  langThemeBar.querySelectorAll(".lang-tile").forEach((btn) => {
    btn.addEventListener("click", () => applyLanguageTheme(btn.dataset.langId));
  });

  initInteractiveTilt(langThemeBar);
}

function applyLanguageTheme(langId) {
  currentThemeId = langId;
  currentChapterIndex = 0;
  state.activeLang = langId;
  ProgressStore.save();

  document.body.setAttribute("data-theme", langId);
  if (universe3D) {
    universe3D.setTheme(langId, state.appearance);
  }

  const langObj = getActiveLangObj();
  activeThemePill.textContent = `Theme: ${langObj.name}`;
  bookChapterTitle.textContent = `${langObj.name} Handbook — Chapters & Examples`;
  bookActiveBadge.innerHTML = `${getLogoSvg(langObj.id)}<span>${escapeHtml(langObj.name)}</span>`;

  renderLanguageBar();
  renderBook();
  renderDashboard();
}

// ============================================================================
// INTERACTIVE FUNDAMENTALS HANDBOOK
// ============================================================================
function renderBook() {
  const langObj = getActiveLangObj();
  const allLangChapters = langObj.chapters || [];
  const completedInLang = allLangChapters.filter((c) =>
    state.completedChapters.includes(`${langObj.id}:${c.id}`)
  ).length;
  if (chapterProgressSummary) {
    chapterProgressSummary.textContent = `${completedInLang}/${allLangChapters.length} done`;
  }

  const chapters = getFilteredChapters();
  if (!chapters.length) {
    chapterListEl.innerHTML = `<p class="muted-small">No chapters under ${escapeHtml(currentLevelFilter)} for ${escapeHtml(langObj.name)}.</p>`;
    return;
  }

  if (currentChapterIndex >= chapters.length) currentChapterIndex = 0;
  const ch = chapters[currentChapterIndex];
  const key = getChapterKey(ch);
  const isCompleted = state.completedChapters.includes(key);
  const isBookmarked = state.bookmarkedChapters.includes(key);

  chapterListEl.innerHTML = chapters
    .map((item, idx) => {
      const done = state.completedChapters.includes(`${langObj.id}:${item.id}`);
      const marked = state.bookmarkedChapters.includes(`${langObj.id}:${item.id}`);
      const statusIcons = `${done ? "✓ " : ""}${marked ? "★ " : ""}`;
      return `
        <button
          type="button"
          class="chapter-btn ${idx === currentChapterIndex ? "active" : ""}"
          data-idx="${idx}"
          aria-current="${idx === currentChapterIndex ? "true" : "false"}"
        >
          <span class="chapter-btn-top">
            <span>${escapeHtml(statusIcons)}${escapeHtml(item.code)}</span>
            <span>${escapeHtml(item.level)}</span>
          </span>
          <span class="chapter-sub">${escapeHtml(item.title)}</span>
        </button>
      `;
    })
    .join("");

  chapterListEl.querySelectorAll(".chapter-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      currentChapterIndex = Number(btn.dataset.idx);
      renderBook();
    });
  });

  readerChapterTag.textContent = `${langObj.name} · ${ch.code} · ${ch.level} · ${ch.topic}`;
  readerTopicTitle.textContent = ch.title;
  readerDescription.textContent = ch.description;
  readerExplanation.textContent = ch.explanation;
  readerSyntax.textContent = ch.syntax;
  readerExample.textContent = ch.example;
  readerTakeaway.textContent = ch.mentalModel;
  readerPractice.textContent = ch.practice;

  // Properly escape HTML so tags like <div>, <main>, <b><i> render as visible code text!
  readerUseCases.innerHTML = (ch.useCases || []).map((u) => `<li>${escapeHtml(u)}</li>`).join("");
  readerMistakes.innerHTML = (ch.commonMistakes || []).map((m) => `<li>${escapeHtml(m)}</li>`).join("");

  completeChapterBtn.textContent = isCompleted ? "Completed ✓" : "Mark Completed";
  bookmarkChapterBtn.textContent = isBookmarked ? "Bookmarked ★" : "Bookmark";

  const savedScore = state.quizScores[key] || 0;
  const totalQs = (ch.quiz || []).length;
  quizScoreBadge.textContent = `Best: ${savedScore}/${totalQs}`;
  if (quizFeedbackMsg) quizFeedbackMsg.textContent = "";

  // Properly escape HTML in quiz questions and options (fixes invisible <main>, <aside>, <iostream> bug!)
  quizQuestionsContainer.innerHTML = (ch.quiz || [])
    .map(
      (qItem, qIdx) => `
      <div class="quiz-q" data-q-idx="${qIdx}">
        <div class="quiz-q-prompt">Q${qIdx + 1}. ${escapeHtml(qItem.q)}</div>
        <div class="quiz-options-stack">
          ${qItem.options
            .map(
              (opt, oIdx) => `
              <label class="quiz-option-row" data-opt-idx="${oIdx}">
                <input type="radio" name="quiz_q_${qIdx}" value="${oIdx}" />
                <span>${escapeHtml(opt)}</span>
              </label>
            `
            )
            .join("")}
        </div>
      </div>
    `
    )
    .join("");
}

// ============================================================================
// COACHING MODE
// ============================================================================
function setMode(mode) {
  currentMode = mode;
  const meta = MODE_META[mode] || MODE_META.bug;

  modePills.forEach((pill) => {
    const isMatch = pill.dataset.mode === mode;
    pill.classList.toggle("active", isMatch);
    pill.setAttribute("aria-selected", String(isMatch));
  });

  modeHeading.textContent = meta.heading;
  guardNotice.innerHTML = `<strong>Anti-Spoonfeed Principle:</strong> ${escapeHtml(meta.guard)}`;
  if (cardLabels[0]) cardLabels[0].textContent = meta.labels[0];
  if (cardLabels[1]) cardLabels[1].textContent = meta.labels[1];
  if (cardLabels[2]) cardLabels[2].textContent = meta.labels[2];
}

// ============================================================================
// STUDENT DASHBOARD (100% REAL DATA FROM ProgressStore)
// ============================================================================
function renderDashboard() {
  const totalChapters = languagesData.reduce((acc, l) => acc + (l.chapters?.length || 0), 0);
  const totalArenas =
    (challengesData.dailyChallenges?.length || 0) +
    (challengesData.bugArena?.length || 0) +
    (challengesData.outputPredictor?.length || 0);

  const prog = ProgressStore.getLevelProgress();
  const chapterPct = totalChapters ? Math.round((state.completedChapters.length / totalChapters) * 100) : 0;
  const arenaPct = totalArenas ? Math.round((state.solvedChallenges.length / totalArenas) * 100) : 0;

  const stats = [
    {
      label: `Total XP & Level (${prog.current}/100 to Lv.${prog.level + 1})`,
      value: `${state.xp} XP · Lv.${prog.level}`,
      pct: prog.percent,
    },
    {
      label: "Completed Handbook Chapters",
      value: `${state.completedChapters.length} / ${totalChapters}`,
      pct: chapterPct,
    },
    {
      label: "Daily Learning Streak",
      value: `${state.streak} Day${state.streak === 1 ? "" : "s"}`,
      pct: Math.min(100, Math.round((state.streak / 7) * 100)),
    },
    {
      label: "Arenas Solved & Focus Time",
      value: `${state.solvedChallenges.length}/${totalArenas} · ${state.learningMinutes}m`,
      pct: arenaPct,
    },
  ];

  document.getElementById("dashboardStatsGrid").innerHTML = stats
    .map(
      (s) => `
      <div class="stat-card">
        <div>
          <div class="stat-value tabular-nums">${escapeHtml(s.value)}</div>
          <div class="stat-label">${escapeHtml(s.label)}</div>
        </div>
        <div class="stat-bar-track" aria-hidden="true">
          <div class="stat-bar-fill" style="width: ${s.pct}%"></div>
        </div>
      </div>
    `
    )
    .join("");

  // Language Track Mastery Grid (strictly computed from real chapters & ProgressStore)
  const masteryGrid = document.getElementById("langMasteryGrid");
  if (masteryGrid) {
    masteryGrid.innerHTML = languagesData
      .map((lang) => {
        const chaps = lang.chapters || [];
        const done = chaps.filter((c) => state.completedChapters.includes(`${lang.id}:${c.id}`)).length;
        const pct = chaps.length ? Math.round((done / chaps.length) * 100) : 0;
        return `
          <button type="button" class="mastery-lang-btn" data-mastery-lang="${escapeHtml(lang.id)}" style="--tile-accent: ${escapeHtml(lang.accent)};">
            <div class="mastery-lang-top">
              <span>${escapeHtml(lang.name)}</span>
              <span class="mastery-lang-count tabular-nums">${done}/${chaps.length}</span>
            </div>
            <div class="stat-bar-track" aria-hidden="true">
              <div class="stat-bar-fill" style="width: ${pct}%; background: ${escapeHtml(lang.accent)};"></div>
            </div>
          </button>
        `;
      })
      .join("");

    masteryGrid.querySelectorAll(".mastery-lang-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        applyLanguageTheme(btn.dataset.masteryLang);
        switchView("coach");
        document.getElementById("fundamentals-book")?.scrollIntoView({ behavior: "smooth", block: "start" });
      });
    });
  }

  const langObj = getActiveLangObj();
  const nextChapter =
    (langObj.chapters || []).find((c) => !state.completedChapters.includes(`${langObj.id}:${c.id}`)) ||
    langObj.chapters?.[0];

  const smartPathList = document.getElementById("smartPathList");
  smartPathList.innerHTML = `
    <button type="button" class="path-action-card" id="jumpNextChapterBtn">
      <div class="card-tag">Recommended Next Chapter · ${escapeHtml(langObj.name)}</div>
      <div class="card-body">${
        nextChapter
          ? `${escapeHtml(nextChapter.code)}: ${escapeHtml(nextChapter.title)} (${escapeHtml(nextChapter.level)})`
          : "Explore chapters in the Fundamentals Handbook."
      }</div>
    </button>
    <button type="button" class="path-action-card" id="jumpArenaPracticeBtn">
      <div class="card-tag">Recommended Arena Drill</div>
      <div class="card-body">Solve a Bug Arena or Output Predictor challenge (${state.solvedChallenges.length} of ${totalArenas} completed so far) for +20–25 XP.</div>
    </button>
    <button type="button" class="path-action-card" id="jumpPomodoroBtn">
      <div class="card-tag">Focus Sprint</div>
      <div class="card-body">Run a Pomodoro focus block in Study Tools to log focus time and earn +15 XP.</div>
    </button>
  `;

  document.getElementById("jumpNextChapterBtn")?.addEventListener("click", () => {
    if (nextChapter) openChapterDirect(langObj.id, nextChapter.id);
    else switchView("coach");
  });
  document.getElementById("jumpArenaPracticeBtn")?.addEventListener("click", () => switchView("arenas"));
  document.getElementById("jumpPomodoroBtn")?.addEventListener("click", () => switchView("study-tools"));

  const weakEl = document.getElementById("weakTopicsText");
  if (!state.weakTopics.length) {
    weakEl.textContent = "None yet — keep testing yourself with chapter quizzes!";
  } else {
    weakEl.innerHTML = state.weakTopics
      .map((topic) => {
        const mappedKey = state.weakTopicKeys?.[topic] || "";
        return `<button type="button" class="weak-topic-btn" data-weak-key="${escapeHtml(mappedKey)}" data-weak-label="${escapeHtml(topic)}">Revise: ${escapeHtml(topic)}</button>`;
      })
      .join("");

    weakEl.querySelectorAll(".weak-topic-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        const key = btn.dataset.weakKey;
        if (key && key.includes(":")) {
          const [lId, cId] = key.split(":");
          openChapterDirect(lId, cId);
          return;
        }
        const label = (btn.dataset.weakLabel || "").toLowerCase();
        for (const l of languagesData) {
          const match = (l.chapters || []).find((c) => label.includes(c.topic.toLowerCase()));
          if (match) {
            openChapterDirect(l.id, match.id);
            return;
          }
        }
        switchView("coach");
      });
    });
  }

  const bookmarksContainer = document.getElementById("bookmarksText");
  if (!state.bookmarkedChapters.length) {
    bookmarksContainer.textContent = "0 saved — bookmark any chapter from the Handbook to pin it here.";
  } else {
    bookmarksContainer.innerHTML = state.bookmarkedChapters
      .map((key) => {
        const info = resolveChapterKey(key);
        return `<button type="button" class="bookmark-jump-btn" data-lang="${escapeHtml(info.langId)}" data-ch="${escapeHtml(
          info.chapter?.id || ""
        )}">★ ${escapeHtml(info.label)}</button>`;
      })
      .join("");

    bookmarksContainer.querySelectorAll(".bookmark-jump-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        if (btn.dataset.lang && btn.dataset.ch) {
          openChapterDirect(btn.dataset.lang, btn.dataset.ch);
        }
      });
    });
  }

  document.getElementById("achievementsGrid").innerHTML = ProgressStore.getAchievements()
    .map(
      (a) => `
      <div class="achievement-card ${a.unlocked ? "is-unlocked" : ""}">
        <div class="achievement-title">
          <span>${escapeHtml(a.title)}</span>
          <span class="achievement-status">${a.unlocked ? "Unlocked" : "Locked"}</span>
        </div>
        <div class="stat-label">${escapeHtml(a.desc)}</div>
      </div>
    `
    )
    .join("");
}

// ============================================================================
// CHALLENGES & ARENAS (FULL MULTI-QUESTION NAVIGATION FOR ALL 3 ARENAS)
// ============================================================================
function renderArenaNavHtml(items, activeIdx, prefix) {
  if (items.length <= 1) return "";
  return `
    <div class="arena-nav-row">
      <button type="button" class="btn btn-ghost small-btn ${prefix}-prev" aria-label="Previous challenge">← Prev</button>
      <div class="arena-dots">
        ${items
          .map((item, i) => {
            const solved = state.solvedChallenges.includes(item.id);
            return `<button type="button" class="arena-dot-btn ${i === activeIdx ? "active" : ""} ${
              solved ? "solved" : ""
            } ${prefix}-dot" data-idx="${i}" aria-label="Go to question ${i + 1}">${i + 1}</button>`;
          })
          .join("")}
      </div>
      <button type="button" class="btn btn-ghost small-btn ${prefix}-next" aria-label="Next challenge">Next →</button>
    </div>
  `;
}

function matchesDailyAnswer(userInput, expectedKeyword) {
  const cleanUser = userInput.trim().toLowerCase().replace(/\s+/g, " ");
  const cleanExpected = String(expectedKeyword).trim().toLowerCase();
  if (cleanUser.includes(cleanExpected)) return true;
  // Postel's Law: accept natural range formatting like "0-5", "0..5", "0, 1, 2, 3, 4, 5" for "0 to 5"
  if (cleanExpected === "0 to 5") {
    return /0\s*(-|\.\.|to|through)\s*5/.test(cleanUser) || /0[\s,]+1[\s,]+2[\s,]+3[\s,]+4[\s,]+5/.test(cleanUser);
  }
  return false;
}

function renderArenas() {
  const dailies = challengesData.dailyChallenges || [];
  const bugs = challengesData.bugArena || [];
  const preds = challengesData.outputPredictor || [];

  const totalCount = dailies.length + bugs.length + preds.length;
  const solvedCount = [...dailies, ...bugs, ...preds].filter((c) => state.solvedChallenges.includes(c.id)).length;
  const overallEl = document.getElementById("arenaOverallProgress");
  if (overallEl) overallEl.textContent = `${solvedCount} / ${totalCount} Solved`;

  // 1. Daily Coding Challenge
  if (dailies.length) {
    dailyIdx = ((dailyIdx % dailies.length) + dailies.length) % dailies.length;
    const dc = dailies[dailyIdx];
    const isSolved = state.solvedChallenges.includes(dc.id);
    const counter = document.getElementById("dailyCounter");
    if (counter) counter.textContent = `${dailyIdx + 1} / ${dailies.length}`;

    document.getElementById("dailyChallengeBox").innerHTML = `
      <div class="arena-meta-line">
        <span>${escapeHtml(dc.lang)} · ${escapeHtml(dc.title)}</span>
        ${isSolved ? '<span class="solved-mark">Solved ✓</span>' : ""}
      </div>
      <p class="card-body">${escapeHtml(dc.prompt)}</p>
      <input id="dailyAnswerInput" class="api-input" style="width:100%;" placeholder="Type your answer and press Enter..." aria-label="Daily coding challenge answer" />
      <button id="submitDailyBtn" type="button" class="btn btn-primary small-btn">Submit Answer</button>
      <div id="dailyFeedback" class="arena-feedback ${isSolved ? "is-success" : ""}" role="status" aria-live="polite">${
        isSolved ? "Completed! You can still review or practice the next challenge." : ""
      }</div>
      ${renderArenaNavHtml(dailies, dailyIdx, "daily")}
    `;

    const syncArenaSolvedUI = (boxSelector, dotSelector, idxToMark) => {
      const box = document.querySelector(boxSelector);
      const metaLine = box?.querySelector(".arena-meta-line");
      if (metaLine && !metaLine.querySelector(".solved-mark")) {
        metaLine.insertAdjacentHTML("beforeend", '<span class="solved-mark">Solved ✓</span>');
      }
      const dot = document.querySelector(`${dotSelector}[data-idx="${idxToMark}"]`);
      dot?.classList.add("solved");
      const overall = document.getElementById("arenaOverallProgress");
      if (overall) {
        const sCount = [...dailies, ...bugs, ...preds].filter((c) => state.solvedChallenges.includes(c.id)).length;
        overall.textContent = `${sCount} / ${totalCount} Solved`;
      }
    };

    const checkDaily = () => {
      const val = document.getElementById("dailyAnswerInput")?.value || "";
      const fb = document.getElementById("dailyFeedback");
      if (!val.trim()) {
        fb.className = "arena-feedback is-error";
        fb.textContent = `Hint: ${dc.hint}`;
        return;
      }
      if (matchesDailyAnswer(val, dc.expectedKeyword)) {
        const newlySolved = ProgressStore.markChallengeSolved(dc.id, 20);
        refreshXPBadge();
        renderDashboard();
        fb.className = "arena-feedback is-success";
        fb.textContent = newlySolved ? "Correct! +20 XP awarded." : "Correct! Challenge verified.";
        syncArenaSolvedUI("#dailyChallengeBox", ".daily-dot", dailyIdx);
        if (newlySolved) {
          showToast("+20 XP · Daily Challenge Solved!");
        }
      } else {
        fb.className = "arena-feedback is-error";
        fb.textContent = `Not quite yet. Hint: ${dc.hint}`;
      }
    };

    document.getElementById("submitDailyBtn")?.addEventListener("click", checkDaily);
    document.getElementById("dailyAnswerInput")?.addEventListener("keydown", (e) => {
      if (e.key === "Enter") checkDaily();
    });
    document.querySelector(".daily-prev")?.addEventListener("click", () => {
      dailyIdx -= 1;
      renderArenas();
    });
    document.querySelector(".daily-next")?.addEventListener("click", () => {
      dailyIdx += 1;
      renderArenas();
    });
    document.querySelectorAll(".daily-dot").forEach((dot) => {
      dot.addEventListener("click", () => {
        dailyIdx = Number(dot.dataset.idx);
        renderArenas();
      });
    });
  }

  // 2. Find the Bug Arena
  if (bugs.length) {
    bugIdx = ((bugIdx % bugs.length) + bugs.length) % bugs.length;
    const ba = bugs[bugIdx];
    const isSolved = state.solvedChallenges.includes(ba.id);
    const counter = document.getElementById("bugCounter");
    if (counter) counter.textContent = `${bugIdx + 1} / ${bugs.length}`;

    document.getElementById("bugArenaBox").innerHTML = `
      <div class="arena-meta-line">
        <span>${escapeHtml(ba.lang)} Bug Snippet</span>
        ${isSolved ? '<span class="solved-mark">Solved ✓</span>' : ""}
      </div>
      <pre class="arena-code-block">${escapeHtml(ba.code)}</pre>
      <div class="arena-options-stack">
        ${ba.options
          .map(
            (opt, idx) =>
              `<button type="button" class="btn btn-ghost small-btn option-btn bug-opt" data-idx="${idx}">${escapeHtml(opt)}</button>`
          )
          .join("")}
      </div>
      <div id="bugFeedback" class="arena-feedback ${isSolved ? "is-success" : ""}" role="status" aria-live="polite">${
        isSolved ? `Solved: ${escapeHtml(ba.explanation)}` : ""
      }</div>
      ${renderArenaNavHtml(bugs, bugIdx, "bug")}
    `;

    document.querySelectorAll(".bug-opt").forEach((btn) => {
      btn.addEventListener("click", () => {
        const chosen = Number(btn.dataset.idx);
        const fb = document.getElementById("bugFeedback");
        document.querySelectorAll(".bug-opt").forEach((b) => b.classList.remove("is-correct", "is-wrong"));
        if (chosen === ba.answer) {
          btn.classList.add("is-correct");
          const newlySolved = ProgressStore.markChallengeSolved(ba.id, 25);
          refreshXPBadge();
          renderDashboard();
          fb.className = "arena-feedback is-success";
          fb.textContent = `Spot on! ${ba.explanation}${newlySolved ? " (+25 XP)" : ""}`;
          const metaLine = document.querySelector("#bugArenaBox .arena-meta-line");
          if (metaLine && !metaLine.querySelector(".solved-mark")) {
            metaLine.insertAdjacentHTML("beforeend", '<span class="solved-mark">Solved ✓</span>');
          }
          document.querySelector(`.bug-dot[data-idx="${bugIdx}"]`)?.classList.add("solved");
          const overall = document.getElementById("arenaOverallProgress");
          if (overall) {
            const sCount = [...dailies, ...bugs, ...preds].filter((c) => state.solvedChallenges.includes(c.id)).length;
            overall.textContent = `${sCount} / ${totalCount} Solved`;
          }
          if (newlySolved) {
            showToast("+25 XP · Bug Identified!");
          }
        } else {
          btn.classList.add("is-wrong");
          fb.className = "arena-feedback is-error";
          fb.textContent = `Not that one — inspect operators, loop limits, and state mutation carefully.`;
        }
      });
    });

    document.querySelector(".bug-prev")?.addEventListener("click", () => {
      bugIdx -= 1;
      renderArenas();
    });
    document.querySelector(".bug-next")?.addEventListener("click", () => {
      bugIdx += 1;
      renderArenas();
    });
    document.querySelectorAll(".bug-dot").forEach((dot) => {
      dot.addEventListener("click", () => {
        bugIdx = Number(dot.dataset.idx);
        renderArenas();
      });
    });
  }

  // 3. Code Output Predictor
  if (preds.length) {
    predIdx = ((predIdx % preds.length) + preds.length) % preds.length;
    const op = preds[predIdx];
    const isSolved = state.solvedChallenges.includes(op.id);
    const counter = document.getElementById("predCounter");
    if (counter) counter.textContent = `${predIdx + 1} / ${preds.length}`;

    document.getElementById("outputPredictorBox").innerHTML = `
      <div class="arena-meta-line">
        <span>${escapeHtml(op.lang)} Output Trace</span>
        ${isSolved ? '<span class="solved-mark">Solved ✓</span>' : ""}
      </div>
      <pre class="arena-code-block">${escapeHtml(op.code)}</pre>
      <div class="arena-options-stack">
        ${op.options
          .map(
            (opt, idx) =>
              `<button type="button" class="btn btn-ghost small-btn option-btn pred-opt" data-idx="${idx}">${escapeHtml(opt)}</button>`
          )
          .join("")}
      </div>
      <div id="predFeedback" class="arena-feedback ${isSolved ? "is-success" : ""}" role="status" aria-live="polite">${
        isSolved ? `Solved: ${escapeHtml(op.explanation)}` : ""
      }</div>
      ${renderArenaNavHtml(preds, predIdx, "pred")}
    `;

    document.querySelectorAll(".pred-opt").forEach((btn) => {
      btn.addEventListener("click", () => {
        const chosen = Number(btn.dataset.idx);
        const fb = document.getElementById("predFeedback");
        document.querySelectorAll(".pred-opt").forEach((b) => b.classList.remove("is-correct", "is-wrong"));
        if (chosen === op.answer) {
          btn.classList.add("is-correct");
          const newlySolved = ProgressStore.markChallengeSolved(op.id, 20);
          refreshXPBadge();
          renderDashboard();
          fb.className = "arena-feedback is-success";
          fb.textContent = `Exact output! ${op.explanation}${newlySolved ? " (+20 XP)" : ""}`;
          const metaLine = document.querySelector("#outputPredictorBox .arena-meta-line");
          if (metaLine && !metaLine.querySelector(".solved-mark")) {
            metaLine.insertAdjacentHTML("beforeend", '<span class="solved-mark">Solved ✓</span>');
          }
          document.querySelector(`.pred-dot[data-idx="${predIdx}"]`)?.classList.add("solved");
          const overall = document.getElementById("arenaOverallProgress");
          if (overall) {
            const sCount = [...dailies, ...bugs, ...preds].filter((c) => state.solvedChallenges.includes(c.id)).length;
            overall.textContent = `${sCount} / ${totalCount} Solved`;
          }
          if (newlySolved) {
            showToast("+20 XP · Output Predicted!");
          }
        } else {
          btn.classList.add("is-wrong");
          fb.className = "arena-feedback is-error";
          fb.textContent = `Trace each line sequentially and re-check the final state.`;
        }
      });
    });

    document.querySelector(".pred-prev")?.addEventListener("click", () => {
      predIdx -= 1;
      renderArenas();
    });
    document.querySelector(".pred-next")?.addEventListener("click", () => {
      predIdx += 1;
      renderArenas();
    });
    document.querySelectorAll(".pred-dot").forEach((dot) => {
      dot.addEventListener("click", () => {
        predIdx = Number(dot.dataset.idx);
        renderArenas();
      });
    });
  }

  initInteractiveTilt(document.getElementById("view-arenas"));
}

// ============================================================================
// SAFE STEP-BY-STEP EXECUTION VISUALIZER (NO ARBITRARY CODE EXECUTION)
// ============================================================================
function stopVisualizerAutoPlay() {
  if (visAutoInterval) {
    clearInterval(visAutoInterval);
    visAutoInterval = null;
  }
  const autoBtn = document.getElementById("visAutoPlayBtn");
  if (autoBtn) autoBtn.textContent = "Auto-Play";
}

function renderVisualizer() {
  const inputEl = document.getElementById("visLimitInput");
  const limitRaw = Number(inputEl.value);
  const n = Number.isFinite(limitRaw) ? Math.min(10, Math.max(1, Math.round(limitRaw))) : 5;
  if (visStep > n) visStep = n;

  const isEvenStep = visStep > 0 && visStep % 2 === 0;
  const isComplete = visStep >= n;

  let activeLine = 0;
  if (visStep === 0) activeLine = 0;
  else if (isEvenStep) activeLine = 2;
  else activeLine = 1;

  const lines = [
    `let total = 0;`,
    `for (let i = 1; i <= ${n}; i++) {`,
    `  if (i % 2 === 0) total += i;`,
    `}`,
  ];

  document.getElementById("visCodePreview").innerHTML = lines
    .map(
      (line, idx) =>
        `<div class="vis-code-line ${idx === activeLine ? "is-active-line" : ""}"><span class="vis-ln">${idx + 1}</span><span>${escapeHtml(line)}</span></div>`
    )
    .join("");

  let evenSum = 0;
  const historyRows = [];
  for (let k = 1; k <= visStep; k++) {
    const matched = k % 2 === 0;
    if (matched) evenSum += k;
    historyRows.push({ step: k, even: matched, total: evenSum });
  }

  const timeline = document.getElementById("visTimeline");
  if (timeline) {
    timeline.innerHTML = Array.from({ length: n }, (_, idx) => {
      const val = idx + 1;
      const even = val % 2 === 0;
      const visited = val <= visStep;
      const current = val === visStep;
      return `
        <div class="vis-node ${visited ? "is-visited" : ""} ${even ? "is-even" : ""} ${current ? "is-current" : ""}">
          <span class="vis-node-idx">i=${val}</span>
          <span class="vis-node-tag">${even ? "+even" : "skip"}</span>
        </div>
      `;
    }).join("");
  }

  const varsGrid = document.getElementById("visVarsGrid");
  if (varsGrid) {
    varsGrid.innerHTML = `
      <div class="vis-var-tile">
        <span class="vis-var-name">Current i</span>
        <span class="vis-var-val tabular-nums">${visStep === 0 ? "—" : visStep}</span>
      </div>
      <div class="vis-var-tile">
        <span class="vis-var-name">i % 2 === 0</span>
        <span class="vis-var-val">${visStep === 0 ? "—" : isEvenStep ? "true" : "false"}</span>
      </div>
      <div class="vis-var-tile">
        <span class="vis-var-name">total</span>
        <span class="vis-var-val tabular-nums">${evenSum}</span>
      </div>
    `;
  }

  const historyWrap = document.getElementById("visHistoryWrap");
  if (historyWrap) {
    if (!historyRows.length) {
      historyWrap.innerHTML = `<p class="muted-small">No iterations executed yet. Use Step Forward or Auto-Play to build the trace table.</p>`;
    } else {
      historyWrap.innerHTML = `
        <table class="vis-history-table">
          <thead>
            <tr>
              <th>Iteration</th>
              <th>i</th>
              <th>i % 2 === 0</th>
              <th>Action</th>
              <th>total</th>
            </tr>
          </thead>
          <tbody>
            ${historyRows
              .map(
                (r) => `
                <tr class="${r.step === visStep ? "is-current-row" : ""}">
                  <td class="tabular-nums">#${r.step}</td>
                  <td class="tabular-nums">${r.step}</td>
                  <td>${r.even ? "true" : "false"}</td>
                  <td>${r.even ? `total += ${r.step}` : "skip"}</td>
                  <td class="tabular-nums">${r.total}</td>
                </tr>
              `
              )
              .join("")}
          </tbody>
        </table>
      `;
    }
  }

  const stateTag = document.getElementById("visStateTag");
  if (stateTag) {
    stateTag.textContent = visStep === 0 ? "Ready" : isComplete ? `Complete (${n}/${n})` : `Step ${visStep} / ${n}`;
  }

  const backBtn = document.getElementById("visBackBtn");
  if (backBtn) backBtn.disabled = visStep === 0;

  document.getElementById("visStepInfo").textContent =
    visStep === 0
      ? `Ready at step 0 (limit N = ${n}, total = 0). Click "Step Forward" or "Auto-Play" to trace iteration 1.`
      : isEvenStep
        ? `Step ${visStep} of ${n}: i = ${visStep} is even (i % 2 === 0 is true), so total increases to ${evenSum}.${isComplete ? " Loop complete!" : ""}`
        : `Step ${visStep} of ${n}: i = ${visStep} is odd (i % 2 === 0 is false), so total remains ${evenSum}.${isComplete ? " Loop complete!" : ""}`;
}

// ============================================================================
// FLASHCARDS (3D FLIP + FILTER), INTERVIEW PREP, NOTEBOOK & POMODORO
// ============================================================================
function getFilteredFlashcards() {
  const all = challengesData.flashcards || [];
  if (flashLangFilter === "All") return all;
  return all.filter((c) => c.lang === flashLangFilter);
}

function renderStudyTools() {
  const allCards = challengesData.flashcards || [];
  const filterWrap = document.getElementById("flashcardLangFilter");
  if (filterWrap && allCards.length) {
    const langs = ["All", ...Array.from(new Set(allCards.map((c) => c.lang)))];
    filterWrap.innerHTML = langs
      .map(
        (l) =>
          `<button type="button" class="level-pill ${l === flashLangFilter ? "active" : ""}" data-flash-lang="${escapeHtml(l)}">${escapeHtml(l)}</button>`
      )
      .join("");
    filterWrap.querySelectorAll("[data-flash-lang]").forEach((btn) => {
      btn.addEventListener("click", () => {
        flashLangFilter = btn.dataset.flashLang;
        flashIdx = 0;
        flashFlipped = false;
        renderStudyTools();
      });
    });
  }

  const cards = getFilteredFlashcards();
  const counterEl = document.getElementById("flashcardCounter");
  const boxEl = document.getElementById("flashcardBox");

  if (cards.length) {
    const safeIdx = ((flashIdx % cards.length) + cards.length) % cards.length;
    const card = cards[safeIdx];
    if (counterEl) counterEl.textContent = `${safeIdx + 1} / ${cards.length}`;

    boxEl.innerHTML = `
      <button
        type="button"
        class="flashcard-3d ${flashFlipped ? "is-flipped" : ""}"
        id="flashcardInteractive"
        aria-pressed="${flashFlipped}"
        aria-label="${flashFlipped ? "Flashcard answer side. Click to flip back." : "Flashcard question side. Click to reveal answer."}"
      >
        <div class="flashcard-face flashcard-front">
          <span class="flashcard-kicker">${escapeHtml(card.lang)} · Question</span>
          <p class="flashcard-text">${escapeHtml(card.front)}</p>
          <span class="flashcard-hint">Click card or press Flip Card to reveal answer</span>
        </div>
        <div class="flashcard-face flashcard-back">
          <span class="flashcard-kicker">${escapeHtml(card.lang)} · Answer</span>
          <p class="flashcard-text">${escapeHtml(card.back)}</p>
          <span class="flashcard-hint">Click to return to question</span>
        </div>
      </button>
    `;

    document.getElementById("flashcardInteractive")?.addEventListener("click", () => {
      flashFlipped = !flashFlipped;
      document.getElementById("flashcardInteractive")?.classList.toggle("is-flipped", flashFlipped);
      document.getElementById("flashcardInteractive")?.setAttribute("aria-pressed", String(flashFlipped));
    });
  } else {
    if (counterEl) counterEl.textContent = "0 / 0";
    boxEl.innerHTML = `<p class="muted-small">No flashcards match this language filter.</p>`;
  }

  const interviews = challengesData.interviewPrep || [];
  document.getElementById("interviewBox").innerHTML = interviews
    .map(
      (item, idx) => `
      <div class="interview-item">
        <div class="card-tag">${escapeHtml(item.lang)} · Interview Prompt</div>
        <div class="interview-q">${escapeHtml(item.question)}</div>
        <div class="interview-actions-row">
          <button type="button" class="interview-reveal-btn" data-int-idx="${idx}" aria-expanded="false">
            Reveal Key Point
          </button>
          <button type="button" class="interview-reveal-btn interview-coach-btn" data-int-coach="${idx}">
            Practice with Socratic Coach →
          </button>
        </div>
        <div class="interview-guide hidden" id="interviewGuide_${idx}">
          <strong>Key Point:</strong> ${escapeHtml(item.guide)}
        </div>
      </div>
    `
    )
    .join("");

  document.querySelectorAll(".interview-reveal-btn[data-int-idx]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const guide = document.getElementById(`interviewGuide_${btn.dataset.intIdx}`);
      if (!guide) return;
      const opening = guide.classList.toggle("hidden") === false;
      btn.textContent = opening ? "Hide Key Point" : "Reveal Key Point";
      btn.setAttribute("aria-expanded", String(opening));
    });
  });

  document.querySelectorAll(".interview-coach-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      const item = interviews[Number(btn.dataset.intCoach)];
      if (!item) return;
      setMode("socratic");
      doubtInput.value = `${item.lang} Interview Prep: ${item.question}`;
      switchView("coach");
      window.scrollTo({ top: 0, behavior: "smooth" });
      triggerAnalysis();
    });
  });

  const notebookEl = document.getElementById("personalNotebook");
  if (notebookEl) {
    notebookEl.value = state.notebook || "";
    updateNotebookMeta();
  }
}

function updateNotebookMeta() {
  const notebookEl = document.getElementById("personalNotebook");
  const metaEl = document.getElementById("notebookMeta");
  if (!notebookEl || !metaEl) return;
  const len = notebookEl.value.length;
  metaEl.textContent = `${len} char${len === 1 ? "" : "s"}`;
}

function updateTimerDisplay() {
  const mins = String(Math.floor(timerSeconds / 60)).padStart(2, "0");
  const secs = String(timerSeconds % 60).padStart(2, "0");
  document.getElementById("pomodoroDisplay").textContent = `${mins}:${secs}`;

  const ring = document.getElementById("pomodoroRingFill");
  if (ring) {
    const circumference = 2 * Math.PI * 58; // 364.42
    const elapsedRatio = timerTotalSeconds > 0 ? (timerTotalSeconds - timerSeconds) / timerTotalSeconds : 0;
    ring.style.strokeDashoffset = String((circumference * elapsedRatio).toFixed(2));
  }
}

// ============================================================================
// GLOBAL SEARCH (CLICKS JUMP TO CHAPTERS, ARENAS, OR STUDY TOOLS!)
// ============================================================================
function handleSearch(query) {
  const q = query.trim().toLowerCase();
  if (!q) {
    searchResultsBox.classList.add("hidden");
    return;
  }

  const matches = [];

  languagesData.forEach((lang) => {
    (lang.chapters || []).forEach((ch) => {
      if (
        ch.title.toLowerCase().includes(q) ||
        ch.topic.toLowerCase().includes(q) ||
        ch.level.toLowerCase().includes(q) ||
        lang.name.toLowerCase().includes(q)
      ) {
        matches.push({
          type: "chapter",
          meta: `${lang.name} · ${ch.level} · Handbook`,
          title: `${ch.code}: ${ch.title}`,
          langId: lang.id,
          chapterId: ch.id,
        });
      }
    });
  });

  (challengesData.dailyChallenges || []).forEach((c, idx) => {
    if (c.title.toLowerCase().includes(q) || c.prompt.toLowerCase().includes(q) || c.lang.toLowerCase().includes(q)) {
      matches.push({ type: "daily", meta: `${c.lang} · Daily Challenge`, title: c.title, index: idx });
    }
  });

  (challengesData.bugArena || []).forEach((c, idx) => {
    if (c.lang.toLowerCase().includes(q) || c.code.toLowerCase().includes(q) || c.explanation.toLowerCase().includes(q)) {
      matches.push({ type: "bug", meta: `${c.lang} · Bug Arena`, title: `Bug #${idx + 1}: ${c.options[c.answer]}`, index: idx });
    }
  });

  (challengesData.outputPredictor || []).forEach((c, idx) => {
    if (c.lang.toLowerCase().includes(q) || c.code.toLowerCase().includes(q)) {
      matches.push({ type: "pred", meta: `${c.lang} · Output Predictor`, title: `Trace #${idx + 1} (${c.lang})`, index: idx });
    }
  });

  (challengesData.flashcards || []).forEach((c, idx) => {
    if (c.front.toLowerCase().includes(q) || c.back.toLowerCase().includes(q) || c.lang.toLowerCase().includes(q)) {
      matches.push({ type: "flashcard", meta: `${c.lang} · Flashcard`, title: c.front, index: idx });
    }
  });

  searchResultsBox.classList.remove("hidden");
  if (!matches.length) {
    searchResultsBox.innerHTML = `<p class="muted-small">No matching topics or challenges found for "${escapeHtml(query)}".</p>`;
    return;
  }

  searchResultsBox.innerHTML = `
    <span class="section-label">Search Matches (${matches.length}) — Click to jump</span>
    <div class="search-results-grid">
      ${matches
        .slice(0, 8)
        .map(
          (m, idx) => `
          <button type="button" class="search-result-btn" data-match-idx="${idx}">
            <span class="search-result-meta">${escapeHtml(m.meta)}</span>
            <span class="search-result-title">${escapeHtml(m.title)}</span>
          </button>
        `
        )
        .join("")}
    </div>
  `;

  searchResultsBox.querySelectorAll(".search-result-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      const m = matches[Number(btn.dataset.matchIdx)];
      if (!m) return;
      searchResultsBox.classList.add("hidden");
      globalSearchInput.value = "";
      if (m.type === "chapter") {
        openChapterDirect(m.langId, m.chapterId);
      } else if (m.type === "daily") {
        dailyIdx = m.index;
        switchView("arenas");
      } else if (m.type === "bug") {
        bugIdx = m.index;
        switchView("arenas");
      } else if (m.type === "pred") {
        predIdx = m.index;
        switchView("arenas");
      } else if (m.type === "flashcard") {
        flashIdx = m.index;
        flashFlipped = false;
        switchView("study-tools");
      }
    });
  });
}

// ============================================================================
// EVENT WIRING
// ============================================================================
themeModeToggle?.addEventListener("click", () => {
  const next = state.appearance === "dark" ? "light" : "dark";
  ProgressStore.setAppearance(next);
  applyAppearance(next);
  showToast(next === "light" ? "Switched to Luminous Light Theme" : "Switched to Obsidian Dark Universe");
});

navTabs.forEach((tab, idx) => {
  tab.addEventListener("click", () => switchView(tab.dataset.view));
  tab.addEventListener("keydown", (e) => {
    if (e.key === "ArrowRight" || e.key === "ArrowLeft") {
      e.preventDefault();
      const nextIdx = e.key === "ArrowRight" ? (idx + 1) % navTabs.length : (idx - 1 + navTabs.length) % navTabs.length;
      navTabs[nextIdx].focus();
      switchView(navTabs[nextIdx].dataset.view);
    }
  });
});

globalSearchInput.addEventListener("input", (e) => handleSearch(e.target.value));
globalSearchInput.addEventListener("keydown", (e) => {
  if (e.key === "Escape") {
    globalSearchInput.value = "";
    searchResultsBox.classList.add("hidden");
  }
});

modePills.forEach((pill, idx) => {
  pill.addEventListener("click", () => setMode(pill.dataset.mode));
  pill.addEventListener("keydown", (e) => {
    if (e.key === "ArrowRight" || e.key === "ArrowLeft") {
      e.preventDefault();
      const nextIdx = e.key === "ArrowRight" ? (idx + 1) % modePills.length : (idx - 1 + modePills.length) % modePills.length;
      modePills[nextIdx].focus();
      setMode(modePills[nextIdx].dataset.mode);
    }
  });
});

levelFilters.forEach((pill) => {
  pill.addEventListener("click", () => {
    currentLevelFilter = pill.dataset.level;
    currentChapterIndex = 0;
    levelFilters.forEach((p) => p.classList.toggle("active", p === pill));
    renderBook();
  });
});

trySampleBtn.addEventListener("click", () => {
  const langObj = getActiveLangObj();
  switchView("coach");
  setMode("bug");
  doubtInput.value = langObj.sampleBug || "";
  statusBadge.textContent = `Sample (${langObj.name})`;
  doubtInput.focus();
  showToast(`Loaded ${langObj.name} debugging sample`);
});

clearBtn.addEventListener("click", () => {
  doubtInput.value = "";
  statusBadge.textContent = "Cleared";
  cardOneText.textContent = "Enter any code, error log, or study doubt on the left to start.";
  cardTwoText.textContent = "Diagnostic hints will appear here without spoonfeeding direct fixes.";
  cardThreeText.textContent = "Your next self-check or 10-minute step will appear here.";
});

async function triggerAnalysis() {
  const inputText = doubtInput.value.trim();
  if (!inputText) {
    statusBadge.textContent = "Input Needed";
    cardOneText.textContent = "Please paste code, an error log, or a study question first — or click 'Try Sample'.";
    doubtInput.focus();
    return;
  }

  statusBadge.textContent = "Analyzing…";
  analyzeBtn.disabled = true;
  analyzeBtn.classList.add("is-loading");
  coachCardsStack?.classList.add("is-analyzing");
  coachCardsStack?.classList.remove("just-updated");

  const res = await runCoachAnalysis({
    apiKey: apiKeyInput.value,
    mode: currentMode,
    inputText,
    fallbackLang: getActiveLangObj().name,
  });

  coachCardsStack?.classList.remove("is-analyzing");
  cardOneText.textContent = res.data.one;
  cardTwoText.textContent = res.data.two;
  cardThreeText.textContent = res.data.three;
  statusBadge.textContent = `${res.source} (${res.lang})`;

  // Trigger Pose-to-Pose staggered reveal
  void coachCardsStack?.offsetWidth;
  coachCardsStack?.classList.add("just-updated");

  ProgressStore.addXP(5);
  refreshXPBadge();
  analyzeBtn.disabled = false;
  analyzeBtn.classList.remove("is-loading");
  showToast(`+5 XP · ${res.lang} Coaching Ready`);
}

analyzeBtn.addEventListener("click", triggerAnalysis);
doubtInput.addEventListener("keydown", (e) => {
  if ((e.ctrlKey || e.metaKey) && e.key === "Enter") {
    e.preventDefault();
    triggerAnalysis();
  }
});

// Coach Output Cross-Module Actions
document.getElementById("saveCluesToNotebookBtn")?.addEventListener("click", () => {
  const stamp = new Date().toLocaleDateString();
  const entry = `[${stamp} · ${getActiveLangObj().name} · ${currentMode.toUpperCase()}]\n- ${cardOneText.textContent.trim()}\n- ${cardTwoText.textContent.trim()}\n- ${cardThreeText.textContent.trim()}`;
  const updated = state.notebook ? `${state.notebook.trim()}\n\n${entry}` : entry;
  ProgressStore.saveNotebook(updated);
  const nb = document.getElementById("personalNotebook");
  if (nb) {
    nb.value = updated;
    updateNotebookMeta();
  }
  showToast("Coaching clues saved to Personal Notebook");
});

document.getElementById("jumpRelatedChapterBtn")?.addEventListener("click", () => {
  document.getElementById("fundamentals-book")?.scrollIntoView({ behavior: "smooth", block: "start" });
});

// Dashboard Local Export & Safe 2-Step Reset (No window.confirm!)
document.getElementById("exportProgressBtn")?.addEventListener("click", () => {
  const blob = new Blob([ProgressStore.exportJSON()], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `triagecoach-progress-${new Date().toISOString().slice(0, 10)}.json`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 500);
  showToast("Exported local progress JSON");
});

const resetProgressBtn = document.getElementById("resetProgressBtn");
resetProgressBtn?.addEventListener("click", () => {
  if (!resetProgressBtn.classList.contains("is-confirming")) {
    resetProgressBtn.classList.add("is-confirming");
    resetProgressBtn.textContent = "Confirm Reset?";
    clearTimeout(resetConfirmTimer);
    resetConfirmTimer = setTimeout(() => {
      resetProgressBtn.classList.remove("is-confirming");
      resetProgressBtn.textContent = "Reset Progress";
    }, 4000);
    return;
  }
  clearTimeout(resetConfirmTimer);
  resetProgressBtn.classList.remove("is-confirming");
  resetProgressBtn.textContent = "Reset Progress";
  ProgressStore.resetProgress();
  refreshXPBadge();
  renderBook();
  renderDashboard();
  renderArenas();
  renderStudyTools();
  showToast("Local learning progress reset");
});

// Copy code buttons in Handbook
document.querySelectorAll(".copy-code-btn").forEach((btn) => {
  btn.addEventListener("click", async () => {
    const target = document.getElementById(btn.dataset.copyTarget);
    if (!target) return;
    try {
      await navigator.clipboard.writeText(target.textContent || "");
      btn.textContent = "Copied ✓";
      setTimeout(() => (btn.textContent = "Copy"), 1500);
    } catch {
      btn.textContent = "Select manually";
      setTimeout(() => (btn.textContent = "Copy"), 1500);
    }
  });
});

completeChapterBtn.addEventListener("click", () => {
  const chapters = getFilteredChapters();
  const ch = chapters[currentChapterIndex];
  if (!ch) return;
  const completedNow = ProgressStore.toggleChapterComplete(getChapterKey(ch));
  refreshXPBadge();
  renderBook();
  renderDashboard();
  showToast(completedNow ? "+25 XP · Chapter Completed!" : "Chapter marked incomplete");
});

bookmarkChapterBtn.addEventListener("click", () => {
  const chapters = getFilteredChapters();
  const ch = chapters[currentChapterIndex];
  if (!ch) return;
  const saved = ProgressStore.toggleBookmark(getChapterKey(ch));
  renderBook();
  renderDashboard();
  showToast(saved ? "Chapter bookmarked" : "Bookmark removed");
});

coachChapterBtn.addEventListener("click", () => {
  const chapters = getFilteredChapters();
  const ch = chapters[currentChapterIndex];
  if (!ch) return;
  setMode("concept");
  doubtInput.value = `${getActiveLangObj().name} — ${ch.title}: ${ch.explanation}`;
  switchView("coach");
  window.scrollTo({ top: 0, behavior: "smooth" });
  triggerAnalysis();
});

prevChapterBtn.addEventListener("click", () => {
  const chapters = getFilteredChapters();
  if (!chapters.length) return;
  currentChapterIndex = (currentChapterIndex - 1 + chapters.length) % chapters.length;
  renderBook();
});

nextChapterBtn.addEventListener("click", () => {
  const chapters = getFilteredChapters();
  if (!chapters.length) return;
  currentChapterIndex = (currentChapterIndex + 1) % chapters.length;
  renderBook();
});

// Quiz Submission (Preserves selections & shows dual-coded per-question feedback!)
submitQuizBtn.addEventListener("click", () => {
  const chapters = getFilteredChapters();
  const ch = chapters[currentChapterIndex];
  if (!ch?.quiz?.length) return;

  let score = 0;
  let answeredCount = 0;

  ch.quiz.forEach((qItem, idx) => {
    const qWrap = quizQuestionsContainer.querySelector(`.quiz-q[data-q-idx="${idx}"]`);
    const rows = qWrap ? qWrap.querySelectorAll(".quiz-option-row") : [];
    rows.forEach((row) => row.classList.remove("is-correct", "is-wrong"));

    const checked = document.querySelector(`input[name="quiz_q_${idx}"]:checked`);
    if (checked) {
      answeredCount += 1;
      const chosenVal = Number(checked.value);
      const chosenRow = checked.closest(".quiz-option-row");
      if (chosenVal === qItem.answer) {
        score += 1;
        chosenRow?.classList.add("is-correct");
      } else {
        chosenRow?.classList.add("is-wrong");
        const correctRow = qWrap?.querySelector(`.quiz-option-row[data-opt-idx="${qItem.answer}"]`);
        correctRow?.classList.add("is-correct");
      }
    }
  });

  const xpEarned = ProgressStore.recordQuizScore(
    getChapterKey(ch),
    score,
    ch.quiz.length,
    `${getActiveLangObj().name}: ${ch.topic}`
  );
  refreshXPBadge();
  renderDashboard();

  const key = getChapterKey(ch);
  const best = state.quizScores[key] || 0;
  quizScoreBadge.textContent = `Best: ${best}/${ch.quiz.length}`;

  if (quizFeedbackMsg) {
    if (answeredCount < ch.quiz.length) {
      quizFeedbackMsg.textContent = `Scored ${score}/${ch.quiz.length} (${answeredCount} answered). Complete all 3 questions for full credit.`;
    } else if (score === ch.quiz.length) {
      quizFeedbackMsg.textContent = `Perfect ${score}/${ch.quiz.length}!${xpEarned ? ` +${xpEarned} XP awarded.` : ""}`;
    } else {
      quizFeedbackMsg.textContent = `Scored ${score}/${ch.quiz.length}. Review highlighted correct options above.`;
    }
  }
  if (xpEarned > 0) showToast(`+${xpEarned} XP · Quiz Score Saved!`);
});

// Visualizer Controls (Live clamping, Step Back, Step Forward, Auto-Play, Reset)
const visLimitInput = document.getElementById("visLimitInput");
visLimitInput.addEventListener("input", () => {
  stopVisualizerAutoPlay();
  const val = Number(visLimitInput.value);
  if (Number.isFinite(val) && val >= 1 && val <= 10) {
    if (visStep > val) visStep = val;
    renderVisualizer();
  }
});
visLimitInput.addEventListener("change", () => {
  stopVisualizerAutoPlay();
  const clamped = Math.min(10, Math.max(1, Math.round(Number(visLimitInput.value) || 5)));
  visLimitInput.value = String(clamped);
  if (visStep > clamped) visStep = clamped;
  renderVisualizer();
});

document.getElementById("visBackBtn")?.addEventListener("click", () => {
  stopVisualizerAutoPlay();
  if (visStep > 0) visStep -= 1;
  renderVisualizer();
});

document.getElementById("visStepBtn").addEventListener("click", () => {
  stopVisualizerAutoPlay();
  const limitRaw = Number(visLimitInput.value) || 5;
  const n = Math.min(10, Math.max(1, Math.round(limitRaw)));
  if (visStep < n) visStep += 1;
  renderVisualizer();
});

document.getElementById("visAutoPlayBtn")?.addEventListener("click", () => {
  if (visAutoInterval) {
    stopVisualizerAutoPlay();
    return;
  }
  const limitRaw = Number(visLimitInput.value) || 5;
  const n = Math.min(10, Math.max(1, Math.round(limitRaw)));
  if (visStep >= n) visStep = 0;
  renderVisualizer();

  const autoBtn = document.getElementById("visAutoPlayBtn");
  if (autoBtn) autoBtn.textContent = "Pause Trace";
  visAutoInterval = setInterval(() => {
    const curLimit = Math.min(10, Math.max(1, Math.round(Number(visLimitInput.value) || 5)));
    if (visStep < curLimit) {
      visStep += 1;
      renderVisualizer();
    } else {
      stopVisualizerAutoPlay();
    }
  }, 750);
});

document.getElementById("visResetBtn").addEventListener("click", () => {
  stopVisualizerAutoPlay();
  visStep = 0;
  renderVisualizer();
});

// Flashcards Controls (3D Flip + Prev/Next over filtered deck)
document.getElementById("flipCardBtn").addEventListener("click", () => {
  flashFlipped = !flashFlipped;
  const cardEl = document.getElementById("flashcardInteractive");
  if (cardEl) {
    cardEl.classList.toggle("is-flipped", flashFlipped);
    cardEl.setAttribute("aria-pressed", String(flashFlipped));
  } else {
    renderStudyTools();
  }
});

document.getElementById("prevCardBtn")?.addEventListener("click", () => {
  const total = getFilteredFlashcards().length || 1;
  flashIdx = (flashIdx - 1 + total) % total;
  flashFlipped = false;
  renderStudyTools();
});

document.getElementById("nextCardBtn").addEventListener("click", () => {
  const total = getFilteredFlashcards().length || 1;
  flashIdx = (flashIdx + 1) % total;
  flashFlipped = false;
  renderStudyTools();
});

// Notebook Controls
document.getElementById("personalNotebook")?.addEventListener("input", updateNotebookMeta);
document.getElementById("saveNotebookBtn").addEventListener("click", () => {
  const text = document.getElementById("personalNotebook").value;
  const earnedBonus = ProgressStore.saveNotebook(text);
  const statusEl = document.getElementById("notebookStatus");
  if (earnedBonus) {
    ProgressStore.addXP(5);
    refreshXPBadge();
    renderDashboard();
    showToast("+5 XP · Note saved locally");
  } else {
    showToast("Note saved locally");
  }
  if (statusEl) statusEl.textContent = `Saved locally at ${new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}`;
});

// Pomodoro Focus Timer + Duration Presets
const timerStateLabel = document.getElementById("timerStateLabel");

document.querySelectorAll("#timerPresets .level-pill").forEach((btn) => {
  btn.addEventListener("click", () => {
    clearInterval(timerInterval);
    timerInterval = null;
    timerPresetMinutes = Number(btn.dataset.mins) || 25;
    timerTotalSeconds = timerPresetMinutes * 60;
    timerSeconds = timerTotalSeconds;
    document.querySelectorAll("#timerPresets .level-pill").forEach((b) => b.classList.toggle("active", b === btn));
    if (timerStateLabel) timerStateLabel.textContent = `${timerPresetMinutes}m Block`;
    updateTimerDisplay();
  });
});

document.getElementById("startTimerBtn").addEventListener("click", () => {
  if (timerInterval) return;
  if (timerStateLabel) timerStateLabel.textContent = "Focusing";
  timerInterval = setInterval(() => {
    if (timerSeconds > 0) {
      timerSeconds -= 1;
      updateTimerDisplay();
    } else {
      clearInterval(timerInterval);
      timerInterval = null;
      ProgressStore.addMinutes(timerPresetMinutes);
      ProgressStore.addXP(15);
      refreshXPBadge();
      renderDashboard();
      if (timerStateLabel) timerStateLabel.textContent = "Completed +15 XP";
      showToast(`+15 XP · ${timerPresetMinutes}m Focus Block Complete!`);
      timerSeconds = timerTotalSeconds;
      updateTimerDisplay();
    }
  }, 1000);
});

document.getElementById("pauseTimerBtn").addEventListener("click", () => {
  if (!timerInterval) return;
  clearInterval(timerInterval);
  timerInterval = null;
  if (timerStateLabel) timerStateLabel.textContent = "Paused";
});

document.getElementById("resetTimerBtn").addEventListener("click", () => {
  clearInterval(timerInterval);
  timerInterval = null;
  timerSeconds = timerTotalSeconds;
  if (timerStateLabel) timerStateLabel.textContent = `${timerPresetMinutes}m Block`;
  updateTimerDisplay();
});

// ============================================================================
// BOOT APPLICATION
// ============================================================================
(async function initApp() {
  universe3D = new Universe3D(document.getElementById("ambientCanvas"));
  applyAppearance(state.appearance);
  refreshXPBadge();
  updateTimerDisplay();
  setMode("bug");

  await loadAllData();
  applyLanguageTheme(currentThemeId);
  renderArenas();
  renderVisualizer();
  renderStudyTools();

  initInteractiveTilt(document);
  initScrollReveals();
})();
