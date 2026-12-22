import path from 'node:path';
import express from 'express';
import helmet from 'helmet';
import cors from 'cors';
import {
  config,
  getActiveProvider,
  getPublicStatus,
  MAX_TEXT_LENGTH,
  SUPPORTED_LANGS,
  TARGET_LANGS,
  VALID_SCRIPTS,
  VALID_TONES,
} from './config.js';
import { PHRASEBOOK_CATEGORIES } from './data/phrasebook.js';
import { translateWithAI } from './services/aiTranslator.js';
import { detectLanguage, translateLocally } from './services/localEngine.js';

const app = express();

app.disable('x-powered-by');
app.set('trust proxy', 1);

// Security headers via Helmet
app.use(
  helmet({
    hsts: config.nodeEnv === 'production',
    contentSecurityPolicy: {
      directives: {
        defaultSrc: ["'self'"],
        scriptSrc: ["'self'"],
        styleSrc: ["'self'", "'unsafe-inline'", 'https://fonts.googleapis.com'],
        fontSrc: ["'self'", 'https://fonts.gstatic.com', 'data:'],
        imgSrc: ["'self'", 'data:', 'blob:'],
        connectSrc: ["'self'"],
        manifestSrc: ["'self'"],
        workerSrc: ["'self'"],
        objectSrc: ["'none'"],
        baseUri: ["'self'"],
        frameAncestors: ["'self'"],
        upgradeInsecureRequests: config.nodeEnv === 'production' ? [] : null,
      },
    },
    crossOriginEmbedderPolicy: false,
  })
);

// Strict CORS configuration (same-origin by default)
app.use(
  cors({
    origin(origin, callback) {
      if (!origin) return callback(null, true);
      if (config.allowedOrigins.length === 0) {
        return callback(null, true);
      }
      if (config.allowedOrigins.includes(origin)) {
        return callback(null, true);
      }
      return callback(new Error('Not allowed by CORS'));
    },
    methods: ['GET', 'POST'],
    allowedHeaders: ['Content-Type'],
    maxAge: 600,
  })
);

app.use(express.json({ limit: '16kb' }));

// Simple sliding-window in-memory rate limiter for /api/*
const rateBuckets = new Map();

function rateLimiter(req, res, next) {
  const now = Date.now();
  const key = req.ip || req.socket?.remoteAddress || 'unknown';
  const windowStart = now - config.rateLimitWindowMs;

  let timestamps = rateBuckets.get(key) || [];
  timestamps = timestamps.filter((ts) => ts > windowStart);

  if (timestamps.length >= config.rateLimitMaxRequests) {
    res.set('Retry-After', String(Math.ceil(config.rateLimitWindowMs / 1000)));
    return res.status(429).json({
      error: 'Too many requests. Please wait a moment and try again.',
      code: 'RATE_LIMITED',
    });
  }

  timestamps.push(now);
  rateBuckets.set(key, timestamps);

  // Periodic lightweight cleanup to prevent unbounded growth
  if (rateBuckets.size > 5000) {
    for (const [ip, list] of rateBuckets.entries()) {
      const fresh = list.filter((ts) => ts > windowStart);
      if (fresh.length === 0) rateBuckets.delete(ip);
      else rateBuckets.set(ip, fresh);
    }
  }
  return next();
}

app.use('/api', rateLimiter);

// Health check
app.get('/api/health', (_req, res) => {
  res.json({ ok: true, service: 'darijago', timestamp: new Date().toISOString() });
});

// Safe public status (NEVER includes API keys)
app.get('/api/status', (_req, res) => {
  res.json(getPublicStatus());
});

// Curated Moroccan Darija phrasebook
app.get('/api/phrasebook', (_req, res) => {
  res.json({ categories: PHRASEBOOK_CATEGORIES });
});

// Automatic language detection endpoint
app.post('/api/detect', (req, res) => {
  const text = typeof req.body?.text === 'string' ? req.body.text.trim() : '';
  if (!text) {
    return res.status(400).json({ error: 'Text is required.', code: 'EMPTY_TEXT' });
  }
  if (text.length > MAX_TEXT_LENGTH) {
    return res.status(400).json({
      error: `Text must be ${MAX_TEXT_LENGTH} characters or fewer.`,
      code: 'TEXT_TOO_LONG',
    });
  }

  const result = detectLanguage(text);
  return res.json(result);
});

