/**
 * HoliBooks - Bookmarks Module
 * Save and manage favorite verses across all religions
 */

class BookmarkManager {
    constructor() {
        this.bookmarks = [];
        this.drawerOpen = false;
        this.init();
    }

    init() {
        this.loadFromStorage();
        this.createDrawerUI();
        this.bindEvents();
    }

    // Load bookmarks from localStorage
    loadFromStorage() {
        // Stored data may be missing, corrupt or not a list at all; keep only
        // entries that look like bookmarks so nothing downstream can throw.
        this.bookmarks = [];
        try {
            const parsed = JSON.parse(localStorage.getItem('holibooks_bookmarks'));
            if (Array.isArray(parsed)) {
                this.bookmarks = parsed
                    .filter(b => b && typeof b === 'object' && typeof b.religion === 'string' && typeof b.reference === 'string')
                    .map(b => ({
                        id: String(b.id),
                        religion: b.religion,
                        religionName: String(b.religionName || ''),
                        text: String(b.text || ''),
                        reference: b.reference,
                        translation: String(b.translation || ''),
                        timestamp: String(b.timestamp || '')
                    }));
            }
        } catch (e) {
            console.error('Failed to load bookmarks:', e);
        }
    }

    // Save bookmarks to localStorage (storage may be full or blocked)
    saveToStorage() {
        try {
            localStorage.setItem('holibooks_bookmarks', JSON.stringify(this.bookmarks));
        } catch (e) {
            console.warn('Could not save bookmarks:', e);
        }
    }

    // Add a bookmark
    addBookmark(bookmark) {
        // Check if already exists
        const exists = this.bookmarks.some(b => 
            b.religion === bookmark.religion && 
            b.reference === bookmark.reference
        );

        if (exists) {
            this.showToast('This verse is already bookmarked', 'info');
            return false;
        }

        const newBookmark = {
            id: Date.now().toString(),
            religion: bookmark.religion,
            religionName: bookmark.religionName,
            text: bookmark.text,
            reference: bookmark.reference,
            translation: bookmark.translation || '',
            timestamp: new Date().toISOString()
        };

        this.bookmarks.unshift(newBookmark);
        this.saveToStorage();
        this.renderBookmarks();
        this.showToast('Verse bookmarked', 'success');
        return true;
    }

    // Remove a bookmark
    removeBookmark(id) {
        this.bookmarks = this.bookmarks.filter(b => b.id !== id);
        this.saveToStorage();
        this.renderBookmarks();
        this.showToast('Bookmark removed', 'info');
    }

    // Check if a verse is bookmarked
    isBookmarked(religion, reference) {
        return this.bookmarks.some(b => 
            b.religion === religion && b.reference === reference
        );
    }

    // Toggle bookmark
    toggleBookmark(bookmark) {
        const existing = this.bookmarks.find(b => 
            b.religion === bookmark.religion && 
            b.reference === bookmark.reference
        );

        if (existing) {
            this.removeBookmark(existing.id);
            return false;
        } else {
            this.addBookmark(bookmark);
            return true;
        }
    }

