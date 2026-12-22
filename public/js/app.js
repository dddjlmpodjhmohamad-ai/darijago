import { TRANSLATIONS } from './i18n.js';
import { hydrateIcons, iconSvg } from './icons.js';
import {
  isSpeechRecognitionSupported,
  speakText,
  startListening,
  stopListening,
  stopSpeaking,
} from './speech.js';
import { loadHistory, loadPrefs, saveHistory, savePrefs } from './storage.js';

const MAX_CHARS = 2000;
const ARABIC_RE = /[\u0600-\u06FF]/;

const state = {
  prefs: loadPrefs(),
  history: loadHistory(),
  phrasebook: [],
  pbCategory: 'all',
  pbQuery: '',
  histFilter: 'all',
  histQuery: '',
  activeView: 'translate',
  serverStatus: { aiConfigured: false, engine: 'local', providerLabel: 'Local Darija Engine' },
  currentResult: null,
  currentSourceText: '',
  currentHistoryId: null,
  isTranslating: false,
  isListening: false,
  speakingBtn: null,
  debounceTimer: null,
  toastTimer: null,
  abortController: null,
};

const $ = (id) => document.getElementById(id);

function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function t() {
  return TRANSLATIONS[state.prefs.uiLang] || TRANSLATIONS.en;
}

function hasArabic(text) {
  return ARABIC_RE.test(String(text || ''));
}

function showToast(message) {
  const el = $('toast');
  if (!el) return;
  el.textContent = message;
  el.classList.add('show');
  clearTimeout(state.toastTimer);
  state.toastTimer = setTimeout(() => {
    el.classList.remove('show');
  }, 2400);
}

function applyTheme() {
  const theme = state.prefs.theme === 'dark' ? 'dark' : 'light';
  document.documentElement.setAttribute('data-theme', theme);
  const iconEl = $('themeIcon');
  if (iconEl) {
    iconEl.innerHTML = iconSvg(theme === 'dark' ? 'sun' : 'moon');
  }
  const meta = $('metaThemeColor');
  if (meta) {
    meta.setAttribute('content', theme === 'dark' ? '#06130e' : '#047857');
  }
}

function applyLanguage() {
  const dict = t();
  const lang = state.prefs.uiLang;
  document.documentElement.setAttribute('lang', lang);
  document.documentElement.setAttribute('dir', dict.dir);

  document.querySelectorAll('[data-ui-lang]').forEach((btn) => {
    btn.classList.toggle('active', btn.getAttribute('data-ui-lang') === lang);
  });

  document.querySelectorAll('[data-i18n]').forEach((el) => {
    const key = el.getAttribute('data-i18n');
    if (dict[key]) el.textContent = dict[key];
  });

  // Update language selects labels
  const srcSel = $('sourceLangSelect');
  const tgtSel = $('targetLangSelect');
  Array.from(srcSel.options).forEach((opt) => {
    opt.textContent = dict.langs[opt.value] || opt.value;
  });
  Array.from(tgtSel.options).forEach((opt) => {
    opt.textContent = dict.langs[opt.value] || opt.value;
  });
  srcSel.value = state.prefs.sourceLang;
  tgtSel.value = state.prefs.targetLang;

  $('sourceInput').placeholder = dict.sourcePlaceholder;
  $('phrasebookSearch').placeholder = dict.pbSearchPlaceholder;
  $('historySearch').placeholder = dict.histSearchPlaceholder;

  updatePanelLabels();
  renderSampleChips();
  renderEngineStatus();
  renderPhrasebook();
  renderHistory();
  if (state.currentResult) {
    renderResult(state.currentResult);
  }
}

function updatePanelLabels() {
  const dict = t();
  $('sourcePanelLabel').textContent = dict.langs[state.prefs.sourceLang] || state.prefs.sourceLang;
  $('targetPanelLabel').textContent = dict.langs[state.prefs.targetLang] || state.prefs.targetLang;

  const isDarijaTarget = state.prefs.targetLang === 'darija';
  $('scriptGroup').style.display = isDarijaTarget ? 'inline-flex' : 'none';
}

function renderEngineStatus() {
  const dict = t();
  const isAi = state.serverStatus.aiConfigured;
  const label = isAi ? state.serverStatus.providerLabel : dict.engineBadgeLocal;
  const dot = $('engineStatusDot');
  const fDot = $('footerStatusDot');
  dot.classList.toggle('ai', isAi);
  fDot.classList.toggle('ai', isAi);
  $('engineStatusLabel').textContent = label;
  $('footerEngineText').textContent = isAi
    ? `${dict.engineAiReady} · ${state.serverStatus.providerLabel}`
    : dict.engineLocalReady;
}

