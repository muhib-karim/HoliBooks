/**
 * HoliBooks - Quran Module (Modernized)
 * Fetches Quran data from Al Quran Cloud API with multi-language translations, audio, and enhanced UX
 */

// API Configuration
const API_BASE = 'https://api.alquran.cloud/v1';
const AUDIO_RECITER = 'ar.alafasy';
const TOTAL_SURAHS = 114;
const MAX_AYAHS = 286;
const VIEW_MODES = ['both', 'arabic', 'translation'];
const BISMILLAH_BANNER = 'بِسۡمِ ٱللَّهِ ٱلرَّحۡمَٰنِ ٱلرَّحِيمِ';
// The Bismillah reduced to bare letters, for comparison across editions
// that spell it with different diacritics.
const BISMILLAH_LETTERS = 'بسماللهالرحمنالرحيم';

// State
let surahs = [];
let currentSurahId = 1;
let currentEdition = 'en.sahih';
let currentSurahData = null;
let audioPlaylist = [];
let currentFontSize = 1;
let currentViewMode = 'both'; // 'both', 'arabic', 'translation'
let highlightedVerse = null;
const surahRequests = HoliBooks.latestOnly();

// DOM Elements
const surahSelect = document.getElementById('surah-select');
const prevBtn = document.getElementById('prev-surah');
const nextBtn = document.getElementById('next-surah');
const prevBtnBottom = document.getElementById('prev-surah-bottom');
const nextBtnBottom = document.getElementById('next-surah-bottom');
const stickyPrevBtn = document.getElementById('sticky-prev');
const stickyNextBtn = document.getElementById('sticky-next');
const surahName = document.getElementById('surah-name');
const stickySurahName = document.getElementById('sticky-surah-name');
const stickySurahMeta = document.getElementById('sticky-surah-meta');
const surahTransliteration = document.getElementById('surah-transliteration');
const surahTranslation = document.getElementById('surah-translation');
const surahVerses = document.getElementById('surah-verses');
const surahType = document.getElementById('surah-type');
const versesContainer = document.getElementById('verses-container');
const languageBtn = document.getElementById('language-btn');
const currentLanguageSpan = document.getElementById('current-language');
const playSurahBtn = document.getElementById('play-surah');
const themeToggle = document.getElementById('theme-toggle');
const bookmarkSurahBtn = document.getElementById('bookmark-surah');
const readingProgress = document.getElementById('reading-progress');
const progressIndicator = document.getElementById('progress-indicator');
const progressPercentage = document.getElementById('progress-percentage');
const stickyHeader = document.getElementById('sticky-header');

// Initialize
async function init() {
    // Load saved preferences
    loadPreferences();

    // URL params override the saved position; both are range-checked
    const params = HoliBooks.getQueryParams();
    currentSurahId = HoliBooks.clampInt(params.surah, 1, TOTAL_SURAHS, currentSurahId);
    highlightedVerse = HoliBooks.clampInt(params.verse, 1, MAX_AYAHS, null);

    HoliBooks.showLoading(versesContainer, 'Loading Quran...');

    // Surah list for the dropdown. If it cannot be fetched, a numbered list
    // keeps navigation working; the surah itself is loaded separately below.
    try {
        const response = await HoliBooks.fetchJSON(`${API_BASE}/surah`);
        if (!Array.isArray(response.data) || response.data.length === 0) throw new Error('Empty surah list');
        surahs = response.data;
    } catch (error) {
        console.error('Failed to load the surah list:', error);
        surahs = getNumberedSurahList();
    }
    populateSurahDropdown();

    // Setup event listeners
    setupEventListeners();
    setupScrollProgress();
    setupStickyHeader();

    // Initialize mobile UI
    updateMobileViewToggle();
    updateMobileLanguageButton();
    updateMobileThemeButton();

    // Load current surah (opening the page must not add a history entry)
    await loadSurah(currentSurahId, { history: 'replace' });

    // Handle verse highlighting after load
    if (highlightedVerse && currentSurahData) {
        setTimeout(() => highlightAndScrollToVerse(highlightedVerse), 500);
    }
}

