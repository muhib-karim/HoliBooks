/**
 * HoliBooks - Language Selector Module
 * Multi-language translation selector for all scriptures
 */

class LanguageSelector {
    constructor() {
        this.currentLanguage = 'en';
        this.currentReligion = null;
        this.languages = {};
        this.isOpen = false;

        this.init();
    }

    init() {
        this.createModalUI();
        this.bindEvents();
        this.loadFromStorage();
    }

    // Language configurations per religion
    getLanguageConfig() {
        return {
            islam: {
                title: 'Quran Translations',
                languages: [
                    { code: 'en.sahih', name: 'English', native: 'English', translator: 'Saheeh International' },
                    { code: 'en.pickthall', name: 'English', native: 'English', translator: 'Pickthall' },
                    { code: 'en.yusufali', name: 'English', native: 'English', translator: 'Yusuf Ali' },
                    { code: 'ur.ahmedali', name: 'Urdu', native: 'اردو', translator: 'Ahmed Ali' },
                    { code: 'ur.jalandhry', name: 'Urdu', native: 'اردو', translator: 'Jalandhry' },
                    { code: 'fr.hamidullah', name: 'French', native: 'Français', translator: 'Hamidullah' },
                    { code: 'de.aburida', name: 'German', native: 'Deutsch', translator: 'Abu Rida' },
                    { code: 'es.cortes', name: 'Spanish', native: 'Español', translator: 'Cortes' },
                    { code: 'tr.diyanet', name: 'Turkish', native: 'Türkçe', translator: 'Diyanet' },
                    { code: 'id.indonesian', name: 'Indonesian', native: 'Bahasa Indonesia', translator: 'Indonesian Ministry' },
                    { code: 'ru.kuliev', name: 'Russian', native: 'Русский', translator: 'Kuliev' },
                    { code: 'zh.majian', name: 'Chinese', native: '中文', translator: 'Ma Jian' },
                    { code: 'bn.bengali', name: 'Bengali', native: 'বাংলা', translator: 'Muhiuddin Khan' },
                    { code: 'hi.hindi', name: 'Hindi', native: 'हिन्दी', translator: 'Suhel Farooq' },
                    { code: 'fa.fooladvand', name: 'Persian', native: 'فارسی', translator: 'Fooladvand' },
                    { code: 'ml.abdulhameed', name: 'Malayalam', native: 'മലയാളം', translator: 'Abdul Hameed' },
                    { code: 'ta.tamil', name: 'Tamil', native: 'தமிழ்', translator: 'Jan Trust' },
                    { code: 'th.thai', name: 'Thai', native: 'ไทย', translator: 'King Fahad Complex' },
                    { code: 'sw.barwani', name: 'Swahili', native: 'Kiswahili', translator: 'Al-Barwani' },
                    { code: 'pt.elhayek', name: 'Portuguese', native: 'Português', translator: 'El-Hayek' },
                    { code: 'it.piccardo', name: 'Italian', native: 'Italiano', translator: 'Piccardo' },
                    { code: 'nl.keyzer', name: 'Dutch', native: 'Nederlands', translator: 'Keyzer' },
                    { code: 'pl.bielawskiego', name: 'Polish', native: 'Polski', translator: 'Bielawskiego' },
                    { code: 'sq.ahmeti', name: 'Albanian', native: 'Shqip', translator: 'Ahmeti' },
                    { code: 'az.mammadaliyev', name: 'Azerbaijani', native: 'Azərbaycanca', translator: 'Mammadaliyev' },
                    { code: 'bs.korkut', name: 'Bosnian', native: 'Bosanski', translator: 'Korkut' },
                    { code: 'ha.gumi', name: 'Hausa', native: 'Hausa', translator: 'Gumi' },
                    { code: 'ko.korean', name: 'Korean', native: '한국어', translator: 'Korean' },
                    { code: 'ja.japanese', name: 'Japanese', native: '日本語', translator: 'Japanese' },
                ]
            },
            christianity: {
                title: 'Bible Versions',
                languages: [
                    // Codes are wldeh/bible-api folder names. Only versions verified to
                    // exist upstream with the reader's book IDs are listed.
                    { code: 'en-kjv', name: 'English', native: 'English', translator: 'King James Version' },
                    { code: 'en-web', name: 'English', native: 'English', translator: 'World English Bible' },
                    { code: 'en-asv', name: 'English', native: 'English', translator: 'American Standard Version' },
                ]
            },
            hinduism: {
                title: 'Bhagavad Gita Translations',
                languages: [
                    { code: 'sanskrit', name: 'Sanskrit', native: 'संस्कृत', translator: 'Original' },
                    { code: 'hi', name: 'Hindi', native: 'हिन्दी', translator: 'Various' },
                    { code: 'en', name: 'English', native: 'English', translator: 'Various' },
                    { code: 'en.swami', name: 'English', native: 'English', translator: 'Swami Prabhupada' },
                    { code: 'en.gam', name: 'English', native: 'English', translator: 'Gambhirananda' },
                ]
            },
            judaism: {
                title: 'Torah Translations',
                languages: [
                    { code: 'en-ojps', name: 'English', native: 'English', translator: 'JPS 1917' },
                    { code: 'he-wlc', name: 'Hebrew', native: 'עברית', translator: 'Westminster Leningrad Codex' },
                    { code: 'en-kjv', name: 'English', native: 'English', translator: 'King James Version' },
                ]
            },
            sikhism: {
                title: 'Guru Granth Sahib Translations',
                languages: [
                    { code: 'all', name: 'All', native: 'All', translator: 'Gurmukhi + Transliteration + English' },
                    { code: 'gurmukhi', name: 'Gurmukhi', native: 'ਗੁਰਮੁਖੀ', translator: 'Original Only' },
                    { code: 'transliteration', name: 'Transliteration', native: 'Transliteration', translator: 'Romanized Punjabi' },
                    { code: 'translation', name: 'English', native: 'English', translator: 'English Translation Only' },
                ]
            },
            buddhism: {
                title: 'Dhammapada Translations',
                languages: [
                    { code: 'both', name: 'Both', native: 'Both', translator: 'Pali + English' },
                    { code: 'pali', name: 'Pali', native: 'Pāli', translator: 'Original Only' },
                    { code: 'english', name: 'English', native: 'English', translator: 'English Translation Only' },
                ]
            }
        };
    }

