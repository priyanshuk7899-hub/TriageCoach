const STORAGE_KEY = "triagecoach_v2_state";

const DEFAULT_STATE = {
  xp: 0,
  streak: 1,
  lastActiveDate: new Date().toISOString().slice(0, 10),
  learningMinutes: 0,
  completedChapters: [], // e.g. ["python:py-beg-1"]
  bookmarkedChapters: [],
  quizScores: {},        // { "python:py-beg-1": 3 }
  solvedChallenges: [],  // ["daily-1", "bug-2", "pred-1"]
  weakTopics: [],        // ["Python: Variables & Operators"]
  weakTopicKeys: {},     // { "Python: Variables & Operators": "python:py-beg-1" }
  notebook: "",
  activeLang: "python",
  appearance: "dark",    // "dark" | "light"
};

export const ProgressStore = {
  state: null,
  syncAdapter: null, // Kept for backward compatibility; strictly local persistence

  init() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      const parsed = raw ? JSON.parse(raw) : {};
      this.state = {
        ...DEFAULT_STATE,
        ...parsed,
        completedChapters: Array.isArray(parsed.completedChapters) ? parsed.completedChapters : [],
        bookmarkedChapters: Array.isArray(parsed.bookmarkedChapters) ? parsed.bookmarkedChapters : [],
        quizScores: parsed.quizScores && typeof parsed.quizScores === "object" ? parsed.quizScores : {},
        solvedChallenges: Array.isArray(parsed.solvedChallenges) ? parsed.solvedChallenges : [],
        weakTopics: Array.isArray(parsed.weakTopics) ? parsed.weakTopics : [],
        weakTopicKeys: parsed.weakTopicKeys && typeof parsed.weakTopicKeys === "object" ? parsed.weakTopicKeys : {},
        appearance: parsed.appearance === "light" ? "light" : "dark",
      };
    } catch {
      this.state = { ...DEFAULT_STATE };
    }
    this._updateStreak();
    this.save();
    return this.state;
  },

  _updateStreak() {
    const today = new Date().toISOString().slice(0, 10);
    if (this.state.lastActiveDate === today) return;

    const yesterday = new Date(Date.now() - 86400000).toISOString().slice(0, 10);
    if (this.state.lastActiveDate === yesterday) {
      this.state.streak += 1;
    } else {
      this.state.streak = 1;
    }
    this.state.lastActiveDate = today;
  },

  save() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(this.state));
      if (typeof this.syncAdapter === "function") {
        this.syncAdapter(this.state).catch(() => {});
      }
    } catch {
      // Ignore storage quota errors gracefully
    }
  },

  exportJSON() {
    return JSON.stringify(this.state, null, 2);
  },

  resetProgress() {
    const keepAppearance = this.state?.appearance || "dark";
    const keepLang = this.state?.activeLang || "python";
    const fresh = {
      ...DEFAULT_STATE,
      completedChapters: [],
      bookmarkedChapters: [],
      quizScores: {},
      solvedChallenges: [],
      weakTopics: [],
      weakTopicKeys: {},
      lastActiveDate: new Date().toISOString().slice(0, 10),
      activeLang: keepLang,
      appearance: keepAppearance,
    };
    Object.keys(this.state).forEach((k) => delete this.state[k]);
    Object.assign(this.state, fresh);
    this.save();
    return this.state;
  },

  setAppearance(mode) {
    this.state.appearance = mode === "light" ? "light" : "dark";
    this.save();
    return this.state.appearance;
  },

  addXP(points) {
    if (!Number.isFinite(points) || points <= 0) return;
    this.state.xp += points;
    this.save();
  },

  addMinutes(mins) {
    if (!Number.isFinite(mins) || mins <= 0) return;
    this.state.learningMinutes += mins;
    this.save();
  },

  toggleChapterComplete(chapterKey) {
    const idx = this.state.completedChapters.indexOf(chapterKey);
    if (idx === -1) {
      this.state.completedChapters.push(chapterKey);
      this.state.xp += 25;
    } else {
      this.state.completedChapters.splice(idx, 1);
    }
    this.save();
    return idx === -1;
  },

  toggleBookmark(chapterKey) {
    const idx = this.state.bookmarkedChapters.indexOf(chapterKey);
    if (idx === -1) {
      this.state.bookmarkedChapters.push(chapterKey);
    } else {
      this.state.bookmarkedChapters.splice(idx, 1);
    }
    this.save();
    return idx === -1;
  },

  recordQuizScore(chapterKey, score, total, topicLabel) {
    const prev = this.state.quizScores[chapterKey] || 0;
    let xpEarned = 0;
    if (score > prev) {
      xpEarned = (score - prev) * 10;
      this.state.xp += xpEarned;
    }
    this.state.quizScores[chapterKey] = Math.max(prev, score);

    if (score < total) {
      if (!this.state.weakTopics.includes(topicLabel)) {
        this.state.weakTopics.push(topicLabel);
      }
      this.state.weakTopicKeys[topicLabel] = chapterKey;
    } else if (score === total) {
      this.state.weakTopics = this.state.weakTopics.filter((t) => t !== topicLabel);
      delete this.state.weakTopicKeys[topicLabel];
    }
    this.save();
    return xpEarned;
  },

  markChallengeSolved(challengeId, xpReward = 20) {
    if (!this.state.solvedChallenges.includes(challengeId)) {
      this.state.solvedChallenges.push(challengeId);
      this.state.xp += xpReward;
      this.save();
      return true;
    }
    return false;
  },

  saveNotebook(text) {
    const changed = text.trim() !== (this.state.notebook || "").trim();
    this.state.notebook = text;
    this.save();
    return changed && text.trim().length > 0;
  },

  getLevel() {
    return Math.floor(this.state.xp / 100) + 1;
  },

  getLevelProgress() {
    const inLevel = this.state.xp % 100;
    return {
      level: this.getLevel(),
      current: inLevel,
      target: 100,
      percent: Math.min(100, Math.max(0, inLevel)),
    };
  },

  getAchievements() {
    const s = this.state;
    return [
      {
        id: "first-step",
        title: "First Step",
        desc: "Complete your first handbook chapter",
        unlocked: s.completedChapters.length >= 1,
      },
      {
        id: "bug-hunter",
        title: "Logic Detective",
        desc: "Solve 2+ arena coding or bug challenges",
        unlocked: s.solvedChallenges.length >= 2,
      },
      {
        id: "streak-3",
        title: "Consistent Coder",
        desc: "Maintain a 3-day learning streak",
        unlocked: s.streak >= 3,
      },
      {
        id: "xp-200",
        title: "Scholar 200 XP",
        desc: "Earn 200+ XP across modules",
        unlocked: s.xp >= 200,
      },
    ];
  },
};