// Load user preferences (storage can hold anything, so every value is checked)
function loadPreferences() {
    const savedEdition = HoliBooks.storage.get('quran_edition');
    if (typeof savedEdition === 'string' && /^[a-z]{2,3}\.[a-z0-9_-]+$/i.test(savedEdition)) {
        currentEdition = savedEdition;
        updateLanguageButton();
    }

    currentSurahId = HoliBooks.clampInt(HoliBooks.storage.get('quran_surah'), 1, TOTAL_SURAHS, 1);

    const savedFontSize = HoliBooks.storage.get('quran_font_size');
    if (typeof savedFontSize === 'number' && savedFontSize >= 0.8 && savedFontSize <= 1.5) {
        currentFontSize = savedFontSize;
        applyFontSize();
    }

    const savedViewMode = HoliBooks.storage.get('quran_view_mode');
    if (VIEW_MODES.includes(savedViewMode)) {
        currentViewMode = savedViewMode;
        updateViewToggle();
    }
}

// Save preferences
function savePreferences() {
    HoliBooks.storage.set('quran_edition', currentEdition);
    HoliBooks.storage.set('quran_surah', currentSurahId);
    HoliBooks.storage.set('quran_font_size', currentFontSize);
    HoliBooks.storage.set('quran_view_mode', currentViewMode);
}

// Stand-in surah list used when the list endpoint is unreachable
function getNumberedSurahList() {
    return Array.from({ length: TOTAL_SURAHS }, (_, i) => ({
        number: i + 1,
        name: '',
        englishName: `Surah ${i + 1}`
    }));
}

// Populate surah dropdown
function populateSurahDropdown() {
    const esc = HoliBooks.escapeHTML;
    surahSelect.innerHTML = surahs.map(surah => {
        const number = HoliBooks.clampInt(surah.number, 1, TOTAL_SURAHS, null);
        if (number === null) return '';
        const arabic = surah.name ? ` (${esc(surah.name)})` : '';
        return `<option value="${number}">${number}. ${esc(surah.englishName)}${arabic}</option>`;
    }).join('');

    surahSelect.value = currentSurahId;
}

// Reduce Arabic text to bare letters: no vowel marks, no tatweel, one alef, one yeh
function arabicLetters(text) {
    return String(text).normalize('NFD')
        .replace(/[\u0610-\u061A\u064B-\u065F\u0670\u06D6-\u06ED\u0640]/g, '')
        .replace(/[\u0671\u0622\u0623\u0625]/g, '\u0627')
        .replace(/\u06CC/g, '\u064A')
        .replace(/\s+/g, '');
}

/**
 * AlQuran Cloud prefixes the Bismillah to ayah 1 of every surah except 1 and 9.
 * The page shows it as a banner, so drop it from the ayah to avoid showing it twice.
 * @param {string} text - ayah 1 as served
 * @param {number} surahNumber
 * @returns {string}
 */
function stripBismillah(text, surahNumber) {
    if (surahNumber === 1 || surahNumber === 9) return text;
    const words = String(text).trim().split(/\s+/);
    if (words.length > 4 && arabicLetters(words.slice(0, 4).join('')) === BISMILLAH_LETTERS) {
        return words.slice(4).join(' ');
    }
    return text;
}

// Keep the address bar in step with the surah on screen
function syncUrl(surahId, mode) {
    if (mode !== 'push' && mode !== 'replace') return;
    const url = new URL(window.location.href);
    url.searchParams.set('surah', surahId);
    if (mode === 'push') {
        // A verse number belongs to the surah it was shared with.
        url.searchParams.delete('verse');
        window.history.pushState({}, '', url);
    } else {
        window.history.replaceState({}, '', url);
    }
}

/**
 * Load a surah.
 * @param {number|string} surahId
 * @param {{history?: 'push'|'replace'|'none'}} [options] how to record it in browser history
 */
