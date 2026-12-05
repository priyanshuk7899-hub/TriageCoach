import { ProgressStore } from "./storage.js";
import { runCoachAnalysis } from "./ai-coach.js";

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

const MODE_META = {
  bug: {
    heading: "Mode: Bug / Logic (No-Spoonfeed)",
    guard: "Rule: Fixed code blocks & ready-made solutions are blocked. You get diagnostic clues so you can fix the logic yourself.",
    labels: ["01 • Symptom / Error Decoder", "02 • Root Logic Suspect", "03 • Your Next Self-Test"],
  },
  concept: {
    heading: "Mode: Concept Breakdown",
    guard: "Rule: Plain-language concept framing first—no bloated walls of text, focused on mental clarity and self-check.",
    labels: ["01 • Plain-Language Meaning", "02 • How It Works Under the Hood", "03 • Quick Check Question"],
  },
  step: {
    heading: "Mode: Next Study Step",
    guard: "Rule: Action-first triage—one focused 5–10 minute step to move forward without feeling overwhelmed.",
    labels: ["01 • Priority Focus Area", "02 • Why This Comes First", "03 • 10-Minute Action Step"],
  },
  socratic: {
    heading: "Mode: AI Socratic Tutor",
    guard: "Rule: Guided questioning—answer the tutor's questions step by step instead of asking for ready-made code.",
    labels: ["01 • Guiding Question", "02 • Deeper Probe", "03 • Your Prediction Step"],
  },
};

function getLogoSvg(langId) {
  switch (langId) {
    case "python":
      return `<svg class="lang-logo-svg" viewBox="0 0 32 32" fill="none" aria-hidden="true"><rect x="4" y="4" width="15" height="11" rx="4" fill="#3B82F6"/><circle cx="9" cy="8" r="1.5" fill="#F8FAFC"/><rect x="13" y="17" width="15" height="11" rx="4" fill="#FACC15"/><circle cx="23" cy="24" r="1.5" fill="#0F172A"/></svg>`;
    case "java":
      return `<svg class="lang-logo-svg" viewBox="0 0 32 32" fill="none" aria-hidden="true"><rect x="7" y="14" width="15" height="10" rx="3" fill="#F97316"/><path d="M22 16H25C26.7 16 28 17.3 28 19C28 20.7 26.7 22 25 22H22" stroke="#EF4444" stroke-width="2.2"/><rect x="6" y="25" width="18" height="2.6" rx="1.3" fill="#FACC15"/></svg>`;
    case "html":
      return `<svg class="lang-logo-svg" viewBox="0 0 32 32" fill="none" aria-hidden="true"><path d="M6 4H26L24 25L16 28L8 25L6 4Z" fill="#E34F26"/><path d="M11 10H21L20.5 14H14.5L14.8 17H20L19.4 23L16 24.2L12.6 23L12.3 19.5H15L15.2 21.2L16 21.5L16.8 21.2L17.1 18.8H11.8L11 10Z" fill="#FFF7ED"/></svg>`;
    case "css":
      return `<svg class="lang-logo-svg" viewBox="0 0 32 32" fill="none" aria-hidden="true"><path d="M6 4H26L24 25L16 28L8 25L6 4Z" fill="#264DE4"/><path d="M11 10H21L20.5 14H14.5L14.8 17H20L19.3 23L16 24.2L12.7 23L12.4 19.5H15.1L15.3 21.2L16 21.5L16.8 21.2L17.1 18.8H11.9L11.5 16.5H17.3L17.5 14.5H11.3L11 10Z" fill="#38BDF8"/></svg>`;
    case "javascript":
      return `<svg class="lang-logo-svg" viewBox="0 0 32 32" fill="none" aria-hidden="true"><rect x="4" y="4" width="24" height="24" rx="5" fill="#EAB308"/><text x="16" y="21" text-anchor="middle" fill="#090D16" font-size="12" font-weight="800" font-family="sans-serif">JS</text></svg>`;
    default:
      return `<svg class="lang-logo-svg" viewBox="0 0 32 32" fill="none" aria-hidden="true"><rect x="4" y="4" width="24" height="24" rx="6" fill="#6366F1"/><text x="16" y="20" text-anchor="middle" fill="#F8FAFC" font-size="10.5" font-weight="800" font-family="sans-serif">C++</text></svg>`;
  }
}

