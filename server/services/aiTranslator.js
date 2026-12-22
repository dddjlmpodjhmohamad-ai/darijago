import { config, getActiveProvider } from '../config.js';

const LANG_NAMES = {
  auto: 'auto-detected language',
  darija: 'Moroccan Darija (Moroccan Arabic)',
  arabic: 'Modern Standard Arabic (الفصحى)',
  french: 'French',
  english: 'English',
};

const TONE_INSTRUCTIONS = {
  natural: 'Use natural, everyday contemporary speech suitable for most situations.',
  casual: 'Use friendly, relaxed, conversational street speech suitable among friends and peers.',
  polite: 'Use respectful, warm, polite phrasing suitable for elders, colleagues, or formal situations.',
};

function buildSystemPrompt(sourceLang, targetLang, tone, scriptMode) {
  return [
    'You are DarijaGo, an expert native Moroccan linguist and translator specializing in Moroccan Darija, Modern Standard Arabic (MSA), French, and English.',
    `Source language hint: ${LANG_NAMES[sourceLang] || 'auto-detected language'}.`,
    `Target language: ${LANG_NAMES[targetLang]}.`,
    `Register/tone: ${tone} — ${TONE_INSTRUCTIONS[tone] || TONE_INSTRUCTIONS.natural}`,
    'CRITICAL RULES for Moroccan Darija:',
    '- Always use authentic contemporary Moroccan Darija (widely understood Casablanca/Rabat/national standard). NEVER mix in Egyptian, Levantine, or Gulf dialect words.',
    '- Respect natural Moroccan grammar (e.g., ka-/ta- present prefix, ghadi future, ma...ch negation, dyal possessive, bzzaf, wach, chhal, kifach, daba, wakha, safi).',
    '- When translating TO Darija, ALWAYS provide BOTH Arabic script (natural Moroccan spelling) in "arabicScript" AND modern Moroccan Arabizi/Latin script (using 3=ع, 7=ح, 9=ق, kh=خ, ch=ش, gh=غ where helpful, natural spelling) in "latinScript".',
    `- User preferred Darija display script: "${scriptMode}". Put the primary translation in "translation" (for Darija with scriptMode "arabic" use Arabic script; for "latin" use Latin/Arabizi; for "both" use Arabic script and fill both arabicScript and latinScript).`,
    '- If the target is NOT Darija, set arabicScript and latinScript to null (or empty string).',
    '- Provide a concise phonetic pronunciation guide in Latin syllables inside "pronunciation".',
    '- Provide up to 2 short natural alternatives in "alternatives".',
    '- If there is a helpful cultural nuance or literal meaning worth knowing (1 short sentence), put it in "note" in English (or the target language only when helpful). Otherwise null.',
    '- Detect the exact source language code as one of: "darija", "arabic", "french", "english". Set "detectedScript" to "arabic", "latin", or "mixed".',
    '- Respond ONLY with a valid JSON object matching this exact schema (no markdown fences, no commentary):',
    '{"detectedLang":"darija|arabic|french|english","detectedScript":"arabic|latin|mixed","confidence":0.95,"translation":"...","arabicScript":"...|null","latinScript":"...|null","pronunciation":"...|null","literalMeaning":"...|null","alternatives":["..."],"note":"...|null"}',
  ].join('\n');
}

function parseJsonResponse(rawText) {
  if (!rawText || typeof rawText !== 'string') {
    throw new Error('Empty response from AI provider');
  }
  const trimmed = rawText.trim();
  const unfenced = trimmed
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/\s*```$/i, '')
    .trim();

  try {
    return JSON.parse(unfenced);
  } catch {
    const start = unfenced.indexOf('{');
    const end = unfenced.lastIndexOf('}');
    if (start !== -1 && end !== -1 && end > start) {
      return JSON.parse(unfenced.slice(start, end + 1));
    }
    throw new Error('Invalid JSON returned by AI provider');
  }
}

async function fetchWithTimeout(url, options) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), config.aiTimeoutMs);
  try {
    return await fetch(url, { ...options, signal: controller.signal });
  } finally {
    clearTimeout(timer);
  }
}

async function callGemini(provider, systemPrompt, userText) {
  const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
    provider.model
  )}:generateContent`;

  const res = await fetchWithTimeout(endpoint, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-goog-api-key': provider.apiKey,
    },
    body: JSON.stringify({
      system_instruction: { parts: [{ text: systemPrompt }] },
      contents: [{ role: 'user', parts: [{ text: userText }] }],
      generationConfig: {
        temperature: 0.25,
        responseMimeType: 'application/json',
      },
    }),
  });

  if (!res.ok) {
    throw new Error(`Gemini API HTTP ${res.status}`);
  }
  const data = await res.json();
  const text = data?.candidates?.[0]?.content?.parts?.[0]?.text;
  return parseJsonResponse(text);
}