async function loadSurah(surahId, { history = 'push' } = {}) {
    const id = HoliBooks.clampInt(surahId, 1, TOTAL_SURAHS, null);
    if (id === null) return;

    const token = surahRequests.next();
    currentSurahId = id;
    surahSelect.value = id;
    updateNavigationState();
    HoliBooks.showLoading(versesContainer, 'Loading verses...');

    try {
        // Fetch Arabic text and translation in parallel
        const [arabicResponse, translationResponse] = await Promise.all([
            HoliBooks.fetchWithRetry(`${API_BASE}/surah/${id}`, {}, 2),
            HoliBooks.fetchWithRetry(`${API_BASE}/surah/${id}/${currentEdition}`, {}, 2)
        ]);

        // A newer request has started; this response is stale.
        if (!surahRequests.isCurrent(token)) return;

        const arabicData = arabicResponse.data;
        const translationData = translationResponse.data;

        // Merge Arabic with translation
        currentSurahData = {
            ...arabicData,
            ayahs: arabicData.ayahs.map((ayah, index) => ({
                ...ayah,
                text: index === 0 ? stripBismillah(ayah.text, id) : ayah.text,
                translation: translationData.ayahs[index]?.text || ''
            }))
        };

        // Build audio playlist
        audioPlaylist = currentSurahData.ayahs.map(ayah => ({
            url: `https://cdn.islamic.network/quran/audio/128/${AUDIO_RECITER}/${ayah.number}.mp3`,
            title: `Ayah ${ayah.numberInSurah}`,
            subtitle: `Surah ${currentSurahData.englishName}`,
            ayahIndex: ayah.numberInSurah - 1
        }));

        // Update UI
        updateSurahInfo(currentSurahData);
        renderVerses(currentSurahData);
        updateBookmarkButton();
        updateStickyHeader();

        // Update URL and save state
        syncUrl(id, history);
        savePreferences();

        // Scroll to top with smooth animation
        HoliBooks.scrollToTop();

    } catch (error) {
        if (!surahRequests.isCurrent(token)) return;
        console.error(`Failed to load surah ${id}:`, error);
        showSurahLoadError(id, history);
    }
}

// The API could not be reached: say so for the surah that was asked for.
// (Earlier builds showed Al-Fatihah here whatever surah was requested.)
function showSurahLoadError(surahId, history) {
    currentSurahData = null;
    audioPlaylist = [];

    const known = surahs.find(surah => surah.number === surahId) || {};
    surahName.textContent = known.name || '';
    surahTransliteration.textContent = known.englishName || `Surah ${surahId}`;
    surahTranslation.textContent = known.englishNameTranslation || '';
    surahVerses.textContent = known.numberOfAyahs ? `${known.numberOfAyahs} Verses` : '';
    surahType.textContent = known.revelationType || '';
    updateBookmarkButton();
    syncUrl(surahId, history);

    HoliBooks.showError(
        versesContainer,
        `Could not load Surah ${surahId}. Check your connection and try again.`,
        () => loadSurah(surahId, { history: 'replace' })
    );
}

// Update surah info header
function updateSurahInfo(surah) {
    surahName.textContent = surah.name;
    surahTransliteration.textContent = surah.englishName;
    surahTranslation.textContent = surah.englishNameTranslation;
    surahVerses.textContent = `${surah.numberOfAyahs} Verses`;
    surahType.textContent = surah.revelationType;
}

// Update sticky header info
function updateStickyHeader() {
    if (currentSurahData) {
        stickySurahName.textContent = currentSurahData.name;
        stickySurahMeta.textContent = `${currentSurahData.englishName} • ${currentSurahData.numberOfAyahs} Verses`;
    }
}

