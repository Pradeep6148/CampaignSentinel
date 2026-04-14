/**
 * Severity Events tab — mixed cards:
 * - Alert Hub style: DB_CONNECTION_FAILED, MYSQL_REPLICATION_ISSUE
 * - Existing media cards: MYSQL_QUERIES_IN_QUEUE, PROCESS_DOWN, MYSQL_SLOW_QUERIES, MYSQL_HIGH_USER_CONNECTIONS
 */

const API_BASE = typeof window !== 'undefined' && window.__API_BASE__ ? window.__API_BASE__ : '/monitor';
const SEVERITY_MOCK_USERS = ['Pradeep', 'Chelin'];
const LS_ASSIGNMENTS = 'zcmp_severity_assignments';
const ASSIGNEE_IMAGE_MAP = {
    pradeep: '/static/monitor/img/pradeep.png',
    chelin: '/static/monitor/img/chelin.png',
};

const EVENT_MEDIA_MAP = {
    MYSQL_QUERIES_IN_QUEUE: 'QueueEventGif04.webm',
    PROCESS_DOWN: 'ProcessDown.mp4',
    MYSQL_SLOW_QUERIES: 'slowQueries.mp4',
    MYSQL_HIGH_USER_CONNECTIONS: 'HighUSerConnection.mp4',
};

const SEVERITY_CANONICAL_ORDER = [
    'DB_CONNECTION_FAILED',
    'MYSQL_REPLICATION_ISSUE',
    'MYSQL_QUERIES_IN_QUEUE',
    'PROCESS_DOWN',
    'MYSQL_SLOW_QUERIES',
    'MYSQL_HIGH_USER_CONNECTIONS',
];

const EVENT_DISPLAY_NAMES = {
    DB_CONNECTION_FAILED: 'DB Connection Failed',
    MYSQL_REPLICATION_ISSUE: 'MySQL Replication Issue',
    MYSQL_QUERIES_IN_QUEUE: 'MySQL Queries In Queue',
    PROCESS_DOWN: 'Process Down',
    MYSQL_SLOW_QUERIES: 'MySQL Slow Queries',
    MYSQL_HIGH_USER_CONNECTIONS: 'MySQL High User Connections',
};

const MOCK_SEVERITY_EVENTS = [
    {
        id: 'sev-queue',
        eventType: 'MYSQL_QUERIES_IN_QUEUE',
        rankValue: 1,
        rank: 'High',
        assignedUserId: '',
        timestamp: '2026-03-16 16:45:00',
        ipAddress: '10.96.25.10',
        serverType: 'DB Server',
        dc: 'IN',
        description: 'All threads held by long-running queries. New queries stacking up.',
        MI: 'https://cliq.zoho.in',
    },
    {
        id: 'sev-db-conn',
        eventType: 'DB_CONNECTION_FAILED',
        rankValue: 4,
        rank: 'High',
        assignedUserId: '',
        timestamp: '2026-03-16 16:57:05',
        serverHost: 'db-replica-03',
        region: 'ap-south-1',
        duration: '1m 34s',
        commentsCount: 1,
        ipAddress: '10.96.25.21',
        serverType: 'DB Server',
        dc: 'AP',
        description: 'Connection pool exhausted. Max connections: 500. Active: 500. Waiting: 142.',
        MI: 'https://cliq.zoho.in',
        alertStatus: 'new',
    },
    {
        id: 'sev-repl',
        eventType: 'MYSQL_REPLICATION_ISSUE',
        rankValue: 4,
        rank: 'High',
        assignedUserId: '',
        timestamp: '2026-03-16 16:38:39',
        serverHost: 'db-replica-01',
        region: 'us-east-1',
        duration: '20m 14s',
        commentsCount: 2,
        ipAddress: '10.96.25.31',
        serverType: 'DB Server',
        dc: 'US',
        description: 'Replication lag: 847s. Seconds_Behind_Master increasing. IO thread: running. SQL thread: stopped.',
        MI: 'https://cliq.zoho.in',
        alertStatus: 'new',
    },
    
    {
        id: 'sev-process',
        eventType: 'PROCESS_DOWN',
        rankValue: 2,
        rank: 'High',
        assignedUserId: '',
        timestamp: '2026-03-16 16:40:00',
        ipAddress: '10.96.25.13',
        serverType: 'AppServer',
        dc: 'US',
        description: 'OutOfMemory error — JVM heap exhausted. Server process hanging.',
        MI: 'https://cliq.zoho.in',
    },
    {
        id: 'sev-slow',
        eventType: 'MYSQL_SLOW_QUERIES',
        rankValue: 8,
        rank: 'Medium',
        assignedUserId: '',
        timestamp: '2026-03-16 16:30:00',
        ipAddress: '10.96.25.20',
        serverType: 'DB Server',
        dc: 'IN',
        description: 'Queries exceeding SLA in last 10 minutes. Missing indexes.',
        MI: 'https://cliq.zoho.in',
    },
    {
        id: 'sev-high-conn',
        eventType: 'MYSQL_HIGH_USER_CONNECTIONS',
        rankValue: 4,
        rank: 'High',
        assignedUserId: '',
        timestamp: '2026-03-16 16:20:00',
        ipAddress: '10.96.25.55',
        serverType: 'DB Server',
        dc: 'EU',
        description: 'Active connections at 92% of max_connections.',
        MI: 'https://cliq.zoho.in',
    },
];