function renderSampleChips() {
  const wrap = $('sampleChips');
  const samples = t().samples || [];
  wrap.innerHTML = '';
  for (const s of samples) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'sample-chip';
    btn.textContent = s.text;
    if (hasArabic(s.text)) btn.dir = 'rtl';
    btn.addEventListener('click', () => {
      state.prefs.sourceLang = s.from || 'auto';
      state.prefs.targetLang = s.to || 'darija';
      savePrefs(state.prefs);
      $('sourceLangSelect').value = state.prefs.sourceLang;
      $('targetLangSelect').value = state.prefs.targetLang;
      updatePanelLabels();
      $('sourceInput').value = s.text;
      updateSourceInputMeta();
      runTranslation({ recordHistory: true });
    });
    wrap.appendChild(btn);
  }
}

function updateSourceInputMeta() {
  const input = $('sourceInput');
  const val = input.value;
  const len = val.length;

  const countEl = $('charCount');
  countEl.textContent = `${len} / ${MAX_CHARS}`;
  countEl.classList.toggle('near-limit', len >= MAX_CHARS * 0.9);

  $('clearBtn').hidden = len === 0;
  $('quickTrySection').style.display = len > 0 ? 'none' : 'flex';

  // Auto-direction on textarea
  if (val.trim()) {
    input.dir = hasArabic(val) ? 'rtl' : 'ltr';
  } else {
    input.dir = t().dir;
  }

  // Auto-resize height gently
  input.style.height = 'auto';
  input.style.height = `${Math.min(Math.max(input.scrollHeight, 112), 280)}px`;
}

function setActiveView(viewName) {
  state.activeView = viewName;
  document.querySelectorAll('.view').forEach((v) => v.classList.remove('active'));
  const target = viewName === 'phrasebook'
    ? 'viewPhrasebook'
    : viewName === 'history'
    ? 'viewHistory'
    : 'viewTranslate';
  $(target).classList.add('active');

  document.querySelectorAll('[data-view]').forEach((btn) => {
    btn.classList.toggle('active', btn.getAttribute('data-view') === viewName);
  });

  window.scrollTo({ top: 0, behavior: 'instant' });

  if (viewName === 'history') renderHistory();
  if (viewName === 'phrasebook') renderPhrasebook();
}

function updateHistoryBadge() {
  const badge = $('historyBadge');
  const count = state.history.length;
  if (count > 0) {
    badge.hidden = false;
    badge.textContent = count > 99 ? '99+' : String(count);
  } else {
    badge.hidden = true;
  }
}

function setOutputActionsEnabled(enabled) {
  $('speakTargetBtn').disabled = !enabled;
  $('copyBtn').disabled = !enabled;
  $('shareBtn').disabled = !enabled;
  $('favoriteBtn').disabled = !enabled;
}

function resetOutput() {
  state.currentResult = null;
  state.currentHistoryId = null;
  $('outputPlaceholder').hidden = false;
  $('outputLoading').hidden = true;
  $('outputContent').hidden = true;
  $('detectedPill').hidden = true;
  $('engineBadge').hidden = true;
  $('latencyLabel').textContent = '';
  setOutputActionsEnabled(false);
  updateFavoriteButton(false);
}

function updateFavoriteButton(isFav) {
  const btn = $('favoriteBtn');
  btn.classList.toggle('is-fav', isFav);
  btn.innerHTML = iconSvg(isFav ? 'starFilled' : 'star');
}

function addOrUpdateHistory(sourceText, result) {
  const cleanSrc = sourceText.trim();
  const existingIdx = state.history.findIndex(
    (item) =>
      item.sourceText.toLowerCase() === cleanSrc.toLowerCase() &&
      item.targetLang === result.targetLang &&
      item.translation === result.translation
  );

  if (existingIdx !== -1) {
    const existing = state.history[existingIdx];
    existing.timestamp = Date.now();
    state.history.splice(existingIdx, 1);
    state.history.unshift(existing);
    state.currentHistoryId = existing.id;
    saveHistory(state.history);
    updateHistoryBadge();
    updateFavoriteButton(Boolean(existing.favorite));
    return;
  }

  const entry = {
    id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    sourceText: cleanSrc,
    sourceLang: result.detectedLang || state.prefs.sourceLang,
    targetLang: result.targetLang,
    translation: result.translation,
    arabicScript: result.arabicScript || null,
    latinScript: result.latinScript || null,
    pronunciation: result.pronunciation || null,
    tone: result.tone || state.prefs.tone,
    engine: result.engine || 'local',
    favorite: false,
    timestamp: Date.now(),
  };

  state.history.unshift(entry);
  if (state.history.length > 100) state.history.length = 100;
  state.currentHistoryId = entry.id;
  saveHistory(state.history);
  updateHistoryBadge();
  updateFavoriteButton(false);
}