// Render verses
function renderVerses(surah) {
    let html = '';

    // Add Bismillah for all surahs except Al-Fatihah (1) and At-Tawbah (9)
    if (surah.number !== 1 && surah.number !== 9) {
        const bismillahStyle = currentViewMode === 'translation' ? 'display: none;' : '';
        html += `
            <div class="bismillah-banner" style="${bismillahStyle}">
                ${BISMILLAH_BANNER}
            </div>
        `;
    }

    // Render each verse. Text from the API is escaped before it becomes HTML.
    const esc = HoliBooks.escapeHTML;
    surah.ayahs.forEach((ayah, index) => {
        const verseNumber = HoliBooks.clampInt(ayah.numberInSurah, 1, MAX_AYAHS, index + 1);
        const isBookmarked = bookmarkManager.isBookmarked('islam', `Quran ${surah.number}:${verseNumber}`);
        const arabicStyle = currentViewMode === 'translation' ? 'display: none;' : '';
        const translationStyle = currentViewMode === 'arabic' ? 'display: none;' : '';
        
        html += `
            <article class="verse-card" id="verse-${verseNumber}" data-index="${index}" data-verse="${verseNumber}">
                <div class="verse-number">${verseNumber}</div>
                <div class="verse-content" style="font-size: ${currentFontSize}rem;">
                    <p class="arabic-text" dir="rtl" lang="ar" style="${arabicStyle}">${esc(ayah.text)}</p>
                    <p class="translation-text" style="${translationStyle}">${esc(ayah.translation)}</p>
                </div>
                <div class="verse-actions">
                    <button class="verse-action-btn ${isBookmarked ? 'active' : ''}" 
                            onclick="toggleVerseBookmark(${index})" 
                            title="${isBookmarked ? 'Remove bookmark' : 'Bookmark this verse'}">
                        <svg width="18" height="18" viewBox="0 0 24 24" fill="${isBookmarked ? 'currentColor' : 'none'}" stroke="currentColor" stroke-width="2">
                            <path d="M17 3H7c-1.1 0-1.99.9-1.99 2L5 21l7-3 7 3V5c0-1.1-.9-2-2-2z"/>
                        </svg>
                    </button>
                    <button class="verse-action-btn" onclick="copyVerse(${index})" title="Copy verse">
                        <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor">
                            <path d="M16 1H4c-1.1 0-2 .9-2 2v14h2V3h12V1zm3 4H8c-1.1 0-2 .9-2 2v14c0 1.1.9 2 2 2h11c1.1 0 2-.9 2-2V7c0-1.1-.9-2-2-2zm0 16H8V7h11v14z"/>
                        </svg>
                    </button>
                    <button class="verse-action-btn" onclick="shareVerse(${index})" title="Share verse">
                        <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor">
                            <path d="M18 16.08c-.76 0-1.44.3-1.96.77L8.91 12.7c.05-.23.09-.46.09-.7s-.04-.47-.09-.7l7.05-4.11c.54.5 1.25.81 2.04.81 1.66 0 3-1.34 3-3s-1.34-3-3-3-3 1.34-3 3c0 .24.04.47.09.7L8.04 9.81C7.5 9.31 6.79 9 6 9c-1.66 0-3 1.34-3 3s1.34 3 3 3c.79 0 1.5-.31 2.04-.81l7.12 4.16c-.05.21-.08.43-.08.65 0 1.61 1.31 2.92 2.92 2.92 1.61 0 2.92-1.31 2.92-2.92s-1.31-2.92-2.92-2.92z"/>
                        </svg>
                    </button>
                    <button class="verse-action-btn verse-audio-btn" onclick="playVerse(${index})" title="Play audio">
                        <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor">
                            <path d="M8 5v14l11-7z"/>
                        </svg>
                    </button>
                </div>
            </article>
        `;
    });

    versesContainer.innerHTML = html;
}

// Update navigation state
function updateNavigationState() {
    const canGoPrev = currentSurahId > 1;
    const canGoNext = currentSurahId < TOTAL_SURAHS;

    prevBtn.disabled = !canGoPrev;
    nextBtn.disabled = !canGoNext;
    prevBtnBottom.disabled = !canGoPrev;
    nextBtnBottom.disabled = !canGoNext;
    
    if (stickyPrevBtn) stickyPrevBtn.disabled = !canGoPrev;
    if (stickyNextBtn) stickyNextBtn.disabled = !canGoNext;
}

