/**
 * HoliBooks - API Health Monitor
 * Checks, once per page load, whether the endpoints the readers use answer.
 */

class APIMonitor {
    constructor() {
        this.apis = {
            quran: {
                name: 'AlQuran Cloud',
                url: 'https://api.alquran.cloud/v1/surah/1',
                status: 'unknown',
                responseTime: null,
                lastChecked: null
            },
            bible: {
                name: 'Bible API',
                url: 'https://cdn.jsdelivr.net/gh/wldeh/bible-api/bibles/en-kjv/books/genesis/chapters/1.json',
                status: 'unknown',
                responseTime: null,
                lastChecked: null
            },
            gita: {
                name: 'Vedic Scriptures',
                url: 'https://vedicscriptures.github.io/bhagavad-gita/1/1/',
                status: 'unknown',
                responseTime: null,
                lastChecked: null
            },
            gurbani: {
                name: 'GurbaniNow',
                url: 'https://api.gurbaninow.com/v2/ang/1',
                status: 'unknown',
                responseTime: null,
                lastChecked: null
            }
        };
        
        // Each URL is an endpoint a reader really requests (see the API_BASE
        // constant in each religions/*/ script); tests keep them in step.
        this.statusIndicator = null;
        this.tooltip = null;
        
        this.init();
    }
    
    async init() {
        this.createStatusIndicator();
        this.createTooltip();
        this.bindEvents();
        
        // Check once per page load. Clicking the indicator or coming back
        // online checks again; there is no background polling of other
        // people's servers.
        await this.checkAllAPIs();
    }
    
    createStatusIndicator() {
        // Check if indicator already exists
        const existingInd = document.getElementById('api-status-indicator');
        if (existingInd) { this.statusIndicator = existingInd; return; }
        
        const indicator = document.createElement('div');
        indicator.id = 'api-status-indicator';
        indicator.className = 'api-status-indicator';
        indicator.innerHTML = `
            <div class="api-status-dot" id="api-status-dot"></div>
            <span class="api-status-text" id="api-status-text">Checking...</span>
        `;
        
        // Add to footer or header
        const footer = document.querySelector('.footer-bottom');
        const header = document.querySelector('.hero-content');
        
        if (footer) {
            footer.insertBefore(indicator, footer.firstChild);
        } else if (header) {
            indicator.style.cssText = 'position: absolute; top: 20px; right: 20px;';
            header.appendChild(indicator);
        }
        
        this.statusIndicator = indicator;
    }
    
    createTooltip() {
        const existingTip = document.getElementById('api-status-tooltip');
        if (existingTip) { this.tooltip = existingTip; return; }
        
        const tooltip = document.createElement('div');
        tooltip.id = 'api-status-tooltip';
        tooltip.className = 'api-status-tooltip';
        tooltip.style.display = 'none';
        document.body.appendChild(tooltip);
        
        this.tooltip = tooltip;
    }
    
    bindEvents() {
        if (!this.statusIndicator) return;
        
        // Show tooltip on hover
        this.statusIndicator.addEventListener('mouseenter', () => {
            this.showTooltip();
        });
        
        this.statusIndicator.addEventListener('mouseleave', () => {
            this.hideTooltip();
        });
        
        // Refresh on click
        this.statusIndicator.addEventListener('click', () => {
            this.checkAllAPIs();
            this.showToast('Checking API status...', 'info');
        });
        
        // Handle offline/online events
        window.addEventListener('offline', () => {
            this.updateOverallStatus('offline');
        });
        
        window.addEventListener('online', () => {
            this.checkAllAPIs();
        });
    }
    