function renderResult(result) {
  const dict = t();
  $('outputPlaceholder').hidden = true;
  $('outputLoading').hidden = true;
  $('outputContent').hidden = false;

  // Detected source language pill
  if (state.prefs.sourceLang === 'auto' && result.detectedLang) {
    const pill = $('detectedPill');
    pill.hidden = false;
    const langName = dict.langs[result.detectedLang] || result.detectedLang;
    pill.textContent = `${dict.detectedPrefix} ${langName}`;
  } else {
    $('detectedPill').hidden = true;
  }

  // Engine badge
  const engBadge = $('engineBadge');
  engBadge.hidden = false;
  engBadge.textContent = result.engine === 'ai' ? dict.engineBadgeAi : dict.engineBadgeLocal;

  // Primary output
  const primaryEl = $('outputPrimary');
  primaryEl.textContent = result.translation;
  primaryEl.dir = hasArabic(result.translation) ? 'rtl' : 'ltr';

  // Secondary script (Arabizi vs Arabic script for Darija target)
  const secBox = $('outputSecondaryBox');
  const secEl = $('outputSecondary');
  const secLabel = $('secondaryLabel');

  if (result.targetLang === 'darija' && state.prefs.scriptMode === 'both') {
    const showingArabicPrimary = hasArabic(result.translation);
    const altScript = showingArabicPrimary ? result.latinScript : result.arabicScript;
    if (altScript && altScript !== result.translation) {
      secBox.hidden = false;
      secLabel.textContent = showingArabicPrimary ? dict.arabiziLabel : dict.arabicScriptLabel;
      secEl.textContent = altScript;
      secEl.dir = hasArabic(altScript) ? 'rtl' : 'ltr';
    } else {
      secBox.hidden = true;
    }
  } else {
    secBox.hidden = true;
  }

  // Pronunciation guide
  const pronRow = $('pronunciationRow');
  if (result.pronunciation) {
    pronRow.hidden = false;
    $('pronunciationText').textContent = result.pronunciation;
  } else {
    pronRow.hidden = true;
  }

  // Alternatives
  const altRow = $('alternativesRow');
  const altList = $('alternativesList');
  altList.innerHTML = '';
  if (Array.isArray(result.alternatives) && result.alternatives.length > 0) {
    altRow.hidden = false;
    for (const alt of result.alternatives) {
      const chip = document.createElement('button');
      chip.type = 'button';
      chip.className = 'alt-chip';
      chip.textContent = alt;
      chip.dir = hasArabic(alt) ? 'rtl' : 'ltr';
      chip.addEventListener('click', () => copyToClipboard(alt));
      altList.appendChild(chip);
    }
  } else {
    altRow.hidden = true;
  }

  // Note / cultural tip
  const noteBox = $('noteBox');
  if (result.note) {
    noteBox.hidden = false;
    noteBox.classList.toggle('is-fallback', result.matchType === 'partial' || result.fallbackUsed);
    $('noteText').textContent = result.note;
  } else {
    noteBox.hidden = true;
  }

  $('latencyLabel').textContent = typeof result.latencyMs === 'number' ? `${result.latencyMs}ms` : '';
  setOutputActionsEnabled(true);
}

async function runTranslation({ recordHistory = true } = {}) {
  const text = $('sourceInput').value.trim();
  if (!text) {
    resetOutput();
    return;
  }

  if (state.abortController) {
    state.abortController.abort();
  }
  const controller = new AbortController();
  state.abortController = controller;

  state.isTranslating = true;
  $('outputPlaceholder').hidden = true;
  $('outputContent').hidden = true;
  $('outputLoading').hidden = false;
  $('translateBtn').disabled = true;

  try {
    const res = await fetch('/api/translate', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      signal: controller.signal,
      body: JSON.stringify({
        text,
        sourceLang: state.prefs.sourceLang,
        targetLang: state.prefs.targetLang,
        tone: state.prefs.tone,
        scriptMode: state.prefs.scriptMode,
      }),
    });

    const contentType = res.headers.get('content-type') || '';
    let data = null;
    if (contentType.includes('application/json')) {
      try {
        data = await res.json();
      } catch {
        data = null;
      }
    }

    if (!res.ok) {
      throw new Error(data?.error || t().toasts.networkError);
    }
    if (!data || typeof data.translation !== 'string') {
      throw new Error(t().toasts.networkError);
    }

    state.currentResult = data;
    state.currentSourceText = text;
    renderResult(data);

    if (recordHistory) {
      addOrUpdateHistory(text, data);
    }
  } catch (err) {
    if (err.name === 'AbortError') return;
    $('outputLoading').hidden = true;
    $('outputPlaceholder').hidden = false;
    $('outputPlaceholder').textContent = err.message || t().toasts.networkError;
    showToast(t().toasts.networkError);
  } finally {
    if (state.abortController === controller) {
      state.abortController = null;
    }
    state.isTranslating = false;
    $('translateBtn').disabled = false;
  }
}