// Setup event listeners
function setupEventListeners() {
    // Surah selection
    surahSelect.addEventListener('change', (e) => {
        loadSurah(e.target.value);
    });

    // Back/Forward: show the surah the address bar now points at
    window.addEventListener('popstate', () => {
        const id = HoliBooks.clampInt(HoliBooks.getQueryParams().surah, 1, TOTAL_SURAHS, 1);
        if (id !== currentSurahId || !currentSurahData) loadSurah(id, { history: 'none' });
    });

    // Navigation buttons
    prevBtn.addEventListener('click', () => navigateSurah(-1));
    nextBtn.addEventListener('click', () => navigateSurah(1));
    prevBtnBottom.addEventListener('click', () => navigateSurah(-1));
    nextBtnBottom.addEventListener('click', () => navigateSurah(1));
    
    // Sticky header navigation
    if (stickyPrevBtn) stickyPrevBtn.addEventListener('click', () => navigateSurah(-1));
    if (stickyNextBtn) stickyNextBtn.addEventListener('click', () => navigateSurah(1));

    // Quick navigation
    const quickNavInput = document.getElementById('quick-nav-input');
    const quickNavBtn = document.getElementById('quick-nav-btn');
    
    quickNavBtn.addEventListener('click', () => {
        const num = HoliBooks.clampInt(quickNavInput.value, 1, TOTAL_SURAHS, null);
        if (num !== null) {
            loadSurah(num);
            quickNavInput.value = '';
        }
    });

    quickNavInput.addEventListener('keypress', (e) => {
        if (e.key === 'Enter') {
            quickNavBtn.click();
        }
    });

    // Keyboard navigation
    document.addEventListener('keydown', (e) => {
        if (e.target.tagName === 'INPUT' || e.target.tagName === 'SELECT') return;
        // While the audio player is open the arrow keys seek the recitation.
        if (window.audioPlayer?.playerEl?.classList.contains('visible')) return;

        if (e.key === 'ArrowLeft' && currentSurahId > 1) {
            navigateSurah(-1);
        } else if (e.key === 'ArrowRight' && currentSurahId < TOTAL_SURAHS) {
            navigateSurah(1);
        }
    });

    // Language selector
    languageBtn.addEventListener('click', () => {
        window.languageSelector.open('islam', (newEdition) => {
            currentEdition = newEdition;
            savePreferences();
            updateLanguageButton();
            updateMobileLanguageButton();
            loadSurah(currentSurahId);
        });
    });

    // Play surah
    playSurahBtn.addEventListener('click', () => {
        if (audioPlaylist.length > 0) {
            window.audioPlayer.loadPlaylist(audioPlaylist, 0);
            highlightPlayingVerse(0);
        }
    });

    // Bookmark entire surah
    bookmarkSurahBtn.addEventListener('click', () => {
        if (!currentSurahData) return;
        const firstAyah = currentSurahData.ayahs[0];
        const bookmark = {
            religion: 'islam',
            religionName: 'Islam',
            text: firstAyah.translation,
            reference: `Quran ${currentSurahData.number}:1-${currentSurahData.numberOfAyahs}`,
            translation: firstAyah.text
        };
        
        const wasAdded = bookmarkManager.toggleBookmark(bookmark);
        updateBookmarkButton();
    });

    // Theme toggle
    themeToggle.addEventListener('click', () => {
        HoliBooks.theme.toggle();
        updateThemeIcon();
        updateMobileThemeButton();
    });

    // Font size controls (desktop)
    document.getElementById('font-increase').addEventListener('click', () => {
        currentFontSize = Math.min(currentFontSize + 0.1, 1.5);
        applyFontSize();
        savePreferences();
    });

    document.getElementById('font-decrease').addEventListener('click', () => {
        currentFontSize = Math.max(currentFontSize - 0.1, 0.8);
        applyFontSize();
        savePreferences();
    });

    // View mode toggle (desktop)
    document.querySelectorAll('.view-toggle-btn').forEach(btn => {
        btn.addEventListener('click', () => {
            currentViewMode = btn.dataset.view;
            updateViewToggle();
            updateMobileViewToggle();
            if (currentSurahData) renderVerses(currentSurahData);
            savePreferences();
        });
    });

    // Mobile menu
    setupMobileMenu();

    // Track audio progress
    if (window.audioPlayer) {
        window.audioPlayer.audio.addEventListener('ended', () => {
            const currentIdx = window.audioPlayer.currentIndex;
            highlightPlayingVerse(currentIdx);
        });
    }

    updateThemeIcon();
}

