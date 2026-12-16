/**
 * HoliBooks - Global Search Module
 * Search across all sacred texts
 */

class GlobalSearch {
    constructor() {
        this.isOpen = false;
        this.searchHistory = [];
        this.recentSearches = [];
        this.init();
    }

    init() {
        this.loadFromStorage();
        this.createModalUI();
        this.bindEvents();
    }

    loadFromStorage() {
        // Stored data may be missing, corrupt or not a list; keep strings only.
        this.searchHistory = [];
        try {
            const parsed = JSON.parse(localStorage.getItem('holibooks_search_history'));
            if (Array.isArray(parsed)) {
                this.searchHistory = parsed.filter(q => typeof q === 'string').slice(0, 20);
            }
        } catch (e) {
            console.error('Failed to load search history:', e);
        }
        this.recentSearches = this.searchHistory.slice(0, 5);
    }

    saveToStorage() {
        try {
            localStorage.setItem('holibooks_search_history', JSON.stringify(this.searchHistory.slice(0, 20)));
        } catch (e) {
            console.warn('Could not save search history:', e);
        }
    }

    createModalUI() {
        const modalHTML = `
            <div class="search-modal-overlay" id="search-modal-overlay">
                <div class="search-modal" id="search-modal" role="dialog" aria-modal="true" aria-label="Search scriptures">
                    <div class="search-modal-header">
                        <div class="search-input-wrapper">
                            <svg class="search-icon" width="18" height="18" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                                <path d="M15.5 14h-.79l-.28-.27C15.41 12.59 16 11.11 16 9.5 16 5.91 13.09 3 9.5 3S3 5.91 3 9.5 5.91 16 9.5 16c1.61 0 3.09-.59 4.23-1.57l.27.28v.79l5 4.99L20.49 19l-4.99-5zm-6 0C7.01 14 5 11.99 5 9.5S7.01 5 9.5 5 14 7.01 14 9.5 11.99 14 9.5 14z"/>
                            </svg>
                            <label for="search-input" class="visually-hidden">Search scriptures</label>
                            <input type="text" id="search-input" placeholder="Search scriptures, verses, chapters" class="search-input" autocomplete="off">
                            <div class="search-shortcut">ESC</div>
                        </div>
                        <button class="btn btn-icon btn-secondary" id="search-modal-close" aria-label="Close search">
                            <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                                <path d="M19 6.41L17.59 5 12 10.59 6.41 5 5 6.41 10.59 12 5 17.59 6.41 19 12 13.41 17.59 19 19 17.59 13.41 12z"/>
                            </svg>
                        </button>
                    </div>
                    <div class="search-modal-body">
                        <div class="search-recent" id="search-recent">
                            <div class="search-section-title">Recent Searches</div>
                            <div class="search-recent-list" id="search-recent-list"></div>
                        </div>
                        <div class="search-results" id="search-results" style="display: none;">
                            <div class="search-results-header">
                                <span id="search-results-count"></span>
                                <button class="btn btn-text" id="search-clear-results">Clear</button>
                            </div>
                            <div class="search-results-list" id="search-results-list"></div>
                        </div>
                        <div class="search-suggestions" id="search-suggestions">
                            <div class="search-section-title">Popular Searches</div>
                            <div class="search-suggestions-list">
                                <button class="search-suggestion-chip" data-query="love">love</button>
                                <button class="search-suggestion-chip" data-query="peace">peace</button>
                                <button class="search-suggestion-chip" data-query="mercy">mercy</button>
                                <button class="search-suggestion-chip" data-query="guidance">guidance</button>
                                <button class="search-suggestion-chip" data-query="forgiveness">forgiveness</button>
                                <button class="search-suggestion-chip" data-query="faith">faith</button>
                            </div>
                        </div>
                    </div>
                    <div class="search-modal-footer">
                        <div class="search-shortcuts-hint">
                            <span><kbd>↑</kbd> <kbd>↓</kbd> Navigate</span>
                            <span><kbd>↵</kbd> Select</span>
                            <span><kbd>esc</kbd> Close</span>
                        </div>
                    </div>
                </div>
            </div>

            <!-- Floating Search Button -->
            <button class="search-fab" id="search-fab" title="Search (Ctrl+K)" aria-label="Search scriptures">
                <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                    <path d="M15.5 14h-.79l-.28-.27C15.41 12.59 16 11.11 16 9.5 16 5.91 13.09 3 9.5 3S3 5.91 3 9.5 5.91 16 9.5 16c1.61 0 3.09-.59 4.23-1.57l.27.28v.79l5 4.99L20.49 19l-4.99-5zm-6 0C7.01 14 5 11.99 5 9.5S7.01 5 9.5 5 14 7.01 14 9.5 11.99 14 9.5 14z"/>
                </svg>
            </button>
        `;

        const styles = document.createElement('style');
        styles.textContent = `
            .search-modal-overlay {
                position: fixed;
                inset: 0;
                background: rgba(17, 16, 14, 0.55);
                z-index: 3000;
                display: flex;
                align-items: flex-start;
                justify-content: center;
                padding-top: 10vh;
                opacity: 0;
                visibility: hidden;
                transition: opacity var(--transition-fast), visibility var(--transition-fast);
            }

            .search-modal-overlay.open {
                opacity: 1;
                visibility: visible;
            }

            .search-modal {
                width: 92%;
                max-width: 640px;
                background: var(--bg-elevated, var(--bg-card));
                border: 1px solid var(--border-strong, var(--border-color));
                border-radius: var(--radius-lg);
                box-shadow: var(--shadow-lg);
                overflow: hidden;
                transform: translateY(-8px);
                transition: transform var(--transition-normal);
            }

            .search-modal-overlay.open .search-modal {
                transform: translateY(0);
            }

            .search-modal-header {
                display: flex;
                align-items: center;
                gap: var(--space-sm);
                padding: var(--space-md) var(--space-lg);
                border-bottom: 1px solid var(--border-color);
            }

            .search-input-wrapper {
                flex: 1;
                display: flex;
                align-items: center;
                gap: var(--space-sm);
                background: var(--bg-primary);
                border: 1px solid var(--border-strong, var(--border-color));
                border-radius: var(--radius-md);
                padding: 8px 12px;
            }

            .search-input-wrapper:focus-within {
                border-color: var(--accent-primary);
            }

            .search-icon {
                color: var(--text-muted);
                flex-shrink: 0;
            }

            .search-input {
                flex: 1;
                background: transparent;
                border: none;
                color: var(--text-primary);
                font-family: var(--font-primary);
                font-size: 0.96rem;
                outline: none;
            }

            .search-input::placeholder {
                color: var(--text-muted);
            }

            .search-shortcut {
                font-size: 0.72rem;
                color: var(--text-muted);
                background: var(--bg-secondary);
                padding: 2px 6px;
                border-radius: var(--radius-xs);
                border: 1px solid var(--border-color);
            }

            .search-modal-body {
                max-height: 52vh;
                overflow-y: auto;
                padding: var(--space-md) 0;
            }

            .search-section-title {
                font-size: 0.8125rem;
                font-weight: 600;
                color: var(--text-muted);
                letter-spacing: 0.01em;
                padding: var(--space-xs) var(--space-lg);
            }

            .search-recent-list,
            .search-results-list {
                padding: 0 var(--space-md);
            }

            .search-recent-item,
            .search-result-item {
                display: flex;
                align-items: center;
                gap: var(--space-md);
                padding: 10px 12px;
                border-radius: var(--radius-md);
                border: 1px solid transparent;
                cursor: pointer;
                transition: background-color var(--transition-fast), border-color var(--transition-fast);
            }

            .search-recent-item:hover,
            .search-result-item:hover,
            .search-recent-item.selected,
            .search-result-item.selected {
                background: var(--bg-hover);
                border-color: var(--border-color);
            }

            .search-recent-item svg,
            .search-result-icon {
                color: var(--text-muted);
                flex-shrink: 0;
            }

            .search-recent-text {
                flex: 1;
                color: var(--text-primary);
            }

            .search-recent-remove {
                opacity: 0.6;
                background: transparent;
                border: none;
                cursor: pointer;
                color: var(--text-muted);
                transition: opacity var(--transition-fast), color var(--transition-fast);
            }

            .search-recent-item:hover .search-recent-remove {
                opacity: 1;
            }

            .search-recent-remove:hover {
                color: var(--text-primary);
            }

            .search-results-header {
                display: flex;
                align-items: center;
                justify-content: space-between;
                padding: var(--space-xs) var(--space-lg) var(--space-sm);
                border-bottom: 1px solid var(--border-color);
                margin-bottom: var(--space-sm);
                font-size: 0.85rem;
                color: var(--text-secondary);
            }

            .search-result-item {
                flex-direction: column;
                align-items: flex-start;
                gap: 6px;
            }

            .search-result-meta {
                display: flex;
                align-items: center;
                gap: var(--space-sm);
                font-size: 0.8125rem;
            }

            .search-result-religion {
                display: inline-flex;
                align-items: center;
                gap: 6px;
                font-weight: 500;
                color: var(--accent-secondary, var(--accent-primary));
            }

            .search-result-reference {
                color: var(--text-muted);
            }

            .search-result-text {
                font-family: var(--font-serif, serif);
                color: var(--text-primary);
                line-height: 1.65;
                display: -webkit-box;
                -webkit-line-clamp: 2;
                -webkit-box-orient: vertical;
                overflow: hidden;
            }

            .search-result-highlight {
                background: var(--accent-subtle, rgba(140, 106, 43, 0.14));
                border-bottom: 1px solid var(--accent-primary);
                border-radius: 2px;
                padding: 0 2px;
            }

            .search-suggestions-list {
                display: flex;
                flex-wrap: wrap;
                gap: var(--space-xs);
                padding: var(--space-xs) var(--space-lg);
            }

            .search-suggestion-chip {
                background: var(--bg-secondary);
                border: 1px solid var(--border-color);
                border-radius: var(--radius-full);
                padding: 6px 12px;
                color: var(--text-secondary);
                font-family: var(--font-primary);
                font-size: 0.85rem;
                cursor: pointer;
                transition: background-color var(--transition-fast), color var(--transition-fast), border-color var(--transition-fast);
            }

            .search-suggestion-chip:hover {
                background: var(--primary);
                color: var(--primary-foreground);
                border-color: var(--primary);
            }

            .search-modal-footer {
                padding: var(--space-sm) var(--space-lg);
                border-top: 1px solid var(--border-color);
                background: var(--bg-primary);
            }

            .search-shortcuts-hint {
                display: flex;
                gap: var(--space-lg);
                font-size: 0.75rem;
                color: var(--text-muted);
            }

            .search-shortcuts-hint kbd {
                background: var(--bg-secondary);
                border: 1px solid var(--border-color);
                border-radius: var(--radius-xs);
                padding: 2px 6px;
                font-family: inherit;
            }

            /* Floating Search Button */
            .search-fab {
                position: fixed;
                bottom: 24px;
                right: 24px;
                width: 48px;
                height: 48px;
                border-radius: var(--radius-full);
                background: var(--bg-elevated, var(--bg-card));
                border: 1px solid var(--border-strong, var(--border-color));
                color: var(--text-primary);
                cursor: pointer;
                display: flex;
                align-items: center;
                justify-content: center;
                box-shadow: var(--shadow-md);
                transition: background-color var(--transition-fast), color var(--transition-fast), border-color var(--transition-fast);
                z-index: 95;
            }

            .search-fab:hover {
                background: var(--primary);
                color: var(--primary-foreground);
                border-color: var(--primary);
            }

            @media (max-width: 1180px) {
                .search-fab {
                    display: none;
                }
            }

            @media (max-width: 768px) {
                .search-modal-overlay {
                    padding-top: 0;
                    align-items: flex-end;
                }

                .search-modal {
                    width: 100%;
                    max-width: 100%;
                    border-radius: var(--radius-lg) var(--radius-lg) 0 0;
                    max-height: 82vh;
                }

                .search-shortcuts-hint {
                    display: none;
                }
            }
        `;

        document.head.appendChild(styles);
        document.body.insertAdjacentHTML('beforeend', modalHTML);

        // Cache elements
        this.overlay = document.getElementById('search-modal-overlay');
        this.modal = document.getElementById('search-modal');
        this.input = document.getElementById('search-input');
        this.recentSection = document.getElementById('search-recent');
        this.recentList = document.getElementById('search-recent-list');
        this.resultsSection = document.getElementById('search-results');
        this.resultsList = document.getElementById('search-results-list');
        this.resultsCount = document.getElementById('search-results-count');
        this.suggestionsSection = document.getElementById('search-suggestions');
    }

