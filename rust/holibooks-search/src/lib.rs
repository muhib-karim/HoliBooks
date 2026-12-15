use std::collections::HashMap;
use std::hash::{BuildHasher, Hasher};
use wasm_bindgen::prelude::*;

// ---------------------------------------------------------------------------
// Fast avalanched 64-bit FxHash (collision-resistant on shared prefixes)
// ---------------------------------------------------------------------------

#[derive(Default)]
struct FxHasher {
    hash: u64,
}

impl FxHasher {
    const K: u64 = 0x517c_c1b7_2722_0a95;

    #[inline]
    fn add_word(&mut self, word: u64) {
        self.hash = (self.hash.rotate_left(5) ^ word).wrapping_mul(Self::K);
    }
}

impl Hasher for FxHasher {
    #[inline]
    fn finish(&self) -> u64 {
        let mut h = self.hash;
        h ^= h >> 33;
        h = h.wrapping_mul(0xff51_afd7_ed55_8ccd);
        h ^= h >> 33;
        h
    }

    #[inline]
    fn write(&mut self, mut bytes: &[u8]) {
        while bytes.len() >= 8 {
            let chunk = u64::from_le_bytes([
                bytes[0], bytes[1], bytes[2], bytes[3], bytes[4], bytes[5], bytes[6], bytes[7],
            ]);
            self.add_word(chunk);
            bytes = &bytes[8..];
        }
        if bytes.len() >= 4 {
            let chunk = u32::from_le_bytes([bytes[0], bytes[1], bytes[2], bytes[3]]) as u64;
            self.add_word(chunk);
            bytes = &bytes[4..];
        }
        for &b in bytes {
            self.add_word(b as u64);
        }
    }

    #[inline]
    fn write_u32(&mut self, i: u32) {
        self.add_word(i as u64);
    }

    #[inline]
    fn write_usize(&mut self, i: usize) {
        self.add_word(i as u64);
    }
}

#[derive(Default, Clone, Copy)]
struct FxBuildHasher;

impl BuildHasher for FxBuildHasher {
    type Hasher = FxHasher;

    #[inline]
    fn build_hasher(&self) -> Self::Hasher {
        FxHasher::default()
    }
}

type FastMap<K, V> = HashMap<K, V, FxBuildHasher>;

// ---------------------------------------------------------------------------
// Multi-Script Unicode Diacritic Folding (100% parity with js/search-engine.js)
// Covers: Arabic harakat/tashkeel, Hebrew niqqud/cantillation,
//         Devanagari & Gurmukhi combining marks, Latin/Pali accents & macrons.
// ---------------------------------------------------------------------------

#[inline]
pub fn is_stripped_mark(cp: u32) -> bool {
    matches!(
        cp,
        // General combining diacritical marks (Latin, Pali, Greek, etc.)
        0x0300..=0x036F
            | 0x1AB0..=0x1AFF
            | 0x1DC0..=0x1DFF
            | 0x20D0..=0x20FF
            | 0xFE20..=0xFE2F
            // Hebrew cantillation & niqqud
            | 0x0591..=0x05BD
            | 0x05BF
            | 0x05C1..=0x05C2
            | 0x05C4..=0x05C5
            | 0x05C7
            // Arabic honorifics, tatweel, harakat, superscript alef, Quranic marks
            | 0x0610..=0x061A
            | 0x0640
            | 0x064B..=0x065F
            | 0x0670
            | 0x06D6..=0x06ED
            // Devanagari combining marks, nukta, vowel signs (matras), virama, vedic accents
            | 0x0900..=0x0903
            | 0x093A..=0x094F
            | 0x0951..=0x0957
            | 0x0962..=0x0963
            // Gurmukhi combining marks, nukta, matras, tippi, addak, yakash
            | 0x0A01..=0x0A03
            | 0x0A3C
            | 0x0A3E..=0x0A51
            | 0x0A70..=0x0A71
            | 0x0A75
    )
}