async function copyToClipboard(text, btnEl = null) {
  if (!text) return;
  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(text);
    } else {
      const ta = document.createElement('textarea');
      ta.value = text;
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      ta.remove();
    }
    showToast(t().toasts.copied);
    if (btnEl) {
      const prev = btnEl.innerHTML;
      btnEl.innerHTML = iconSvg('check', 'icon-sm');
      btnEl.classList.add('active');
      setTimeout(() => {
        btnEl.innerHTML = prev;
        btnEl.classList.remove('active');
      }, 1400);
    }
  } catch {
    showToast(t().toasts.copyFailed);
  }
}

function formatShareText() {
  const res = state.currentResult;
  if (!res) return '';
  const lines = [res.translation];
  if (res.targetLang === 'darija' && res.latinScript && res.latinScript !== res.translation) {
    lines.push(res.latinScript);
  }
  lines.push(`— "${state.currentSourceText}" (via DarijaGo)`);
  return lines.join('\n');
}

async function handleShare() {
  const text = formatShareText();
  if (!text) return;

  if (navigator.share) {
    try {
      await navigator.share({ title: 'DarijaGo', text });
      showToast(t().toasts.shared);
      return;
    } catch (err) {
      if (err.name === 'AbortError') return;
    }
  }

  $('sharePreviewText').textContent = text;
  $('shareModal').classList.add('open');
}

function handleSpeak(text, lang, btnEl) {
  if (!text) return;

  if (state.speakingBtn === btnEl) {
    stopSpeaking();
    btnEl.classList.remove('speaking');
    state.speakingBtn = null;
    return;
  }

  if (state.speakingBtn) {
    state.speakingBtn.classList.remove('speaking');
    state.speakingBtn = null;
  }

  speakText({
    text,
    lang,
    rate: state.prefs.slowSpeech ? 0.75 : 1,
    onStart: () => {
      state.speakingBtn = btnEl;
      btnEl.classList.add('speaking');
    },
    onEnd: () => {
      btnEl.classList.remove('speaking');
      if (state.speakingBtn === btnEl) state.speakingBtn = null;
    },
    onError: () => {
      showToast(t().toasts.ttsUnsupported);
    },
  });
}

function toggleVoiceInput() {
  if (state.isListening) {
    stopListening();
    return;
  }

  if (!isSpeechRecognitionSupported()) {
    showToast(t().toasts.micUnsupported);
    return;
  }

  state.isListening = true;
  $('micBtn').classList.add('recording');
  $('voiceBanner').classList.add('active');

  startListening({
    lang: state.prefs.sourceLang,
    onResult: (transcript, isFinal) => {
      $('sourceInput').value = transcript;
      updateSourceInputMeta();
      if (isFinal && transcript) {
        runTranslation({ recordHistory: true });
      }
    },
    onError: (code) => {
      if (code === 'unsupported') showToast(t().toasts.micUnsupported);
      else showToast(t().toasts.micError);
    },
    onEnd: () => {
      state.isListening = false;
      $('micBtn').classList.remove('recording');
      $('voiceBanner').classList.remove('active');
    },
  });
}

function formatRelativeTime(ts) {
  const diffSec = Math.round((Date.now() - ts) / 1000);
  const lang = state.prefs.uiLang;
  if (diffSec < 60) return lang === 'ar' ? 'الآن' : lang === 'fr' ? 'À l’instant' : 'Just now';
  if (diffSec < 3600) {
    const m = Math.floor(diffSec / 60);
    return lang === 'ar' ? `منذ ${m} د` : lang === 'fr' ? `Il y a ${m} min` : `${m}m ago`;
  }
  if (diffSec < 86400) {
    const h = Math.floor(diffSec / 3600);
    return lang === 'ar' ? `منذ ${h} س` : lang === 'fr' ? `Il y a ${h} h` : `${h}h ago`;
  }
  return new Date(ts).toLocaleDateString(lang === 'ar' ? 'ar-MA' : lang === 'fr' ? 'fr-FR' : 'en-US', {
    month: 'short',
    day: 'numeric',
  });
}

