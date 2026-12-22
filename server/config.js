import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, '..');

/**
 * Lightweight, dependency-free .env loader.
 * Does not override existing process.env variables.
 */
function loadEnvFile(filePath) {
  if (!fs.existsSync(filePath)) return;
  const content = fs.readFileSync(filePath, 'utf8');
  for (const rawLine of content.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || line.startsWith('#')) continue;
    const eqIdx = line.indexOf('=');
    if (eqIdx === -1) continue;
    const key = line.slice(0, eqIdx).trim();
    let value = line.slice(eqIdx + 1).trim();
    if (
      (value.startsWith('"') && value.endsWith('"')) ||
      (value.startsWith("'") && value.endsWith("'"))
    ) {
      value = value.slice(1, -1);
    }
    if (key && process.env[key] === undefined) {
      process.env[key] = value;
    }
  }
}

loadEnvFile(path.join(ROOT_DIR, '.env'));

function cleanSecret(val) {
  if (typeof val !== 'string') return '';
  const trimmed = val.trim();
  if (!trimmed || trimmed.startsWith('your_') || trimmed === 'undefined') return '';
  return trimmed;
}

export const SUPPORTED_LANGS = ['auto', 'darija', 'arabic', 'french', 'english'];
export const TARGET_LANGS = ['darija', 'arabic', 'french', 'english'];
export const VALID_TONES = ['natural', 'casual', 'polite'];
export const VALID_SCRIPTS = ['both', 'arabic', 'latin'];
export const MAX_TEXT_LENGTH = 2000;

export const config = {
  port: Number(process.env.PORT) || 3000,
  nodeEnv: process.env.NODE_ENV || 'development',
  rootDir: ROOT_DIR,
  publicDir: path.join(ROOT_DIR, 'public'),
  allowedOrigins: (process.env.ALLOWED_ORIGINS || '')
    .split(',')
    .map((o) => o.trim())
    .filter(Boolean),
  rateLimitWindowMs: Number(process.env.RATE_LIMIT_WINDOW_MS) || 60_000,
  rateLimitMaxRequests: Number(process.env.RATE_LIMIT_MAX_REQUESTS) || 60,
  aiTimeoutMs: Number(process.env.AI_TIMEOUT_MS) || 20_000,
};

/**
 * Resolves the active AI provider strictly on the server.
 * Never returns API keys to callers outside server/services/aiTranslator.js.
 */
export function getActiveProvider() {
  const geminiKey = cleanSecret(process.env.GEMINI_API_KEY);
  if (geminiKey) {
    return {
      id: 'gemini',
      label: 'Gemini AI',
      model: process.env.GEMINI_MODEL || 'gemini-2.5-flash',
      apiKey: geminiKey,
    };
  }

  const openaiKey = cleanSecret(process.env.OPENAI_API_KEY);
  if (openaiKey) {
    return {
      id: 'openai',
      label: 'OpenAI',
      model: process.env.OPENAI_MODEL || 'gpt-4o-mini',
      apiKey: openaiKey,
    };
  }

  const groqKey = cleanSecret(process.env.GROQ_API_KEY);
  if (groqKey) {
    return {
      id: 'groq',
      label: 'Groq AI',
      model: process.env.GROQ_MODEL || 'llama-3.3-70b-versatile',
      apiKey: groqKey,
    };
  }

  const anthropicKey = cleanSecret(process.env.ANTHROPIC_API_KEY);
  if (anthropicKey) {
    return {
      id: 'anthropic',
      label: 'Claude AI',
      model: process.env.ANTHROPIC_MODEL || 'claude-3-5-haiku-latest',
      apiKey: anthropicKey,
    };
  }

  return null;
}

/**
 * Safe public status metadata — zero secrets exposed.
 */
export function getPublicStatus() {
  const provider = getActiveProvider();
  return {
    aiConfigured: Boolean(provider),
    engine: provider ? 'ai' : 'local',
    providerLabel: provider ? provider.label : 'Local Darija Engine',
    model: provider ? provider.model : 'built-in-v1',
    supportedLanguages: SUPPORTED_LANGS,
    maxTextLength: MAX_TEXT_LENGTH,
  };
}