    // Create drawer UI
    createDrawerUI() {
        const drawerHTML = `
            <div class="bookmark-drawer-overlay" id="bookmark-drawer-overlay">
                <div class="bookmark-drawer" id="bookmark-drawer" role="dialog" aria-modal="true" aria-label="Bookmarks">
                    <div class="bookmark-drawer-header">
                        <div class="bookmark-drawer-title">
                            <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                                <path d="M17 3H7c-1.1 0-1.99.9-1.99 2L5 21l7-3 7 3V5c0-1.1-.9-2-2-2z"/>
                            </svg>
                            <span>My Bookmarks</span>
                            <span class="bookmark-count tabular-nums" id="bookmark-count">0</span>
                        </div>
                        <button class="btn btn-icon btn-secondary" id="bookmark-drawer-close" aria-label="Close bookmarks">
                            <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                                <path d="M19 6.41L17.59 5 12 10.59 6.41 5 5 6.41 10.59 12 5 17.59 6.41 19 12 13.41 17.59 19 19 17.59 13.41 12z"/>
                            </svg>
                        </button>
                    </div>
                    <div class="bookmark-search">
                        <label for="bookmark-search" class="visually-hidden">Filter saved bookmarks</label>
                        <input type="text" id="bookmark-search" placeholder="Filter bookmarks" class="bookmark-search-input">
                    </div>
                    <div class="bookmark-list" id="bookmark-list">
                        <!-- Bookmarks will be rendered here -->
                    </div>
                    <div class="bookmark-drawer-footer">
                        <button class="btn btn-secondary" id="bookmark-export">
                            <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor">
                                <path d="M19 9h-4V3H9v6H5l7 7 7-7zM5 18v2h14v-2H5z"/>
                            </svg>
                            Export
                        </button>
                        <button class="btn btn-secondary" id="bookmark-clear">
                            <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor">
                                <path d="M6 19c0 1.1.9 2 2 2h8c1.1 0 2-.9 2-2V7H6v12zM19 4h-3.5l-1-1h-5l-1 1H5v2h14V4z"/>
                            </svg>
                            Clear All
                        </button>
                    </div>
                </div>
            </div>

            <!-- Floating Bookmark Button -->
            <button class="bookmark-fab" id="bookmark-fab" title="My Bookmarks" aria-label="Open saved bookmarks">
                <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                    <path d="M17 3H7c-1.1 0-1.99.9-1.99 2L5 21l7-3 7 3V5c0-1.1-.9-2-2-2z"/>
                </svg>
                <span class="bookmark-fab-count tabular-nums" id="bookmark-fab-count">0</span>
            </button>
        `;

        // Add drawer styles
        const styles = document.createElement('style');
        styles.textContent = `
            .bookmark-drawer-overlay {
                position: fixed;
                inset: 0;
                background: rgba(17, 16, 14, 0.5);
                z-index: 2000;
                opacity: 0;
                visibility: hidden;
                transition: opacity var(--transition-normal), visibility var(--transition-normal);
            }

            .bookmark-drawer-overlay.open {
                opacity: 1;
                visibility: visible;
            }

            .bookmark-drawer {
                position: fixed;
                top: 0;
                right: 0;
                width: 100%;
                max-width: 420px;
                height: 100%;
                background: var(--bg-primary);
                border-left: 1px solid var(--border-strong, var(--border-color));
                box-shadow: var(--shadow-lg);
                display: flex;
                flex-direction: column;
                transform: translateX(100%);
                transition: transform 280ms cubic-bezier(0.22, 1, 0.36, 1);
            }

            .bookmark-drawer-overlay.open .bookmark-drawer {
                transform: translateX(0);
            }

            .bookmark-drawer-header {
                display: flex;
                align-items: center;
                justify-content: space-between;
                padding: var(--space-md) var(--space-lg);
                border-bottom: 1px solid var(--border-color);
            }

            .bookmark-drawer-title {
                display: flex;
                align-items: center;
                gap: var(--space-sm);
                font-family: var(--font-display);
                font-size: 1.2rem;
                font-weight: 500;
                color: var(--text-primary);
            }

            .bookmark-drawer-title svg {
                color: var(--accent-primary);
            }

            .bookmark-count {
                background: var(--bg-hover);
                color: var(--text-primary);
                border: 1px solid var(--border-color);
                font-family: var(--font-primary);
                font-size: 0.75rem;
                font-weight: 600;
                padding: 2px 8px;
                border-radius: var(--radius-full);
            }

            .bookmark-search {
                padding: var(--space-md) var(--space-lg);
                border-bottom: 1px solid var(--border-color);
            }

            .bookmark-search-input {
                width: 100%;
                padding: 10px 14px;
                background: var(--bg-elevated, var(--bg-card));
                border: 1px solid var(--border-strong, var(--border-color));
                border-radius: var(--radius-md);
                color: var(--text-primary);
                font-family: var(--font-primary);
                font-size: 0.9375rem;
                transition: border-color var(--transition-fast);
            }

            .bookmark-search-input:focus {
                outline: none;
                border-color: var(--accent-primary);
            }

            .bookmark-search-input::placeholder {
                color: var(--text-muted);
            }

            .bookmark-list {
                flex: 1;
                overflow-y: auto;
                padding: var(--space-md);
            }

            .bookmark-item {
                background: var(--bg-card);
                border: 1px solid var(--border-color);
                border-radius: var(--radius-md);
                padding: var(--space-md);
                margin-bottom: var(--space-sm);
                transition: border-color var(--transition-fast);
            }

            .bookmark-item:hover {
                border-color: var(--border-strong, var(--border-color));
            }

            .bookmark-item-religion {
                display: flex;
                align-items: center;
                gap: var(--space-xs);
                font-size: 0.8125rem;
                font-weight: 500;
                color: var(--accent-secondary, var(--accent-primary));
                margin-bottom: var(--space-xs);
            }

            .bookmark-item-text {
                font-family: var(--font-serif, serif);
                font-size: 0.98rem;
                line-height: 1.65;
                color: var(--text-primary);
                margin-bottom: var(--space-xs);
                display: -webkit-box;
                -webkit-line-clamp: 3;
                -webkit-box-orient: vertical;
                overflow: hidden;
            }

            .bookmark-item-reference {
                font-size: 0.8125rem;
                color: var(--text-muted);
                margin-bottom: var(--space-sm);
            }

            .bookmark-item-actions {
                display: flex;
                gap: var(--space-xs);
            }

            .bookmark-item-actions .btn {
                padding: 6px 10px;
                min-height: 32px;
                font-size: 0.8125rem;
            }

            .bookmark-empty {
                text-align: center;
                padding: var(--space-2xl) var(--space-lg);
                color: var(--text-secondary);
            }

            .bookmark-empty svg {
                width: 48px;
                height: 48px;
                margin-bottom: var(--space-md);
                opacity: 0.35;
            }

            .bookmark-drawer-footer {
                display: flex;
                gap: var(--space-sm);
                padding: var(--space-md) var(--space-lg);
                border-top: 1px solid var(--border-color);
            }

            .bookmark-drawer-footer .btn {
                flex: 1;
                justify-content: center;
            }

            /* Floating Bookmark Trigger (stacked cleanly above search trigger) */
            .bookmark-fab {
                position: fixed;
                bottom: 84px;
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
                transition: border-color var(--transition-fast), background-color var(--transition-fast), color var(--transition-fast);
                z-index: 95;
            }

            .bookmark-fab:hover {
                background: var(--primary);
                color: var(--primary-foreground);
                border-color: var(--primary);
            }

            .bookmark-fab-count {
                position: absolute;
                top: -4px;
                right: -4px;
                background: var(--accent-primary);
                color: var(--accent-foreground);
                font-size: 0.72rem;
                font-weight: 600;
                min-width: 18px;
                height: 18px;
                border-radius: 9px;
                display: flex;
                align-items: center;
                justify-content: center;
                padding: 0 5px;
            }

            .bookmark-fab-count:empty,
            .bookmark-fab-count[data-count="0"] {
                display: none;
            }

            @media (max-width: 1180px) {
                .bookmark-fab {
                    display: none;
                }
            }

            @media (max-width: 768px) {
                .bookmark-drawer {
                    max-width: 100%;
                }
            }
        `;

        document.head.appendChild(styles);
        document.body.insertAdjacentHTML('beforeend', drawerHTML);

        // Cache elements
        this.overlay = document.getElementById('bookmark-drawer-overlay');
        this.drawer = document.getElementById('bookmark-drawer');
        this.listContainer = document.getElementById('bookmark-list');
        this.countEl = document.getElementById('bookmark-count');
        this.fabCountEl = document.getElementById('bookmark-fab-count');
    }