function renderHistory() {
  const dict = t();
  const list = $('historyList');
  const query = state.histQuery.trim().toLowerCase();

  const filtered = state.history.filter((item) => {
    if (state.histFilter === 'favorites' && !item.favorite) return false;
    if (!query) return true;
    return [item.sourceText, item.translation, item.latinScript, item.arabicScript]
      .filter(Boolean)
      .some((v) => v.toLowerCase().includes(query));
  });

  $('clearHistoryBtn').hidden = state.history.length === 0;
  list.innerHTML = '';

  if (filtered.length === 0) {
    const isFavEmpty = state.histFilter === 'favorites' && state.history.length > 0 && !query;
    const isSearchEmpty = Boolean(query);
    list.innerHTML = `
      <div class="empty-state" style="grid-column: 1 / -1;">
        <div class="empty-icon">${iconSvg(isFavEmpty ? 'star' : isSearchEmpty ? 'search' : 'history')}</div>
        <div class="empty-title">${escapeHtml(
          isFavEmpty
            ? dict.emptyFavoritesTitle
            : isSearchEmpty
            ? dict.emptySearchTitle
            : dict.emptyHistoryTitle
        )}</div>
        <div class="empty-desc">${escapeHtml(
          isFavEmpty
            ? dict.emptyFavoritesDesc
            : isSearchEmpty
            ? dict.emptySearchDesc
            : dict.emptyHistoryDesc
        )}</div>
      </div>
    `;
    return;
  }

  for (const item of filtered) {
    const card = document.createElement('article');
    card.className = 'item-card';
    const srcLabel = dict.langs[item.sourceLang] || item.sourceLang;
    const tgtLabel = dict.langs[item.targetLang] || item.targetLang;
    const transIsAr = hasArabic(item.translation);

    card.innerHTML = `
      <div class="card-meta-row">
        <span class="lang-pair-pill">${escapeHtml(srcLabel)} → ${escapeHtml(tgtLabel)}</span>
        <span class="card-time">${escapeHtml(formatRelativeTime(item.timestamp))}</span>
      </div>
      <div class="card-source" dir="${hasArabic(item.sourceText) ? 'rtl' : 'ltr'}">${escapeHtml(item.sourceText)}</div>
      <div class="${transIsAr ? 'card-darija-ar' : 'card-darija-lat'}" dir="${transIsAr ? 'rtl' : 'ltr'}">${escapeHtml(item.translation)}</div>
      ${
        item.latinScript && item.latinScript !== item.translation
          ? `<div class="card-darija-lat">${escapeHtml(item.latinScript)}</div>`
          : ''
      }
      <div class="card-actions">
        <div class="tool-group">
          <button type="button" class="icon-btn" data-action="listen" aria-label="Listen">${iconSvg('volume', 'icon-sm')}</button>
          <button type="button" class="icon-btn" data-action="copy" aria-label="Copy">${iconSvg('copy', 'icon-sm')}</button>
          <button type="button" class="icon-btn favorite ${item.favorite ? 'is-fav' : ''}" data-action="fav" aria-label="Favorite">${iconSvg(item.favorite ? 'starFilled' : 'star', 'icon-sm')}</button>
          <button type="button" class="icon-btn" data-action="delete" aria-label="Delete">${iconSvg('trash', 'icon-sm')}</button>
        </div>
        <button type="button" class="text-action-btn" data-action="open">${escapeHtml(dict.useInTranslator)}</button>
      </div>
    `;

    card.querySelector('[data-action="listen"]').addEventListener('click', (e) => {
      handleSpeak(item.translation, item.targetLang, e.currentTarget);
    });
    card.querySelector('[data-action="copy"]').addEventListener('click', (e) => {
      copyToClipboard(item.translation, e.currentTarget);
    });
    card.querySelector('[data-action="fav"]').addEventListener('click', () => {
      item.favorite = !item.favorite;
      saveHistory(state.history);
      if (state.currentHistoryId === item.id) {
        updateFavoriteButton(item.favorite);
      }
      showToast(item.favorite ? dict.toasts.savedFav : dict.toasts.removedFav);
      renderHistory();
    });
    card.querySelector('[data-action="delete"]').addEventListener('click', () => {
      state.history = state.history.filter((h) => h.id !== item.id);
      saveHistory(state.history);
      updateHistoryBadge();
      if (state.currentHistoryId === item.id) {
        state.currentHistoryId = null;
        updateFavoriteButton(false);
      }
      renderHistory();
    });
    card.querySelector('[data-action="open"]').addEventListener('click', () => {
      state.prefs.sourceLang = item.sourceLang || 'auto';
      state.prefs.targetLang = item.targetLang || 'darija';
      savePrefs(state.prefs);
      $('sourceLangSelect').value = state.prefs.sourceLang;
      $('targetLangSelect').value = state.prefs.targetLang;
      updatePanelLabels();
      $('sourceInput').value = item.sourceText;
      updateSourceInputMeta();
      setActiveView('translate');
      runTranslation({ recordHistory: false });
    });

    list.appendChild(card);
  }
}

