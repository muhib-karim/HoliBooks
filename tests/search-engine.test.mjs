import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { existsSync } from 'node:fs';
import { spawn } from 'node:child_process';
import http from 'node:http';
import path from 'node:path';
import vm from 'node:vm';
import { createBrowser, readRepoFile, root } from './helpers/browser-env.mjs';
import '../js/search-engine.js';

const require = createRequire(import.meta.url);
const engineApi = globalThis.HoliBooksSearch;

const WASM_NODE_ENTRY = path.join(root, 'rust/holibooks-search/pkg-node/holibooks_search.js');
const DISABLE_WASM = process.env.HOLIBOOKS_DISABLE_WASM === '1';
const REQUIRE_WASM = process.env.HOLIBOOKS_REQUIRE_WASM === '1';

let wasmMod = null;
if (!DISABLE_WASM && existsSync(WASM_NODE_ENTRY)) {
  wasmMod = require(WASM_NODE_ENTRY);
}
if (REQUIRE_WASM && !wasmMod) {
  throw new Error(`HOLIBOOKS_REQUIRE_WASM=1 set, but WASM package not found at ${WASM_NODE_ENTRY}`);
}

const CORPUS = [
  {
    id: 'q1',
    religion: 'islam',
    reference: 'Quran 1:1',
    text: 'بِسْمِ ٱللَّهِ ٱلرَّحْمَٰنِ ٱلرَّحِيمِ In the name of Allah, the Merciful.'
  },
  {
    id: 't1',
    religion: 'judaism',
    reference: 'Genesis 1:1',
    text: 'בְּרֵאשִׁית בָּרָא אֱלֹהִים אֵת הַשָּׁמַיִם In the beginning God created the heaven.'
  },
  {
    id: 'g1',
    religion: 'hinduism',
    reference: 'Bhagavad Gita 1:1',
    text: 'धर्मक्षेत्रे कुरुक्षेत्रे On the sacred field of Kurukshetra, O Sanjaya.'
  },
  {
    id: 's1',
    religion: 'sikhism',
    reference: 'Guru Granth Sahib Ang 1',
    text: 'ਸਤਿ ਨਾਮੁ ਕਰਤਾ ਪੁਰਖੁ True is His Name, Creator Being.'
  },
  {
    id: 'd1',
    religion: 'buddhism',
    reference: 'Dhammapada 1',
    text: 'Pāli Dhammapada: Mind precedes all mental states, peace follows the pure mind.'
  },
  {
    id: 'b1',
    religion: 'christianity',
    reference: '1 Corinthians 13:4',
    text: 'Love is patient and kind. Love endures forever with mercy and peace.'
  }
];

function runWithBackend(mod, fn) {
  engineApi.registerWasmBackend(mod);
  try {
    return fn();
  } finally {
    engineApi.registerWasmBackend(null);
  }
}

test('multi-script Unicode diacritic folding across Arabic, Hebrew, Devanagari, Gurmukhi, Pali & Latin', () => {
  const cases = [
    ['بِسْمِ ٱللَّهِ ٱلرَّحْمَٰنِ ٱلرَّحِيمِ', 'بسم الله الرحمن الرحيم'],
    ['إِنَّا أَعْطَيْنَاكَ ٱلْكَوْثَرَ', 'انا اعطيناك الكوثر'],
    ['בְּרֵאשִׁית בָּרָא אֱלֹהִים', 'בראשית ברא אלהימ'],
    ['धर्मक्षेत्रे कुरुक्षेत्रे', 'धरमकषतर करकषतर'],
    ['ਸਤਿ ਨਾਮੁ ਕਰਤਾ ਪੁਰਖੁ', 'ਸਤ ਨਮ ਕਰਤ ਪਰਖ'],
    ['Pāli Dhammapada — Café naïve', 'pali dhammapada — cafe naive']
  ];

  const activeMod = DISABLE_WASM ? null : wasmMod;
  runWithBackend(activeMod, () => {
    for (const [input, expected] of cases) {
      assert.equal(engineApi.foldText(input), expected);
    }
  });

  if (wasmMod) {
    for (const [input] of cases) {
      assert.equal(wasmMod.fold_text(input), engineApi.foldTextJs(input), `WASM/JS foldText parity for ${input}`);
    }
  }
});