    createModalUI() {
        const modalHTML = `
            <div class="language-modal-overlay" id="language-modal-overlay">
                <div class="language-modal" id="language-modal" role="dialog" aria-modal="true" aria-labelledby="language-modal-title">
                    <div class="language-modal-header">
                        <h3 id="language-modal-title">Select Translation</h3>
                        <button class="btn btn-icon btn-secondary" id="language-modal-close" aria-label="Close language selector">
                            <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor">
                                <path d="M19 6.41L17.59 5 12 10.59 6.41 5 5 6.41 10.59 12 5 17.59 6.41 19 12 13.41 17.59 19 19 17.59 13.41 12z"/>
                            </svg>
                        </button>
                    </div>
                    <div class="language-search">
                        <input type="text" id="language-search" placeholder="Search languages..." class="select" />
                    </div>
                    <div class="language-list" id="language-list">
                        <!-- Languages will be populated here -->
                    </div>
                </div>
            </div>
        `;

        document.body.insertAdjacentHTML('beforeend', modalHTML);

        // Add modal styles
        const styles = document.createElement('style');
        styles.textContent = `
            .language-modal-overlay {
                position: fixed;
                inset: 0;
                background: rgba(17, 16, 14, 0.55);
                display: flex;
                align-items: center;
                justify-content: center;
                z-index: 2000;
                opacity: 0;
                visibility: hidden;
                transition: opacity var(--transition-normal), visibility var(--transition-normal);
            }
            
            .language-modal-overlay.visible {
                opacity: 1;
                visibility: visible;
            }
            
            .language-modal {
                background: var(--bg-elevated, var(--bg-card));
                border-radius: var(--radius-lg);
                border: 1px solid var(--border-strong, var(--border-color));
                box-shadow: var(--shadow-lg);
                width: 90%;
                max-width: 500px;
                max-height: 80vh;
                display: flex;
                flex-direction: column;
                transform: translateY(8px);
                transition: transform var(--transition-normal);
            }
            
            .language-modal-overlay.visible .language-modal {
                transform: translateY(0);
            }
            
            .language-modal-header {
                display: flex;
                align-items: center;
                justify-content: space-between;
                padding: var(--space-md) var(--space-lg);
                border-bottom: 1px solid var(--border-color);
            }
            
            .language-search {
                padding: var(--space-md) var(--space-lg);
                border-bottom: 1px solid var(--border-color);
            }
            
            .language-list {
                flex: 1;
                overflow-y: auto;
                padding: var(--space-md) var(--space-lg);
            }
            
            .language-group {
                margin-bottom: var(--space-lg);
            }
            
            .language-group-title {
                font-size: 0.8125rem;
                font-weight: 600;
                color: var(--text-muted);
                letter-spacing: 0.01em;
                margin-bottom: var(--space-xs);
                padding: var(--space-xs) 0;
            }
            
            .language-item {
                display: flex;
                align-items: center;
                justify-content: space-between;
                padding: 10px 12px;
                border-radius: var(--radius-md);
                border: 1px solid transparent;
                cursor: pointer;
                transition: background-color var(--transition-fast), border-color var(--transition-fast);
            }
            
            .language-item:hover {
                background: var(--bg-hover);
            }
            
            .language-item.selected {
                background: var(--accent-subtle, rgba(140, 106, 43, 0.1));
                border-color: var(--accent-primary);
            }
            
            .language-item-info {
                display: flex;
                flex-direction: column;
            }
            
            .language-item-name {
                font-weight: 500;
            }
            
            .language-item-translator {
                font-size: 0.85rem;
                color: var(--text-secondary);
            }
            
            .language-item-native {
                font-size: 0.9rem;
                color: var(--text-muted);
            }
        `;
        document.head.appendChild(styles);

        // Cache DOM elements
        this.overlay = document.getElementById('language-modal-overlay');
        this.modal = document.getElementById('language-modal');
        this.modalTitle = document.getElementById('language-modal-title');
        this.closeBtn = document.getElementById('language-modal-close');
        this.searchInput = document.getElementById('language-search');
        this.listContainer = document.getElementById('language-list');
    }