function renderPhrasebook() {
  const dict = t();
  const uiLang = state.prefs.uiLang;
  const filtersEl = $('phrasebookFilters');
  const listEl = $('phrasebookList');

  // Category filter chips
  filtersEl.innerHTML = '';
  const allChip = document.createElement('button');
  allChip.type = 'button';
  allChip.className = `filter-chip ${state.pbCategory === 'all' ? 'active' : ''}`;
  allChip.textContent = dict.pbAllCategories;
  allChip.addEventListener('click', () => {
    state.pbCategory = 'all';
    renderPhrasebook();
  });
  filtersEl.appendChild(allChip);

  for (const cat of state.phrasebook) {
    const chip = document.createElement('button');
    chip.type = 'button';
    chip.className = `filter-chip ${state.pbCategory === cat.id ? 'active' : ''}`;
    chip.textContent = cat.title[uiLang] || cat.title.en;
    chip.addEventListener('click', () => {
      state.pbCategory = cat.id;
      renderPhrasebook();
    });
    filtersEl.appendChild(chip);
  }

  const query = state.pbQuery.trim().toLowerCase();
  const items = [];
  for (const cat of state.phrasebook) {
    if (state.pbCategory !== 'all' && cat.id !== state.pbCategory) continue;
    for (const p of cat.phrases) {
      if (query) {
        const hit = [p.darijaAr, p.darijaLat, p.en, p.fr, p.ar]
          .filter(Boolean)
          .some((v) => v.toLowerCase().includes(query));
        if (!hit) continue;
      }
      items.push({ ...p, catTitle: cat.title[uiLang] || cat.title.en });
    }
  }

  listEl.innerHTML = '';
  if (items.length === 0) {
    listEl.innerHTML = `
      <div class="empty-state" style="grid-column: 1 / -1;">
        <div class="empty-icon">${iconSvg('search')}</div>
        <div class="empty-title">${escapeHtml(dict.emptySearchTitle)}</div>
        <div class="empty-desc">${escapeHtml(dict.emptySearchDesc)}</div>
      </div>
    `;
    return;
  }

  for (const p of items) {
    const meaning = p[uiLang] || p.en;
    const note = p.note ? p.note[uiLang] || p.note.en : null;
    const card = document.createElement('article');
    card.className = 'item-card';
    card.innerHTML = `
      <div class="card-meta-row">
        <span class="lang-pair-pill">${escapeHtml(p.catTitle)}</span>
      </div>
      <div class="card-darija-ar" dir="rtl">${escapeHtml(p.darijaAr)}</div>
      <div class="card-darija-lat">${escapeHtml(p.darijaLat)}</div>
      <div class="card-translation" dir="${hasArabic(meaning) ? 'rtl' : 'ltr'}">${escapeHtml(meaning)}</div>
      ${p.pronunciation ? `<div class="card-pron">${escapeHtml(p.pronunciation)}</div>` : ''}
      ${note ? `<div class="card-note">${escapeHtml(note)}</div>` : ''}
      <div class="card-actions">
        <div class="tool-group">
          <button type="button" class="icon-btn" data-action="listen" aria-label="Listen">${iconSvg('volume', 'icon-sm')}</button>
          <button type="button" class="icon-btn" data-action="copy" aria-label="Copy">${iconSvg('copy', 'icon-sm')}</button>
        </div>
        <button type="button" class="text-action-btn" data-action="load">${escapeHtml(dict.useInTranslator)}</button>
      </div>
    `;

    card.querySelector('[data-action="listen"]').addEventListener('click', (e) => {
      handleSpeak(p.darijaAr, 'darija', e.currentTarget);
    });
    card.querySelector('[data-action="copy"]').addEventListener('click', (e) => {
      copyToClipboard(`${p.darijaAr}\n${p.darijaLat}`, e.currentTarget);
    });
    card.querySelector('[data-action="load"]').addEventListener('click', () => {
      state.prefs.sourceLang = 'auto';
      state.prefs.targetLang = uiLang === 'ar' ? 'arabic' : uiLang === 'fr' ? 'french' : 'english';
      savePrefs(state.prefs);
      $('sourceLangSelect').value = state.prefs.sourceLang;
      $('targetLangSelect').value = state.prefs.targetLang;
      updatePanelLabels();
      $('sourceInput').value = p.darijaAr;
      updateSourceInputMeta();
      setActiveView('translate');
      runTranslation({ recordHistory: true });
    });

    listEl.appendChild(card);
  }
}

async function fetchInitialData() {
  try {
    const [statusRes, pbRes] = await Promise.all([
      fetch('/api/status'),
      fetch('/api/phrasebook'),
    ]);
    if (statusRes.ok) {
      state.serverStatus = await statusRes.json();
      renderEngineStatus();
    }
    if (pbRes.ok) {
      const pbData = await pbRes.json();
      state.phrasebook = Array.isArray(pbData.categories) ? pbData.categories : [];
      renderPhrasebook();
    }
  } catch {
    renderEngineStatus();
  }
}

