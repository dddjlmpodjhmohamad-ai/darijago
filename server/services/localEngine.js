import { PHRASE_ENTRIES, WORD_ENTRIES } from '../data/darijaDictionary.js';

const ARABIC_CHAR_RE = /[\u0600-\u06FF]/g;
const LATIN_CHAR_RE = /[a-zA-ZÀ-ÖØ-öø-ÿ]/g;

const DARIJA_ARABIC_MARKERS = [
  'دابا', 'بزاف', 'واش', 'مزيان', 'زوين', 'زوينة', 'بغيت', 'غادي', 'ديال',
  'فين', 'شحال', 'كيفاش', 'شنو', 'علاش', 'شكون', 'ماشي', 'كاين', 'كاينة',
  'والو', 'صافي', 'واخا', 'عفاك', 'عافاك', 'لباس', 'بسلامة', 'حنا', 'نتا',
  'نتي', 'نتوما', 'هوما', 'سميتك', 'سميتي', 'خويا', 'ختي', 'لبارح', 'غدا',
  'مافهمتش', 'ماعرفش', 'ماعرفتش', 'كادير', 'كاتهضر', 'كنبغيك', 'توحشتك',
  'الماكلة', 'بنين', 'بنينة', 'بصحتك', 'الدارجة', 'شوية', 'بشوية', 'يالاه',
  'جوج', 'تلاتة', 'ربعة', 'تسعود', 'طوموبيل', 'الفلوس', 'بصح', 'ديما',
  'حيت', 'أتاي', 'مسح', 'سمح', 'ليا', 'كايعجبني', 'كيعجبني', 'هادا', 'هادشي',
  'مشكل', 'خوذ', 'دير', 'شوف', 'كول', 'نعس', 'عيت', 'مبروك', 'تبارك',
];

const DARIJA_LATIN_MARKERS = [
  'salam', 'labas', 'bzzaf', 'bzaf', 'bezzaf', 'bghit', 'ghadi', 'dyal', 'dial',
  'fin', 'chhal', 'shhal', 'kifach', 'kifash', 'chno', 'chnou', '3lach', 'chkoun',
  'machi', 'kayn', 'kayna', 'walo', 'safi', 'wakha', '3afak', 'afak', 'bslama',
  'beslama', 'mzyan', 'mezyan', 'zwin', 'zwina', 'khoya', 'khti', 'daba', 'lyoum',
  'ghda', 'lbareh', 'chwiya', 'bchwiya', 'yallah', 'yalah', 'bsseh', 'bessah',
  'bssehtek', 'bsahtek', 'chokran', 'shokran', 'smeh', 'smah', 'wach', 'wash',
  'fhemt', 'mafhemtch', 'ma3raftch', 'kadir', 'kathder', 'kanbghik', 'twahechtek',
  'atay', 'lmakla', 'bnin', 'bnina', 'lflous', 'jouj', 'tlata', 'rb3a', 'wahed',
  'lhamdoulah', 'inchaallah', 'inchallah', 'merhba', 'marhba', 'hanya', 'wa3er',
  '3lik', '3likoum', '3likom', 'ntouma', 'houma', 'hadchi', 'hada', 'smitek',
  'smiti', 'tcharraft', 'tsbah', 'sbah', 'lkhir', 'kidayr', 'ach', 'kolchi',
  'makaynch', 'nqess', 'lktab', 'ddar', 'ttomobil', 'ttajin', 'ddarija',
];

const MSA_MARKERS = [
  'مرحبا', 'مرحباً', 'كيف', 'حالك', 'أين', 'ماذا', 'لماذا', 'متى', 'أريد',
  'الذي', 'التي', 'هذا', 'هذه', 'جداً', 'كثيراً', 'شكراً', 'عفواً', 'من فضلك',
  'أهلاً', 'لدي', 'أعتقد', 'يوجد', 'يمكنك', 'أتحدث', 'أفهم', 'سعيد', 'الطقس',
  'الصباح', 'المساء', 'أين يوجد', 'بكم', 'أين محطة', 'لا أعرف', 'لم أفهم',
  'مع السلامة', 'إلى اللقاء', 'الرحب', 'السعة', 'ببطء', 'متعب', 'جائع',
];