const state = ProgressStore.init();
let languagesData = FALLBACK_LANGS;
let challengesData = FALLBACK_CHALLENGES;

let currentThemeId = state.activeLang || "python";
let currentMode = "bug";
let currentLevelFilter = "All";
let currentChapterIndex = 0;

// Visualizer & Study Tool States
let visStep = 0;
let flashIdx = 0;
let flashFlipped = false;
let timerSeconds = 25 * 60;
let timerInterval = null;

// DOM References
const langThemeBar = document.getElementById("langThemeBar");
const activeThemePill = document.getElementById("activeThemePill");
const xpLevelBadge = document.getElementById("xpLevelBadge");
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
const cardLabels = document.querySelectorAll(".card-tag");
const cardOneText = document.getElementById("cardOneText");
const cardTwoText = document.getElementById("cardTwoText");
const cardThreeText = document.getElementById("cardThreeText");

const bookChapterTitle = document.getElementById("bookChapterTitle");
const bookActiveBadge = document.getElementById("bookActiveBadge");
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
const submitQuizBtn = document.getElementById("submitQuizBtn");
const bookmarkChapterBtn = document.getElementById("bookmarkChapterBtn");
const completeChapterBtn = document.getElementById("completeChapterBtn");
const coachChapterBtn = document.getElementById("coachChapterBtn");
const prevChapterBtn = document.getElementById("prevChapterBtn");
const nextChapterBtn = document.getElementById("nextChapterBtn");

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

function getChapterKey(ch) {
  return `${getActiveLangObj().id}:${ch.id}`;
}

function refreshXPBadge() {
  xpLevelBadge.textContent = `Lv.${ProgressStore.getLevel()} • ${state.xp} XP • 🔥 ${state.streak}d`;
}

function renderLanguageBar() {
  langThemeBar.innerHTML = languagesData
    .map((lang) => {
      const active = lang.id === currentThemeId;
      return `
        <button
          type="button"
          class="lang-tile ${active ? "active" : ""}"
          data-lang-id="${lang.id}"
          style="--tile-accent: ${lang.accent};"
        >
          ${getLogoSvg(lang.id)}
          <span>${lang.name}</span>
        </button>
      `;
    })
    .join("");

  langThemeBar.querySelectorAll(".lang-tile").forEach((btn) => {
    btn.addEventListener("click", () => applyLanguageTheme(btn.dataset.langId));
  });
}

function applyLanguageTheme(langId) {
  currentThemeId = langId;
  currentChapterIndex = 0;
  state.activeLang = langId;
  ProgressStore.save();

  document.body.setAttribute("data-theme", langId);
  const langObj = getActiveLangObj();
  activeThemePill.textContent = `Theme: ${langObj.name}`;
  bookChapterTitle.textContent = `${langObj.name} Handbook — Chapters & Examples`;
  bookActiveBadge.innerHTML = `${getLogoSvg(langObj.id)}<span>${langObj.name}</span>`;

  renderLanguageBar();
  renderBook();
  renderDashboard();
}