// Main secure translation endpoint
app.post('/api/translate', async (req, res) => {
  try {
    const rawText = typeof req.body?.text === 'string' ? req.body.text : '';
    const text = rawText.trim();
    const sourceLang = String(req.body?.sourceLang || 'auto').toLowerCase();
    const targetLang = String(req.body?.targetLang || 'darija').toLowerCase();
    const tone = String(req.body?.tone || 'natural').toLowerCase();
    const scriptMode = String(req.body?.scriptMode || 'both').toLowerCase();

    if (!text) {
      return res.status(400).json({ error: 'Please enter text to translate.', code: 'EMPTY_TEXT' });
    }
    if (text.length > MAX_TEXT_LENGTH) {
      return res.status(400).json({
        error: `Text exceeds maximum length of ${MAX_TEXT_LENGTH} characters.`,
        code: 'TEXT_TOO_LONG',
      });
    }
    if (!SUPPORTED_LANGS.includes(sourceLang)) {
      return res.status(400).json({ error: 'Unsupported source language.', code: 'INVALID_SOURCE' });
    }
    if (!TARGET_LANGS.includes(targetLang)) {
      return res.status(400).json({ error: 'Unsupported target language.', code: 'INVALID_TARGET' });
    }
    if (!VALID_TONES.includes(tone)) {
      return res.status(400).json({ error: 'Invalid tone parameter.', code: 'INVALID_TONE' });
    }
    if (!VALID_SCRIPTS.includes(scriptMode)) {
      return res.status(400).json({ error: 'Invalid script mode.', code: 'INVALID_SCRIPT' });
    }

    const startTime = Date.now();
    const provider = getActiveProvider();
    let result = null;
    let fallbackReason = null;

    if (provider) {
      try {
        result = await translateWithAI({ text, sourceLang, targetLang, tone, scriptMode });
      } catch (err) {
        // Log error class/message without leaking secrets
        console.error('[DarijaGo AI Error]', provider.id, err?.message || 'Unknown error');
        fallbackReason = 'ai_unavailable';
      }
    }

    if (!result) {
      result = translateLocally({ text, sourceLang, targetLang, tone, scriptMode });
      if (fallbackReason) {
        result.note =
          'AI service was temporarily unreachable; used the built-in Darija engine instead. ' +
          (result.note || '');
        result.fallbackUsed = true;
      }
    }

    return res.json({
      ...result,
      sourceLang,
      targetLang,
      tone,
      scriptMode,
      latencyMs: Date.now() - startTime,
    });
  } catch (err) {
    console.error('[DarijaGo Server Error]', err?.message || 'Unexpected error');
    return res.status(500).json({
      error: 'Translation failed due to an internal server error.',
      code: 'INTERNAL_ERROR',
    });
  }
});

// Serve static frontend files strictly from /public
app.use(
  express.static(config.publicDir, {
    etag: true,
    maxAge: config.nodeEnv === 'production' ? '1h' : 0,
    index: 'index.html',
  })
);

// SPA fallback for non-API routes
app.use((req, res) => {
  if (req.path.startsWith('/api/')) {
    return res.status(404).json({ error: 'API endpoint not found.', code: 'NOT_FOUND' });
  }
  return res.sendFile(path.join(config.publicDir, 'index.html'));
});

// Error handler (never exposes stack traces or internal env)
app.use((err, _req, res, _next) => {
  if (err?.type === 'entity.parse.failed') {
    return res.status(400).json({ error: 'Malformed JSON body.', code: 'INVALID_JSON' });
  }
  if (err?.message === 'Not allowed by CORS') {
    return res.status(403).json({ error: 'Origin not allowed.', code: 'CORS_DENIED' });
  }
  console.error('[Unhandled Error]', err?.message || err);
  return res.status(500).json({ error: 'Unexpected server error.', code: 'SERVER_ERROR' });
});

export function startServer(port = config.port) {
  return app.listen(port, '0.0.0.0', () => {
    const status = getPublicStatus();
    console.log(
      `DarijaGo server running at http://localhost:${port} | engine=${status.engine} (${status.providerLabel})`
    );
  });
}

// Only start automatically when executed directly
if (process.argv[1] && path.resolve(process.argv[1]) === path.resolve(import.meta.filename)) {
  startServer();
}

export default app;