    showTooltip() {
        if (!this.tooltip || !this.statusIndicator) return;

        const esc = (v) => (window.HoliBooks && typeof window.HoliBooks.escapeHTML === 'function')
            ? window.HoliBooks.escapeHTML(v)
            : String(v ?? '').replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));
        const safeStatus = (s) => ['online', 'degraded', 'offline', 'unknown'].includes(s) ? s : 'unknown';

        const statusList = Object.entries(this.apis).map(([key, api]) => {
            const statusClass = safeStatus(api.status);
            const statusIcon = this.getStatusIcon(statusClass);
            const responseTime = Number.isFinite(api.responseTime) ? `${api.responseTime}ms` : '--';
            return `
                <div class="api-status-item">
                    <span class="api-status-icon ${statusClass}">${statusIcon}</span>
                    <span class="api-status-name">${esc(api.name)}</span>
                    <span class="api-status-time">${esc(responseTime)}</span>
                </div>
            `;
        }).join('');
        
        const overallStatus = safeStatus(this.getOverallStatus());
        const message = overallStatus === 'online' 
            ? 'All systems operational'
            : overallStatus === 'degraded'
            ? 'Some services experiencing issues'
            : overallStatus === 'offline'
            ? 'You are offline. Using cached data.'
            : 'Checking API status...';
        
        this.tooltip.innerHTML = `
            <div class="api-tooltip-header">
                <strong>API Status</strong>
                <span class="api-overall-status ${overallStatus}">${esc(message)}</span>
            </div>
            <div class="api-tooltip-content">
                ${statusList}
            </div>
            <div class="api-tooltip-footer">
                <small>Click to refresh</small>
            </div>
        `;
        
        // Position tooltip
        const rect = this.statusIndicator.getBoundingClientRect();
        this.tooltip.style.cssText = `
            display: block;
            position: fixed;
            bottom: ${window.innerHeight - rect.top + 10}px;
            right: ${window.innerWidth - rect.right}px;
            z-index: 10000;
        `;
    }
    
    hideTooltip() {
        if (this.tooltip) {
            this.tooltip.style.display = 'none';
        }
    }
    
    getStatusIcon(status) {
        switch (status) {
            case 'online': return '●';
            case 'degraded': return '◐';
            case 'offline': return '○';
            default: return '?';
        }
    }
    
    async checkAllAPIs() {
        const promises = Object.entries(this.apis).map(async ([key, api]) => {
            await this.checkAPI(key);
        });
        
        await Promise.all(promises);
        this.updateOverallStatus();
    }
    
    async checkAPI(apiKey) {
        const api = this.apis[apiKey];
        const startTime = performance.now();
        const controller = new AbortController();
        const timeout = setTimeout(() => controller.abort(), 10000);

        try {
            // A normal CORS request, so the status code is readable. (A no-cors
            // probe yields an opaque response: a 404 or 500 looked "online".)
            const response = await fetch(api.url, {
                method: 'GET',
                cache: 'no-store',
                signal: controller.signal
            });

            api.responseTime = Math.round(performance.now() - startTime);
            api.httpStatus = response.status;

            if (!response.ok) {
                api.status = 'offline';
            } else if (api.responseTime < 1000) {
                api.status = 'online';
            } else if (api.responseTime < 5000) {
                api.status = 'degraded';
            } else {
                api.status = 'offline';
            }
        } catch (error) {
            api.status = 'offline';
            api.responseTime = null;
            api.httpStatus = null;
        } finally {
            clearTimeout(timeout);
            api.lastChecked = new Date().toISOString();
        }
    }

    getOverallStatus() {
        if (!navigator.onLine) return 'offline';
        
        const statuses = Object.values(this.apis).map(api => api.status);
        
        if (statuses.every(s => s === 'online')) return 'online';
        if (statuses.some(s => s === 'online')) return 'degraded';
        return 'offline';
    }
    
    updateOverallStatus(forcedStatus = null) {
        const status = forcedStatus || this.getOverallStatus();
        const dot = document.getElementById('api-status-dot');
        const text = document.getElementById('api-status-text');
        
        if (!dot || !text) return;
        
        dot.className = `api-status-dot ${status}`;
        
        switch (status) {
            case 'online':
                text.textContent = 'All systems operational';
                break;
            case 'degraded':
                text.textContent = 'Some services slow or unavailable';
                break;
            case 'offline':
                text.textContent = 'Offline mode';
                break;
            default:
                text.textContent = 'Checking...';
        }
    }
    
    
    showToast(message, type = 'info') {
        if (window.HoliBooks && window.HoliBooks.showToast) {
            window.HoliBooks.showToast(message, type);
        } else {
            // Fallback toast
            const safeType = ['info', 'success', 'error', 'warning'].includes(type) ? type : 'info';
            const toast = document.createElement('div');
            toast.className = `toast ${safeType}`;
            toast.textContent = message;
            toast.style.cssText = `
                position: fixed;
                bottom: 20px;
                left: 50%;
                transform: translateX(-50%);
                padding: 12px 24px;
                background: var(--bg-elevated);
                color: var(--text-primary);
                border: 1px solid var(--border-strong);
                border-radius: 8px;
                z-index: 10000;
            `;
            document.body.appendChild(toast);
            setTimeout(() => toast.remove(), 3000);
        }
    }
}