test('inverted index multi-script search, BM25 ranking & religion filtering (active backend + parity)', () => {
  const queries = [
    { q: 'الرحمن الرحيم', rel: 'all', expectedIds: ['q1'] },
    { q: 'בראשית אלהים', rel: 'all', expectedIds: ['t1'] },
    { q: 'धरमकषतर करकषतर', rel: 'all', expectedIds: ['g1'] },
    { q: 'ਸਤ ਨਮ ਪਰਖ', rel: 'all', expectedIds: ['s1'] },
    { q: 'pali peace', rel: 'all', expectedIds: ['d1'] },
    { q: 'peace', rel: 'all', expectedIds: ['b1', 'd1'] },
    { q: 'peace', rel: 'christianity', expectedIds: ['b1'] },
    { q: 'nonexistenttermxyz', rel: 'all', expectedIds: [] }
  ];

  const activeMod = DISABLE_WASM ? null : wasmMod;
  runWithBackend(activeMod, () => {
    const idx = new engineApi.ScriptureSearchEngine();
    assert.equal(idx.backend, activeMod ? 'rust-wasm' : 'pure-js');
    assert.equal(idx.addDocuments(CORPUS), CORPUS.length);
    assert.equal(idx.docCount, CORPUS.length);
    assert.ok(idx.termCount > 20);

    for (const { q, rel, expectedIds } of queries) {
      const hits = idx.search(q, { religion: rel, limit: 10 });
      assert.deepEqual(
        hits.map((h) => h.doc.id).sort(),
        expectedIds.slice().sort(),
        `query="${q}" rel="${rel}"`
      );
    }
    idx.dispose();
  });

  if (wasmMod) {
    const jsIdx = runWithBackend(null, () => {
      const idx = new engineApi.ScriptureSearchEngine({ useWasm: false });
      idx.addDocuments(CORPUS);
      return idx;
    });
    const wasmIdx = runWithBackend(wasmMod, () => {
      const idx = new engineApi.ScriptureSearchEngine({ useWasm: true });
      idx.addDocuments(CORPUS);
      return idx;
    });
    assert.equal(jsIdx.backend, 'pure-js');
    assert.equal(wasmIdx.backend, 'rust-wasm');
    assert.equal(wasmIdx.docCount, jsIdx.docCount);
    assert.equal(wasmIdx.termCount, jsIdx.termCount);

    for (const { q, rel } of queries) {
      const jsHits = jsIdx.search(q, { religion: rel, limit: 10 });
      const wasmHits = wasmIdx.search(q, { religion: rel, limit: 10 });
      assert.deepEqual(
        wasmHits.map((h) => [h.docId, h.scoreMilli]),
        jsHits.map((h) => [h.docId, h.scoreMilli]),
        `Exact BM25 docId+scoreMilli parity for query="${q}" rel="${rel}"`
      );
    }
    wasmIdx.dispose();
  }
});

test('snippet highlighter preserves Arabic/Hebrew/Pali diacritics, windows long text, and blocks XSS', () => {
  const cases = [
    ['بِسْمِ ٱللَّهِ ٱلرَّحْمَٰنِ ٱلرَّحِيمِ', 'الرحمن', 0],
    ['בְּרֵאשִׁית בָּרָא אֱלֹהִים', 'אלהים', 0],
    ['<img src=x onerror=alert(1)> Pāli peace <script>evil()</script>', 'pali peace', 0],
    ['A very long scripture verse talking about patience, mercy, compassion, and enduring peace across generations.', 'compassion', 45],
    ['Simple verse with "quotes" & <tags>', '   ', 0],
    ['Beloved mercy', 'love', 0]
  ];

  const activeMod = DISABLE_WASM ? null : wasmMod;
  runWithBackend(activeMod, () => {
    const ar = engineApi.highlightSnippet(cases[0][0], cases[0][1], 0);
    assert.ok(ar.includes('<span class="search-result-highlight">ٱلرَّحْمَٰنِ</span>'), `got: ${ar}`);

    const xss = engineApi.highlightSnippet(cases[2][0], cases[2][1], 0);
    assert.ok(!xss.includes('<img') && !xss.includes('<script>'));
    assert.ok(xss.includes('&lt;img src=x onerror=alert(1)&gt;'));
    assert.ok(xss.includes('<span class="search-result-highlight">Pāli</span>'));
    assert.ok(xss.includes('<span class="search-result-highlight">peace</span>'));

    const emptyQ = engineApi.highlightSnippet(cases[4][0], cases[4][1], 0);
    assert.ok(!emptyQ.includes('search-result-highlight'));
    assert.ok(emptyQ.includes('&quot;quotes&quot; &amp; &lt;tags&gt;'));
  });

  if (wasmMod) {
    for (const [text, q, maxLen] of cases) {
      assert.equal(
        wasmMod.highlight_snippet(text, q, maxLen),
        engineApi.highlightSnippetJs(text, q, maxLen),
        `Exact highlightSnippet parity for q="${q}" maxLen=${maxLen}`
      );
    }
  }
});