// Setup mobile menu
function setupMobileMenu() {
    const mobileMenuBtn = document.getElementById('mobile-menu-btn');
    const mobileMenuClose = document.getElementById('mobile-menu-close');
    const mobileMenu = document.getElementById('mobile-menu');
    const mobileMenuOverlay = document.getElementById('mobile-menu-overlay');

    function openMobileMenu() {
        mobileMenu.classList.add('active');
        mobileMenuOverlay.classList.add('active');
        document.body.style.overflow = 'hidden';
    }

    function closeMobileMenu() {
        mobileMenu.classList.remove('active');
        mobileMenuOverlay.classList.remove('active');
        document.body.style.overflow = '';
    }

    mobileMenuBtn.addEventListener('click', openMobileMenu);
    mobileMenuClose.addEventListener('click', closeMobileMenu);
    mobileMenuOverlay.addEventListener('click', closeMobileMenu);

    // Mobile view toggle
    document.querySelectorAll('.mobile-view-option').forEach(btn => {
        btn.addEventListener('click', () => {
            currentViewMode = btn.dataset.view;
            updateViewToggle();
            updateMobileViewToggle();
            if (currentSurahData) renderVerses(currentSurahData);
            savePreferences();
        });
    });

    // Mobile font controls
    const mobileFontIncrease = document.getElementById('mobile-font-increase');
    const mobileFontDecrease = document.getElementById('mobile-font-decrease');

    if (mobileFontIncrease) {
        mobileFontIncrease.addEventListener('click', () => {
            currentFontSize = Math.min(currentFontSize + 0.1, 1.5);
            applyFontSize();
            savePreferences();
        });
    }

    if (mobileFontDecrease) {
        mobileFontDecrease.addEventListener('click', () => {
            currentFontSize = Math.max(currentFontSize - 0.1, 0.8);
            applyFontSize();
            savePreferences();
        });
    }

    // Mobile language selector
    const mobileLanguageBtn = document.getElementById('mobile-language-btn');
    if (mobileLanguageBtn) {
        mobileLanguageBtn.addEventListener('click', () => {
            window.languageSelector.open('islam', (newEdition) => {
                currentEdition = newEdition;
                savePreferences();
                updateLanguageButton();
                updateMobileLanguageButton();
                loadSurah(currentSurahId);
            });
        });
    }

    // Mobile theme toggle
    const mobileThemeBtn = document.getElementById('mobile-theme-btn');
    if (mobileThemeBtn) {
        mobileThemeBtn.addEventListener('click', () => {
            HoliBooks.theme.toggle();
            updateThemeIcon();
            updateMobileThemeButton();
        });
    }
}

// Update mobile view toggle UI
function updateMobileViewToggle() {
    document.querySelectorAll('.mobile-view-option').forEach(btn => {
        btn.classList.toggle('active', btn.dataset.view === currentViewMode);
    });
}

// Update mobile language button
function updateMobileLanguageButton() {
    const mobileCurrentLanguage = document.getElementById('mobile-current-language');
    if (mobileCurrentLanguage) {
        const config = window.languageSelector?.getLanguageConfig().islam;
        if (config) {
            const lang = config.languages.find(l => l.code === currentEdition);
            if (lang) {
                mobileCurrentLanguage.textContent = lang.translator;
            }
        }
    }
}

// Update mobile theme button
function updateMobileThemeButton() {
    const mobileThemeText = document.getElementById('mobile-theme-text');
    const mobileThemeIcon = document.getElementById('mobile-theme-icon');
    const current = HoliBooks.theme.current;
    const labels = { light: 'Light Linen', sepia: 'Warm Sepia', dark: 'Obsidian Ink' };
    if (mobileThemeText) {
        mobileThemeText.textContent = `Theme: ${labels[current] || 'Light Linen'}`;
    }
    if (mobileThemeIcon) {
        const isDark = current === 'dark';
        mobileThemeIcon.innerHTML = isDark 
            ? '<path d="M12 3c-4.97 0-9 4.03-9 9s4.03 9 9 9 9-4.03 9-9c0-.46-.04-.92-.1-1.36-.98 1.37-2.58 2.26-4.4 2.26-2.98 0-5.4-2.42-5.4-5.4 0-1.81.89-3.42 2.26-4.4-.44-.06-.9-.1-1.36-.1z"/>'
            : '<path d="M12 7c-2.76 0-5 2.24-5 5s2.24 5 5 5 5-2.24 5-5-2.24-5-5-5zM2 13h2c.55 0 1-.45 1-1s-.45-1-1-1H2c-.55 0-1 .45-1 1s.45 1 1 1zm18 0h2c.55 0 1-.45 1-1s-.45-1-1-1h-2c-.55 0-1 .45-1 1s.45 1 1 1zM11 2v2c0 .55.45 1 1 1s1-.45 1-1V2c0-.55-.45-1-1-1s-1 .45-1 1zm0 18v2c0 .55.45 1 1 1s1-.45 1-1v-2c0-.55-.45-1-1-1s-1 .45-1 1zM5.99 4.58c-.39-.39-1.03-.39-1.41 0-.39.39-.39 1.03 0 1.41l1.06 1.06c.39.39 1.03.39 1.41 0s.39-1.03 0-1.41L5.99 4.58zm12.37 12.37c-.39-.39-1.03-.39-1.41 0-.39.39-.39 1.03 0 1.41l1.06 1.06c.39.39 1.03.39 1.41 0 .39-.39.39-1.03 0-1.41l-1.06-1.06zm1.06-10.96c.39-.39.39-1.03 0-1.41-.39-.39-1.03-.39-1.41 0l-1.06 1.06c-.39.39-.39 1.03 0 1.41s1.03.39 1.41 0l1.06-1.06zM7.05 18.36c.39-.39.39-1.03 0-1.41-.39-.39-1.03-.39-1.41 0l-1.06 1.06c-.39.39-.39 1.03 0 1.41s1.03.39 1.41 0l1.06-1.06z"/>';
    }
}

