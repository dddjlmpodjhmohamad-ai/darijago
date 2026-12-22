import test from 'node:test';
import assert from 'node:assert/strict';
import { detectLanguage, translateLocally } from '../services/localEngine.js';
import { getPublicStatus } from '../config.js';
import app from '../index.js';

test('detectLanguage distinguishes Darija (Arabizi), Darija (Arabic), MSA, French, and English', () => {
  assert.equal(detectLanguage('Salam 3likoum, labas 3lik?').lang, 'darija');
  assert.equal(detectLanguage('واش عندك أتاي بالنعناع دابا؟').lang, 'darija');
  assert.equal(detectLanguage('Bonjour, comment allez-vous aujourd’hui ?').lang, 'french');
  assert.equal(detectLanguage('Hello, how are you doing today?').lang, 'english');
  assert.equal(detectLanguage('مرحباً، أين توجد محطة القطار؟').lang, 'arabic');
});

test('translateLocally translates core phrases across all four languages', () => {
  const enToDarija = translateLocally({
    text: 'Thank you very much',
    sourceLang: 'auto',
    targetLang: 'darija',
    tone: 'polite',
    scriptMode: 'both',
  });
  assert.equal(enToDarija.detectedLang, 'english');
  assert.ok(enToDarija.arabicScript.includes('شكرا'));
  assert.ok(enToDarija.latinScript.toLowerCase().includes('chokran'));

  const darijaToFr = translateLocally({
    text: 'Bchhal hada?',
    sourceLang: 'auto',
    targetLang: 'french',
  });
  assert.equal(darijaToFr.detectedLang, 'darija');
  assert.equal(darijaToFr.translation, 'Combien coûte ceci ?');

  const frToDarijaLatin = translateLocally({
    text: 'Je ne comprends pas',
    sourceLang: 'french',
    targetLang: 'darija',
    scriptMode: 'latin',
  });
  assert.equal(frToDarijaLatin.translation.toLowerCase(), 'ma fhemtch');
});

test('getPublicStatus never exposes API key material', () => {
  const status = getPublicStatus();
  assert.equal('apiKey' in status, false);
  assert.equal(typeof status.aiConfigured, 'boolean');
  assert.ok(['ai', 'local'].includes(status.engine));
});

test('HTTP API endpoints validate input and return expected structures', async () => {
  const server = app.listen(0);
  await new Promise((resolve) => server.once('listening', resolve));
  const { port } = server.address();
  const base = `http://127.0.0.1:${port}`;

  try {
    const statusRes = await fetch(`${base}/api/status`);
    assert.equal(statusRes.status, 200);
    const status = await statusRes.json();
    assert.equal('apiKey' in status, false);

    const badRes = await fetch(`${base}/api/translate`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ text: '   ', targetLang: 'darija' }),
    });
    assert.equal(badRes.status, 400);

    const okRes = await fetch(`${base}/api/translate`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        text: 'How are you?',
        sourceLang: 'auto',
        targetLang: 'darija',
        tone: 'casual',
        scriptMode: 'both',
      }),
    });
    assert.equal(okRes.status, 200);
    const payload = await okRes.json();
    assert.equal(payload.detectedLang, 'english');
    assert.ok(payload.arabicScript);
    assert.ok(payload.latinScript);

    const pbRes = await fetch(`${base}/api/phrasebook`);
    assert.equal(pbRes.status, 200);
    const pb = await pbRes.json();
    assert.ok(Array.isArray(pb.categories) && pb.categories.length >= 6);
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
});