// ---------------------------------------------------------------------------
// Ponytail Audit Regression Tests (SW, server, XSS, open-redirect, utils)
// ---------------------------------------------------------------------------

test('sw.js blocks open-redirect / javascript: in notificationclick, survives malformed push JSON, skips 206, and serializes concurrent cache writes', async () => {
  const ORIGIN = 'https://holibooks.test';
  const opened = [];
  const shown = [];
  const stores = new Map();

  class AsyncFakeCache {
    constructor() { this.entries = new Map(); }
    async put(req, res) {
      // Introduce an async yield to expose concurrent trimCache/put races
      await new Promise((r) => setTimeout(r, 2));
      this.entries.set(typeof req === 'string' ? new URL(req, ORIGIN).href : req.url, res);
    }
    async keys() {
      await new Promise((r) => setTimeout(r, 2));
      return [...this.entries.keys()].map((u) => new Request(u));
    }
    async delete(req) {
      return this.entries.delete(typeof req === 'string' ? new URL(req, ORIGIN).href : req.url);
    }
    async match(req) {
      const url = typeof req === 'string' ? new URL(req, ORIGIN).href : req.url;
      return this.entries.get(url)?.clone();
    }
  }

  const caches = {
    open: async (name) => stores.get(name) || stores.set(name, new AsyncFakeCache()).get(name),
    keys: async () => [...stores.keys()],
    delete: async (name) => stores.delete(name),
    match: async (req) => {
      for (const c of stores.values()) {
        const hit = await c.match(req);
        if (hit) return hit;
      }
      return undefined;
    }
  };

  const handlers = {};
  const self = {
    addEventListener: (type, fn) => { handlers[type] = fn; },
    skipWaiting: async () => {},
    clients: {
      claim: async () => {},
      openWindow: async (url) => { opened.push(url); }
    },
    registration: {
      showNotification: async (title, opts) => { shown.push({ title, opts }); }
    },
    location: new URL(ORIGIN)
  };

  const net = async (request) => {
    const url = new URL(request.url);
    if (url.pathname.includes('partial')) {
      return new Response('chunk', { status: 206 });
    }
    return new Response(`body:${url.pathname}`, { status: 200 });
  };

  const context = { self, caches, clients: self.clients, fetch: net, URL, Request, Response, console: { log() {}, error() {}, warn() {} } };
  vm.createContext(context);
  vm.runInContext(readRepoFile('sw.js'), context, { filename: 'sw.js' });

  // 1. notificationclick open-redirect / javascript: guard
  for (const [input, expected] of [
    ['https://evil.example/phish', '/'],
    ['javascript:alert(1)', '/'],
    ['//evil.example/x', '/'],
    ['/religions/islam/quran.html?surah=2', '/religions/islam/quran.html?surah=2']
  ]) {
    let wait;
    handlers.notificationclick({
      notification: { close() {}, data: { url: input } },
      waitUntil: (p) => { wait = p; }
    });
    await wait;
    assert.equal(opened.at(-1), expected, `notificationclick(${input})`);
  }

  // 2. Malformed push JSON does not throw
  let pushWait;
  assert.doesNotThrow(() => {
    handlers.push({
      data: {
        json() { throw new SyntaxError('Unexpected token'); },
        text() { return 'Plaintext notification'; }
      },
      waitUntil: (p) => { pushWait = p; }
    });
  });
  await pushWait;
  assert.equal(shown.length, 1);
  assert.equal(shown[0].opts.body, 'Plaintext notification');

  // 3. 206 Partial Content is not cached by cacheFirst
  let partialRes;
  const req206 = new Request(`${ORIGIN}/audio/partial.mp3`);
  Object.defineProperty(req206, 'mode', { value: 'no-cors' });
  handlers.fetch({ request: req206, respondWith: (p) => { partialRes = p; }, waitUntil() {} });
  const r206 = await partialRes;
  assert.equal(r206.status, 206);
  const staticStore = stores.get(vm.runInContext('STATIC_CACHE', context));
  assert.equal(staticStore?.entries.size || 0, 0, '206 response must not be stored in STATIC_CACHE');

  // 4. Concurrent networkFirst bursts stay strictly within DYNAMIC_CACHE_LIMIT
  const cap = vm.runInContext('DYNAMIC_CACHE_LIMIT', context);
  const burst = Array.from({ length: cap * 2 }, (_, i) => {
    let p;
    const req = new Request(`https://api.alquran.cloud/v1/surah/${i + 1}`);
    Object.defineProperty(req, 'mode', { value: 'cors' });
    handlers.fetch({ request: req, respondWith: (res) => { p = res; }, waitUntil() {} });
    return p;
  });
  await Promise.all(burst);
  const dynamicStore = stores.get(vm.runInContext('DYNAMIC_CACHE', context));
  assert.ok(dynamicStore.entries.size <= cap, `expected <= ${cap} entries under concurrency, got ${dynamicStore.entries.size}`);
});

