/**
 * Web Speech API helpers for Voice Input (STT) and Text-to-Speech (TTS).
 */

const SPEECH_LANG_MAP = {
  darija: 'ar-MA',
  arabic: 'ar-SA',
  french: 'fr-FR',
  english: 'en-US',
  auto: 'ar-MA',
};

const TTS_PRIORITY = {
  darija: ['ar-MA', 'ar-DZ', 'ar-TN', 'ar-SA', 'ar-EG', 'ar'],
  arabic: ['ar-SA', 'ar-EG', 'ar-MA', 'ar'],
  french: ['fr-FR', 'fr-CA', 'fr-MA', 'fr'],
  english: ['en-US', 'en-GB', 'en'],
};

export function isSpeechRecognitionSupported() {
  return Boolean(window.SpeechRecognition || window.webkitSpeechRecognition);
}

export function isSpeechSynthesisSupported() {
  return Boolean(window.speechSynthesis && window.SpeechSynthesisUtterance);
}

let activeRecognition = null;

export function stopListening() {
  if (activeRecognition) {
    try {
      activeRecognition.stop();
    } catch {
      // Ignore stop errors
    }
    activeRecognition = null;
  }
}

export function startListening({ lang, onResult, onEnd, onError }) {
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (!SR) {
    onError?.('unsupported');
    return null;
  }

  stopListening();

  const rec = new SR();
  rec.lang = SPEECH_LANG_MAP[lang] || 'ar-MA';
  rec.interimResults = true;
  rec.continuous = false;
  rec.maxAlternatives = 1;

  rec.onresult = (event) => {
    let transcript = '';
    let isFinal = false;
    for (let i = 0; i < event.results.length; i++) {
      transcript += event.results[i][0].transcript;
      if (event.results[i].isFinal) isFinal = true;
    }
    onResult?.(transcript.trim(), isFinal);
  };

  rec.onerror = (event) => {
    if (event.error !== 'aborted') {
      onError?.(event.error || 'error');
    }
  };

  rec.onend = () => {
    if (activeRecognition === rec) activeRecognition = null;
    onEnd?.();
  };

  try {
    activeRecognition = rec;
    rec.start();
    return rec;
  } catch {
    activeRecognition = null;
    onError?.('start_failed');
    return null;
  }
}

function pickVoice(langCode) {
  const voices = window.speechSynthesis.getVoices() || [];
  if (!voices.length) return null;
  const prefs = TTS_PRIORITY[langCode] || ['en-US', 'en'];
  for (const tag of prefs) {
    const exact = voices.find((v) => v.lang.toLowerCase() === tag.toLowerCase());
    if (exact) return exact;
    const prefix = voices.find((v) => v.lang.toLowerCase().startsWith(tag.toLowerCase()));
    if (prefix) return prefix;
  }
  return null;
}

export function stopSpeaking() {
  if (isSpeechSynthesisSupported()) {
    window.speechSynthesis.cancel();
  }
}

export function speakText({ text, lang, rate = 1, onStart, onEnd, onError }) {
  if (!isSpeechSynthesisSupported()) {
    onError?.('unsupported');
    return;
  }
  const clean = String(text || '').trim();
  if (!clean) return;

  window.speechSynthesis.cancel();

  const utterance = new SpeechSynthesisUtterance(clean);
  const voice = pickVoice(lang);
  if (voice) {
    utterance.voice = voice;
    utterance.lang = voice.lang;
  } else {
    utterance.lang = (TTS_PRIORITY[lang] && TTS_PRIORITY[lang][0]) || 'en-US';
  }
  utterance.rate = rate;
  utterance.pitch = 1;

  utterance.onstart = () => onStart?.();
  utterance.onend = () => onEnd?.();
  utterance.onerror = () => {
    onEnd?.();
  };

  window.speechSynthesis.speak(utterance);
}