#[inline]
fn fold_char_single(ch: char) -> Option<char> {
    let cp = ch as u32;
    if cp < 0x80 {
        return Some((cp as u8).to_ascii_lowercase() as char);
    }
    if is_stripped_mark(cp) {
        return None;
    }

    let mapped = match cp {
        // Arabic orthographic normalization
        0x0622 | 0x0623 | 0x0625 | 0x0671 => '\u{0627}', // آ أ إ ٱ -> ا
        0x0624 => '\u{0648}',                             // ؤ -> و
        0x0626 | 0x0649 => '\u{064A}',                    // ئ ى -> ي
        0x0629 => '\u{0647}',                             // ة -> ه

        // Hebrew final forms (sofit) -> medial
        0x05DA => '\u{05DB}', // ך -> כ
        0x05DD => '\u{05DE}', // ם -> מ
        0x05DF => '\u{05E0}', // ן -> נ
        0x05E3 => '\u{05E4}', // ף -> פ
        0x05E5 => '\u{05E6}', // ץ -> צ

        // Latin-1 Supplement & Latin Extended / Pali precomposed letters
        0x00C0..=0x00C5 | 0x00E0..=0x00E5 | 0x0100..=0x0105 => 'a',
        0x00C7 | 0x00E7 | 0x0106..=0x010D => 'c',
        0x010E..=0x0111 | 0x1E0C | 0x1E0D => 'd',
        0x00C8..=0x00CB | 0x00E8..=0x00EB | 0x0112..=0x011B => 'e',
        0x011C..=0x0123 => 'g',
        0x0124..=0x0127 | 0x1E24 | 0x1E25 => 'h',
        0x00CC..=0x00CF | 0x00EC..=0x00EF | 0x0128..=0x0131 => 'i',
        0x0134..=0x0137 => 'k',
        0x0139..=0x0142 | 0x1E36 | 0x1E37 | 0x1E38 | 0x1E39 => 'l',
        0x1E40..=0x1E43 => 'm',
        0x00D1 | 0x00F1 | 0x0143..=0x014B | 0x1E44..=0x1E47 => 'n',
        0x00D2..=0x00D6 | 0x00D8 | 0x00F2..=0x00F6 | 0x00F8 | 0x014C..=0x0151 => 'o',
        0x0154..=0x0159 | 0x1E5A..=0x1E5D => 'r',
        0x015A..=0x0161 | 0x1E62 | 0x1E63 => 's',
        0x0162..=0x0167 | 0x1E6C | 0x1E6D => 't',
        0x00D9..=0x00DC | 0x00F9..=0x00FC | 0x0168..=0x0173 => 'u',
        0x0174 | 0x0175 => 'w',
        0x00DD | 0x00FD | 0x00FF | 0x0176..=0x0178 => 'y',
        0x0179..=0x017E => 'z',
        // Smart apostrophes/quotes treated as punctuation (not letters)
        0x2018 | 0x2019 => '\'',
        0x201C | 0x201D => '"',
        _ => {
            if ch.is_uppercase() {
                ch.to_lowercase().next().unwrap_or(ch)
            } else {
                ch
            }
        }
    };
    Some(mapped)
}

#[inline]
fn is_token_char(ch: char) -> bool {
    let cp = ch as u32;
    if cp < 0x80 {
        return ch.is_ascii_alphanumeric();
    }
    matches!(
        cp,
        0x05D0..=0x05EA
            | 0x0620..=0x063F
            | 0x0641..=0x064A
            | 0x0660..=0x0669
            | 0x0672..=0x06D5
            | 0x06F0..=0x06F9
            | 0x0904..=0x0939
            | 0x0958..=0x0961
            | 0x0966..=0x096F
            | 0x0A05..=0x0A39
            | 0x0A59..=0x0A6F
    ) || ch.is_alphanumeric()
}

/// Folds multi-script Unicode text by stripping Arabic harakat, Hebrew niqqud,
/// Devanagari/Gurmukhi combining marks, and Latin/Pali diacritics, normalizing
/// orthographic variants and ASCII case.
#[wasm_bindgen]
pub fn fold_text(input: &str) -> String {
    let mut out = String::with_capacity(input.len());
    for ch in input.chars() {
        if let Some(f) = fold_char_single(ch) {
            out.push(f);
        }
    }
    out
}