    bindEvents() {
        this.closeBtn.addEventListener('click', () => this.close());
        this.overlay.addEventListener('click', (e) => {
            if (e.target === this.overlay) this.close();
        });
        this.searchInput.addEventListener('input', (e) => this.filterLanguages(e.target.value));

        document.addEventListener('keydown', (e) => {
            if (e.key === 'Escape' && this.isOpen) this.close();
        });
    }

    open(religion, onSelect) {
        this.currentReligion = religion;
        this.onSelect = onSelect;

        const config = this.getLanguageConfig()[religion];
        if (!config) {
            console.error('Unknown religion:', religion);
            return;
        }

        this.modalTitle.textContent = config.title;
        this.renderLanguages(config.languages);

        this.overlay.classList.add('visible');
        this.isOpen = true;
        this.searchInput.focus();
    }

    close() {
        this.overlay.classList.remove('visible');
        this.isOpen = false;
        this.searchInput.value = '';
    }

    renderLanguages(languages) {
        // Group by language name
        const groups = {};
        languages.forEach(lang => {
            if (!groups[lang.name]) {
                groups[lang.name] = [];
            }
            groups[lang.name].push(lang);
        });

        const esc = (v) => (window.HoliBooks && typeof window.HoliBooks.escapeHTML === 'function')
            ? window.HoliBooks.escapeHTML(v)
            : String(v ?? '').replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));

        let html = '';
        Object.keys(groups).sort().forEach(groupName => {
            html += `<div class="language-group">`;
            html += `<div class="language-group-title">${esc(groupName)}</div>`;

            groups[groupName].forEach(lang => {
                const isSelected = this.languages[this.currentReligion] === lang.code;
                html += `
                    <div class="language-item ${isSelected ? 'selected' : ''}" data-code="${esc(lang.code)}">
                        <div class="language-item-info">
                            <span class="language-item-name">${esc(lang.translator)}</span>
                            <span class="language-item-translator">${esc(lang.native)}</span>
                        </div>
                        ${isSelected ? '<span class="badge">Selected</span>' : ''}
                    </div>
                `;
            });

            html += `</div>`;
        });

        this.listContainer.innerHTML = html;

        // Bind click events
        this.listContainer.querySelectorAll('.language-item').forEach(item => {
            item.addEventListener('click', () => {
                const code = item.dataset.code;
                this.selectLanguage(code);
            });
        });
    }

    filterLanguages(query) {
        const groups = this.listContainer.querySelectorAll('.language-group');

        query = String(query ?? '').toLowerCase();

        groups.forEach(group => {
            let hasVisible = false;
            group.querySelectorAll('.language-item').forEach(item => {
                const text = item.textContent.toLowerCase();
                const visible = text.includes(query);
                item.style.display = visible ? '' : 'none';
                if (visible) hasVisible = true;
            });
            group.style.display = hasVisible ? '' : 'none';
        });
    }

    selectLanguage(code) {
        this.languages[this.currentReligion] = code;
        this.saveToStorage();

        if (this.onSelect) {
            this.onSelect(code);
        }

        this.close();
    }

    getLanguage(religion) {
        return this.languages[religion] || this.getDefaultLanguage(religion);
    }

    getDefaultLanguage(religion) {
        const defaults = {
            islam: 'en.sahih',
            christianity: 'en-kjv',
            hinduism: 'en',
            judaism: 'en-ojps',
            sikhism: 'en',
            buddhism: 'en'
        };
        return defaults[religion] || 'en';
    }

    loadFromStorage() {
        // Stored data may be missing, corrupt or not an object; keep string choices only.
        this.languages = {};
        try {
            const parsed = JSON.parse(localStorage.getItem('holibooks_languages'));
            if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
                Object.entries(parsed).forEach(([religion, code]) => {
                    if (typeof code === 'string') this.languages[religion] = code;
                });
            }
        } catch (e) {
            console.warn('Ignoring unreadable language settings:', e);
        }
    }

    saveToStorage() {
        try {
            localStorage.setItem('holibooks_languages', JSON.stringify(this.languages));
        } catch (e) {
            console.warn('Could not save language settings:', e);
        }
    }
}

// Initialize and export
window.languageSelector = new LanguageSelector();