    bindEvents() {
        // Toggle modal
        document.getElementById('search-fab').addEventListener('click', () => this.open());
        document.getElementById('search-modal-close').addEventListener('click', () => this.close());
        this.overlay.addEventListener('click', (e) => {
            if (e.target === this.overlay) this.close();
        });

        // Search input
        this.input.addEventListener('input', (e) => this.handleInput(e.target.value));
        this.input.addEventListener('keydown', (e) => this.handleKeydown(e));

        // Clear results
        document.getElementById('search-clear-results').addEventListener('click', () => {
            this.input.value = '';
            this.showRecent();
            this.input.focus();
        });

        // Suggestion chips
        document.querySelectorAll('.search-suggestion-chip').forEach(chip => {
            chip.addEventListener('click', () => {
                this.input.value = chip.dataset.query;
                this.handleInput(chip.dataset.query);
            });
        });

        // Keyboard shortcut (Ctrl/Cmd + K)
        document.addEventListener('keydown', (e) => {
            if ((e.metaKey || e.ctrlKey) && e.key === 'k') {
                e.preventDefault();
                this.open();
            }
            if (e.key === 'Escape' && this.isOpen) {
                this.close();
            }
        });
    }

    open() {
        this.isOpen = true;
        this.overlay.classList.add('open');
        document.body.style.overflow = 'hidden';
        this.input.focus();
        this.renderRecent();
    }