// Archival CSS for API Monitor (no glassmorphism, no neon glows, no pulse loops)
const apiMonitorStyles = `
    .api-status-indicator {
        display: inline-flex;
        align-items: center;
        gap: 8px;
        padding: 6px 12px;
        background: var(--bg-card);
        border: 1px solid var(--border-color);
        border-radius: var(--radius-full, 9999px);
        cursor: pointer;
        transition: border-color var(--transition-fast, 150ms), background-color var(--transition-fast, 150ms);
    }

    .api-status-indicator:hover {
        background: var(--bg-hover);
        border-color: var(--border-strong, var(--border-color));
    }

    .api-status-dot {
        width: 8px;
        height: 8px;
        border-radius: 50%;
        background: var(--text-muted);
        flex-shrink: 0;
    }

    .api-status-dot.online { background: var(--success, #166546); }
    .api-status-dot.degraded { background: var(--warning, #8B5E14); }
    .api-status-dot.offline { background: var(--destructive, #A6342A); }

    .api-status-text {
        font-size: 0.8125rem;
        font-weight: 500;
        color: var(--text-secondary);
    }

    .api-status-tooltip {
        background: var(--bg-elevated, var(--bg-card));
        border: 1px solid var(--border-strong, var(--border-color));
        border-radius: var(--radius-lg, 12px);
        padding: 16px;
        min-width: 270px;
        box-shadow: var(--shadow-lg);
    }

    .api-tooltip-header {
        margin-bottom: 10px;
        padding-bottom: 10px;
        border-bottom: 1px solid var(--border-color);
    }

    .api-tooltip-header strong {
        display: block;
        margin-bottom: 2px;
        color: var(--text-primary);
        font-size: 0.875rem;
    }

    .api-overall-status {
        font-size: 0.8125rem;
        font-weight: 500;
    }

    .api-overall-status.online { color: var(--success, #166546); }
    .api-overall-status.degraded { color: var(--warning, #8B5E14); }
    .api-overall-status.offline { color: var(--destructive, #A6342A); }

    .api-tooltip-content {
        display: flex;
        flex-direction: column;
        gap: 8px;
    }

    .api-status-item {
        display: flex;
        align-items: center;
        gap: 10px;
        font-size: 0.875rem;
    }

    .api-status-icon {
        font-size: 0.75rem;
        width: 14px;
        text-align: center;
    }

    .api-status-icon.online { color: var(--success, #166546); }
    .api-status-icon.degraded { color: var(--warning, #8B5E14); }
    .api-status-icon.offline { color: var(--destructive, #A6342A); }

    .api-status-name {
        flex: 1;
        color: var(--text-primary);
    }

    .api-status-time {
        color: var(--text-muted);
        font-size: 0.8rem;
        font-variant-numeric: tabular-nums;
    }

    .api-tooltip-footer {
        margin-top: 10px;
        padding-top: 10px;
        border-top: 1px solid var(--border-color);
        text-align: center;
        color: var(--text-muted);
    }
`;

// Inject styles
const styleSheet = document.createElement('style');
styleSheet.textContent = apiMonitorStyles;
document.head.appendChild(styleSheet);

// Export for use in other scripts
window.HoliBooks = window.HoliBooks || {};
window.HoliBooks.APIMonitor = APIMonitor;

function startAPIMonitor() {
    window.apiMonitor = new APIMonitor();
    window.HoliBooks.apiMonitor = window.apiMonitor;
}

// Initialize API Monitor when DOM is ready
if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', startAPIMonitor);
} else {
    startAPIMonitor();
}