    // Bind events
    bindEvents() {
        // Toggle drawer
        document.getElementById('bookmark-fab').addEventListener('click', () => this.openDrawer());
        document.getElementById('bookmark-drawer-close').addEventListener('click', () => this.closeDrawer());
        this.overlay.addEventListener('click', (e) => {
            if (e.target === this.overlay) this.closeDrawer();
        });

        // Search
        document.getElementById('bookmark-search').addEventListener('input', (e) => {
            this.filterBookmarks(e.target.value);
        });

        // Export
        document.getElementById('bookmark-export').addEventListener('click', () => this.exportBookmarks());

        // Clear all
        document.getElementById('bookmark-clear').addEventListener('click', () => {
            if (this.bookmarks.length > 0 && confirm('Are you sure you want to clear all bookmarks?')) {
                this.bookmarks = [];
                this.saveToStorage();
                this.renderBookmarks();
                this.showToast('All bookmarks cleared', 'info');
            }
        });

        // Copy / Share / Remove buttons inside the list (delegated, so no
        // handler is ever built from stored text)
        this.listContainer.addEventListener('click', (e) => {
            const button = e.target.closest('[data-action]');
            if (!button) return;
            const { action, id } = button.dataset;
            if (action === 'copy') this.copyBookmark(id);
            else if (action === 'share') this.shareBookmark(id);
            else if (action === 'remove') this.removeBookmark(id);
        });

        // Keyboard shortcut
        document.addEventListener('keydown', (e) => {
            if (e.key === 'Escape' && this.drawerOpen) {
                this.closeDrawer();
            }
        });

        this.renderBookmarks();
    }