    close() {
        this.isOpen = false;
        this.overlay.classList.remove('open');
        document.body.style.overflow = '';
        this.input.value = '';
        this.showRecent();
    }

    handleInput(query) {
        if (!query.trim()) {
            this.showRecent();
            return;
        }

        this.showResults();
        this.performSearch(query);
    }

    handleKeydown(e) {
        const items = this.resultsSection.style.display !== 'none' 
            ? this.resultsList.querySelectorAll('.search-result-item')
            : this.recentList.querySelectorAll('.search-recent-item');
        
        const selected = this.modal.querySelector('.selected');
        let index = Array.from(items).indexOf(selected);

        switch (e.key) {
            case 'ArrowDown':
                e.preventDefault();
                index = Math.min(index + 1, items.length - 1);
                this.selectItem(items, index);
                break;
            case 'ArrowUp':
                e.preventDefault();
                index = Math.max(index - 1, -1);
                if (index === -1) {
                    this.input.focus();
                    selected?.classList.remove('selected');
                } else {
                    this.selectItem(items, index);
                }
                break;
            case 'Enter':
                if (selected) {
                    selected.click();
                } else if (this.input.value.trim()) {
                    this.addToHistory(this.input.value.trim());
                }
                break;
        }
    }

    selectItem(items, index) {
        items.forEach(item => item.classList.remove('selected'));
        if (items[index]) {
            items[index].classList.add('selected');
            items[index].scrollIntoView({ block: 'nearest' });
        }
    }