const FRENCH_MARKERS = new Set([
  'le', 'la', 'les', 'un', 'une', 'des', 'de', 'du', 'au', 'aux', 'et', 'ou',
  'mais', 'donc', 'pour', 'avec', 'sans', 'dans', 'sur', 'sous', 'chez', 'est',
  'suis', 'sont', 'etre', 'avoir', 'ai', 'as', 'avons', 'avez', 'bonjour',
  'bonsoir', 'salut', 'merci', 'beaucoup', 'svp', 'stp', 'comment', 'pourquoi',
  'quand', 'combien', 'je', 'tu', 'il', 'elle', 'nous', 'vous', 'ils', 'elles',
  'mon', 'ton', 'son', 'notre', 'votre', 'leur', 'tres', 'bien', 'mal', 'pas',
  'plus', 'oui', 'non', 'cest', 'que', 'qui', 'quoi', 'vais', 'aller', 'veux',
  'voudrais', 'faire', 'fais', 'comprends', 'compris', 'sais', 'pardon',
  'desole', 'excusez', 'maison', 'temps', 'demain', 'hier', 'ici', 'oui',
  'daccord', 'sil', 'plait', 'ca', 'va', 'parlez', 'parles', 'maroc', 'ville',
  'eau', 'the', 'cafe', 'cher', 'prix', 'aide', 'aidez', 'ou', 'allez',
  'manger', 'boire', 'belle', 'beau', 'ami', 'famille', 'toujours', 'jamais',
  'maintenance', 'maintenant', 'aujourdhui', 'bientot', 'au revoir', 'bonjour',
]);

const ENGLISH_MARKERS = new Set([
  'the', 'is', 'are', 'am', 'was', 'were', 'be', 'been', 'have', 'has', 'had',
  'do', 'does', 'did', 'will', 'would', 'can', 'could', 'should', 'want',
  'like', 'love', 'need', 'know', 'understand', 'speak', 'help', 'go', 'going',
  'come', 'coming', 'see', 'take', 'give', 'get', 'make', 'eat', 'drink',
  'hello', 'hi', 'hey', 'good', 'morning', 'evening', 'night', 'bye', 'goodbye',
  'thanks', 'thank', 'you', 'please', 'sorry', 'excuse', 'me', 'my', 'your',
  'his', 'her', 'our', 'their', 'we', 'they', 'he', 'she', 'it', 'this',
  'that', 'these', 'those', 'what', 'where', 'when', 'why', 'who', 'how',
  'much', 'many', 'very', 'really', 'too', 'now', 'today', 'tomorrow',
  'yesterday', 'here', 'there', 'yes', 'no', 'okay', 'ok', 'fine', 'great',
  'nice', 'beautiful', 'delicious', 'expensive', 'cheap', 'water', 'tea',
  'coffee', 'food', 'bread', 'money', 'time', 'price', 'house', 'home',
  'train', 'station', 'airport', 'taxi', 'hotel', 'bathroom', 'morocco',
  'from', 'with', 'without', 'for', 'and', 'but', 'or', 'not', 'dont', 'im',
  'problem', 'friend', 'family', 'brother', 'sister', 'tired', 'hungry',
  'thirsty', 'happy', 'slowly', 'repeat', 'later', 'soon', 'welcome', 'bill',
  'sugar', 'meet', 'name', 'wifi', 'password', 'doctor', 'stop', 'meter',
]);

const ARABIZI_DIGIT_WORD_RE = /\b[a-z]*[23579][a-z]+\b|\b[a-z]+[23579][a-z]*\b/i;

function stripArabicDiacritics(str) {
  return str.replace(/[\u064B-\u065F\u0670\u0640]/g, '');
}