function escapeHtml(s) {
    if (s == null) return '';
    return String(s)
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');
}

function escapeAttr(s) {
    return escapeHtml(s).replace(/`/g, '&#96;');
}

function normalizeTypeKey(t) {
    return (t || '').toUpperCase().replace(/\s+/g, '_').trim();
}

function mediaFileForEventType(eventType) {
    const t = normalizeTypeKey(eventType);
    if (EVENT_MEDIA_MAP[t]) return EVENT_MEDIA_MAP[t];
    for (const [k, file] of Object.entries(EVENT_MEDIA_MAP)) {
        if (t.includes(k) || k.includes(t)) return file;
    }
    return null;
}

function staticMediaUrl(filename) {
    return `/static/monitor/event-gifs/${filename}`;
}

function getLsObject(key) {
    try {
        return JSON.parse(localStorage.getItem(key) || '{}');
    } catch {
        return {};
    }
}

function setLsObject(key, value) {
    localStorage.setItem(key, JSON.stringify(value || {}));
}

function getLsAssignment(eventId) {
    return getLsObject(LS_ASSIGNMENTS)[String(eventId)] || '';
}

function setLsAssignment(eventId, username) {
    const map = getLsObject(LS_ASSIGNMENTS);
    if (username) map[String(eventId)] = username;
    else delete map[String(eventId)];
    setLsObject(LS_ASSIGNMENTS, map);
}

function severityFromRank(rankValue, rank) {
    if (rankValue != null && rankValue !== '') {
        const rv = Number(rankValue);
        if (!Number.isNaN(rv)) {
            if (rv >= 1 && rv <= 3) return 'CRITICAL';
            if (rv >= 4 && rv <= 6) return 'HIGH';
            if (rv >= 7 && rv <= 9) return 'MEDIUM';
            if (rv >= 10) return 'LOW';
        }
    }
    const r = (rank || '').toLowerCase();
    if (r === 'critical') return 'CRITICAL';
    if (r === 'high') return 'HIGH';
    if (r === 'medium') return 'MEDIUM';
    if (r === 'low') return 'LOW';
    return 'HIGH';
}

function badgeClass(sev) {
    if (sev === 'CRITICAL') return 'sev-badge-critical';
    if (sev === 'HIGH') return 'sev-badge-high';
    if (sev === 'MEDIUM') return 'sev-badge-medium';
    return 'sev-badge-low';
}

function cardThemeClass(sev) {
    if (sev === 'CRITICAL') return 'sev-theme-critical';
    if (sev === 'HIGH') return 'sev-theme-high';
    if (sev === 'MEDIUM') return 'sev-theme-medium';
    return 'sev-theme-low';
}

function formatTime(ts) {
    const d = ts ? new Date(ts.replace(' ', 'T')) : null;
    if (!d || Number.isNaN(d.getTime())) return ts || '';
    return d.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false });
}

function matchesCanonicalEventType(apiEventType, canonicalKey) {
    const a = normalizeTypeKey(apiEventType);
    const c = normalizeTypeKey(canonicalKey);
    if (!a || !c) return false;
    return a === c || a.includes(c) || c.includes(a);
}

function sceneConnectionFailed() {
    return `
<svg viewBox="0 0 320 170" class="sev-ah-svg" aria-hidden="true">
  <rect x="20" y="42" width="50" height="40" rx="6" fill="hsl(24,30%,92%)" stroke="hsl(24,40%,55%)" stroke-width="2"/>
  <text x="45" y="58" text-anchor="middle" font-size="8" font-weight="bold" fill="hsl(24,40%,45%)" font-family="ui-monospace,monospace">APP</text>
  <rect x="28" y="64" width="34" height="6" rx="2" fill="hsl(24,30%,85%)"/>
  <rect x="250" y="42" width="50" height="40" rx="6" fill="hsl(24,30%,92%)" stroke="hsl(24,40%,55%)" stroke-width="2"/>
  <text x="275" y="58" text-anchor="middle" font-size="8" font-weight="bold" fill="hsl(24,40%,45%)" font-family="ui-monospace,monospace">DB</text>
  <rect x="258" y="64" width="34" height="6" rx="2" fill="hsl(24,30%,85%)"/>
  <g class="sev-ah-anim-push-right">
    <rect x="87" y="40" width="16" height="20" rx="6" fill="hsl(200,50%,52%)"/>
    <circle cx="95" cy="32" r="9" fill="hsl(28,60%,78%)"/>
  </g>
  <g class="sev-ah-anim-cable-left">
    <line x1="110" y1="58" x2="145" y2="58" stroke="hsl(24,50%,50%)" stroke-width="4" stroke-linecap="round"/>
    <rect x="141" y="52" width="10" height="12" rx="2" fill="hsl(24,50%,50%)"/>
  </g>
  <g class="sev-ah-anim-cable-right">
    <rect x="169" y="52" width="10" height="12" rx="2" fill="hsl(24,50%,50%)"/>
    <line x1="175" y1="58" x2="210" y2="58" stroke="hsl(24,50%,50%)" stroke-width="4" stroke-linecap="round"/>
  </g>
  <g class="sev-ah-anim-push-left">
    <rect x="217" y="40" width="16" height="20" rx="6" fill="hsl(340,45%,52%)"/>
    <circle cx="225" cy="32" r="9" fill="hsl(28,60%,78%)"/>
  </g>
  <circle cx="160" cy="52" r="1.5" fill="hsl(45,90%,55%)" class="sev-ah-anim-spark" style="animation-delay:0s"/>
  <circle cx="160" cy="56" r="1.5" fill="hsl(45,90%,55%)" class="sev-ah-anim-spark" style="animation-delay:0.2s"/>
  <circle cx="160" cy="60" r="1.5" fill="hsl(45,90%,55%)" class="sev-ah-anim-spark" style="animation-delay:0.4s"/>
  <circle cx="160" cy="64" r="1.5" fill="hsl(45,90%,55%)" class="sev-ah-anim-spark" style="animation-delay:0.6s"/>
  <circle cx="85" cy="35" r="1.5" fill="hsl(200,60%,70%)" class="sev-ah-anim-sweat"/>
  <circle cx="235" cy="35" r="1.5" fill="hsl(200,60%,70%)" class="sev-ah-anim-sweat" style="animation-delay:0.5s"/>
  <line x1="20" y1="100" x2="300" y2="100" stroke="hsl(220,15%,80%)" stroke-width="1"/>
  <text x="160" y="118" text-anchor="middle" font-size="9" fill="hsl(24,45%,50%)" font-family="ui-monospace,monospace" class="sev-ah-anim-pulse">connection refused</text>
</svg>`;
}

function sceneReplication() {
    return `
<svg viewBox="0 0 320 170" class="sev-ah-svg" aria-hidden="true">
  <g transform="translate(60,70)">
    <ellipse cx="0" cy="-14" rx="18" ry="7" fill="hsl(220,20%,88%)" stroke="hsl(280,40%,50%)" stroke-width="1.5"/>
    <rect x="-18" y="-14" width="36" height="28" fill="hsl(220,20%,88%)"/>
    <line x1="-18" y1="-14" x2="-18" y2="14" stroke="hsl(280,40%,50%)" stroke-width="1.5"/>
    <line x1="18" y1="-14" x2="18" y2="14" stroke="hsl(280,40%,50%)" stroke-width="1.5"/>
    <ellipse cx="0" cy="14" rx="18" ry="7" fill="hsl(220,20%,85%)" stroke="hsl(280,40%,50%)" stroke-width="1.5"/>
    <ellipse cx="0" cy="-2" rx="18" ry="5" fill="none" stroke="hsl(280,40%,50%)" stroke-width="0.8" opacity="0.4"/>
  </g>
  <text x="60" y="42" text-anchor="middle" font-size="8" font-weight="bold" fill="hsl(280,40%,45%)" font-family="ui-monospace,monospace">PRIMARY</text>
  <circle cx="60" cy="48" r="3" fill="hsl(140,60%,50%)"/>
  <g transform="translate(260,70)">
    <ellipse cx="0" cy="-14" rx="18" ry="7" fill="hsl(220,20%,88%)" stroke="hsl(0,50%,50%)" stroke-width="1.5"/>
    <rect x="-18" y="-14" width="36" height="28" fill="hsl(220,20%,88%)"/>
    <line x1="-18" y1="-14" x2="-18" y2="14" stroke="hsl(0,50%,50%)" stroke-width="1.5"/>
    <line x1="18" y1="-14" x2="18" y2="14" stroke="hsl(0,50%,50%)" stroke-width="1.5"/>
    <ellipse cx="0" cy="14" rx="18" ry="7" fill="hsl(220,20%,85%)" stroke="hsl(0,50%,50%)" stroke-width="1.5"/>
    <ellipse cx="0" cy="-2" rx="18" ry="5" fill="none" stroke="hsl(0,50%,50%)" stroke-width="0.8" opacity="0.4"/>
  </g>
  <text x="260" y="42" text-anchor="middle" font-size="8" font-weight="bold" fill="hsl(0,50%,45%)" font-family="ui-monospace,monospace">REPLICA</text>
  <circle cx="260" cy="48" r="3" fill="hsl(0,60%,55%)" class="sev-ah-anim-pulse"/>
  <line x1="80" y1="65" x2="240" y2="65" stroke="hsl(280,30%,70%)" stroke-width="1" stroke-dasharray="6 4"/>
  <line x1="80" y1="78" x2="240" y2="78" stroke="hsl(0,40%,65%)" stroke-width="1" stroke-dasharray="6 4" class="sev-ah-anim-pulse"/>
  <rect x="100" y="60" width="12" height="8" rx="2" fill="hsl(280,40%,75%)" stroke="hsl(280,40%,55%)" stroke-width="1" class="sev-ah-anim-packet-ok" style="animation-delay:0s"/>
  <rect x="150" y="60" width="12" height="8" rx="2" fill="hsl(280,40%,75%)" stroke="hsl(280,40%,55%)" stroke-width="1" class="sev-ah-anim-packet-ok" style="animation-delay:1.2s"/>
  <g class="sev-ah-anim-packet-fail" style="animation-delay:0.5s">
    <rect x="120" y="73" width="12" height="8" rx="2" fill="hsl(0,55%,75%)" stroke="hsl(0,55%,50%)" stroke-width="1"/>
    <line x1="122" y1="75" x2="130" y2="79" stroke="hsl(0,60%,45%)" stroke-width="1.2"/>
    <line x1="130" y1="75" x2="122" y2="79" stroke="hsl(0,60%,45%)" stroke-width="1.2"/>
  </g>
  <g class="sev-ah-anim-packet-fail" style="animation-delay:2.3s">
    <rect x="160" y="73" width="12" height="8" rx="2" fill="hsl(0,55%,75%)" stroke="hsl(0,55%,50%)" stroke-width="1"/>
    <line x1="162" y1="75" x2="170" y2="79" stroke="hsl(0,60%,45%)" stroke-width="1.2"/>
    <line x1="170" y1="75" x2="162" y2="79" stroke="hsl(0,60%,45%)" stroke-width="1.2"/>
  </g>
  <g class="sev-ah-anim-confused" style="transform-origin:260px 35px"><circle cx="260" cy="22" r="6" fill="hsl(200,45%,55%)"/></g>
  <text x="275" y="20" font-size="11" fill="hsl(0,50%,55%)" font-weight="bold" class="sev-ah-anim-question">?</text>
  <line x1="20" y1="100" x2="300" y2="100" stroke="hsl(220,15%,80%)" stroke-width="1"/>
  <text x="160" y="118" text-anchor="middle" font-size="9" fill="hsl(280,35%,50%)" font-family="ui-monospace,monospace" class="sev-ah-anim-pulse">sync broken</text>
</svg>`;
}

function sceneHtml(typeKey) {
    return typeKey === 'DB_CONNECTION_FAILED' ? sceneConnectionFailed() : sceneReplication();
}

function topClass(typeKey) {
    if (typeKey === 'DB_CONNECTION_FAILED') return 'sev-ah-top sev-ah-top-conn';
    return 'sev-ah-top sev-ah-top-repl';
}

function enrichEvent(raw) {
    const id = raw.id;
    const fromApi = typeof id === 'number';
    const typeKey = normalizeTypeKey(raw.eventType);
    let assigned = (raw.assignedUserId || raw.assignedTo || '').trim();
    if (!fromApi) {
        const ls = getLsAssignment(id);
        if (ls) assigned = ls;
    }
    return {
        ...raw,
        typeKey,
        severity: severityFromRank(raw.rankValue, raw.rank),
        eventName: EVENT_DISPLAY_NAMES[typeKey] || raw.eventType || 'Event',
        assignedUserId: assigned,
        _fromApi: fromApi,
        serverHost: raw.serverHost || raw.serverType || '',
        region: raw.region || raw.dc || '',
        commentsCount: Number(raw.commentsCount || 0),
        mediaFile: mediaFileForEventType(raw.eventType),
    };
}

function buildSeverityEventsList(apiRows) {
    const rows = Array.isArray(apiRows) ? apiRows : [];
    return SEVERITY_CANONICAL_ORDER.map((typeKey) => {
        const mock = MOCK_SEVERITY_EVENTS.find(m => normalizeTypeKey(m.eventType) === typeKey);
        const hit = rows.find(r => matchesCanonicalEventType(r.eventType, typeKey));
        const merged = hit ? { ...mock, ...hit } : { ...mock };
        return enrichEvent(merged);
    }).filter(Boolean);
}

function findSeverityEventById(id) {
    const list = window.appData?.severityEvents || [];
    return list.find(e => String(e.id) === String(id));
}

function authHeaders() {
    const h = { 'Content-Type': 'application/json' };
    if (typeof window.getCsrfToken === 'function') {
        const token = window.getCsrfToken();
        if (token) h['X-CSRFToken'] = token;
    } else {
        const name = 'csrftoken';
        const cookies = document.cookie.split(';');
        for (let i = 0; i < cookies.length; i++) {
            const parts = cookies[i].trim().split('=');
            if (parts[0] === name) {
                h['X-CSRFToken'] = parts.slice(1).join('=').trim();
                break;
            }
        }
    }
    return h;
}

async function postAssignment(eventId, username) {
    const res = await fetch(`${API_BASE}/events/updateAssignment`, {
        method: 'POST',
        credentials: 'include',
        headers: authHeaders(),
        body: JSON.stringify({ eventId: Number(eventId), assigned_to: username || '' }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data.error || `HTTP ${res.status}`);
}

function patchEventInState(eventId, updater) {
    const list = window.appData?.severityEvents;
    if (!Array.isArray(list)) return;
    const ev = list.find(e => String(e.id) === String(eventId));
    if (ev) updater(ev);
}

export async function fetchSeverityEvents() {
    try {
        const params = new URLSearchParams({ limit: '100', offset: '0', status: 'open_and_inprogress' });
        const res = await fetch(`${API_BASE}/fetchEvents?${params}`, { credentials: 'include' });
        if (!res.ok) throw new Error('fetch failed');
        const data = await res.json();
        window.appData.severityEvents = buildSeverityEventsList(Array.isArray(data.events) ? data.events : []);
    } catch (e) {
        console.warn('Severity events: using fallback mock list', e);
        window.appData.severityEvents = buildSeverityEventsList([]);
    } finally {
        if (window.appData) window.appData.severityEventsLoading = false;
    }
}

function closeReassignMenus() {
    document.querySelectorAll('.sev-reassign-pop').forEach(el => {
        el.hidden = true;
    });
}

function openSeverityModal() {
    const el = document.getElementById('severityModal');
    if (el) {
        el.classList.add('is-open');
        el.setAttribute('aria-hidden', 'false');
    }
}

function closeSeverityModal() {
    const el = document.getElementById('severityModal');
    if (el) {
        el.classList.remove('is-open');
        el.setAttribute('aria-hidden', 'true');
    }
}

function renderModalBody(ev) {
    const mi = ev.MI || ev.mi || '';
    const miHtml = mi
        ? `<a href="${escapeAttr(mi)}" target="_blank" rel="noopener noreferrer">${escapeHtml(mi)}</a>`
        : '—';
    return `
        <div class="sev-modal-inner">
            <h2 class="sev-modal-title" id="severityModalTitle">Event details</h2>
            <div class="sev-detail-row"><span class="sev-detail-k">Event ID</span><span class="sev-detail-v">${escapeHtml(String(ev.id))}</span></div>
            <div class="sev-detail-row"><span class="sev-detail-k">Event Type</span><span class="sev-detail-v">${escapeHtml(ev.eventType || '')}</span></div>
            <div class="sev-detail-row"><span class="sev-detail-k">IP Address</span><span class="sev-detail-v">${escapeHtml(ev.ipAddress || '')}</span></div>
            <div class="sev-detail-row"><span class="sev-detail-k">Server Type</span><span class="sev-detail-v">${escapeHtml(ev.serverType || '')}</span></div>
            <div class="sev-detail-row"><span class="sev-detail-k">Data Center</span><span class="sev-detail-v">${escapeHtml(ev.dc || '')}</span></div>
            <div class="sev-detail-row"><span class="sev-detail-k">Start Time</span><span class="sev-detail-v">${escapeHtml(ev.timestamp || '')}</span></div>
            <div class="sev-detail-row"><span class="sev-detail-k">MI Link</span><span class="sev-detail-v">${miHtml}</span></div>
        </div>
    `;
}

window.severityOpenDetails = function (eventId) {
    closeReassignMenus();
    const ev = findSeverityEventById(eventId);
    if (!ev) return;
    const body = document.getElementById('severityModalBody');
    if (body) body.innerHTML = renderModalBody(ev);
    openSeverityModal();
};

window.severityCloseModal = function () {
    closeSeverityModal();
};

window.severityPick = async function (eventId) {
    const user = window.appData?.currentUser;
    const username = user?.username?.trim();
    if (!username) {
        alert('Please sign in to assign yourself.');
        return;
    }
    await window.severityAssign(eventId, username);
};

window.severityAssign = async function (eventId, username) {
    const ev = findSeverityEventById(eventId);
    if (!ev) return;
    closeReassignMenus();
    const uname = (username || '').trim();
    try {
        if (ev._fromApi) {
            await postAssignment(eventId, uname);
        } else {
            setLsAssignment(eventId, uname);
        }
        patchEventInState(eventId, item => { item.assignedUserId = uname || ''; });
        if (window.renderCurrentTab) window.renderCurrentTab();
    } catch (e) {
        console.error(e);
        alert(e.message || 'Assignment failed');
    }
};

window.severityToggleReassign = function (eventId) {
    const pop = document.getElementById(`sev-reassign-${eventId}`);
    if (!pop) return;
    const wasHidden = pop.hidden;
    closeReassignMenus();
    if (wasHidden) pop.hidden = false;
};

window.severitySetupModal = function () {
    const closeBtn = document.getElementById('severityModalClose');
    const overlay = document.getElementById('severityModal');
    if (closeBtn && !closeBtn.dataset.sevBound) {
        closeBtn.dataset.sevBound = '1';
        closeBtn.addEventListener('click', () => window.severityCloseModal());
    }
    if (overlay && !overlay.dataset.sevBound) {
        overlay.dataset.sevBound = '1';
        overlay.addEventListener('click', (e) => {
            if (e.target === overlay) window.severityCloseModal();
        });
    }
};

function mediaTag(ev) {
    const mediaFile = ev.mediaFile;
    if (!mediaFile) return '';
    const url = escapeAttr(staticMediaUrl(mediaFile));
    const isGif = String(mediaFile).toLowerCase().endsWith('.gif');
    if (isGif) return `<img src="${url}" alt="" loading="lazy" />`;
    return `<video class="${ev.eventName}" src="${url}" autoplay loop muted playsinline></video>`;
}

function renderLegacyCard(ev) {
    const idAttr = escapeAttr(String(ev.id));
    const assigned = (ev.assignedUserId || '').trim();
    const hasAssign = !!assigned;
    const sev = ev.severity || 'HIGH';
    const themeClass = cardThemeClass(sev);
    const assignBlock = hasAssign
        ? `
            <div class="sev-reassign-wrap">
                <button type="button" class="sev-btn" onclick="window.severityToggleReassign('${idAttr}')">Reassign</button>
                <div class="sev-reassign-pop" id="sev-reassign-${idAttr}" hidden>
                    ${SEVERITY_MOCK_USERS.map(u => `
                        <button type="button" class="sev-btn" onclick="window.severityAssign('${idAttr}', '${escapeAttr(u)}')">${escapeHtml(u)}</button>
                    `).join('')}
                </div>
            </div>
        `
        : `<button type="button" class="sev-btn sev-btn-primary" onclick="window.severityPick('${idAttr}')">Pick</button>`;

    const assignedAvatarHtml = hasAssign
        ? `<div class="sev-assignee-avatar-wrap" title="${escapeAttr(assigned)}">${renderAssigneeAvatar(assigned)}</div>`
        : '';

    const mediaOrScene = ev.mediaFile
        ? mediaTag(ev)
        : `<div class="${topClass(ev.typeKey)} sev-card-media-scene">${sceneHtml(ev.typeKey)}</div>`;

    return `
        <article class="sev-card ${themeClass}" data-event-id="${idAttr}">
            <div class="sev-card-id">ID: ${escapeHtml(String(ev.id))}</div>
            <span class="sev-corner-badge ${badgeClass(sev)}">${escapeHtml(sev)}</span>
            <div class="sev-card-media">${mediaOrScene}</div>
            <div class="sev-card-body">
                ${assignedAvatarHtml}
                <div class="sev-event-name">${escapeHtml(ev.eventName)}</div>
                <div class="sev-ah-subtitle">${escapeHtml(ev.description || '')}</div>
                <div class="sev-actions">
                    ${assignBlock}
                    <button type="button" class="sev-btn" onclick="window.severityOpenDetails('${idAttr}')">Details</button>
                </div>
            </div>
        </article>
    `;
}

function renderAssigneeAvatar(username) {
    const name = String(username || '').trim();
    const key = name.toLowerCase();
    const avatar = ASSIGNEE_IMAGE_MAP[key] || '';
    if (avatar) {
        return `<img class="sev-assignee-avatar" src="${escapeAttr(avatar)}" alt="${escapeAttr(name)}" />`;
    }
    const initials = name
        .split(/\s+/)
        .filter(Boolean)
        .slice(0, 2)
        .map(part => part.charAt(0).toUpperCase())
        .join('') || '?';
    return `<span class="sev-assignee-fallback">${escapeHtml(initials)}</span>`;
}

export function renderSeverityEvents() {
    if (typeof window.severitySetupModal === 'function') window.severitySetupModal();

    if (window.appData?.severityEventsLoading) {
        return `
            <div class="sev-page">
                <h1>Severity Events</h1>
                <div class="sev-grid-scroll"><div class="sev-loading">Loading events…</div></div>
            </div>
        `;
    }

    const events = window.appData?.severityEvents || [];
    if (!events.length) {
        return `
            <div class="sev-page">
                <h1>Severity Events</h1>
                <div class="sev-grid-scroll"><div class="sev-empty">No severity events found.</div></div>
            </div>
        `;
    }

    const counts = {
        critical: events.filter(e => (e.severity || '').toUpperCase() === 'CRITICAL').length,
        high: events.filter(e => (e.severity || '').toUpperCase() === 'HIGH').length,
        medium: events.filter(e => (e.severity || '').toUpperCase() === 'MEDIUM').length,
        low: events.filter(e => (e.severity || '').toUpperCase() === 'LOW').length,
    };
    const activeIncidents = events.length;

    const sortedEvents = [...events].sort((a, b) => {
        const ar = Number(a?.rankValue);
        const br = Number(b?.rankValue);
        const aRank = Number.isFinite(ar) ? ar : Number.POSITIVE_INFINITY;
        const bRank = Number.isFinite(br) ? br : Number.POSITIVE_INFINITY;
        if (aRank !== bRank) return aRank - bRank; // ascending rank value

        // Tie-breaker: latest first
        const at = Date.parse(String(a?.timestamp || '').replace(' ', 'T'));
        const bt = Date.parse(String(b?.timestamp || '').replace(' ', 'T'));
        const aTime = Number.isFinite(at) ? at : 0;
        const bTime = Number.isFinite(bt) ? bt : 0;
        return bTime - aTime;
    });

    return `
        <div class="sev-page">
            <div class="sev-header-wrap">
                <div class="sev-header-main">
                    <div class="sev-header-icon" aria-hidden="true">
                        <svg viewBox="0 0 24 24" class="sev-header-icon-svg">
                            <path d="M12 3 2.7 19.5a1 1 0 0 0 .87 1.5h16.86a1 1 0 0 0 .87-1.5L12 3z"/>
                            <path d="M12 9v5"/>
                            <circle cx="12" cy="17" r="1"/>
                        </svg>
                    </div>
                    <div>
                        <h1>Severity Events</h1>
                        <div class="sev-header-sub">${activeIncidents} active incidents</div>
                    </div>
                </div>
                
            </div>
            <div class="sev-summary-row">
                <span class="sev-pill sev-pill-critical"><span class="sev-pill-dot"></span>${counts.critical} Critical</span>
                <span class="sev-pill sev-pill-high"><span class="sev-pill-dot"></span>${counts.high} High</span>
                <span class="sev-pill sev-pill-medium"><span class="sev-pill-dot"></span>${counts.medium} Medium</span>
                <span class="sev-pill sev-pill-low"><span class="sev-pill-dot"></span>${counts.low} Low</span>
            </div>
            <div class="sev-grid-scroll">
                <div class="sev-grid">
                    ${sortedEvents.map(ev => renderLegacyCard(ev)).join('')}
                </div>
            </div>
        </div>
    `;
}