function renderBook() {
  const langObj = getActiveLangObj();
  const chapters = getFilteredChapters();

  if (!chapters.length) {
    chapterListEl.innerHTML = `<p class="muted-small">No chapters under ${currentLevelFilter} for ${langObj.name}.</p>`;
    return;
  }

  if (currentChapterIndex >= chapters.length) currentChapterIndex = 0;
  const ch = chapters[currentChapterIndex];
  const key = getChapterKey(ch);
  const isCompleted = state.completedChapters.includes(key);
  const isBookmarked = state.bookmarkedChapters.includes(key);

  chapterListEl.innerHTML = chapters
    .map((item, idx) => {
      const done = state.completedChapters.includes(`${langObj.id}:${item.id}`) ? "✓ " : "";
      return `
        <button
          type="button"
          class="chapter-btn ${idx === currentChapterIndex ? "active" : ""}"
          data-idx="${idx}"
        >
          <span>${done}${item.code} • ${item.level}</span>
          <span class="chapter-sub">${item.title}</span>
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

  readerChapterTag.textContent = `${langObj.name.toUpperCase()} • ${ch.code} • ${ch.level.toUpperCase()} • ${ch.topic.toUpperCase()}`;
  readerTopicTitle.textContent = ch.title;
  readerDescription.textContent = ch.description;
  readerExplanation.textContent = ch.explanation;
  readerSyntax.textContent = ch.syntax;
  readerExample.textContent = ch.example;
  readerTakeaway.textContent = ch.mentalModel;
  readerPractice.textContent = ch.practice;

  readerUseCases.innerHTML = (ch.useCases || []).map((u) => `<li>${u}</li>`).join("");
  readerMistakes.innerHTML = (ch.commonMistakes || []).map((m) => `<li>${m}</li>`).join("");

  completeChapterBtn.textContent = isCompleted ? "Completed ✓" : "Mark Completed";
  bookmarkChapterBtn.textContent = isBookmarked ? "Bookmarked ★" : "Bookmark";

  const savedScore = state.quizScores[key] || 0;
  quizScoreBadge.textContent = `Score: ${savedScore}/${(ch.quiz || []).length}`;

  quizQuestionsContainer.innerHTML = (ch.quiz || [])
    .map(
      (qItem, qIdx) => `
      <div class="quiz-q">
        <div><strong>Q${qIdx + 1}:</strong> ${qItem.q}</div>
        ${qItem.options
          .map(
            (opt, oIdx) => `
            <label>
              <input type="radio" name="quiz_q_${qIdx}" value="${oIdx}" /> ${opt}
            </label>
          `
          )
          .join("")}
      </div>
    `
    )
    .join("");
}

function setMode(mode) {
  currentMode = mode;
  const meta = MODE_META[mode] || MODE_META.bug;

  modePills.forEach((pill) => {
    pill.classList.toggle("active", pill.dataset.mode === mode);
  });

  modeHeading.textContent = meta.heading;
  guardNotice.innerHTML = `<strong>Rule:</strong> ${meta.guard.replace(/^Rule:\s*/, "")}`;
  cardLabels[0].textContent = meta.labels[0];
  cardLabels[1].textContent = meta.labels[1];
  cardLabels[2].textContent = meta.labels[2];
}

function renderDashboard() {
  const totalChapters = languagesData.reduce((acc, l) => acc + (l.chapters?.length || 0), 0);
  const stats = [
    { label: "Total XP & Level", value: `${state.xp} XP (Lv.${ProgressStore.getLevel()})` },
    { label: "Completed Chapters", value: `${state.completedChapters.length} / ${totalChapters}` },
    { label: "Daily Streak", value: `${state.streak} Day(s)` },
    { label: "Challenges & Study Time", value: `${state.solvedChallenges.length} solved • ${state.learningMinutes}m` },
  ];

  document.getElementById("dashboardStatsGrid").innerHTML = stats
    .map(
      (s) => `
      <div class="stat-card">
        <div class="stat-value">${s.value}</div>
        <div class="stat-label">${s.label}</div>
      </div>
    `
    )
    .join("");

  const langObj = getActiveLangObj();
  const nextChapter =
    (langObj.chapters || []).find((c) => !state.completedChapters.includes(`${langObj.id}:${c.id}`)) ||
    langObj.chapters?.[0];

  document.getElementById("smartPathList").innerHTML = `
    <div class="coach-card">
      <div class="card-tag">Recommended Next Chapter (${langObj.name})</div>
      <div class="card-body">${nextChapter ? `${nextChapter.code}: ${nextChapter.title} (${nextChapter.level})` : "Explore chapters in the Handbook."}</div>
    </div>
    <div class="coach-card">
      <div class="card-tag">Recommended Practice</div>
      <div class="card-body">Solve 1 Bug Arena item and complete a 25-minute Pomodoro focus block to earn bonus XP.</div>
    </div>
  `;

  document.getElementById("weakTopicsText").textContent =
    state.weakTopics.length ? state.weakTopics.join(", ") : "None yet—keep testing yourself!";
  document.getElementById("bookmarksText").textContent =
    state.bookmarkedChapters.length ? state.bookmarkedChapters.join(", ") : "0 saved";

  document.getElementById("achievementsGrid").innerHTML = ProgressStore.getAchievements()
    .map(
      (a) => `
      <div class="stat-card">
        <div><strong>${a.unlocked ? "🏆 " : "🔒 "}${a.title}</strong></div>
        <div class="stat-label">${a.desc}</div>
      </div>
    `
    )
    .join("");
}

function renderArenas() {
  const dc = challengesData.dailyChallenges?.[0];
  document.getElementById("dailyChallengeBox").innerHTML = dc
    ? `
      <p class="muted-small"><strong>${dc.lang}:</strong> ${dc.title}</p>
      <p class="card-body" style="margin: 8px 0;">${dc.prompt}</p>
      <input id="dailyAnswerInput" class="api-input" style="width:100%; margin-bottom:8px;" placeholder="Type your answer..." />
      <button id="submitDailyBtn" type="button" class="btn btn-primary small-btn">Submit Challenge</button>
      <p id="dailyFeedback" class="muted-small"></p>
    `
    : "";

  const ba = challengesData.bugArena?.[0];
  document.getElementById("bugArenaBox").innerHTML = ba
    ? `
      <p class="muted-small"><strong>${ba.lang} Bug Snippet:</strong></p>
      <pre class="example-code" style="margin: 8px 0;">${ba.code}</pre>
      ${ba.options
        .map(
          (opt, idx) =>
            `<button type="button" class="btn btn-ghost small-btn option-btn bug-opt" data-idx="${idx}">${opt}</button>`
        )
        .join("")}
      <p id="bugFeedback" class="muted-small"></p>
    `
    : "";

  const op = challengesData.outputPredictor?.[0];
  document.getElementById("outputPredictorBox").innerHTML = op
    ? `
      <p class="muted-small"><strong>${op.lang} Output Trace:</strong></p>
      <pre class="example-code" style="margin: 8px 0;">${op.code}</pre>
      ${op.options
        .map(
          (opt, idx) =>
            `<button type="button" class="btn btn-ghost small-btn option-btn pred-opt" data-idx="${idx}">${opt}</button>`
        )
        .join("")}
      <p id="predFeedback" class="muted-small"></p>
    `
    : "";

  document.getElementById("submitDailyBtn")?.addEventListener("click", () => {
    const val = (document.getElementById("dailyAnswerInput")?.value || "").trim().toLowerCase();
    const fb = document.getElementById("dailyFeedback");
    if (!val) {
      fb.textContent = `Hint: ${dc.hint}`;
      return;
    }
    if (val.includes(String(dc.expectedKeyword).toLowerCase())) {
      ProgressStore.markChallengeSolved(dc.id, 20);
      refreshXPBadge();
      renderDashboard();
      fb.textContent = "Correct! +20 XP added.";
    } else {
      fb.textContent = `Not quite. Hint: ${dc.hint}`;
    }
  });

  document.querySelectorAll(".bug-opt").forEach((btn) => {
    btn.addEventListener("click", () => {
      const chosen = Number(btn.dataset.idx);
      const fb = document.getElementById("bugFeedback");
      if (chosen === ba.answer) {
        ProgressStore.markChallengeSolved(ba.id, 25);
        refreshXPBadge();
        renderDashboard();
        fb.textContent = `Spot on! ${ba.explanation} (+25 XP)`;
      } else {
        fb.textContent = `Try again — look closely at how operators/bounds behave. ${ba.explanation}`;
      }
    });
  });

  document.querySelectorAll(".pred-opt").forEach((btn) => {
    btn.addEventListener("click", () => {
      const chosen = Number(btn.dataset.idx);
      const fb = document.getElementById("predFeedback");
      if (chosen === op.answer) {
        ProgressStore.markChallengeSolved(op.id, 20);
        refreshXPBadge();
        renderDashboard();
        fb.textContent = `Exact output! ${op.explanation} (+20 XP)`;
      } else {
        fb.textContent = `Trace each line carefully. ${op.explanation}`;
      }
    });
  });
}

function renderVisualizer() {
  const limitRaw = Number(document.getElementById("visLimitInput").value) || 5;
  const n = Math.min(10, Math.max(1, limitRaw));
  document.getElementById("visCodePreview").textContent =
`let total = 0;
for (let i = 1; i <= ${n}; i++) {
  if (i % 2 === 0) total += i;
}`;

  let evenSum = 0;
  for (let k = 1; k <= Math.min(visStep, n); k++) {
    if (k % 2 === 0) evenSum += k;
  }

  document.getElementById("visStepInfo").textContent =
    visStep === 0
      ? `Ready at step 0 (limit = ${n}, evenSum = 0). Click "Step Forward" to trace.`
      : `Step ${Math.min(visStep, n)} of ${n}: current i = ${Math.min(visStep, n)}, evenSum = ${evenSum}.`;
}

function renderStudyTools() {
  const cards = challengesData.flashcards || [];
  const card = cards[flashIdx % cards.length];
  document.getElementById("flashcardBox").innerHTML = card
    ? `
      <div class="example-box">
        <div class="example-label">${card.lang} • ${flashFlipped ? "Answer" : "Question"}</div>
        <p class="card-body">${flashFlipped ? card.back : card.front}</p>
      </div>
    `
    : "";

  const interviews = challengesData.interviewPrep || [];
  document.getElementById("interviewBox").innerHTML = interviews
    .map(
      (item) => `
      <div class="coach-card" style="margin-bottom:8px;">
        <div class="card-tag">${item.lang} Interview Prompt</div>
        <div class="card-body"><strong>${item.question}</strong><br/><span class="muted-small">Key point: ${item.guide}</span></div>
      </div>
    `
    )
    .join("");

  document.getElementById("personalNotebook").value = state.notebook || "";
}

function updateTimerDisplay() {
  const mins = String(Math.floor(timerSeconds / 60)).padStart(2, "0");
  const secs = String(timerSeconds % 60).padStart(2, "0");
  document.getElementById("pomodoroDisplay").textContent = `${mins}:${secs}`;
}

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
        lang.name.toLowerCase().includes(q)
      ) {
        matches.push({ langId: lang.id, langName: lang.name, title: ch.title, level: ch.level });
      }
    });
  });

  searchResultsBox.classList.remove("hidden");
  searchResultsBox.innerHTML = matches.length
    ? `<span class="section-label">Search Matches (${matches.length})</span>` +
      matches
        .slice(0, 6)
        .map(
          (m) => `
          <div class="coach-card" style="margin-top:8px;">
            <strong>${m.langName} (${m.level}):</strong> ${m.title}
          </div>
        `
        )
        .join("")
    : `<p class="muted-small">No matching topics found for "${query}".</p>`;
}

// Event Wiring
navTabs.forEach((tab) => {
  tab.addEventListener("click", () => {
    const target = tab.dataset.view;
    navTabs.forEach((t) => t.classList.toggle("active", t === tab));
    viewSections.forEach((sec) => sec.classList.toggle("active", sec.id === `view-${target}`));
    if (target === "dashboard") renderDashboard();
    if (target === "arenas") renderArenas();
    if (target === "visualizer") renderVisualizer();
    if (target === "study-tools") renderStudyTools();
  });
});

globalSearchInput.addEventListener("input", (e) => handleSearch(e.target.value));

modePills.forEach((pill) => {
  pill.addEventListener("click", () => setMode(pill.dataset.mode));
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
  setMode("bug");
  doubtInput.value = langObj.sampleBug || "";
  statusBadge.textContent = `Sample (${langObj.name})`;
});

clearBtn.addEventListener("click", () => {
  doubtInput.value = "";
  statusBadge.textContent = "Cleared";
  cardOneText.textContent = "Enter any code, error log, or study doubt on the left to start.";
  cardTwoText.textContent = "Diagnostic hints will appear here without spoonfeeding direct fixes.";
  cardThreeText.textContent = "Your next self-check or 10-minute step will appear here.";
});

analyzeBtn.addEventListener("click", async () => {
  const inputText = doubtInput.value.trim();
  if (!inputText) {
    statusBadge.textContent = "Input Needed";
    cardOneText.textContent = "Please paste code, an error log, or a study question first—or click 'Try Sample'.";
    return;
  }

  statusBadge.textContent = "Analyzing...";
  analyzeBtn.disabled = true;

  const res = await runCoachAnalysis({
    apiKey: apiKeyInput.value,
    mode: currentMode,
    inputText,
    fallbackLang: getActiveLangObj().name,
  });

  cardOneText.textContent = res.data.one;
  cardTwoText.textContent = res.data.two;
  cardThreeText.textContent = res.data.three;
  statusBadge.textContent = `${res.source} (${res.lang})`;
  ProgressStore.addXP(5);
  refreshXPBadge();
  analyzeBtn.disabled = false;
});

completeChapterBtn.addEventListener("click", () => {
  const chapters = getFilteredChapters();
  const ch = chapters[currentChapterIndex];
  if (!ch) return;
  ProgressStore.toggleChapterComplete(getChapterKey(ch));
  refreshXPBadge();
  renderBook();
  renderDashboard();
});

bookmarkChapterBtn.addEventListener("click", () => {
  const chapters = getFilteredChapters();
  const ch = chapters[currentChapterIndex];
  if (!ch) return;
  ProgressStore.toggleBookmark(getChapterKey(ch));
  renderBook();
  renderDashboard();
});

coachChapterBtn.addEventListener("click", () => {
  const chapters = getFilteredChapters();
  const ch = chapters[currentChapterIndex];
  if (!ch) return;
  setMode("concept");
  doubtInput.value = `${getActiveLangObj().name} — ${ch.title}: ${ch.explanation}`;
  navTabs[0].click();
  window.scrollTo({ top: 0, behavior: "smooth" });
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

submitQuizBtn.addEventListener("click", () => {
  const chapters = getFilteredChapters();
  const ch = chapters[currentChapterIndex];
  if (!ch?.quiz?.length) return;
  let score = 0;
  ch.quiz.forEach((qItem, idx) => {
    const checked = document.querySelector(`input[name="quiz_q_${idx}"]:checked`);
    if (checked && Number(checked.value) === qItem.answer) score += 1;
  });
  ProgressStore.recordQuizScore(getChapterKey(ch), score, ch.quiz.length, `${getActiveLangObj().name}: ${ch.topic}`);
  refreshXPBadge();
  renderBook();
  renderDashboard();
});

document.getElementById("visStepBtn").addEventListener("click", () => {
  const limitRaw = Number(document.getElementById("visLimitInput").value) || 5;
  const n = Math.min(10, Math.max(1, limitRaw));
  if (visStep < n) visStep += 1;
  renderVisualizer();
});

document.getElementById("visResetBtn").addEventListener("click", () => {
  visStep = 0;
  renderVisualizer();
});

document.getElementById("flipCardBtn").addEventListener("click", () => {
  flashFlipped = !flashFlipped;
  renderStudyTools();
});

document.getElementById("nextCardBtn").addEventListener("click", () => {
  flashIdx += 1;
  flashFlipped = false;
  renderStudyTools();
});

document.getElementById("saveNotebookBtn").addEventListener("click", () => {
  ProgressStore.saveNotebook(document.getElementById("personalNotebook").value);
  ProgressStore.addXP(5);
  refreshXPBadge();
});

document.getElementById("startTimerBtn").addEventListener("click", () => {
  if (timerInterval) return;
  timerInterval = setInterval(() => {
    if (timerSeconds > 0) {
      timerSeconds -= 1;
      updateTimerDisplay();
    } else {
      clearInterval(timerInterval);
      timerInterval = null;
      ProgressStore.addMinutes(25);
      ProgressStore.addXP(15);
      refreshXPBadge();
      renderDashboard();
      timerSeconds = 25 * 60;
      updateTimerDisplay();
    }
  }, 1000);
});

document.getElementById("pauseTimerBtn").addEventListener("click", () => {
  clearInterval(timerInterval);
  timerInterval = null;
});

document.getElementById("resetTimerBtn").addEventListener("click", () => {
  clearInterval(timerInterval);
  timerInterval = null;
  timerSeconds = 25 * 60;
  updateTimerDisplay();
});

// Boot Application
(async function initApp() {
  refreshXPBadge();
  updateTimerDisplay();
  await loadAllData();
  applyLanguageTheme(currentThemeId);
  renderArenas();
  renderVisualizer();
  renderStudyTools();
})();