    showRecent() {
        this.recentSection.style.display = 'block';
        this.resultsSection.style.display = 'none';
        this.suggestionsSection.style.display = 'block';
        this.renderRecent();
    }

    showResults() {
        this.recentSection.style.display = 'none';
        this.resultsSection.style.display = 'block';
        this.suggestionsSection.style.display = 'none';
    }

    renderRecent() {
        if (this.recentSearches.length === 0) {
            this.recentSection.style.display = 'none';
            return;
        }

        this.recentList.innerHTML = this.recentSearches.map((query, index) => `
            <div class="search-recent-item" data-index="${index}">
                <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor">
                    <path d="M13 3c-4.97 0-9 4.03-9 9H1l3.89 3.89.07.14L9 12H6c0-3.87 3.13-7 7-7s7 3.13 7 7-3.13 7-7 7c-1.93 0-3.68-.79-4.94-2.06l-1.42 1.42C8.27 19.99 10.51 21 13 21c4.97 0 9-4.03 9-9s-4.03-9-9-9zm-1 5v5l4.28 2.54.72-1.21-3.5-2.08V8H12z"/>
                </svg>
                <span class="search-recent-text">${this.escapeHtml(query)}</span>
                <button class="search-recent-remove" data-index="${index}" type="button">
                    <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor">
                        <path d="M19 6.41L17.59 5 12 10.59 6.41 5 5 6.41 10.59 12 5 17.59 6.41 19 12 13.41 17.59 19 19 17.59 13.41 12z"/>
                    </svg>
                </button>
            </div>
        `).join('');

        this.recentList.querySelectorAll('.search-recent-item').forEach((item, index) => {
            item.addEventListener('click', () => {
                const query = this.recentSearches[index];
                this.input.value = query;
                this.handleInput(query);
            });
        });
        this.recentList.querySelectorAll('.search-recent-remove').forEach((button) => {
            button.addEventListener('click', (e) => {
                e.stopPropagation();
                this.removeFromHistory(Number(button.dataset.index));
            });
        });
    }