/// Tokenizes folded text into normalized tokens, invoking `cb` for each token slice.
fn for_each_folded_token<F: FnMut(&str)>(input: &str, scratch: &mut String, mut cb: F) {
    scratch.clear();
    for ch in input.chars() {
        if let Some(f) = fold_char_single(ch) {
            if is_token_char(f) {
                scratch.push(f);
            } else if !scratch.is_empty() {
                cb(scratch.as_str());
                scratch.clear();
            }
        }
    }
    if !scratch.is_empty() {
        cb(scratch.as_str());
        scratch.clear();
    }
}

// ---------------------------------------------------------------------------
// XSS-Safe Diacritic-Aware Snippet Highlighter
// ---------------------------------------------------------------------------

#[inline]
fn push_escaped_html(out: &mut String, s: &str) {
    for ch in s.chars() {
        match ch {
            '&' => out.push_str("&amp;"),
            '<' => out.push_str("&lt;"),
            '>' => out.push_str("&gt;"),
            '"' => out.push_str("&quot;"),
            '\'' => out.push_str("&#39;"),
            _ => out.push(ch),
        }
    }
}

/// Highlights query matches inside original undiacritic-stripped scripture text,
/// preserving original Arabic harakat, Hebrew niqqud, Devanagari/Gurmukhi matras,
/// and Pali macrons while escaping every HTML metacharacter (`& < > " '`).
#[wasm_bindgen]
pub fn highlight_snippet(text: &str, query: &str, max_len: u32) -> String {
    if text.is_empty() {
        return String::new();
    }

    let mut q_tokens: Vec<String> = Vec::new();
    let mut scratch = String::new();
    for_each_folded_token(query, &mut scratch, |tok| {
        if !q_tokens.iter().any(|existing| existing == tok) {
            q_tokens.push(tok.to_string());
        }
    });

    // Build folded string + byte-offset mapping back to `text`
    // For each folded char `k`, `orig_starts[k]` is its byte start in `text`,
    // and `orig_ends[k]` extends across any immediately following stripped combining marks!
    let mut folded_chars: Vec<char> = Vec::with_capacity(text.len());
    let mut orig_starts: Vec<usize> = Vec::with_capacity(text.len());
    let mut orig_ends: Vec<usize> = Vec::with_capacity(text.len());

    let mut iter = text.char_indices().peekable();
    while let Some((byte_idx, ch)) = iter.next() {
        let mut end_byte = byte_idx + ch.len_utf8();
        if let Some(f) = fold_char_single(ch) {
            // Absorb trailing stripped combining marks into this base char's original span
            while let Some(&(next_idx, next_ch)) = iter.peek() {
                if is_stripped_mark(next_ch as u32) {
                    end_byte = next_idx + next_ch.len_utf8();
                    iter.next();
                } else {
                    break;
                }
            }
            folded_chars.push(f);
            orig_starts.push(byte_idx);
            orig_ends.push(end_byte);
        }
    }

    // Collect matched byte ranges in `text`
    let mut raw_ranges: Vec<(usize, usize)> = Vec::new();
    if !q_tokens.is_empty() && !folded_chars.is_empty() {
        // Match full folded query tokens at token boundaries, or substring for single short query
        let folded_query: Vec<char> = fold_text(query).trim().chars().collect();

        // 1. Token-level matches (exact token or prefix match for len >= 2)
        let mut i = 0usize;
        while i < folded_chars.len() {
            if !is_token_char(folded_chars[i]) {
                i += 1;
                continue;
            }
            let tok_start = i;
            let mut tok_str = String::new();
            while i < folded_chars.len() && is_token_char(folded_chars[i]) {
                tok_str.push(folded_chars[i]);
                i += 1;
            }
            let tok_end = i;

            for qt in &q_tokens {
                if tok_str == *qt {
                    raw_ranges.push((orig_starts[tok_start], orig_ends[tok_end - 1]));
                    break;
                } else if qt.chars().count() >= 2 && tok_str.starts_with(qt.as_str()) {
                    let q_len = qt.chars().count();
                    raw_ranges.push((orig_starts[tok_start], orig_ends[tok_start + q_len - 1]));
                    break;
                }
            }
        }

        // 2. Fallback substring match (preserves compatibility with substring queries like 'love' in 'beloved' or single char)
        if raw_ranges.is_empty() && !folded_query.is_empty() && folded_query.len() <= folded_chars.len() {
            let qlen = folded_query.len();
            let mut pos = 0usize;
            while pos + qlen <= folded_chars.len() {
                if folded_chars[pos..pos + qlen] == folded_query[..] {
                    raw_ranges.push((orig_starts[pos], orig_ends[pos + qlen - 1]));
                    pos += qlen;
                } else {
                    pos += 1;
                }
            }
        }
    }

    // Sort and merge overlapping byte ranges
    raw_ranges.sort_unstable_by_key(|&(s, e)| (s, e));
    let mut merged: Vec<(usize, usize)> = Vec::with_capacity(raw_ranges.len());
    for (s, e) in raw_ranges {
        if let Some(last) = merged.last_mut() {
            if s <= last.1 {
                if e > last.1 {
                    last.1 = e;
                }
                continue;
            }
        }
        merged.push((s, e));
    }

    // Determine optional snippet window (in UTF-8 char boundaries)
    let (win_start_byte, win_end_byte, prefix_ellipsis, suffix_ellipsis) = if max_len > 0 {
        let total_chars = text.chars().count();
        let max_c = max_len as usize;
        if total_chars <= max_c {
            (0, text.len(), false, false)
        } else {
            let focus_byte = merged.first().map_or(0, |&(s, _)| s);
            let focus_char = text[..focus_byte].chars().count();
            let half = max_c / 3;
            let start_c = focus_char.saturating_sub(half).min(total_chars - max_c);
            let end_c = (start_c + max_c).min(total_chars);

            let mut sb = 0usize;
            let mut eb = text.len();
            for (ci, (bi, ch)) in text.char_indices().enumerate() {
                if ci == start_c {
                    sb = bi;
                }
                if ci + 1 == end_c {
                    eb = bi + ch.len_utf8();
                    break;
                }
            }
            (sb, eb, start_c > 0, end_c < total_chars)
        }
    } else {
        (0, text.len(), false, false)
    };

    let mut out = String::with_capacity((win_end_byte - win_start_byte) + merged.len() * 48);
    if prefix_ellipsis {
        out.push('…');
    }

    let mut cursor = win_start_byte;
    for (s, e) in merged {
        if e <= win_start_byte {
            continue;
        }
        if s >= win_end_byte {
            break;
        }
        let cs = s.max(win_start_byte);
        let ce = e.min(win_end_byte);
        if cs > cursor {
            push_escaped_html(&mut out, &text[cursor..cs]);
        }
        if ce > cs {
            out.push_str("<span class=\"search-result-highlight\">");
            push_escaped_html(&mut out, &text[cs..ce]);
            out.push_str("</span>");
        }
        cursor = ce;
    }

    if cursor < win_end_byte {
        push_escaped_html(&mut out, &text[cursor..win_end_byte]);
    }
    if suffix_ellipsis {
        out.push('…');
    }

    out
}

