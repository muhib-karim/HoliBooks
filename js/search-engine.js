/**
 * HoliBooks - Multi-Script Full-Text Search Engine
 * Inverted index with BM25 ranking, Unicode diacritic folding (Arabic harakat,
 * Hebrew niqqud, Devanagari/Gurmukhi matras, Pali/Latin accents), and XSS-safe
 * snippet highlighting.
 *
 * Uses the optional Rust/WASM engine (rust/holibooks-search) when registered,
 * with a 100%-parity pure-JavaScript fallback for zero-build static hosting.
 */
(function (globalScope) {
    'use strict';

    const RELIGION_CODES = {
        islam: 0,
        christianity: 1,
        hinduism: 2,
        judaism: 3,
        sikhism: 4,
        buddhism: 5
    };

    const HTML_ESCAPE_MAP = {
        '&': '&amp;',
        '<': '&lt;',
        '>': '&gt;',
        '"': '&quot;',
        "'": '&#39;'
    };

    const UNICODE_ALNUM_RE = /[\p{L}\p{N}]/u;

    let wasmBackend = null;

    function registerWasmBackend(mod) {
        if (
            mod &&
            typeof mod.fold_text === 'function' &&
            typeof mod.highlight_snippet === 'function' &&
            typeof mod.ScriptureIndex === 'function'
        ) {
            wasmBackend = mod;
            return true;
        }
        wasmBackend = null;
        return false;
    }

    function isWasmAccelActive() {
        return wasmBackend !== null;
    }

    function getAccelBackendName() {
        return wasmBackend !== null ? 'rust-wasm' : 'pure-js';
    }

    function religionToCode(religion) {
        if (typeof religion === 'number' && Number.isInteger(religion) && religion >= 0 && religion <= 255) {
            return religion;
        }
        if (typeof religion === 'string') {
            const key = religion.trim().toLowerCase();
            if (Object.prototype.hasOwnProperty.call(RELIGION_CODES, key)) {
                return RELIGION_CODES[key];
            }
        }
        return 255;
    }

    function escapeHtmlStr(s) {
        return String(s).replace(/[&<>"']/g, (ch) => HTML_ESCAPE_MAP[ch]);
    }

    function isStrippedMark(cp) {
        return (
            // General combining diacritical marks (Latin, Pali, Greek, etc.)
            (cp >= 0x0300 && cp <= 0x036F) ||
            (cp >= 0x1AB0 && cp <= 0x1AFF) ||
            (cp >= 0x1DC0 && cp <= 0x1DFF) ||
            (cp >= 0x20D0 && cp <= 0x20FF) ||
            (cp >= 0xFE20 && cp <= 0xFE2F) ||
            // Hebrew cantillation & niqqud
            (cp >= 0x0591 && cp <= 0x05BD) ||
            cp === 0x05BF ||
            cp === 0x05C1 ||
            cp === 0x05C2 ||
            cp === 0x05C4 ||
            cp === 0x05C5 ||
            cp === 0x05C7 ||
            // Arabic honorifics, tatweel, harakat, superscript alef, Quranic marks
            (cp >= 0x0610 && cp <= 0x061A) ||
            cp === 0x0640 ||
            (cp >= 0x064B && cp <= 0x065F) ||
            cp === 0x0670 ||
            (cp >= 0x06D6 && cp <= 0x06ED) ||
            // Devanagari combining marks, nukta, vowel signs (matras), virama, vedic accents
            (cp >= 0x0900 && cp <= 0x0903) ||
            (cp >= 0x093A && cp <= 0x094F) ||
            (cp >= 0x0951 && cp <= 0x0957) ||
            cp === 0x0962 ||
            cp === 0x0963 ||
            // Gurmukhi combining marks, nukta, matras, tippi, addak, yakash
            (cp >= 0x0A01 && cp <= 0x0A03) ||
            cp === 0x0A3C ||
            (cp >= 0x0A3E && cp <= 0x0A51) ||
            cp === 0x0A70 ||
            cp === 0x0A71 ||
            cp === 0x0A75
        );
    }

    function foldCodePoint(cp) {
        if (cp < 0x80) {
            return String.fromCharCode(cp >= 65 && cp <= 90 ? cp + 32 : cp);
        }
        if (isStrippedMark(cp)) {
            return '';
        }

        // Arabic orthographic normalization
        if (cp === 0x0622 || cp === 0x0623 || cp === 0x0625 || cp === 0x0671) return '\u0627';
        if (cp === 0x0624) return '\u0648';
        if (cp === 0x0626 || cp === 0x0649) return '\u064A';
        if (cp === 0x0629) return '\u0647';

        // Hebrew final forms (sofit) -> medial
        if (cp === 0x05DA) return '\u05DB';
        if (cp === 0x05DD) return '\u05DE';
        if (cp === 0x05DF) return '\u05E0';
        if (cp === 0x05E3) return '\u05E4';
        if (cp === 0x05E5) return '\u05E6';

        // Latin-1 Supplement & Latin Extended / Pali precomposed letters
        if ((cp >= 0x00C0 && cp <= 0x00C5) || (cp >= 0x00E0 && cp <= 0x00E5) || (cp >= 0x0100 && cp <= 0x0105)) return 'a';
        if (cp === 0x00C7 || cp === 0x00E7 || (cp >= 0x0106 && cp <= 0x010D)) return 'c';
        if ((cp >= 0x010E && cp <= 0x0111) || cp === 0x1E0C || cp === 0x1E0D) return 'd';
        if ((cp >= 0x00C8 && cp <= 0x00CB) || (cp >= 0x00E8 && cp <= 0x00EB) || (cp >= 0x0112 && cp <= 0x011B)) return 'e';
        if (cp >= 0x011C && cp <= 0x0123) return 'g';
        if ((cp >= 0x0124 && cp <= 0x0127) || cp === 0x1E24 || cp === 0x1E25) return 'h';
        if ((cp >= 0x00CC && cp <= 0x00CF) || (cp >= 0x00EC && cp <= 0x00EF) || (cp >= 0x0128 && cp <= 0x0131)) return 'i';
        if (cp >= 0x0134 && cp <= 0x0137) return 'k';
        if ((cp >= 0x0139 && cp <= 0x0142) || (cp >= 0x1E36 && cp <= 0x1E39)) return 'l';
        if (cp >= 0x1E40 && cp <= 0x1E43) return 'm';
        if (cp === 0x00D1 || cp === 0x00F1 || (cp >= 0x0143 && cp <= 0x014B) || (cp >= 0x1E44 && cp <= 0x1E47)) return 'n';
        if ((cp >= 0x00D2 && cp <= 0x00D6) || cp === 0x00D8 || (cp >= 0x00F2 && cp <= 0x00F6) || cp === 0x00F8 || (cp >= 0x014C && cp <= 0x0151)) return 'o';
        if ((cp >= 0x0154 && cp <= 0x0159) || (cp >= 0x1E5A && cp <= 0x1E5D)) return 'r';
        if ((cp >= 0x015A && cp <= 0x0161) || cp === 0x1E62 || cp === 0x1E63) return 's';
        if ((cp >= 0x0162 && cp <= 0x0167) || cp === 0x1E6C || cp === 0x1E6D) return 't';
        if ((cp >= 0x00D9 && cp <= 0x00DC) || (cp >= 0x00F9 && cp <= 0x00FC) || (cp >= 0x0168 && cp <= 0x0173)) return 'u';
        if (cp === 0x0174 || cp === 0x0175) return 'w';
        if (cp === 0x00DD || cp === 0x00FD || cp === 0x00FF || (cp >= 0x0176 && cp <= 0x0178)) return 'y';
        if (cp >= 0x0179 && cp <= 0x017E) return 'z';
        if (cp === 0x2018 || cp === 0x2019) return "'";
        if (cp === 0x201C || cp === 0x201D) return '"';

        const ch = String.fromCodePoint(cp);
        const low = ch.toLowerCase();
        if (low === ch) return ch;
        return String.fromCodePoint(low.codePointAt(0));
    }

    function isTokenChar(ch) {
        const cp = ch.codePointAt(0);
        if (cp < 0x80) {
            return (cp >= 48 && cp <= 57) || (cp >= 65 && cp <= 90) || (cp >= 97 && cp <= 122);
        }
        if (
            (cp >= 0x05D0 && cp <= 0x05EA) ||
            (cp >= 0x0620 && cp <= 0x063F) ||
            (cp >= 0x0641 && cp <= 0x064A) ||
            (cp >= 0x0660 && cp <= 0x0669) ||
            (cp >= 0x0672 && cp <= 0x06D5) ||
            (cp >= 0x06F0 && cp <= 0x06F9) ||
            (cp >= 0x0904 && cp <= 0x0939) ||
            (cp >= 0x0958 && cp <= 0x0961) ||
            (cp >= 0x0966 && cp <= 0x096F) ||
            (cp >= 0x0A05 && cp <= 0x0A39) ||
            (cp >= 0x0A59 && cp <= 0x0A6F)
        ) {
            return true;
        }
        return UNICODE_ALNUM_RE.test(ch);
    }

    function foldTextJs(input) {
        const str = String(input ?? '');
        let out = '';
        for (let i = 0; i < str.length; ) {
            const cp = str.codePointAt(i);
            i += cp > 0xFFFF ? 2 : 1;
            const folded = foldCodePoint(cp);
            if (folded) out += folded;
        }
        return out;
    }

    function foldText(input) {
        const str = String(input ?? '');
        if (wasmBackend) {
            return wasmBackend.fold_text(str);
        }
        return foldTextJs(str);
    }

    function forEachFoldedToken(input, cb) {
        const str = String(input ?? '');
        let tok = '';
        for (let i = 0; i < str.length; ) {
            const cp = str.codePointAt(i);
            i += cp > 0xFFFF ? 2 : 1;
            const folded = foldCodePoint(cp);
            if (!folded) continue;
            if (isTokenChar(folded)) {
                tok += folded;
            } else if (tok.length > 0) {
                cb(tok);
                tok = '';
            }
        }
        if (tok.length > 0) {
            cb(tok);
        }
    }

    function highlightSnippetJs(text, query, maxLen = 0) {
        const str = String(text ?? '');
        if (str.length === 0) return '';

        const qStr = String(query ?? '');
        const qTokens = [];
        const qTokenLens = [];
        forEachFoldedToken(qStr, (tok) => {
            if (!qTokens.includes(tok)) {
                qTokens.push(tok);
                qTokenLens.push(Array.from(tok).length);
            }
        });

        // Build folded char array + UTF-16 start/end mapping into original `str`,
        // absorbing immediately trailing stripped combining marks into each base char.
        const foldedChars = [];
        const origStarts = [];
        const origEnds = [];

        let i = 0;
        while (i < str.length) {
            const startIdx = i;
            const cp = str.codePointAt(i);
            let endIdx = i + (cp > 0xFFFF ? 2 : 1);
            i = endIdx;

            const folded = foldCodePoint(cp);
            if (folded) {
                while (i < str.length) {
                    const nextCp = str.codePointAt(i);
                    if (isStrippedMark(nextCp)) {
                        endIdx = i + (nextCp > 0xFFFF ? 2 : 1);
                        i = endIdx;
                    } else {
                        break;
                    }
                }
                foldedChars.push(folded);
                origStarts.push(startIdx);
                origEnds.push(endIdx);
            }
        }

        const rawRanges = [];
        if (qTokens.length > 0 && foldedChars.length > 0) {
            const foldedQuery = Array.from(foldTextJs(qStr).trim());

            let idx = 0;
            while (idx < foldedChars.length) {
                if (!isTokenChar(foldedChars[idx])) {
                    idx++;
                    continue;
                }
                const tokStart = idx;
                let tokStr = '';
                while (idx < foldedChars.length && isTokenChar(foldedChars[idx])) {
                    tokStr += foldedChars[idx];
                    idx++;
                }
                const tokEnd = idx;

                for (let t = 0; t < qTokens.length; t++) {
                    const qt = qTokens[t];
                    if (tokStr === qt) {
                        rawRanges.push([origStarts[tokStart], origEnds[tokEnd - 1]]);
                        break;
                    } else if (qTokenLens[t] >= 2 && tokStr.startsWith(qt)) {
                        rawRanges.push([origStarts[tokStart], origEnds[tokStart + qTokenLens[t] - 1]]);
                        break;
                    }
                }
            }

            if (rawRanges.length === 0 && foldedQuery.length > 0 && foldedQuery.length <= foldedChars.length) {
                const qlen = foldedQuery.length;
                let pos = 0;
                while (pos + qlen <= foldedChars.length) {
                    let match = true;
                    for (let k = 0; k < qlen; k++) {
                        if (foldedChars[pos + k] !== foldedQuery[k]) {
                            match = false;
                            break;
                        }
                    }
                    if (match) {
                        rawRanges.push([origStarts[pos], origEnds[pos + qlen - 1]]);
                        pos += qlen;
                    } else {
                        pos += 1;
                    }
                }
            }
        }

        rawRanges.sort((a, b) => (a[0] - b[0]) || (a[1] - b[1]));
        const merged = [];
        for (let r = 0; r < rawRanges.length; r++) {
            const [s, e] = rawRanges[r];
            const last = merged[merged.length - 1];
            if (last && s <= last[1]) {
                if (e > last[1]) last[1] = e;
            } else {
                merged.push([s, e]);
            }
        }

        let winStart = 0;
        let winEnd = str.length;
        let prefixEllipsis = false;
        let suffixEllipsis = false;

        const maxC = Number(maxLen) > 0 ? (Number(maxLen) >>> 0) : 0;
        if (maxC > 0) {
            const cpOffsets = [];
            for (let p = 0; p < str.length; ) {
                cpOffsets.push(p);
                const cp = str.codePointAt(p);
                p += cp > 0xFFFF ? 2 : 1;
            }
            const totalChars = cpOffsets.length;
            if (totalChars > maxC) {
                const focusUtf16 = merged.length > 0 ? merged[0][0] : 0;
                let focusChar = 0;
                for (let p = 0; p < focusUtf16; ) {
                    focusChar++;
                    const cp = str.codePointAt(p);
                    p += cp > 0xFFFF ? 2 : 1;
                }
                const half = Math.floor(maxC / 3);
                const startC = Math.min(Math.max(0, focusChar - half), totalChars - maxC);
                const endC = Math.min(startC + maxC, totalChars);
                winStart = cpOffsets[startC];
                winEnd = endC < totalChars ? cpOffsets[endC] : str.length;
                prefixEllipsis = startC > 0;
                suffixEllipsis = endC < totalChars;
            }
        }

        let out = prefixEllipsis ? '\u2026' : '';
        let cursor = winStart;
        for (let m = 0; m < merged.length; m++) {
            const [s, e] = merged[m];
            if (e <= winStart) continue;
            if (s >= winEnd) break;
            const cs = s > winStart ? s : winStart;
            const ce = e < winEnd ? e : winEnd;
            if (cs > cursor) {
                out += escapeHtmlStr(str.slice(cursor, cs));
            }
            if (ce > cs) {
                out += '<span class="search-result-highlight">' + escapeHtmlStr(str.slice(cs, ce)) + '</span>';
            }
            cursor = ce;
        }
        if (cursor < winEnd) {
            out += escapeHtmlStr(str.slice(cursor, winEnd));
        }
        if (suffixEllipsis) {
            out += '\u2026';
        }
        return out;
    }

    function highlightSnippet(text, query, maxLen = 0) {
        if (wasmBackend) {
            return wasmBackend.highlight_snippet(String(text ?? ''), String(query ?? ''), Number(maxLen) > 0 ? (Number(maxLen) >>> 0) : 0);
        }
        return highlightSnippetJs(text, query, maxLen);
    }

    function packUtf8Strings(strings) {
        const encoder = new TextEncoder();
        const count = strings.length;
        const offs = new Uint32Array(count + 1);
        const encoded = new Array(count);
        let total = 0;
        for (let i = 0; i < count; i++) {
            const bytes = encoder.encode(strings[i]);
            encoded[i] = bytes;
            total += bytes.length;
            offs[i + 1] = total;
        }
        const buf = new Uint8Array(total);
        for (let i = 0; i < count; i++) {
            buf.set(encoded[i], offs[i]);
        }
        return { bytes: buf, offs };
    }

    function binarySearchPosting(list, startEntryIdx, targetDocId) {
        let lo = startEntryIdx;
        let hi = (list.length >>> 1) - 1;
        while (lo <= hi) {
            const mid = (lo + hi) >>> 1;
            const v = list[mid << 1];
            if (v === targetDocId) return mid;
            if (v < targetDocId) lo = mid + 1;
            else hi = mid - 1;
        }
        return ~lo;
    }

    class ScriptureSearchEngine {
        constructor(options = {}) {
            this.useWasm = options.useWasm !== false;
            this.docs = [];
            this._postings = new Map(); // term -> flat [docId, tf, docId, tf, ...]
            this._docReligions = [];
            this._docLengths = [];
            this._totalTokens = 0;
            this._wasmIndex = null;
            this._wasmActive = false;
            if (this.useWasm && wasmBackend) {
                this._wasmIndex = new wasmBackend.ScriptureIndex();
                this._wasmActive = true;
            }
        }

        get backend() {
            return this._wasmActive ? 'rust-wasm' : 'pure-js';
        }

        get docCount() {
            return this._wasmActive ? this._wasmIndex.doc_count() : this.docs.length;
        }

        get termCount() {
            return this._wasmActive ? this._wasmIndex.term_count() : this._postings.size;
        }

        clear() {
            this.docs = [];
            this._postings.clear();
            this._docReligions = [];
            this._docLengths = [];
            this._totalTokens = 0;
            if (this._wasmIndex) {
                this._wasmIndex.clear();
            }
        }

        dispose() {
            this.clear();
            if (this._wasmIndex && typeof this._wasmIndex.free === 'function') {
                this._wasmIndex.free();
            }
            this._wasmIndex = null;
            this._wasmActive = false;
        }

        addDocuments(docs) {
            if (!Array.isArray(docs) || docs.length === 0) return 0;

            const baseId = this.docs.length;
            const count = docs.length;
            for (let i = 0; i < count; i++) {
                this.docs.push(docs[i]);
            }

            if (this._wasmActive && this._wasmIndex) {
                const texts = new Array(count);
                const refs = new Array(count);
                const religions = new Uint8Array(count);
                for (let i = 0; i < count; i++) {
                    const d = docs[i] || {};
                    texts[i] = String(d.text ?? '');
                    refs[i] = String(d.reference ?? '');
                    religions[i] = religionToCode(d.religion);
                }
                const tPacked = packUtf8Strings(texts);
                const rPacked = packUtf8Strings(refs);
                return this._wasmIndex.add_documents_packed(
                    tPacked.bytes,
                    tPacked.offs,
                    rPacked.bytes,
                    rPacked.offs,
                    religions
                );
            }

            const docTf = new Map();
            for (let i = 0; i < count; i++) {
                const docId = baseId + i;
                const d = docs[i] || {};
                this._docReligions.push(religionToCode(d.religion));
                docTf.clear();
                let docLen = 0;

                const onToken = (tok) => {
                    docLen++;
                    const prev = docTf.get(tok);
                    docTf.set(tok, prev ? (prev < 65535 ? prev + 1 : 65535) : 1);
                };

                if (d.text) forEachFoldedToken(d.text, onToken);
                if (d.reference) forEachFoldedToken(d.reference, onToken);

                this._docLengths.push(docLen);
                this._totalTokens += docLen;

                for (const [term, tf] of docTf) {
                    let list = this._postings.get(term);
                    if (!list) {
                        list = [];
                        this._postings.set(term, list);
                    }
                    list.push(docId, tf);
                }
            }
            return count;
        }

        search(query, options = {}) {
            const limit = options.limit !== undefined ? (Number(options.limit) >>> 0) : 20;
            const religion = options.religion !== undefined ? options.religion : 'all';
            const religionFilter = (religion === 'all' || religion === null || religion === '' || religion === -1)
                ? -1
                : religionToCode(religion);

            if (limit === 0 || this.docs.length === 0) return [];

            if (this._wasmActive && this._wasmIndex) {
                const raw = this._wasmIndex.search(String(query ?? ''), religionFilter, limit);
                const out = new Array(raw.length >>> 1);
                for (let i = 0, j = 0; i < raw.length; i += 2, j++) {
                    const docId = raw[i];
                    const scoreMilli = raw[i + 1];
                    out[j] = {
                        docId,
                        score: scoreMilli / 1000,
                        scoreMilli,
                        doc: this.docs[docId]
                    };
                }
                return out;
            }

            const qTerms = [];
            forEachFoldedToken(String(query ?? ''), (tok) => {
                if (!qTerms.includes(tok)) qTerms.push(tok);
            });
            if (qTerms.length === 0) return [];

            const lists = new Array(qTerms.length);
            for (let i = 0; i < qTerms.length; i++) {
                const list = this._postings.get(qTerms[i]);
                if (!list || list.length === 0) return [];
                lists[i] = list;
            }

            lists.sort((a, b) => a.length - b.length);

            const nDocs = this._docLengths.length;
            const avgDl = Math.max(this._totalTokens / nDocs, 1.0);
            const k1 = 1.2;
            const b = 0.75;
            const idfs = lists.map((l) => {
                const df = l.length >>> 1;
                return Math.log((nDocs - df + 0.5) / (df + 0.5) + 1.0);
            });

            const filterActive = religionFilter >= 0;
            const scored = [];

            if (lists.length === 1) {
                const list = lists[0];
                const idf = idfs[0];
                for (let i = 0; i < list.length; i += 2) {
                    const docId = list[i];
                    if (filterActive && this._docReligions[docId] !== religionFilter) continue;
                    const tf = list[i + 1];
                    const dl = this._docLengths[docId];
                    const bm25 = idf * ((tf * (k1 + 1.0)) / (tf + k1 * (1.0 - b + b * (dl / avgDl))));
                    scored.push([docId, Math.round(bm25 * 1000.0)]);
                }
            } else {
                const cursors = new Int32Array(lists.length);
                const list0 = lists[0];
                for (let i = 0; i < list0.length; i += 2) {
                    const docId = list0[i];
                    if (filterActive && this._docReligions[docId] !== religionFilter) continue;

                    const dl = this._docLengths[docId];
                    const norm = k1 * (1.0 - b + b * (dl / avgDl));
                    const tf0 = list0[i + 1];
                    let totalScore = idfs[0] * ((tf0 * (k1 + 1.0)) / (tf0 + norm));
                    let matchedAll = true;

                    for (let k = 1; k < lists.length; k++) {
                        const list = lists[k];
                        const lenEntries = list.length >>> 1;
                        let c = cursors[k];
                        if (c < lenEntries && list[c << 1] < docId) {
                            const found = binarySearchPosting(list, c, docId);
                            if (found >= 0) {
                                c = found;
                                cursors[k] = c;
                            } else {
                                cursors[k] = ~found;
                                matchedAll = false;
                                break;
                            }
                        }
                        if (c < lenEntries && list[c << 1] === docId) {
                            const tf = list[(c << 1) + 1];
                            totalScore += idfs[k] * ((tf * (k1 + 1.0)) / (tf + norm));
                        } else {
                            matchedAll = false;
                            break;
                        }
                    }

                    if (matchedAll) {
                        scored.push([docId, Math.round(totalScore * 1000.0)]);
                    }
                }
            }

            scored.sort((a, b) => (b[1] - a[1]) || (a[0] - b[0]));

            const cap = Math.min(limit, scored.length);
            const out = new Array(cap);
            for (let i = 0; i < cap; i++) {
                const docId = scored[i][0];
                const scoreMilli = scored[i][1];
                out[i] = {
                    docId,
                    score: scoreMilli / 1000,
                    scoreMilli,
                    doc: this.docs[docId]
                };
            }
            return out;
        }
    }

    const api = {
        RELIGION_CODES,
        registerWasmBackend,
        isWasmAccelActive,
        getAccelBackendName,
        isStrippedMark,
        foldText,
        foldTextJs,
        highlightSnippet,
        highlightSnippetJs,
        ScriptureSearchEngine
    };

    globalScope.HoliBooksSearch = api;
    if (globalScope.HoliBooks && typeof globalScope.HoliBooks === 'object') {
        globalScope.HoliBooks.searchEngine = api;
    }
})(typeof globalThis !== 'undefined' ? globalThis : window);
