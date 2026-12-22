const KEYS = {
  PREFS: 'darijago_prefs_v1',
  HISTORY: 'darijago_history_v1',
};

const MAX_HISTORY = 100;

export function loadPrefs() {
  try {
    const raw = localStorage.getItem(KEYS.PREFS);
    const parsed = raw ? JSON.parse(raw) : {};
    return {
      theme: parsed.theme === 'dark' || parsed.theme === 'light'
        ? parsed.theme
        : window.matchMedia?.('(prefers-color-scheme: dark)').matches
        ? 'dark'
        : 'light',
      uiLang: ['en', 'fr', 'ar'].includes(parsed.uiLang) ? parsed.uiLang : 'en',
      sourceLang: ['auto', 'darija', 'arabic', 'french', 'english'].includes(parsed.sourceLang)
        ? parsed.sourceLang
        : 'auto',
      targetLang: ['darija', 'arabic', 'french', 'english'].includes(parsed.targetLang)
        ? parsed.targetLang
        : 'darija',
      tone: ['natural', 'casual', 'polite'].includes(parsed.tone) ? parsed.tone : 'natural',
      scriptMode: ['both', 'arabic', 'latin'].includes(parsed.scriptMode) ? parsed.scriptMode : 'both',
      autoTranslate: typeof parsed.autoTranslate === 'boolean' ? parsed.autoTranslate : true,
      slowSpeech: Boolean(parsed.slowSpeech),
    };
  } catch {
    return {
      theme: 'light',
      uiLang: 'en',
      sourceLang: 'auto',
      targetLang: 'darija',
      tone: 'natural',
      scriptMode: 'both',
      autoTranslate: true,
      slowSpeech: false,
    };
  }
}

export function savePrefs(prefs) {
  try {
    localStorage.setItem(KEYS.PREFS, JSON.stringify(prefs));
  } catch {
    // Ignore storage quota / privacy mode errors
  }
}

export function loadHistory() {
  try {
    const raw = localStorage.getItem(KEYS.HISTORY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveHistory(items) {
  try {
    localStorage.setItem(KEYS.HISTORY, JSON.stringify(items.slice(0, MAX_HISTORY)));
  } catch {
    // Ignore storage errors
  }
}