// ---------------------------------------------------------------------------
// Inverted Index with BM25 Ranking & Multi-Script Folding
// ---------------------------------------------------------------------------

struct Posting {
    doc_id: u32,
    tf: u16,
}

#[wasm_bindgen]
pub struct ScriptureIndex {
    postings: FastMap<String, Vec<Posting>>,
    doc_religions: Vec<u8>,
    doc_lengths: Vec<u32>,
    total_tokens: u64,
}

impl Default for ScriptureIndex {
    fn default() -> Self {
        Self::new()
    }
}

#[wasm_bindgen]
impl ScriptureIndex {
    #[wasm_bindgen(constructor)]
    pub fn new() -> Self {
        Self {
            postings: FastMap::with_hasher(FxBuildHasher),
            doc_religions: Vec::new(),
            doc_lengths: Vec::new(),
            total_tokens: 0,
        }
    }

    pub fn clear(&mut self) {
        self.postings.clear();
        self.doc_religions.clear();
        self.doc_lengths.clear();
        self.total_tokens = 0;
    }

    pub fn doc_count(&self) -> u32 {
        self.doc_lengths.len() as u32
    }

    pub fn term_count(&self) -> u32 {
        self.postings.len() as u32
    }

    /// Indexes a batch of scripture documents packed as contiguous UTF-8 bytes + offset tables.
    /// Both `text` and `reference` are folded and indexed for each document.
    pub fn add_documents_packed(
        &mut self,
        text_bytes: &[u8],
        text_offs: &[u32],
        ref_bytes: &[u8],
        ref_offs: &[u32],
        religions: &[u8],
    ) -> u32 {
        let count = religions.len();
        if count == 0 || text_offs.len() != count + 1 || ref_offs.len() != count + 1 {
            return 0;
        }

        let base_doc_id = self.doc_lengths.len() as u32;
        self.doc_religions.reserve(count);
        self.doc_lengths.reserve(count);

        let mut scratch = String::with_capacity(64);
        let mut doc_tf: FastMap<String, u16> = FastMap::with_hasher(FxBuildHasher);

        for i in 0..count {
            let doc_id = base_doc_id + (i as u32);
            self.doc_religions.push(religions[i]);
            doc_tf.clear();
            let mut doc_len = 0u32;

            let ts = text_offs[i] as usize;
            let te = text_offs[i + 1] as usize;
            if ts < te && te <= text_bytes.len() {
                if let Ok(s) = std::str::from_utf8(&text_bytes[ts..te]) {
                    for_each_folded_token(s, &mut scratch, |tok| {
                        doc_len += 1;
                        if let Some(c) = doc_tf.get_mut(tok) {
                            *c = c.saturating_add(1);
                        } else {
                            doc_tf.insert(tok.to_string(), 1);
                        }
                    });
                }
            }

            let rs = ref_offs[i] as usize;
            let re = ref_offs[i + 1] as usize;
            if rs < re && re <= ref_bytes.len() {
                if let Ok(s) = std::str::from_utf8(&ref_bytes[rs..re]) {
                    for_each_folded_token(s, &mut scratch, |tok| {
                        doc_len += 1;
                        if let Some(c) = doc_tf.get_mut(tok) {
                            *c = c.saturating_add(1);
                        } else {
                            doc_tf.insert(tok.to_string(), 1);
                        }
                    });
                }
            }

            self.doc_lengths.push(doc_len);
            self.total_tokens += doc_len as u64;

            for (term, tf) in doc_tf.drain() {
                self.postings
                    .entry(term)
                    .or_default()
                    .push(Posting { doc_id, tf });
            }
        }

        count as u32
    }