    // Open drawer
    openDrawer() {
        this.drawerOpen = true;
        this.overlay.classList.add('open');
        document.body.style.overflow = 'hidden';
        this.renderBookmarks();
    }

    // Close drawer
    closeDrawer() {
        this.drawerOpen = false;
        this.overlay.classList.remove('open');
        document.body.style.overflow = '';
    }

    // Render bookmarks
    renderBookmarks(bookmarksToRender = null) {
        const bookmarks = bookmarksToRender || this.bookmarks;
        
        // Update counts
        const count = this.bookmarks.length;
        this.countEl.textContent = count;
        this.fabCountEl.textContent = count;
        this.fabCountEl.style.display = count > 0 ? 'flex' : 'none';

        if (bookmarks.length === 0 && this.bookmarks.length > 0) {
            this.listContainer.innerHTML = '<div class="bookmark-empty"><p>No matching bookmarks</p></div>';
            return;
        }
        if (bookmarks.length === 0) {
            this.listContainer.innerHTML = `
                <div class="bookmark-empty">
                    <svg viewBox="0 0 24 24" fill="currentColor">
                        <path d="M17 3H7c-1.1 0-1.99.9-1.99 2L5 21l7-3 7 3V5c0-1.1-.9-2-2-2z"/>
                    </svg>
                    <p>No bookmarks yet</p>
                    <p style="font-size: 0.875rem; margin-top: var(--space-sm);">Start reading and save your favorite verses!</p>
                </div>
            `;
            return;
        }

        this.listContainer.innerHTML = bookmarks.map(bookmark => `
            <div class="bookmark-item" data-id="${this.escapeHtml(bookmark.id)}">
                <div class="bookmark-item-religion">
                    <span>${this.getReligionIcon(bookmark.religion)}</span>
                    <span>${this.escapeHtml(bookmark.religionName)}</span>
                </div>
                <div class="bookmark-item-text">"${this.escapeHtml(bookmark.text)}"</div>
                <div class="bookmark-item-reference">${this.escapeHtml(bookmark.reference)}</div>
                <div class="bookmark-item-actions">
                    <button class="btn btn-secondary btn-sm" data-action="copy" data-id="${this.escapeHtml(bookmark.id)}">
                        <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor">
                            <path d="M16 1H4c-1.1 0-2 .9-2 2v14h2V3h12V1zm3 4H8c-1.1 0-2 .9-2 2v14c0 1.1.9 2 2 2h11c1.1 0 2-.9 2-2V7c0-1.1-.9-2-2-2zm0 16H8V7h11v14z"/>
                        </svg>
                        Copy
                    </button>
                    <button class="btn btn-secondary btn-sm" data-action="share" data-id="${this.escapeHtml(bookmark.id)}">
                        <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor">
                            <path d="M18 16.08c-.76 0-1.44.3-1.96.77L8.91 12.7c.05-.23.09-.46.09-.7s-.04-.47-.09-.7l7.05-4.11c.54.5 1.25.81 2.04.81 1.66 0 3-1.34 3-3s-1.34-3-3-3-3 1.34-3 3c0 .24.04.47.09.7L8.04 9.81C7.5 9.31 6.79 9 6 9c-1.66 0-3 1.34-3 3s1.34 3 3 3c.79 0 1.5-.31 2.04-.81l7.12 4.16c-.05.21-.08.43-.08.65 0 1.61 1.31 2.92 2.92 2.92 1.61 0 2.92-1.31 2.92-2.92s-1.31-2.92-2.92-2.92z"/>
                        </svg>
                        Share
                    </button>
                    <button class="btn btn-secondary btn-sm" data-action="remove" data-id="${this.escapeHtml(bookmark.id)}">
                        <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor">
                            <path d="M6 19c0 1.1.9 2 2 2h8c1.1 0 2-.9 2-2V7H6v12zM19 4h-3.5l-1-1h-5l-1 1H5v2h14V4z"/>
                        </svg>
                        Remove
                    </button>
                </div>
            </div>
        `).join('');
    }