function normalizeArabic(str) {
  return stripArabicDiacritics(str)
    .replace(/[أإآٱ]/g, 'ا')
    .replace(/ة/g, 'ه')
    .replace(/ى/g, 'ي')
    .replace(/[^\u0600-\u06FF0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function normalizeLatin(str) {
  return str
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/['’‘`]/g, '')
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function normalizeForLookup(str, isArabic) {
  return isArabic ? normalizeArabic(str) : normalizeLatin(str);
}

/**
 * Normalizes common Moroccan Arabizi spelling variations for fuzzy matching.
 */
function canonicalizeArabizi(str) {
  return normalizeLatin(str)
    .replace(/sh/g, 'ch')
    .replace(/kh/g, '5')
    .replace(/zz/g, 'z')
    .replace(/ee/g, 'i')
    .replace(/oo/g, 'ou')
    .replace(/ou/g, 'u')
    .replace(/aa/g, 'a')
    .replace(/ll/g, 'l')
    .replace(/mm/g, 'm')
    .replace(/nn/g, 'n')
    .replace(/tt/g, 't')
    .replace(/dd/g, 'd')
    .replace(/ss/g, 's')
    .replace(/9/g, 'q')
    .replace(/8/g, 'gh')
    .replace(/bezzaf|bzaf/g, 'bzaf')
    .replace(/mezyan|mzyan|mezian/g, 'mzyan')
    .replace(/salama|slama/g, 'slama')
    .replace(/chokran|shukran/g, 'chokran')
    .replace(/radi/g, 'ghadi')
    .replace(/dial/g, 'dyal')
    .replace(/afak/g, '3afak');
}

function isMostlyArabic(text) {
  const arCount = (text.match(ARABIC_CHAR_RE) || []).length;
  const latCount = (text.match(LATIN_CHAR_RE) || []).length;
  return arCount > latCount;
}

/**
 * Automatic language detection supporting Moroccan Darija (Arabic & Arabizi),
 * Modern Standard Arabic, French, and English.
 */
export function detectLanguage(rawText) {
  const text = String(rawText || '').trim();
  if (!text) {
    return { lang: 'english', script: 'latin', confidence: 0 };
  }

  const arCount = (text.match(ARABIC_CHAR_RE) || []).length;
  const latCount = (text.match(LATIN_CHAR_RE) || []).length;

  let script = 'latin';
  if (arCount > 0 && latCount > 0) script = 'mixed';
  else if (arCount > 0) script = 'arabic';

  if (arCount >= latCount && arCount > 0) {
    const norm = normalizeArabic(text);
    const words = norm.split(' ').filter(Boolean);
    let darijaScore = 0;
    let msaScore = 0;

    for (const marker of DARIJA_ARABIC_MARKERS) {
      const mNorm = normalizeArabic(marker);
      if (words.includes(mNorm) || (mNorm.includes(' ') && norm.includes(mNorm))) {
        darijaScore += 2.2;
      } else if (mNorm.length >= 4 && norm.includes(mNorm)) {
        darijaScore += 1.0;
      }
    }

    for (const marker of MSA_MARKERS) {
      const mNorm = normalizeArabic(marker);
      if (words.includes(mNorm) || (mNorm.includes(' ') && norm.includes(mNorm))) {
        msaScore += 2.0;
      }
    }

    // Check Darija morphological prefixes/suffixes (ka-, ma-...-ch)
    if (/(?:^|\s)ما\S{2,}ش(?:\s|$)/.test(norm)) darijaScore += 2.5;
    if (/(?:^|\s)(?:كا|كن|كت|كي)\S{2,}/.test(norm)) darijaScore += 1.4;
    if (/[؟?]/.test(text) && words.includes('واش')) darijaScore += 1.5;

    if (darijaScore >= msaScore && darijaScore > 0) {
      const conf = Math.min(0.97, 0.72 + (darijaScore - msaScore) * 0.08);
      return { lang: 'darija', script, confidence: Number(conf.toFixed(2)) };
    }
    const conf = msaScore > 0 ? Math.min(0.96, 0.78 + msaScore * 0.05) : 0.75;
    return { lang: 'arabic', script, confidence: Number(conf.toFixed(2)) };
  }

  // Latin script: distinguish Arabizi Darija vs French vs English
  const norm = normalizeLatin(text);
  const words = norm.split(' ').filter(Boolean);
  const hasFrenchAccents = /[éèêëàâîïôùûüçœ]/i.test(text);

  let darijaScore = 0;
  let frenchScore = hasFrenchAccents ? 3.0 : 0;
  let englishScore = 0;

  // Arabizi digit pattern (e.g., 3afak, bghit, 7bibi, 9ahwa)
  if (ARABIZI_DIGIT_WORD_RE.test(text)) {
    darijaScore += 3.5;
  }

  for (const w of words) {
    if (DARIJA_LATIN_MARKERS.includes(w)) darijaScore += 2.4;
    if (FRENCH_MARKERS.has(w)) frenchScore += 1.4;
    if (ENGLISH_MARKERS.has(w)) englishScore += 1.4;
  }

  // Also check canonicalized Darija spellings
  const canonWords = canonicalizeArabizi(text).split(' ').filter(Boolean);
  for (const cw of canonWords) {
    if (cw === 'bzaf' || cw === 'mzyan' || cw === 'chokran' || cw === 'labas' || cw === '3afak') {
      darijaScore += 1.8;
    }
  }

  if (/[’'](?:t|s|ll|re|ve|m|d)\b/i.test(text) && !/\b(?:c|j|l|d|qu|n|m|t|s)[’']/i.test(text)) {
    englishScore += 1.8;
  }
  if (/\b(?:c|j|l|d|qu|n|m|t|s)[’'][a-z]/i.test(text)) {
    frenchScore += 2.0;
  }

  if (darijaScore >= frenchScore && darijaScore >= englishScore && darijaScore >= 2.0) {
    return {
      lang: 'darija',
      script,
      confidence: Number(Math.min(0.97, 0.72 + darijaScore * 0.05).toFixed(2)),
    };
  }
  if (frenchScore > englishScore && frenchScore >= 1.2) {
    return {
      lang: 'french',
      script,
      confidence: Number(Math.min(0.96, 0.68 + frenchScore * 0.05).toFixed(2)),
    };
  }
  return {
    lang: 'english',
    script,
    confidence: Number(
      Math.min(0.96, englishScore > 0 ? 0.68 + englishScore * 0.05 : 0.6).toFixed(2)
    ),
  };
}

/**
 * Simple Moroccan Arabic -> Arabizi transliteration helper for fallback words.
 */
const AR_TO_LAT_MAP = {
  ا: 'a', أ: 'a', إ: 'i', آ: 'a', ب: 'b', ت: 't', ث: 't', ج: 'j',
  ح: '7', خ: 'kh', د: 'd', ذ: 'd', ر: 'r', ز: 'z', س: 's', ش: 'ch',
  ص: 's', ض: 'd', ط: 't', ظ: 'd', ع: '3', غ: 'gh', ف: 'f', ق: '9',
  ك: 'k', ل: 'l', م: 'm', ن: 'n', ه: 'h', ة: 'a', و: 'w', ي: 'y',
  ى: 'a', ء: '2', ئ: '2', ؤ: '2', ڤ: 'v', ڭ: 'g',
};

function transliterateArabicToLatin(text) {
  let out = '';
  for (const ch of stripArabicDiacritics(text)) {
    out += AR_TO_LAT_MAP[ch] ?? ch;
  }
  return out;
}

function getFieldValue(entry, lang, scriptMode = 'both') {
  if (lang === 'darija') {
    if (scriptMode === 'latin') return entry.darijaLat;
    return entry.darijaAr;
  }
  return entry[lang] || entry.english;
}

function getSourceKeys(entry, lang) {
  const keys = [];
  if (lang === 'darija' || lang === 'any') {
    keys.push({ val: entry.darijaAr, isAr: true, lang: 'darija' });
    keys.push({ val: entry.darijaLat, isAr: false, lang: 'darija' });
    for (const a of entry.aliases?.darijaAr || []) {
      keys.push({ val: a, isAr: true, lang: 'darija' });
    }
    for (const a of entry.aliases?.darijaLat || []) {
      keys.push({ val: a, isAr: false, lang: 'darija' });
    }
  }
  if (lang === 'arabic' || lang === 'any') {
    keys.push({ val: entry.arabic, isAr: true, lang: 'arabic' });
    for (const a of entry.aliases?.arabic || []) {
      keys.push({ val: a, isAr: true, lang: 'arabic' });
    }
  }
  if (lang === 'french' || lang === 'any') {
    keys.push({ val: entry.french, isAr: false, lang: 'french' });
    for (const a of entry.aliases?.french || []) {
      keys.push({ val: a, isAr: false, lang: 'french' });
    }
  }
  if (lang === 'english' || lang === 'any') {
    keys.push({ val: entry.english, isAr: false, lang: 'english' });
    for (const a of entry.aliases?.english || []) {
      keys.push({ val: a, isAr: false, lang: 'english' });
    }
  }
  return keys;
}

function findExactPhrase(text, sourceLang) {
  const isAr = isMostlyArabic(text);
  const normInput = normalizeForLookup(text, isAr);
  const canonInput = isAr ? normInput : canonicalizeArabizi(text);
  if (!normInput) return null;

  for (const entry of PHRASE_ENTRIES) {
    const candidates = getSourceKeys(entry, sourceLang);
    for (const cand of candidates) {
      if (cand.isAr !== isAr) continue;
      const normCand = normalizeForLookup(cand.val, cand.isAr);
      if (normCand && normCand === normInput) {
        return { entry, matchedLang: cand.lang, exact: true };
      }
      if (!isAr && canonicalizeArabizi(cand.val) === canonInput && canonInput.length >= 2) {
        return { entry, matchedLang: cand.lang, exact: true };
      }
    }
  }

  // Fallback across any language if sourceLang hint missed
  for (const entry of PHRASE_ENTRIES) {
    const candidates = getSourceKeys(entry, 'any');
    for (const cand of candidates) {
      if (cand.isAr !== isAr) continue;
      const normCand = normalizeForLookup(cand.val, cand.isAr);
      if (normCand && normCand === normInput) {
        return { entry, matchedLang: cand.lang, exact: true };
      }
      if (!isAr && canonicalizeArabizi(cand.val) === canonInput && canonInput.length >= 2) {
        return { entry, matchedLang: cand.lang, exact: true };
      }
    }
  }
  return null;
}

function buildWordMap(sourceLang, isAr) {
  const map = new Map();
  const fieldOrder =
    sourceLang === 'darija'
      ? [isAr ? 'darijaAr' : 'darijaLat']
      : sourceLang === 'arabic'
      ? ['arabic', 'darijaAr']
      : sourceLang === 'french'
      ? ['french']
      : ['english'];

  for (const entry of WORD_ENTRIES) {
    for (const f of fieldOrder) {
      const val = entry[f];
      if (!val) continue;
      const norm = normalizeForLookup(val, isAr);
      if (norm && !map.has(norm)) {
        map.set(norm, entry);
      }
      if (!isAr) {
        const canon = canonicalizeArabizi(val);
        if (canon && !map.has(canon)) {
          map.set(canon, entry);
        }
      }
    }
  }
  return map;
}

function translateWordByWord(text, sourceLang, targetLang, scriptMode) {
  const isAr = isMostlyArabic(text);
  const wordMap = buildWordMap(sourceLang, isAr);
  const tokens = text.split(/(\s+|[.,!?؟،;:])/);

  const outAr = [];
  const outLat = [];
  let matchedCount = 0;
  let wordCount = 0;

  // Preserve basic two-word lookup first via simple index scan
  const wordsOnly = tokens.filter((t) => t.trim() && !/^[.,!?؟،;:]+$/.test(t));
  let i = 0;
  while (i < tokens.length) {
    const tok = tokens[i];
    if (!tok) {
      i++;
      continue;
    }
    if (/^\s+$/.test(tok) || /^[.,!?؟،;:]+$/.test(tok)) {
      const punct =
        tok === '?' && (targetLang === 'arabic' || (targetLang === 'darija' && scriptMode !== 'latin'))
          ? '؟'
          : tok === '؟' && (targetLang === 'french' || targetLang === 'english' || scriptMode === 'latin')
          ? '?'
          : tok;
      outAr.push(punct);
      outLat.push(tok === '؟' ? '?' : tok);
      i++;
      continue;
    }

    wordCount++;
    const norm = normalizeForLookup(tok, isAr);
    const canon = isAr ? norm : canonicalizeArabizi(tok);
    const match = wordMap.get(norm) || wordMap.get(canon);

    if (match) {
      matchedCount++;
      if (targetLang === 'darija') {
        outAr.push(match.darijaAr);
        outLat.push(match.darijaLat);
      } else {
        const v = getFieldValue(match, targetLang, scriptMode);
        outAr.push(v);
        outLat.push(v);
      }
    } else {
      outAr.push(tok);
      outLat.push(isAr ? transliterateArabicToLatin(tok) : tok);
    }
    i++;
  }

  const ratio = wordCount > 0 ? matchedCount / wordCount : 0;
  return {
    arText: outAr.join('').replace(/\s{2,}/g, ' ').trim(),
    latText: outLat.join('').replace(/\s{2,}/g, ' ').trim(),
    ratio,
    matchedCount,
    totalWords: wordsOnly.length,
  };
}

/**
 * Translates text using DarijaGo's built-in local Moroccan Darija engine.
 */
export function translateLocally({ text, sourceLang = 'auto', targetLang, tone = 'natural', scriptMode = 'both' }) {
  const trimmed = String(text || '').trim();
  const detected = detectLanguage(trimmed);
  const resolvedSource = sourceLang === 'auto' ? detected.lang : sourceLang;

  // Same language (e.g., Darija script conversion or echo)
  if (resolvedSource === targetLang && targetLang === 'darija') {
    const exact = findExactPhrase(trimmed, 'darija');
    if (exact) {
      const { entry } = exact;
      const ar = entry.tones?.[tone]?.ar || entry.darijaAr;
      const lat = entry.tones?.[tone]?.lat || entry.darijaLat;
      return {
        translation: scriptMode === 'latin' ? lat : ar,
        arabicScript: ar,
        latinScript: lat,
        pronunciation: entry.pronunciation || null,
        literalMeaning: entry.literalMeaning || null,
        alternatives: [],
        note: entry.note || 'Converted between Arabic script and Moroccan Arabizi.',
        detectedLang: resolvedSource,
        detectedScript: detected.script,
        confidence: 0.95,
        matchType: 'phrase',
        engine: 'local',
        providerLabel: 'Local Darija Engine',
        model: 'built-in-v1',
      };
    }

    const isAr = isMostlyArabic(trimmed);
    const convertedLat = isAr ? transliterateArabicToLatin(trimmed) : trimmed;
    return {
      translation: scriptMode === 'latin' ? convertedLat : trimmed,
      arabicScript: isAr ? trimmed : null,
      latinScript: convertedLat,
      pronunciation: null,
      literalMeaning: null,
      alternatives: [],
      note: 'Connect an AI API key on the server for full contextual script conversion.',
      detectedLang: resolvedSource,
      detectedScript: detected.script,
      confidence: 0.72,
      matchType: 'script',
      engine: 'local',
      providerLabel: 'Local Darija Engine',
      model: 'built-in-v1',
    };
  }

  // 1. Exact phrase match
  const exact = findExactPhrase(trimmed, resolvedSource);
  if (exact) {
    const { entry, matchedLang } = exact;
    const toneVariant = targetLang === 'darija' ? entry.tones?.[tone] : null;
    const ar = toneVariant?.ar || entry.darijaAr;
    const lat = toneVariant?.lat || entry.darijaLat;
    const translation =
      targetLang === 'darija'
        ? scriptMode === 'latin'
          ? lat
          : ar
        : getFieldValue(entry, targetLang, scriptMode);

    const alternatives = [];
    if (targetLang === 'darija' && entry.tones) {
      if (tone !== 'casual' && entry.tones.casual) {
        alternatives.push(scriptMode === 'latin' ? entry.tones.casual.lat : entry.tones.casual.ar);
      }
      if (tone !== 'polite' && entry.tones.polite) {
        alternatives.push(scriptMode === 'latin' ? entry.tones.polite.lat : entry.tones.polite.ar);
      }
    }

    return {
      translation,
      arabicScript: targetLang === 'darija' ? ar : null,
      latinScript: targetLang === 'darija' ? lat : null,
      pronunciation: targetLang === 'darija' ? entry.pronunciation || null : null,
      literalMeaning: entry.literalMeaning || null,
      alternatives: [...new Set(alternatives.filter((a) => a && a !== translation))],
      note: entry.note || null,
      detectedLang: sourceLang === 'auto' ? matchedLang : resolvedSource,
      detectedScript: detected.script,
      confidence: 0.96,
      matchType: 'phrase',
      engine: 'local',
      providerLabel: 'Local Darija Engine',
      model: 'built-in-v1',
    };
  }

  // 2. Clause / sentence splitting check
  const clauses = trimmed.split(/(?<=[.!?؟،,;])\s+/).filter(Boolean);
  if (clauses.length > 1) {
    const arParts = [];
    const latParts = [];
    let anyMatched = false;
    let totalRatio = 0;

    for (const clause of clauses) {
      const sub = findExactPhrase(clause, resolvedSource);
      if (sub) {
        anyMatched = true;
        totalRatio += 1;
        if (targetLang === 'darija') {
          const tv = sub.entry.tones?.[tone];
          arParts.push(tv?.ar || sub.entry.darijaAr);
          latParts.push(tv?.lat || sub.entry.darijaLat);
        } else {
          const v = getFieldValue(sub.entry, targetLang, scriptMode);
          arParts.push(v);
          latParts.push(v);
        }
      } else {
        const w = translateWordByWord(clause, resolvedSource, targetLang, scriptMode);
        if (w.matchedCount > 0) anyMatched = true;
        totalRatio += w.ratio;
        arParts.push(w.arText);
        latParts.push(w.latText);
      }
    }

    const avgRatio = totalRatio / clauses.length;
    if (anyMatched) {
      const arJoined = arParts.join(' ');
      const latJoined = latParts.join(' ');
      return {
        translation: targetLang === 'darija' && scriptMode === 'latin' ? latJoined : arJoined,
        arabicScript: targetLang === 'darija' ? arJoined : null,
        latinScript: targetLang === 'darija' ? latJoined : null,
        pronunciation: null,
        literalMeaning: null,
        alternatives: [],
        note:
          avgRatio < 0.85
            ? 'Translated using the built-in Darija dictionary. Add a server AI key (Gemini/OpenAI) for full natural fluency on longer sentences.'
            : null,
        detectedLang: resolvedSource,
        detectedScript: detected.script,
        confidence: Number(Math.max(0.45, Math.min(0.88, avgRatio * 0.9)).toFixed(2)),
        matchType: avgRatio >= 0.9 ? 'phrase' : 'partial',
        engine: 'local',
        providerLabel: 'Local Darija Engine',
        model: 'built-in-v1',
      };
    }
  }

  // 3. Word-by-word compositional fallback
  const wordResult = translateWordByWord(trimmed, resolvedSource, targetLang, scriptMode);
  const note =
    wordResult.ratio === 0
      ? 'This sentence is outside the built-in phrasebook. Configure GEMINI_API_KEY or OPENAI_API_KEY on the server for full AI-powered Moroccan Darija translation.'
      : wordResult.ratio < 0.99
      ? 'Partial translation from the built-in Darija dictionary. Configure a server AI key for seamless, natural full-sentence translation.'
      : null;

  return {
    translation:
      targetLang === 'darija' && scriptMode === 'latin' ? wordResult.latText : wordResult.arText,
    arabicScript: targetLang === 'darija' ? wordResult.arText : null,
    latinScript: targetLang === 'darija' ? wordResult.latText : null,
    pronunciation: null,
    literalMeaning: null,
    alternatives: [],
    note,
    detectedLang: resolvedSource,
    detectedScript: detected.script,
    confidence: Number(
      (wordResult.ratio === 0 ? 0.25 : Math.min(0.82, 0.35 + wordResult.ratio * 0.45)).toFixed(2)
    ),
    matchType: wordResult.ratio >= 0.99 ? 'word' : 'partial',
    engine: 'local',
    providerLabel: 'Local Darija Engine',
    model: 'built-in-v1',
  };
}