async function callOpenAICompatible(provider, baseUrl, systemPrompt, userText) {
  const res = await fetchWithTimeout(baseUrl, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${provider.apiKey}`,
    },
    body: JSON.stringify({
      model: provider.model,
      temperature: 0.25,
      response_format: { type: 'json_object' },
      messages: [
        { role: 'system', content: systemPrompt },
        { role: 'user', content: userText },
      ],
    }),
  });

  if (!res.ok) {
    throw new Error(`${provider.label} HTTP ${res.status}`);
  }
  const data = await res.json();
  const text = data?.choices?.[0]?.message?.content;
  return parseJsonResponse(text);
}

async function callAnthropic(provider, systemPrompt, userText) {
  const res = await fetchWithTimeout('https://api.anthropic.com/v1/messages', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-api-key': provider.apiKey,
      'anthropic-version': '2023-06-01',
    },
    body: JSON.stringify({
      model: provider.model,
      max_tokens: 1024,
      temperature: 0.25,
      system: systemPrompt,
      messages: [{ role: 'user', content: userText }],
    }),
  });

  if (!res.ok) {
    throw new Error(`Anthropic API HTTP ${res.status}`);
  }
  const data = await res.json();
  const text = data?.content?.find((c) => c.type === 'text')?.text;
  return parseJsonResponse(text);
}

/**
 * Translates text using the configured server-side AI provider.
 * Returns normalized translation payload or null if no AI key is configured.
 */
export async function translateWithAI({ text, sourceLang, targetLang, tone, scriptMode }) {
  const provider = getActiveProvider();
  if (!provider) return null;

  const systemPrompt = buildSystemPrompt(sourceLang, targetLang, tone, scriptMode);

  let parsed;
  if (provider.id === 'gemini') {
    parsed = await callGemini(provider, systemPrompt, text);
  } else if (provider.id === 'openai') {
    parsed = await callOpenAICompatible(
      provider,
      'https://api.openai.com/v1/chat/completions',
      systemPrompt,
      text
    );
  } else if (provider.id === 'groq') {
    parsed = await callOpenAICompatible(
      provider,
      'https://api.groq.com/openai/v1/chat/completions',
      systemPrompt,
      text
    );
  } else if (provider.id === 'anthropic') {
    parsed = await callAnthropic(provider, systemPrompt, text);
  } else {
    return null;
  }

  const normalizedDetected =
    sourceLang !== 'auto'
      ? sourceLang
      : ['darija', 'arabic', 'french', 'english'].includes(parsed.detectedLang)
      ? parsed.detectedLang
      : 'english';

  return {
    translation: String(parsed.translation || '').trim(),
    arabicScript:
      targetLang === 'darija' && parsed.arabicScript && parsed.arabicScript !== 'null'
        ? String(parsed.arabicScript).trim()
        : null,
    latinScript:
      targetLang === 'darija' && parsed.latinScript && parsed.latinScript !== 'null'
        ? String(parsed.latinScript).trim()
        : null,
    pronunciation:
      parsed.pronunciation && parsed.pronunciation !== 'null'
        ? String(parsed.pronunciation).trim()
        : null,
    literalMeaning:
      parsed.literalMeaning && parsed.literalMeaning !== 'null'
        ? String(parsed.literalMeaning).trim()
        : null,
    alternatives: Array.isArray(parsed.alternatives)
      ? parsed.alternatives.map((a) => String(a).trim()).filter(Boolean).slice(0, 3)
      : [],
    note: parsed.note && parsed.note !== 'null' ? String(parsed.note).trim() : null,
    detectedLang: normalizedDetected,
    detectedScript: ['arabic', 'latin', 'mixed'].includes(parsed.detectedScript)
      ? parsed.detectedScript
      : 'latin',
    confidence: typeof parsed.confidence === 'number' ? Math.max(0, Math.min(1, parsed.confidence)) : 0.94,
    matchType: 'ai',
    engine: 'ai',
    providerLabel: provider.label,
    model: provider.model,
  };
}