    addToHistory(query) {
        this.searchHistory = [query, ...this.searchHistory.filter(q => q !== query)].slice(0, 20);
        this.recentSearches = this.searchHistory.slice(0, 5);
        this.saveToStorage();
    }

    removeFromHistory(index) {
        const query = this.recentSearches[index];
        this.searchHistory = this.searchHistory.filter(q => q !== query);
        this.recentSearches = this.searchHistory.slice(0, 5);
        this.saveToStorage();
        this.renderRecent();
    }

    async performSearch(query) {
        // This searches a small built-in sample, not the full texts.
        const results = this.getSampleResults(query);
        
        this.resultsCount.textContent = `${results.length} results found`;
        
        if (results.length === 0) {
            this.resultsList.innerHTML = `
                <div class="search-empty" style="text-align: center; padding: var(--space-2xl); color: var(--text-secondary);">
                    <p>No results found for "${this.escapeHtml(query)}"</p>
                    <p style="font-size: 0.875rem; margin-top: var(--space-sm);">Try different keywords or browse by religion</p>
                </div>
            `;
            return;
        }

        this.resultsList.innerHTML = results.map((result, index) => `
            <div class="search-result-item" data-index="${index}">
                <div class="search-result-meta">
                    <span class="search-result-religion">
                        <span>${this.getReligionIcon(result.religion)}</span>
                        <span>${this.escapeHtml(result.religionName)}</span>
                    </span>
                    <span class="search-result-reference">${this.escapeHtml(result.reference)} · ${this.escapeHtml(result.edition)}</span>
                </div>
                <div class="search-result-text">${this.highlightText(result.text, query)}</div>
            </div>
        `).join('');

        // Listeners instead of inline onclick. The query is saved to history
        // when a result is chosen (or Enter is pressed), not on every keystroke.
        this.resultsList.querySelectorAll('.search-result-item').forEach((item, index) => {
            item.addEventListener('click', () => this.navigateToResult(results[index], query));
        });
    }

    getSampleData() {
        // Sample verses, each naming its translation (see "Data sources and
        // licences" in README.md). URLs are root-relative so they resolve from
        // the homepage and from a reader page alike.
        if (!this._sampleData) {
            this._sampleData = [
                { religion: 'islam', religionName: 'Islam', reference: 'Quran 2:255', edition: 'Pickthall', url: '/religions/islam/quran.html?surah=2&verse=255', text: 'Allah! There is no deity save Him, the Alive, the Eternal. Neither slumber nor sleep overtaketh Him...' },
                { religion: 'islam', religionName: 'Islam', reference: 'Quran 1:1', edition: 'Pickthall', url: '/religions/islam/quran.html?surah=1&verse=1', text: 'In the name of Allah, the Beneficent, the Merciful.' },
                { religion: 'christianity', religionName: 'Christianity', reference: 'John 3:16', edition: 'World English Bible', url: '/religions/christianity/bible.html?book=john&chapter=3', text: 'For God so loved the world, that he gave his only born Son, that whoever believes in him should not perish, but have eternal life.' },
                { religion: 'christianity', religionName: 'Christianity', reference: '1 Corinthians 13:4', edition: 'World English Bible', url: '/religions/christianity/bible.html?book=1corinthians&chapter=13', text: 'Love is patient and is kind. Love doesn’t envy. Love doesn’t brag, is not proud,' },
                { religion: 'hinduism', religionName: 'Hinduism', reference: 'Bhagavad Gita 2:20', edition: 'Sir Edwin Arnold, The Song Celestial (1885)', url: '/religions/hinduism/gita.html?chapter=2', text: 'Never the spirit was born; the spirit shall cease to be never; Never was time it was not; End and Beginning are dreams! Birthless and deathless and changeless remaineth the spirit for ever; Death hath not touched it at all, dead though the house of it seems!' },
                { religion: 'buddhism', religionName: 'Buddhism', reference: 'Dhammapada 50', edition: 'Bhikkhu Sujato', url: '/religions/buddhism/tripitaka.html?verse=50', text: 'Don’t find fault with others, with what they’ve done or left undone. You should only watch yourself, what you’ve done or left undone.' },
            ];
        }
        return this._sampleData;
    }