function bindEvents() {
  // Navigation
  document.querySelectorAll('[data-view]').forEach((btn) => {
    btn.addEventListener('click', () => setActiveView(btn.getAttribute('data-view')));
  });
  $('brandLink').addEventListener('click', (e) => {
    e.preventDefault();
    setActiveView('translate');
  });

  // Theme toggle
  $('themeToggleBtn').addEventListener('click', () => {
    state.prefs.theme = state.prefs.theme === 'dark' ? 'light' : 'dark';
    savePrefs(state.prefs);
    applyTheme();
  });

  // UI language switcher
  document.querySelectorAll('[data-ui-lang]').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.prefs.uiLang = btn.getAttribute('data-ui-lang');
      savePrefs(state.prefs);
      applyLanguage();
    });
  });

  // Language dropdowns
  $('sourceLangSelect').addEventListener('change', (e) => {
    state.prefs.sourceLang = e.target.value;
    savePrefs(state.prefs);
    updatePanelLabels();
    if ($('sourceInput').value.trim()) runTranslation({ recordHistory: false });
  });

  $('targetLangSelect').addEventListener('change', (e) => {
    state.prefs.targetLang = e.target.value;
    savePrefs(state.prefs);
    updatePanelLabels();
    if ($('sourceInput').value.trim()) runTranslation({ recordHistory: true });
  });

  // Swap button
  $('swapLangBtn').addEventListener('click', () => {
    const src = state.prefs.sourceLang === 'auto' ? state.currentResult?.detectedLang : state.prefs.sourceLang;
    if (!src) {
      showToast(t().toasts.swapAutoHint);
      return;
    }
    const prevTarget = state.prefs.targetLang;
    if (src === prevTarget) return;

    const btn = $('swapLangBtn');
    btn.classList.add('rotating');
    setTimeout(() => btn.classList.remove('rotating'), 280);

    state.prefs.sourceLang = prevTarget;
    state.prefs.targetLang = src;
    savePrefs(state.prefs);
    $('sourceLangSelect').value = state.prefs.sourceLang;
    $('targetLangSelect').value = state.prefs.targetLang;
    updatePanelLabels();

    if (state.currentResult?.translation) {
      $('sourceInput').value = state.currentResult.translation;
      updateSourceInputMeta();
      runTranslation({ recordHistory: false });
    }
  });

  // Tone selector
  document.querySelectorAll('[data-tone]').forEach((btn) => {
    const isActive = btn.getAttribute('data-tone') === state.prefs.tone;
    btn.classList.toggle('active', isActive);
    btn.setAttribute('aria-pressed', String(isActive));
    btn.addEventListener('click', () => {
      state.prefs.tone = btn.getAttribute('data-tone');
      savePrefs(state.prefs);
      document.querySelectorAll('[data-tone]').forEach((b) => {
        const active = b === btn;
        b.classList.toggle('active', active);
        b.setAttribute('aria-pressed', String(active));
      });
      if ($('sourceInput').value.trim()) runTranslation({ recordHistory: false });
    });
  });

  // Script selector
  document.querySelectorAll('[data-script]').forEach((btn) => {
    const isActive = btn.getAttribute('data-script') === state.prefs.scriptMode;
    btn.classList.toggle('active', isActive);
    btn.setAttribute('aria-pressed', String(isActive));
    btn.addEventListener('click', () => {
      state.prefs.scriptMode = btn.getAttribute('data-script');
      savePrefs(state.prefs);
      document.querySelectorAll('[data-script]').forEach((b) => {
        const active = b === btn;
        b.classList.toggle('active', active);
        b.setAttribute('aria-pressed', String(active));
      });
      if (state.currentResult && state.prefs.targetLang === 'darija') {
        const res = state.currentResult;
        if (state.prefs.scriptMode === 'latin' && res.latinScript) {
          res.translation = res.latinScript;
          renderResult(res);
        } else if (state.prefs.scriptMode !== 'latin' && res.arabicScript) {
          res.translation = res.arabicScript;
          renderResult(res);
        } else if ($('sourceInput').value.trim()) {
          runTranslation({ recordHistory: false });
        }
      }
    });
  });

  // Source input typing + debounced auto-translate
  $('sourceInput').addEventListener('input', () => {
    updateSourceInputMeta();
    clearTimeout(state.debounceTimer);
    if (!$('sourceInput').value.trim()) {
      resetOutput();
      return;
    }
    if (state.prefs.autoTranslate) {
      state.debounceTimer = setTimeout(() => {
        runTranslation({ recordHistory: false });
      }, 550);
    }
  });

  $('sourceInput').addEventListener('keydown', (e) => {
    if ((e.metaKey || e.ctrlKey) && e.key === 'Enter') {
      e.preventDefault();
      clearTimeout(state.debounceTimer);
      runTranslation({ recordHistory: true });
    }
  });

  // Auto-translate switch
  $('autoTranslateCheckbox').checked = state.prefs.autoTranslate;
  $('autoTranslateCheckbox').addEventListener('change', (e) => {
    state.prefs.autoTranslate = e.target.checked;
    savePrefs(state.prefs);
  });

  // Main Translate button
  $('translateBtn').addEventListener('click', () => {
    clearTimeout(state.debounceTimer);
    runTranslation({ recordHistory: true });
  });

  // Clear & Paste
  $('clearBtn').addEventListener('click', () => {
    $('sourceInput').value = '';
    updateSourceInputMeta();
    resetOutput();
    $('sourceInput').focus();
  });

  $('pasteBtn').addEventListener('click', async () => {
    try {
      const clip = await navigator.clipboard.readText();
      if (clip) {
        $('sourceInput').value = clip.slice(0, MAX_CHARS);
        updateSourceInputMeta();
        showToast(t().toasts.pasted);
        runTranslation({ recordHistory: true });
      }
    } catch {
      showToast(t().toasts.pasteFailed);
    }
  });

  // Voice Input
  $('micBtn').addEventListener('click', toggleVoiceInput);
  $('stopVoiceBtn').addEventListener('click', stopListening);

  // Text-to-speech & speed toggle
  $('speakSourceBtn').addEventListener('click', (e) => {
    const text = $('sourceInput').value.trim();
    const lang = state.prefs.sourceLang === 'auto'
      ? state.currentResult?.detectedLang || (hasArabic(text) ? 'arabic' : 'english')
      : state.prefs.sourceLang;
    handleSpeak(text, lang, e.currentTarget);
  });

  $('speakTargetBtn').addEventListener('click', (e) => {
    if (!state.currentResult) return;
    handleSpeak(state.currentResult.translation, state.prefs.targetLang, e.currentTarget);
  });

  const speedBtn = $('speedToggleBtn');
  const syncSpeedBtn = () => {
    speedBtn.textContent = state.prefs.slowSpeech ? '0.75x' : '1x';
    speedBtn.classList.toggle('active', state.prefs.slowSpeech);
  };
  syncSpeedBtn();
  speedBtn.addEventListener('click', () => {
    state.prefs.slowSpeech = !state.prefs.slowSpeech;
    savePrefs(state.prefs);
    syncSpeedBtn();
    showToast(state.prefs.slowSpeech ? t().toasts.slowSpeed : t().toasts.normalSpeed);
  });

  // Copy & Share
  $('copyBtn').addEventListener('click', (e) => {
    if (state.currentResult) copyToClipboard(state.currentResult.translation, e.currentTarget);
  });
  $('copySecondaryBtn').addEventListener('click', (e) => {
    const txt = $('outputSecondary').textContent;
    if (txt) copyToClipboard(txt, e.currentTarget);
  });
  $('shareBtn').addEventListener('click', handleShare);

  // Favorite current translation
  $('favoriteBtn').addEventListener('click', () => {
    if (!state.currentResult) return;
    if (!state.currentHistoryId) {
      addOrUpdateHistory(state.currentSourceText, state.currentResult);
    }
    const item = state.history.find((h) => h.id === state.currentHistoryId);
    if (!item) return;
    item.favorite = !item.favorite;
    saveHistory(state.history);
    updateFavoriteButton(item.favorite);
    showToast(item.favorite ? t().toasts.savedFav : t().toasts.removedFav);
  });

  // Share modal
  const closeShare = () => $('shareModal').classList.remove('open');
  $('closeShareModal').addEventListener('click', closeShare);
  $('shareModal').addEventListener('click', (e) => {
    if (e.target === $('shareModal')) closeShare();
  });
  $('shareCopyBtn').addEventListener('click', () => {
    copyToClipboard(formatShareText());
    closeShare();
  });
  $('shareWhatsAppBtn').addEventListener('click', () => {
    const url = `https://wa.me/?text=${encodeURIComponent(formatShareText())}`;
    window.open(url, '_blank', 'noopener,noreferrer');
    closeShare();
  });

  // Phrasebook & History search/filters
  $('phrasebookSearch').addEventListener('input', (e) => {
    state.pbQuery = e.target.value;
    renderPhrasebook();
  });
  $('historySearch').addEventListener('input', (e) => {
    state.histQuery = e.target.value;
    renderHistory();
  });
  document.querySelectorAll('[data-hist-filter]').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.histFilter = btn.getAttribute('data-hist-filter');
      document.querySelectorAll('[data-hist-filter]').forEach((b) => {
        b.classList.toggle('active', b === btn);
      });
      renderHistory();
    });
  });

  // Clear history modal
  const closeConfirm = () => $('confirmModal').classList.remove('open');
  $('clearHistoryBtn').addEventListener('click', () => $('confirmModal').classList.add('open'));
  $('closeConfirmModal').addEventListener('click', closeConfirm);
  $('cancelClearBtn').addEventListener('click', closeConfirm);
  $('confirmModal').addEventListener('click', (e) => {
    if (e.target === $('confirmModal')) closeConfirm();
  });
  $('confirmClearBtn').addEventListener('click', () => {
    state.history = [];
    state.currentHistoryId = null;
    saveHistory(state.history);
    updateHistoryBadge();
    updateFavoriteButton(false);
    renderHistory();
    closeConfirm();
    showToast(t().toasts.historyCleared);
  });

  // Close modals on Escape
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      closeShare();
      closeConfirm();
    }
  });
}

function registerServiceWorker() {
  if ('serviceWorker' in navigator) {
    window.addEventListener('load', () => {
      navigator.serviceWorker.register('/sw.js').catch(() => {});
    });
  }
}

function init() {
  hydrateIcons();
  applyTheme();
  applyLanguage();
  updateSourceInputMeta();
  updateHistoryBadge();
  bindEvents();
  fetchInitialData();
  registerServiceWorker();
}

init();