// Navigate to previous/next surah
function navigateSurah(direction) {
    const newId = currentSurahId + direction;
    if (newId >= 1 && newId <= TOTAL_SURAHS) {
        loadSurah(newId);
    }
}

// Update theme icon
function updateThemeIcon() {
    const isDark = HoliBooks.theme.current === 'dark';
    document.getElementById('theme-icon-dark').style.display = isDark ? 'block' : 'none';
    document.getElementById('theme-icon-light').style.display = isDark ? 'none' : 'block';
}

// Update language button text
function updateLanguageButton() {
    const config = window.languageSelector?.getLanguageConfig().islam;
    if (config) {
        const lang = config.languages.find(l => l.code === currentEdition);
        if (lang) {
            currentLanguageSpan.textContent = lang.translator;
        }
    }
}

// Update view toggle UI
function updateViewToggle() {
    document.querySelectorAll('.view-toggle-btn').forEach(btn => {
        btn.classList.toggle('active', btn.dataset.view === currentViewMode);
    });
}

// Apply font size
function applyFontSize() {
    document.querySelectorAll('.verse-content').forEach(el => {
        el.style.fontSize = `${currentFontSize}rem`;
    });
    const readout = document.getElementById('quran-font-readout');
    if (readout) {
        readout.textContent = `${Math.round(currentFontSize * 100)}%`;
    }
}

// Update bookmark button state
function updateBookmarkButton() {
    const isBookmarked = bookmarkManager.isBookmarked('islam', `Quran ${currentSurahId}:1-${currentSurahData?.numberOfAyahs || 0}`);
    bookmarkSurahBtn.innerHTML = `
        <svg width="20" height="20" viewBox="0 0 24 24" fill="${isBookmarked ? 'currentColor' : 'none'}" stroke="currentColor" stroke-width="2">
            <path d="M17 3H7c-1.1 0-1.99.9-1.99 2L5 21l7-3 7 3V5c0-1.1-.9-2-2-2z"/>
        </svg>
        ${isBookmarked ? 'Bookmarked' : 'Bookmark'}
    `;
    bookmarkSurahBtn.classList.toggle('active', isBookmarked);
}

// Toggle verse bookmark
function toggleVerseBookmark(index) {
    const ayah = currentSurahData?.ayahs[index];
    if (!ayah) return;
    const bookmark = {
        religion: 'islam',
        religionName: 'Islam',
        text: ayah.translation,
        reference: `Quran ${currentSurahData.number}:${ayah.numberInSurah}`,
        translation: ayah.text
    };
    
    const wasAdded = bookmarkManager.toggleBookmark(bookmark);
    
    // Update button UI
    const card = document.querySelector(`.verse-card[data-index="${index}"]`);
    const btn = card?.querySelector('.verse-action-btn');
    if (btn) {
        btn.classList.toggle('active', wasAdded);
        btn.innerHTML = `
            <svg width="18" height="18" viewBox="0 0 24 24" fill="${wasAdded ? 'currentColor' : 'none'}" stroke="currentColor" stroke-width="2">
                <path d="M17 3H7c-1.1 0-1.99.9-1.99 2L5 21l7-3 7 3V5c0-1.1-.9-2-2-2z"/>
            </svg>
        `;
        btn.title = wasAdded ? 'Remove bookmark' : 'Bookmark this verse';
    }
}

// Copy verse
function copyVerse(index) {
    const ayah = currentSurahData?.ayahs[index];
    if (!ayah) return;
    const text = `"${ayah.translation}" — Quran ${currentSurahData.number}:${ayah.numberInSurah}`;

    // The Clipboard API only exists on secure origins.
    if (!navigator.clipboard) {
        showToast('Copying is not available in this browser', 'error');
        return;
    }
    navigator.clipboard.writeText(text).then(() => {
        showToast('Verse copied to clipboard!', 'success');
    }).catch(() => {
        showToast('Failed to copy verse', 'error');
    });
}