test('js/search.js blocks open redirects, handles empty highlightText, and escapes XSS in language-selector & api-monitor', () => {
  const env = createBrowser();
  env.load('js/utils.js');
  env.load('js/search-engine.js');
  env.load('js/search.js');
  env.load('js/language-selector.js');

  const search = env.window.globalSearch;
  env.window.location.href = 'https://holibooks.test/';
  search.navigateToResult({ url: 'javascript:alert(1)' }, 'test');
  assert.equal(env.window.location.href, 'https://holibooks.test/');
  search.navigateToResult({ url: '//evil.example/x' }, 'test');
  assert.equal(env.window.location.href, 'https://holibooks.test/');
  search.navigateToResult({ url: '/religions/islam/quran.html?surah=1' }, 'test');
  assert.equal(env.window.location.href, 'https://holibooks.test/religions/islam/quran.html?surah=1');

  assert.equal(search.highlightText('<b>Peace</b>', '   '), '&lt;b&gt;Peace&lt;/b&gt;');

  // LanguageSelector escapes HTML in language metadata
  const ls = env.window.languageSelector;
  ls.currentReligion = 'islam';
  ls.renderLanguages([{ code: '" onclick="x()', name: '<img src=x>', native: '<script>1</script>', translator: '<b>Bad</b>' }]);
  assert.ok(!ls.listContainer.innerHTML.includes('<script>'));
  assert.ok(!ls.listContainer.innerHTML.includes('<img'));
  assert.ok(ls.listContainer.innerHTML.includes('&lt;script&gt;1&lt;/script&gt;'));

  // APIMonitor escapes hostile API names in tooltip innerHTML
  env.load('js/api-monitor.js');
  const mon = env.window.apiMonitor;
  mon.apis.quran.name = '<img src=x onerror=alert(1)>';
  mon.statusIndicator = { getBoundingClientRect: () => ({ top: 100, right: 100 }) };
  mon.showTooltip();
  assert.ok(!mon.tooltip.innerHTML.includes('<img'));
  assert.ok(mon.tooltip.innerHTML.includes('&lt;img src=x onerror=alert(1)&gt;'));

  // utils.js guards
  assert.equal(env.window.HoliBooks.truncate(null, 10), '');
  assert.equal(env.window.HoliBooks.truncate('abcdef', 2), 'ab');
  env.window.location.href = 'https://holibooks.test/';
  env.window.HoliBooks.navigateTo('javascript:alert(1)');
  assert.equal(env.window.location.href, 'https://holibooks.test/');
});

test('serve.js rejects control-char paths with 400 and declares application/wasm MIME', async () => {
  const proc = spawn(process.execPath, [path.join(root, 'serve.js')], {
    env: { ...process.env, PORT: '0' },
    stdio: ['ignore', 'pipe', 'pipe']
  });
  try {
    const port = await new Promise((resolve, reject) => {
      let buf = '';
      proc.stdout.on('data', (d) => {
        buf += d.toString();
        const m = buf.match(/:(\d+)/);
        if (m) resolve(Number(m[1]));
      });
      proc.on('error', reject);
      proc.on('exit', (code) => reject(new Error(`serve.js exited early (${code})`)));
    });

    const res = await new Promise((resolve, reject) => {
      http.get({ host: '127.0.0.1', port, path: '/index.html%0d%0aX-Inject:1', headers: { Host: `127.0.0.1:${port}` } }, (r) => {
        r.resume();
        r.on('end', () => resolve(r.statusCode));
      }).on('error', reject);
    });
    assert.equal(res, 400);
    assert.match(readRepoFile('serve.js'), /'\.wasm'\s*:\s*'application\/wasm'/);
  } finally {
    proc.kill();
  }
});
