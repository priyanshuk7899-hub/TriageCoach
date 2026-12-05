const STORAGE_KEY = "triagecoach_v2_state";

const DEFAULT_STATE = {
  xp: 0,
  streak: 1,
  lastActiveDate: new Date().toISOString().slice(0, 10),
  learningMinutes: 0,
  completedChapters: [], // e.g. ["python:beg-1"]
  bookmarkedChapters: [],
  quizScores: {},        // { "python:beg-1": 3 }
  solvedChallenges: [],  // ["daily-1", "bug-2", "pred-1"]
  weakTopics: [],        // ["python: Loops & Bounds"]
  notebook: "",
  activeLang: "python",
};

export const ProgressStore = {
  state: null,
  syncAdapter: null, // Future cloud sync hook: async (state) => {}

  init() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      this.state = raw ? { ...DEFAULT_STATE, ...JSON.parse(raw) } : { ...DEFAULT_STATE };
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

  addXP(points) {
    this.state.xp += points;
    this.save();
  },

  addMinutes(mins) {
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
    if (score > prev) {
      this.state.xp += (score - prev) * 10;
    }
    this.state.quizScores[chapterKey] = Math.max(prev, score);

    if (score < total && !this.state.weakTopics.includes(topicLabel)) {
      this.state.weakTopics.push(topicLabel);
    } else if (score === total) {
      this.state.weakTopics = this.state.weakTopics.filter((t) => t !== topicLabel);
    }
    this.save();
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
    this.state.notebook = text;
    this.save();
  },

  getLevel() {
    return Math.floor(this.state.xp / 100) + 1;
  },

  getAchievements() {
    const s = this.state;
    return [
      { id: "first-step", title: "First Step", desc: "Complete your first chapter", unlocked: s.completedChapters.length >= 1 },
      { id: "bug-hunter", title: "Logic Detective", desc: "Solve 2+ coding/bug challenges", unlocked: s.solvedChallenges.length >= 2 },
      { id: "streak-3", title: "Consistent Coder", desc: "Maintain a 3-day learning streak", unlocked: s.streak >= 3 },
      { id: "xp-200", title: "Scholar 200 XP", desc: "Earn 200+ XP across modules", unlocked: s.xp >= 200 },
    ];
  },
};