    /// Searches the inverted index using exact multi-term AND intersection + BM25 ranking.
    /// `religion_filter`: `-1` for all traditions, or `0..=5` to restrict to one tradition.
    /// Returns interleaved `[doc_id0, score_milli0, doc_id1, score_milli1, ...]`.
    pub fn search(&self, query: &str, religion_filter: i32, limit: u32) -> Vec<u32> {
        let n_docs = self.doc_lengths.len();
        if n_docs == 0 || limit == 0 {
            return Vec::new();
        }

        let mut q_terms: Vec<String> = Vec::new();
        let mut scratch = String::new();
        for_each_folded_token(query, &mut scratch, |tok| {
            if !q_terms.iter().any(|existing| existing == tok) {
                q_terms.push(tok.to_string());
            }
        });
        if q_terms.is_empty() {
            return Vec::new();
        }

        // Lookup posting lists for every query term; if any term is absent, AND returns empty
        let mut lists: Vec<&[Posting]> = Vec::with_capacity(q_terms.len());
        for term in &q_terms {
            match self.postings.get(term.as_str()) {
                Some(p) if !p.is_empty() => lists.push(p.as_slice()),
                _ => return Vec::new(),
            }
        }

        // Sort posting lists shortest-first for fastest intersection
        lists.sort_unstable_by_key(|l| l.len());

        let n_f = n_docs as f64;
        let avg_dl = (self.total_tokens as f64 / n_f).max(1.0);
        let k1 = 1.2f64;
        let b = 0.75f64;

        let idfs: Vec<f64> = lists
            .iter()
            .map(|l| {
                let df = l.len() as f64;
                ((n_f - df + 0.5) / (df + 0.5) + 1.0).ln()
            })
            .collect();

        let filter_active = religion_filter >= 0;
        let target_rel = religion_filter as u8;

        let mut scored: Vec<(u32, u32)> = Vec::new();

        if lists.len() == 1 {
            let idf = idfs[0];
            for p in lists[0] {
                let doc_id = p.doc_id;
                if filter_active && self.doc_religions[doc_id as usize] != target_rel {
                    continue;
                }
                let tf = p.tf as f64;
                let dl = self.doc_lengths[doc_id as usize] as f64;
                let bm25 = idf * ((tf * (k1 + 1.0)) / (tf + k1 * (1.0 - b + b * (dl / avg_dl))));
                scored.push((doc_id, (bm25 * 1000.0).round() as u32));
            }
        } else {
            // Sorted-list gallop intersection across all posting lists
            let mut cursors = vec![0usize; lists.len()];
            for p0 in lists[0] {
                let doc_id = p0.doc_id;
                if filter_active && self.doc_religions[doc_id as usize] != target_rel {
                    continue;
                }

                let mut matched_all = true;
                let dl = self.doc_lengths[doc_id as usize] as f64;
                let norm = k1 * (1.0 - b + b * (dl / avg_dl));
                let tf0 = p0.tf as f64;
                let mut total_score = idfs[0] * ((tf0 * (k1 + 1.0)) / (tf0 + norm));

                for k in 1..lists.len() {
                    let list = lists[k];
                    let mut c = cursors[k];
                    // Binary search / gallop forward from current cursor
                    if c < list.len() && list[c].doc_id < doc_id {
                        let rem = &list[c..];
                        match rem.binary_search_by_key(&doc_id, |p| p.doc_id) {
                            Ok(off) => {
                                c += off;
                                cursors[k] = c;
                            }
                            Err(off) => {
                                cursors[k] = c + off;
                                matched_all = false;
                                break;
                            }
                        }
                    }
                    if c < list.len() && list[c].doc_id == doc_id {
                        let tf = list[c].tf as f64;
                        total_score += idfs[k] * ((tf * (k1 + 1.0)) / (tf + norm));
                    } else {
                        matched_all = false;
                        break;
                    }
                }

                if matched_all {
                    scored.push((doc_id, (total_score * 1000.0).round() as u32));
                }
            }
        }

        // Deterministic sort: score descending, doc_id ascending
        scored.sort_unstable_by(|a, b| b.1.cmp(&a.1).then_with(|| a.0.cmp(&b.0)));

        let cap = (limit as usize).min(scored.len());
        let mut out = Vec::with_capacity(cap * 2);
        for &(doc_id, score) in &scored[..cap] {
            out.push(doc_id);
            out.push(score);
        }
        out
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn pack(items: &[&str]) -> (Vec<u8>, Vec<u32>) {
        let mut bytes = Vec::new();
        let mut offs = Vec::with_capacity(items.len() + 1);
        offs.push(0);
        for s in items {
            bytes.extend_from_slice(s.as_bytes());
            offs.push(bytes.len() as u32);
        }
        (bytes, offs)
    }

    #[test]
    fn test_multi_script_diacritic_folding() {
        // Arabic harakat + Alif Wasla + superscript alef
        assert_eq!(fold_text("بِسْمِ ٱللَّهِ ٱلرَّحْمَٰنِ ٱلرَّحِيمِ"), "بسم الله الرحمن الرحيم");
        // Hebrew niqqud + final mem -> medial mem
        assert_eq!(fold_text("בְּרֵאשִׁית בָּרָא אֱלֹהִים"), "בראשית ברא אלהימ");
        // Devanagari combining matras & anusvara
        assert_eq!(fold_text("धर्मक्षेत्रे कुरुक्षेत्रे"), "धरमकषतर करकषतर");
        // Gurmukhi combining vowel marks & tippi
        assert_eq!(fold_text("ਸਤਿ ਨਾਮੁ ਕਰਤਾ ਪੁਰਖੁ"), "ਸਤ ਨਮ ਕਰਤ ਪਰਖ");
        // Pali / Latin accents & macrons
        assert_eq!(fold_text("Pāli Dhammapada — Café naïve"), "pali dhammapada — cafe naive");
    }

    #[test]
    fn test_inverted_index_multi_script_search() {
        let texts = [
            "بِسْمِ ٱللَّهِ ٱلرَّحْمَٰنِ ٱلرَّحِيمِ In the name of Allah, the Merciful.",
            "בְּרֵאשִׁית בָּרָא אֱלֹהִים אֵת הַשָּׁמַיִם In the beginning God created the heaven.",
            "धर्मक्षेत्रे कुरुक्षेत्रे On the sacred field of Kurukshetra, O Sanjaya.",
            "ਸਤਿ ਨਾਮੁ ਕਰਤਾ ਪੁਰਖੁ True is His Name, Creator Being.",
            "Pāli Dhammapada: Mind precedes all mental states, peace follows.",
            "Love is patient and kind. Love endures forever with mercy and peace.",
        ];
        let refs = ["Quran 1:1", "Genesis 1:1", "Gita 1:1", "Ang 1", "Dhammapada 1", "1 Cor 13:4"];
        let religions = [0u8, 3, 2, 4, 5, 1];

        let (tb, to) = pack(&texts);
        let (rb, ro) = pack(&refs);

        let mut idx = ScriptureIndex::new();
        assert_eq!(idx.add_documents_packed(&tb, &to, &rb, &ro, &religions), 6);
        assert_eq!(idx.doc_count(), 6);

        // Search unvoweled Arabic -> matches voweled Quran 1:1
        let ar = idx.search("الرحمن الرحيم", -1, 10);
        assert_eq!(ar.len(), 2);
        assert_eq!(ar[0], 0);

        // Search unpointed Hebrew -> matches pointed Genesis 1:1
        let he = idx.search("בראשית אלהים", -1, 10);
        assert_eq!(he.len(), 2);
        assert_eq!(he[0], 1);

        // Search Pali without macrons -> matches Pāli
        let pa = idx.search("pali peace", -1, 10);
        assert_eq!(pa.len(), 2);
        assert_eq!(pa[0], 4);

        // Filter by religion
        let rel_only = idx.search("peace", 1, 10);
        assert_eq!(rel_only.len(), 2);
        assert_eq!(rel_only[0], 5);
    }

    #[test]
    fn test_highlight_preserves_harakat_and_escapes_xss() {
        let hl_ar = highlight_snippet("بِسْمِ ٱللَّهِ ٱلرَّحْمَٰنِ ٱلرَّحِيمِ", "الرحمن", 0);
        assert!(hl_ar.contains("<span class=\"search-result-highlight\">ٱلرَّحْمَٰنِ</span>"), "got: {hl_ar}");

        let hl_xss = highlight_snippet("<img src=x onerror=alert(1)> peace <script>x</script>", "peace", 0);
        assert!(!hl_xss.contains("<img"));
        assert!(!hl_xss.contains("<script>"));
        assert!(hl_xss.contains("&lt;img src=x onerror=alert(1)&gt;"));
        assert!(hl_xss.contains("<span class=\"search-result-highlight\">peace</span>"));
    }
}