    // Filter bookmarks
    filterBookmarks(query) {
        if (!query) {
            this.renderBookmarks();
            return;
        }

        const lowerQuery = query.toLowerCase();
        const filtered = this.bookmarks.filter(b => 
            String(b.text).toLowerCase().includes(lowerQuery) ||
            String(b.reference).toLowerCase().includes(lowerQuery) ||
            String(b.religionName).toLowerCase().includes(lowerQuery)
        );

        this.renderBookmarks(filtered);
    }

    // Copy bookmark
    copyBookmark(id) {
        const bookmark = this.bookmarks.find(b => b.id === id);
        if (bookmark) {
            const text = `"${bookmark.text}" — ${bookmark.reference}`;
            // The Clipboard API only exists on secure origins.
            if (!navigator.clipboard) {
                this.showToast('Copying is not available in this browser', 'error');
                return;
            }
            navigator.clipboard.writeText(text).then(() => {
                this.showToast('Copied to clipboard', 'success');
            }).catch(() => {
                this.showToast('Failed to copy', 'error');
            });
        }
    }

    // Share bookmark
    shareBookmark(id) {
        const bookmark = this.bookmarks.find(b => b.id === id);
        if (!bookmark) return;

        const text = `"${bookmark.text}" — ${bookmark.reference}`;
        
        if (navigator.share) {
            Promise.resolve(navigator.share({
                title: 'HoliBooks Bookmark',
                text: text
            })).catch(() => {});
        } else {
            this.copyBookmark(id);
        }
    }

    // Export bookmarks
    exportBookmarks() {
        if (this.bookmarks.length === 0) {
            this.showToast('No bookmarks to export', 'info');
            return;
        }

        const data = {
            app: 'HoliBooks',
            exportedAt: new Date().toISOString(),
            bookmarks: this.bookmarks
        };

        const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `holibooks-bookmarks-${new Date().toISOString().split('T')[0]}.json`;
        a.click();
        URL.revokeObjectURL(url);

        this.showToast('Bookmarks exported', 'success');
    }

    // Get religion geometric SVG emblem (no emoji chrome)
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

    // Escape HTML
    escapeHtml(text) {
        return window.HoliBooks.escapeHTML(text);
    }

    // Show toast notification
    showToast(message, type = 'info') {
        if (window.showToast) {
            window.showToast(message, type);
        } else {
            // Fallback if global toast isn't available
            const event = new CustomEvent('holibooks:toast', { detail: { message, type } });
            document.dispatchEvent(event);
        }
    }
}

// Initialize
window.bookmarkManager = new BookmarkManager();