    getSampleResults(query) {
        const rawQuery = String(query ?? '');
        const sampleData = this.getSampleData();
        if (!rawQuery.trim()) return [];

        const engineApi = window.HoliBooksSearch;
        if (engineApi && typeof engineApi.ScriptureSearchEngine === 'function') {
            if (!this._sampleIndex) {
                this._sampleIndex = new engineApi.ScriptureSearchEngine();
                this._sampleIndex.addDocuments(sampleData);
            }
            const indexed = this._sampleIndex.search(rawQuery, { limit: sampleData.length });
            if (indexed.length > 0) {
                return indexed.map(hit => hit.doc);
            }
            const foldedQ = engineApi.foldText(rawQuery).trim();
            if (foldedQ) {
                return sampleData.filter(item =>
                    engineApi.foldText(item.text).includes(foldedQ) ||
                    engineApi.foldText(item.reference).includes(foldedQ)
                );
            }
        }

        const lowerQuery = rawQuery.toLowerCase();
        return sampleData.filter(item =>
            item.text.toLowerCase().includes(lowerQuery) ||
            item.reference.toLowerCase().includes(lowerQuery)
        );
    }

    highlightText(text, query) {
        const safeText = String(text ?? '');
        const q = String(query ?? '');
        if (!q.trim()) {
            return this.escapeHtml(safeText);
        }
        if (window.HoliBooksSearch && typeof window.HoliBooksSearch.highlightSnippet === 'function') {
            return window.HoliBooksSearch.highlightSnippet(safeText, q, 0);
        }
        // Split on the match first, then escape each piece, so highlighting
        // can never cut through an HTML entity.
        const regex = new RegExp(`(${this.escapeRegex(q)})`, 'gi');
        return safeText.split(regex).map((part, i) =>
            i % 2 === 1 ? `<span class="search-result-highlight">${this.escapeHtml(part)}</span>` : this.escapeHtml(part)
        ).join('');
    }

    escapeRegex(string) {
        return string.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    }

    escapeHtml(text) {
        return window.HoliBooks.escapeHTML(text);
    }

    getReligionIcon(religion) {
        const icons = {
            islam: '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><path d="M15.5 5.2A7.5 7.5 0 1 0 19 17.8 6.5 6.5 0 0 1 15.5 5.2Z"/><circle cx="17.5" cy="7.5" r="1.3" fill="currentColor" stroke="none"/></svg>',
            christianity: '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M12 3v18M6 9h12"/></svg>',
            hinduism: '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" aria-hidden="true"><circle cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="2.2"/><path d="M12 4v3M12 17v3M4 12h3M17 12h3"/></svg>',
            judaism: '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round" aria-hidden="true"><polygon points="12,3 20,17 4,17"/><polygon points="12,21 20,7 4,7"/></svg>',
            sikhism: '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="12" r="4.5"/><path d="M12 3v18M6 17c1.5-3 3-6 6-10M18 17c-1.5-3-3-6-6-10"/></svg>',
            buddhism: '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true"><circle cx="12" cy="12" r="8.5"/><circle cx="12" cy="12" r="2"/><path d="M12 3.5v6.5M12 14v6.5M3.5 12H10M14 12h6.5"/></svg>'
        };
        return icons[religion] || '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" aria-hidden="true"><path d="M4 5.5A2.5 2.5 0 0 1 6.5 3H12v18H6.5A2.5 2.5 0 0 1 4 18.5v-13ZM20 5.5A2.5 2.5 0 0 0 17.5 3H12v18h5.5A2.5 2.5 0 0 0 20 18.5v-13Z"/></svg>';
    }

    navigateToResult(result, query = '') {
        if (!result || typeof result.url !== 'string') return;
        const targetUrl = result.url.trim();
        // Only allow root-relative same-origin navigation (block javascript:, data:, //evil)
        if (!targetUrl.startsWith('/') || targetUrl.startsWith('//')) return;
        const typed = String(query || this.input.value || '').trim();
        if (typed) this.addToHistory(typed);
        this.close();
        window.location.href = targetUrl;
    }
}

// Initialize
window.globalSearch = new GlobalSearch();