// Share verse
function shareVerse(index) {
    const ayah = currentSurahData?.ayahs[index];
    if (!ayah) return;
    const text = `"${ayah.translation}" — Quran ${currentSurahData.number}:${ayah.numberInSurah}`;
    
    if (navigator.share) {
        navigator.share({
            title: 'HoliBooks - Quran Verse',
            text: text
        });
    } else {
        copyVerse(index);
    }
}

// Play individual verse
function playVerse(index) {
    if (audioPlaylist.length > index) {
        window.audioPlayer.loadPlaylist(audioPlaylist, index);
        highlightPlayingVerse(index);
    }
}

// Highlight playing verse
function highlightPlayingVerse(index) {
    document.querySelectorAll('.verse-card.playing').forEach(el => {
        el.classList.remove('playing');
    });

    const verseCard = document.querySelector(`.verse-card[data-index="${index}"]`);
    if (verseCard) {
        verseCard.classList.add('playing');
        verseCard.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
}

// Setup scroll progress
function setupScrollProgress() {
    const updateProgress = () => {
        const scrollTop = window.scrollY;
        const docHeight = document.documentElement.scrollHeight - window.innerHeight;
        const scrollPercent = Math.min(100, Math.max(0, (scrollTop / docHeight) * 100));
        
        // Update progress bar
        if (readingProgress) {
            readingProgress.style.width = scrollPercent + '%';
        }
        
        // Update percentage indicator
        if (progressPercentage) {
            progressPercentage.textContent = Math.round(scrollPercent) + '%';
        }
        
        // Show/hide progress indicator
        if (progressIndicator) {
            if (scrollPercent > 5) {
                progressIndicator.style.display = 'flex';
            } else {
                progressIndicator.style.display = 'none';
            }
        }
    };

    window.addEventListener('scroll', HoliBooks.throttle(updateProgress, 50));
    updateProgress();
}

// Setup sticky header
function setupStickyHeader() {
    if (!stickyHeader) return;
    
    const observer = new IntersectionObserver(
        (entries) => {
            entries.forEach(entry => {
                if (!entry.isIntersecting) {
                    stickyHeader.classList.add('scrolled');
                } else {
                    stickyHeader.classList.remove('scrolled');
                }
            });
        },
        { threshold: 0 }
    );
    
    // Observe the main header
    const mainHeader = document.querySelector('.quran-header');
    if (mainHeader) {
        observer.observe(mainHeader);
    }
}

// Highlight and scroll to verse
function highlightAndScrollToVerse(verseNumber) {
    // Remove any existing highlights
    document.querySelectorAll('.verse-card.highlighted').forEach(el => {
        el.classList.remove('highlighted');
    });
    
    // Find and highlight the verse
    const verseCard = document.getElementById(`verse-${verseNumber}`);
    if (verseCard) {
        verseCard.classList.add('highlighted');
        
        // Smooth scroll to verse
        setTimeout(() => {
            verseCard.scrollIntoView({ 
                behavior: 'smooth', 
                block: 'center' 
            });
        }, 100);
        
        // Remove highlight after 5 seconds
        setTimeout(() => {
            verseCard.classList.remove('highlighted');
        }, 5000);
    }
}

// Show toast notification
function showToast(message, type = 'info') {
    const container = document.getElementById('toast-container') || createToastContainer();
    
    const toast = document.createElement('div');
    toast.className = `toast ${type}`;
    const icon = type === 'success' ? '✓' : type === 'error' ? '✕' : 'ℹ';
    
    toast.innerHTML = `
        <span style="font-size: 1.2rem;">${icon}</span>
        <span>${HoliBooks.escapeHTML(message)}</span>
    `;
    
    container.appendChild(toast);
    
    setTimeout(() => {
        toast.classList.add('hide');
        setTimeout(() => toast.remove(), 300);
    }, 3000);
}

// Create toast container
function createToastContainer() {
    const container = document.createElement('div');
    container.className = 'toast-container';
    container.id = 'toast-container';
    document.body.appendChild(container);
    return container;
}

// Make functions globally accessible
window.toggleVerseBookmark = toggleVerseBookmark;
window.copyVerse = copyVerse;
window.shareVerse = shareVerse;
window.playVerse = playVerse;

// Initialize when DOM is ready
document.addEventListener('DOMContentLoaded', init);
