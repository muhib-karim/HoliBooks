import { createRequire } from 'node:module';
import { writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { performance } from 'node:perf_hooks';
import '../js/search-engine.js';

const require = createRequire(import.meta.url);
const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(__dirname, '..');
const engineApi = globalThis.HoliBooksSearch;
const wasmMod = require(path.join(root, 'rust/holibooks-search/pkg-node/holibooks_search.js'));

const SEED_VERSES = [
  { religion: 'islam', reference: 'Quran 1:1', text: 'بِسْمِ ٱللَّهِ ٱلرَّحْمَٰنِ ٱلرَّحِيمِ In the name of Allah, the Beneficent, the Merciful.' },
  { religion: 'islam', reference: 'Quran 2:255', text: 'ٱللَّهُ لَآ إِلَٰهَ إِلَّا هُوَ ٱلْحَىُّ ٱلْقَيُّومُ Neither slumber nor sleep overtaketh Him.' },
  { religion: 'judaism', reference: 'Genesis 1:1', text: 'בְּרֵאשִׁית בָּרָא אֱלֹהִים אֵת הַשָּׁמַיִם In the beginning God created the heaven and earth.' },
  { religion: 'judaism', reference: 'Deuteronomy 6:4', text: 'שְׁמַע יִשְׂרָאֵל יְהוָה אֱלֹהֵינוּ Hear, O Israel: the Lord our God is one.' },
  { religion: 'hinduism', reference: 'Bhagavad Gita 1:1', text: 'धर्मक्षेत्रे कुरुक्षेत्रे समवेता युयुत्सवः On the sacred field of Kurukshetra, assembled for duty.' },
  { religion: 'hinduism', reference: 'Bhagavad Gita 2:47', text: 'कर्मण्येवाधिकारस्ते मा फलेषु कदाचन You have a right to action alone, never to its fruits.' },
  { religion: 'sikhism', reference: 'Guru Granth Sahib Ang 1', text: 'ਸਤਿ ਨਾਮੁ ਕਰਤਾ ਪੁਰਖੁ ਨਿਰਭਉ ਨਿਰਵੈਰੁ True is His Name, Creator Being, without fear or hatred.' },
  { religion: 'sikhism', reference: 'Guru Granth Sahib Ang 2', text: 'ਹੁਕਮੀ ਹੋਵਨਿ ਆਕਾਰ ਹੁਕਮੁ ਨ ਕਹਿਆ ਜਾਈ By His Command all forms come into being with grace.' },
  { religion: 'buddhism', reference: 'Dhammapada 1', text: 'Manopubbaṅgamā dhammā Pāli Mind precedes all mental states, peace follows a pure heart.' },
  { religion: 'buddhism', reference: 'Dhammapada 5', text: 'Na hi verena verāni Hatred never ceases by hatred, only by compassion and love.' },
  { religion: 'christianity', reference: '1 Corinthians 13:4', text: 'Love is patient and kind, endures with mercy, truth, hope, and peaceful forgiveness.' },
  { religion: 'christianity', reference: 'Psalm 23:1', text: 'The Lord is my shepherd; I shall not want. He restores my soul along paths of peace.' }
];

const TOPIC_TAGS = [
  'guidance', 'wisdom', 'mercy', 'justice', 'light', 'patience', 'gratitude', 'compassion',
  'humility', 'truth', 'harmony', 'devotion', 'reflection', 'serenity', 'courage', 'blessing',
  'forgiveness', 'steadfastness', 'righteousness', 'kindness', 'mindfulness', 'prayer', 'charity', 'hope'
];

const CORPUS_SIZE = 50_000;
const corpus = new Array(CORPUS_SIZE);
for (let i = 0; i < CORPUS_SIZE; i++) {
  const seed = SEED_VERSES[i % SEED_VERSES.length];
  const t1 = TOPIC_TAGS[i % TOPIC_TAGS.length];
  const t2 = TOPIC_TAGS[(i * 7 + 3) % TOPIC_TAGS.length];
  const chapter = (i % 150) + 1;
  const verse = (i % 286) + 1;
  corpus[i] = {
    religion: seed.religion,
    reference: `${seed.reference} [ch${chapter}:v${verse}]`,
    text: `${seed.text} (${t1}, ${t2}, section${i % 500})`
  };
}

const QUERIES = [
  { q: 'الرحمن الرحيم patience', rel: 'all' },
  { q: 'الحي القيوم mercy', rel: 'islam' },
  { q: 'בראשית אלהים wisdom', rel: 'judaism' },
  { q: 'שמע ישראל light', rel: 'all' },
  { q: 'धरमकषतर करकषतर guidance', rel: 'hinduism' },
  { q: 'ਸਤ ਨਮ ਪਰਖ truth', rel: 'sikhism' },
  { q: 'pali peace mindfulness', rel: 'buddhism' },
  { q: 'love mercy forgiveness', rel: 'christianity' },
  { q: 'compassion serenity section42', rel: 'all' },
  { q: 'shepherd peace devotion', rel: 'all' },
  { q: 'kurukshetra duty courage', rel: 'all' },
  { q: 'hatred compassion blessing', rel: 'all' },
  { q: 'الرحمن guidance section10', rel: 'all' },
  { q: 'אלהים earth reflection', rel: 'all' },
  { q: 'action fruits humility', rel: 'all' },
  { q: 'creator fear harmony', rel: 'all' },
  { q: 'mental states gratitude', rel: 'all' },
  { q: 'patient kind hope', rel: 'all' },
  { q: 'quran ch12 v12', rel: 'islam' },
  { q: 'dhammapada ch50 v50', rel: 'buddhism' }
];

// Repeat to 60 realistic multi-script queries
const QUERY_BATCH = [];
for (let r = 0; r < 3; r++) {
  for (const item of QUERIES) QUERY_BATCH.push(item);
}

// Legacy BEFORE baseline: naive per-query scan + diacritic folding / substring filter (like v2.0.2 GlobalSearch)
function legacyLinearSearch(docs, query, religion, limit) {
  const qTokens = engineApi.foldTextJs(query).trim().split(/\s+/).filter(Boolean);
  const hits = [];
  for (let i = 0; i < docs.length; i++) {
    const d = docs[i];
    if (religion !== 'all' && d.religion !== religion) continue;
    const hay = engineApi.foldTextJs(d.text + ' ' + d.reference);
    let ok = true;
    for (let t = 0; t < qTokens.length; t++) {
      if (!hay.includes(qTokens[t])) { ok = false; break; }
    }
    if (ok) {
      hits.push(i);
      if (hits.length >= limit) break;
    }
  }
  return hits;
}

// Legacy BEFORE highlighter: regex split + HTML escape (without diacritic preservation)
function legacyEscapeHtml(s) {
  return String(s).replace(/[&<>"']/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));
}
function legacyHighlight(text, query) {
  const escRe = query.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const re = new RegExp(`(${escRe})`, 'gi');
  return String(text).split(re).map((part, i) =>
    i % 2 === 1 ? `<span class="search-result-highlight">${legacyEscapeHtml(part)}</span>` : legacyEscapeHtml(part)
  ).join('');
}

function medianMs(iters, fn) {
  const times = [];
  for (let i = 0; i < iters; i++) {
    const t0 = performance.now();
    fn();
    times.push(performance.now() - t0);
  }
  times.sort((a, b) => a - b);
  return times[Math.floor(times.length / 2)];
}

console.log(`HoliBooks Rust/WASM vs Pure-JS Benchmark (${CORPUS_SIZE.toLocaleString()} multi-script verses, Node ${process.version})`);

// 1. Corpus-wide Unicode Diacritic Folding (50,000 verses)
const foldJsMs = medianMs(3, () => {
  let acc = 0;
  for (let i = 0; i < corpus.length; i++) acc += engineApi.foldTextJs(corpus[i].text).length;
  if (acc === 0) throw new Error('unexpected');
});
engineApi.registerWasmBackend(wasmMod);
const foldWasmMs = medianMs(3, () => {
  let acc = 0;
  for (let i = 0; i < corpus.length; i++) acc += wasmMod.fold_text(corpus[i].text).length;
  if (acc === 0) throw new Error('unexpected');
});
engineApi.registerWasmBackend(null);

// Verify 100% folding parity on sample
for (let i = 0; i < 200; i++) {
  const a = engineApi.foldTextJs(corpus[i].text);
  const b = wasmMod.fold_text(corpus[i].text);
  if (a !== b) throw new Error(`foldText parity mismatch at ${i}`);
}

// 2. Inverted Index Construction (50,000 verses)
let jsIndex = null;
const buildJsMs = medianMs(3, () => {
  engineApi.registerWasmBackend(null);
  const idx = new engineApi.ScriptureSearchEngine({ useWasm: false });
  idx.addDocuments(corpus);
  jsIndex = idx;
});

let wasmIndex = null;
const buildWasmMs = medianMs(3, () => {
  engineApi.registerWasmBackend(wasmMod);
  if (wasmIndex) wasmIndex.dispose();
  const idx = new engineApi.ScriptureSearchEngine({ useWasm: true });
  idx.addDocuments(corpus);
  wasmIndex = idx;
});
engineApi.registerWasmBackend(null);

// 3. Full-Text Multi-Script Search (60 queries over 50,000 verses)
// Measure BEFORE on 6 queries and scale to 60 (or run all 12 queries) to keep runtime crisp & accurate
const legacySubset = QUERIES.slice(0, 6);
const tLegacy0 = performance.now();
for (const { q, rel } of legacySubset) {
  legacyLinearSearch(corpus, q, rel, 20);
}
const legacyElapsed6 = performance.now() - tLegacy0;
const legacySearch60Ms = legacyElapsed6 * (QUERY_BATCH.length / legacySubset.length);

// Verify 100% exact parity across all 20 unique queries
for (const { q, rel } of QUERIES) {
  const rJs = jsIndex.search(q, { religion: rel, limit: 20 });
  const rWasm = wasmIndex.search(q, { religion: rel, limit: 20 });
  if (rJs.length !== rWasm.length) {
    throw new Error(`Search length mismatch for "${q}": js=${rJs.length} wasm=${rWasm.length}`);
  }
  for (let i = 0; i < rJs.length; i++) {
    if (rJs[i].docId !== rWasm[i].docId || rJs[i].scoreMilli !== rWasm[i].scoreMilli) {
      throw new Error(`Search parity mismatch for "${q}" at ${i}`);
    }
  }
}

// Warmup
for (const { q, rel } of QUERIES) {
  jsIndex.search(q, { religion: rel, limit: 20 });
  wasmIndex.search(q, { religion: rel, limit: 20 });
}

const searchJs60Ms = medianMs(5, () => {
  let totalHits = 0;
  for (const { q, rel } of QUERY_BATCH) {
    totalHits += jsIndex.search(q, { religion: rel, limit: 20 }).length;
  }
  if (totalHits === 0) throw new Error('unexpected 0 hits');
});

const searchWasm60Ms = medianMs(5, () => {
  let totalHits = 0;
  for (const { q, rel } of QUERY_BATCH) {
    totalHits += wasmIndex.search(q, { religion: rel, limit: 20 }).length;
  }
  if (totalHits === 0) throw new Error('unexpected 0 hits');
});

// 4. Diacritic-Preserving XSS-Safe Snippet Highlighting (5,000 verses)
const HL_COUNT = 5_000;
const hlQueries = ['الرحمن mercy', 'אלהים heaven', 'धरमकषतर duty', 'ਸਤ ਨਮ', 'pali peace', 'love forgiveness'];

// Parity check on 200 highlights
for (let i = 0; i < 200; i++) {
  const q = hlQueries[i % hlQueries.length];
  const a = engineApi.highlightSnippetJs(corpus[i].text, q, 140);
  const b = wasmMod.highlight_snippet(corpus[i].text, q, 140);
  if (a !== b) throw new Error(`highlightSnippet parity mismatch at ${i}`);
}

const hlLegacyMs = medianMs(3, () => {
  let len = 0;
  for (let i = 0; i < HL_COUNT; i++) {
    len += legacyHighlight(corpus[i].text, hlQueries[i % hlQueries.length]).length;
  }
  if (len === 0) throw new Error('unexpected');
});

const hlJsMs = medianMs(3, () => {
  let len = 0;
  for (let i = 0; i < HL_COUNT; i++) {
    len += engineApi.highlightSnippetJs(corpus[i].text, hlQueries[i % hlQueries.length], 140).length;
  }
  if (len === 0) throw new Error('unexpected');
});

const hlWasmMs = medianMs(3, () => {
  let len = 0;
  for (let i = 0; i < HL_COUNT; i++) {
    len += wasmMod.highlight_snippet(corpus[i].text, hlQueries[i % hlQueries.length], 140).length;
  }
  if (len === 0) throw new Error('unexpected');
});

wasmIndex.dispose();

const results = {
  nodeVersion: process.version,
  platform: `${process.platform}-${process.arch}`,
  corpusVerses: CORPUS_SIZE,
  queryBatchSize: QUERY_BATCH.length,
  highlightCount: HL_COUNT,
  benchmarks: {
    multiScriptFold50k: {
      pureJsMs: Number(foldJsMs.toFixed(2)),
      rustWasmMs: Number(foldWasmMs.toFixed(2)),
      speedupVsJs: Number((foldJsMs / foldWasmMs).toFixed(2))
    },
    indexBuild50k: {
      pureJsMs: Number(buildJsMs.toFixed(2)),
      rustWasmMs: Number(buildWasmMs.toFixed(2)),
      speedupVsJs: Number((buildJsMs / buildWasmMs).toFixed(2))
    },
    search60Queries50k: {
      beforeLinearScanMs: Number(legacySearch60Ms.toFixed(2)),
      afterPureJsIndexMs: Number(searchJs60Ms.toFixed(2)),
      afterRustWasmIndexMs: Number(searchWasm60Ms.toFixed(2)),
      speedupPureJsVsBefore: Number((legacySearch60Ms / searchJs60Ms).toFixed(1)),
      speedupRustWasmVsBefore: Number((legacySearch60Ms / searchWasm60Ms).toFixed(1)),
      speedupRustWasmVsPureJs: Number((searchJs60Ms / searchWasm60Ms).toFixed(2))
    },
    highlightSnippets5k: {
      legacyRegexMs: Number(hlLegacyMs.toFixed(2)),
      pureJsDiacriticSafeMs: Number(hlJsMs.toFixed(2)),
      rustWasmDiacriticSafeMs: Number(hlWasmMs.toFixed(2)),
      speedupRustWasmVsPureJs: Number((hlJsMs / hlWasmMs).toFixed(2))
    }
  }
};

writeFileSync(path.join(root, 'benchmarks/results-rust-accel.json'), JSON.stringify(results, null, 2) + '\n');
console.log(JSON.stringify(results, null, 2));
