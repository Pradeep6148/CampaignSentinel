function escapeHtml(s) {
    if (s == null) return '';
    const div = document.createElement('div');
    div.textContent = String(s);
    return div.innerHTML;
}

function escapeAttr(s) {
    // Same as escapeHtml for attribute contexts in this app (quotes handled by HTML entity encoding)
    return escapeHtml(s);
}

function parseLocalDateTime(s) {
    // Expects "YYYY-MM-DD HH:MM:SS"
    if (!s) return null;
    const parts = String(s).trim().split(' ');
    if (parts.length < 2) return null;
    const [y, m, d] = parts[0].split('-').map(Number);
    const [hh, mm, ss] = parts[1].split(':').map(Number);
    if (!y || !m || !d) return null;
    return new Date(y, (m - 1), d, hh || 0, mm || 0, ss || 0);
}

function formatRelative(lastSeen) {
    const dt = parseLocalDateTime(lastSeen);
    if (!dt) return lastSeen || '';
    const diffMs = Date.now() - dt.getTime();
    const mins = Math.max(0, Math.floor(diffMs / 60000));
    if (mins < 1) return 'Just now';
    if (mins < 60) return `${mins} min ago`;
    const hrs = Math.floor(mins / 60);
    if (hrs < 24) return `${hrs} hr ago`;
    const days = Math.floor(hrs / 24);
    return `${days} day${days === 1 ? '' : 's'} ago`;
}

const API_BASE = '/monitor';

function getEventKey(eventType) {
    const t = (eventType || '').toUpperCase();
    if (t.includes('MYSQL_QUERIES_IN_QUEUE')) return 'queries_in_queue';
    if (t.includes('PROCESS_DOWN')) return 'app_server_down';
    if (t.includes('USER_CONNECTION') || t.includes('MAX_USER_CONNECTION')) return 'high_user_connections';
    if (t.includes('DB_CONNECTION') || t.includes('CONNECTION')) return 'db_connection_failed';
    if (t.includes('TMP') || t.includes('DISK')) return 'tmp_disk_full';
    if (t.includes('REPLICATION')) {
        if (t.includes('INTER') || t.includes('DC')) return 'inter_dc_replication';
        return 'replication_issue';
    }
    if (t.includes('SLOW')) return 'slow_queries';
    if (t.includes('JOB') && t.includes('DELAY')) return 'job_execution_delay';
    if (t.includes('LONG') && t.includes('JOB')) return 'long_running_jobs';
    return 'default_event';
}

function iconSvg(name, cls) {
    // Exact Lucide SVG markup (extracted from dashboard-delight's lucide-react icons).
    const common = `viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" class="${cls}"`;

    if (name === 'siren') {
        return `<svg ${common}>
            <path d="M7 18v-6a5 5 0 1 1 10 0v6"/>
            <path d="M5 21a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1v-1a2 2 0 0 0-2-2H7a2 2 0 0 0-2 2z"/>
            <path d="M21 12h1"/>
            <path d="M18.5 4.5 18 5"/>
            <path d="M2 12h1"/>
            <path d="M12 2v1"/>
            <path d="m4.929 4.929.707.707"/>
            <path d="M12 12v6"/>
        </svg>`;
    }

    if (name === 'crash') {
        return `<svg ${common}>
            <path d="M6 10H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v4a2 2 0 0 1-2 2h-2"/>
            <path d="M6 14H4a2 2 0 0 0-2 2v4a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-4a2 2 0 0 0-2-2h-2"/>
            <path d="M6 6h.01"/>
            <path d="M6 18h.01"/>
            <path d="m13 6-4 6h6l-4 6"/>
        </svg>`;
    }

    if (name === 'unplug') {
        // lucide-react Unplug
        return `<svg ${common}>
            <path d="m19 5 3-3"/>
            <path d="m2 22 3-3"/>
            <path d="M6.3 20.3a2.4 2.4 0 0 0 3.4 0L12 18l-6-6-2.3 2.3a2.4 2.4 0 0 0 0 3.4Z"/>
            <path d="M7.5 13.5 10 11"/>
            <path d="M10.5 16.5 13 14"/>
            <path d="m12 6 6 6 2.3-2.3a2.4 2.4 0 0 0 0-3.4l-2.6-2.6a2.4 2.4 0 0 0-3.4 0Z"/>
        </svg>`;
    }

    if (name === 'disk') {
        // lucide-react HardDrive
        return `<svg ${common}>
            <line x1="22" x2="2" y1="12" y2="12"/>
            <path d="M5.45 5.11 2 12v6a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-6l-3.45-6.89A2 2 0 0 0 16.76 4H7.24a2 2 0 0 0-1.79 1.11z"/>
            <line x1="6" x2="6.01" y1="16" y2="16"/>
            <line x1="10" x2="10.01" y1="16" y2="16"/>
        </svg>`;
    }

    if (name === 'users') {
        // lucide-react Users
        return `<svg ${common}>
            <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/>
            <circle cx="9" cy="7" r="4"/>
            <path d="M22 21v-2a4 4 0 0 0-3-3.87"/>
            <path d="M16 3.13a4 4 0 0 1 0 7.75"/>
        </svg>`;
    }

    if (name === 'fork') {
        // lucide-react GitFork
        return `<svg ${common}>
            <circle cx="12" cy="18" r="3"/>
            <circle cx="6" cy="6" r="3"/>
            <circle cx="18" cy="6" r="3"/>
            <path d="M18 9v2c0 .6-.4 1-1 1H7c-.6 0-1-.4-1-1V9"/>
            <path d="M12 12v3"/>
        </svg>`;
    }

    if (name === 'snail') {
        // lucide-react Snail
        return `<svg ${common}>
            <path d="M2 13a6 6 0 1 0 12 0 4 4 0 1 0-8 0 2 2 0 0 0 4 0"/>
            <circle cx="10" cy="13" r="8"/>
            <path d="M2 21h12c4.4 0 8-3.6 8-8V7a2 2 0 1 0-4 0v6"/>
            <path d="M18 3 19.1 5.2"/>
            <path d="M22 3 20.9 5.2"/>
        </svg>`;
    }

    if (name === 'clock') {
        // lucide-react Clock
        return `<svg ${common}>
            <circle cx="12" cy="12" r="10"/>
            <polyline points="12 6 12 12 16 14"/>
        </svg>`;
    }

    if (name === 'globe') {
        // lucide-react Globe
        return `<svg ${common}>
            <circle cx="12" cy="12" r="10"/>
            <path d="M12 2a14.5 14.5 0 0 0 0 20 14.5 14.5 0 0 0 0-20"/>
            <path d="M2 12h20"/>
        </svg>`;
    }

    if (name === 'timer') {
        // lucide-react Timer
        return `<svg ${common}>
            <line x1="10" x2="14" y1="2" y2="2"/>
            <line x1="12" x2="15" y1="14" y2="11"/>
            <circle cx="12" cy="14" r="8"/>
        </svg>`;
    }

    if (name === 'settings2' || name === 'gear') {
        // lucide-react Settings2
        return `<svg ${common}>
            <path d="M20 7h-9"/>
            <path d="M14 17H5"/>
            <circle cx="17" cy="17" r="3"/>
            <circle cx="7" cy="7" r="3"/>
        </svg>`;
    }

    return `<svg ${common}></svg>`;
}

function sceneHtml(eventKey) {
    if (eventKey === 'queries_in_queue') {
        return `
            <div class="relative flex items-center justify-center h-10 w-10 shrink-0">
                <span class="absolute inset-0 rounded-full bg-danger/20 animate-ping" style="animation-duration:0.9s"></span>
                <div class="relative z-10 h-8 w-8 rounded-full bg-danger flex items-center justify-center animate-siren-icon ce2-shadow-danger">
                    ${iconSvg('siren', 'h-4 w-4 text-white')}
                </div>
            </div>
        `;
    }
    if (eventKey === 'app_server_down') {
        return `
            <div class="relative flex items-center justify-center h-10 w-10 shrink-0">
                <div class="h-8 w-8 rounded-full bg-danger flex items-center justify-center animate-tremble ce2-shadow-danger">
                    ${iconSvg('crash', 'h-4 w-4 text-white')}
                </div>
                <span class="absolute h-1 w-1 rounded-full bg-warning animate-spark" style="top:15%;left:70%"></span>
                <span class="absolute h-1 w-1 rounded-full bg-warning animate-spark" style="top:5%;left:35%;animation-delay:0.28s"></span>
                <span class="absolute h-1 w-1 rounded-full bg-warning animate-spark" style="top:25%;left:75%;animation-delay:0.56s"></span>
            </div>
        `;
    }
    if (eventKey === 'db_connection_failed') {
        return `
            <div class="relative flex items-center justify-center h-10 w-10 shrink-0">
                <div class="h-8 w-8 rounded-full bg-warning flex items-center justify-center ce2-shadow-warning">
                    ${iconSvg('unplug', 'h-4 w-4 text-white animate-broken-blink')}
                </div>
            </div>
        `;
    }
    if (eventKey === 'tmp_disk_full') {
        return `
            <div class="flex flex-col items-center gap-1.5 h-10 w-10 shrink-0 justify-center">
                <div class="h-7 w-7 rounded-full bg-warning flex items-center justify-center ce2-shadow-warning">
                    ${iconSvg('disk', 'h-3.5 w-3.5 text-white')}
                </div>
                <div class="w-9 h-1 bg-border rounded-full overflow-hidden">
                    <div class="h-full rounded-full bg-warning animate-disk-fill" style="width:72%"></div>
                </div>
            </div>
        `;
    }
    if (eventKey === 'high_user_connections') {
        return `
            <div class="relative flex flex-col items-center justify-center h-10 w-10 shrink-0 gap-1">
                <div class="h-7 w-7 rounded-full bg-warning flex items-center justify-center ce2-shadow-warning">
                    ${iconSvg('users', 'h-3.5 w-3.5 text-white')}
                </div>
                <div class="relative w-10 h-1.5 overflow-hidden flex items-center">
                    <span class="absolute h-1 w-1 rounded-full bg-warning/80 animate-traffic-1" style="top:50%;transform:translateY(-50%)"></span>
                    <span class="absolute h-1 w-1 rounded-full bg-warning/80 animate-traffic-2" style="top:50%;transform:translateY(-50%)"></span>
                    <span class="absolute h-1 w-1 rounded-full bg-warning/80 animate-traffic-3" style="top:50%;transform:translateY(-50%)"></span>
                    <span class="absolute h-1 w-1 rounded-full bg-warning/80 animate-traffic-4" style="top:50%;transform:translateY(-50%)"></span>
                    <span class="absolute h-1 w-1 rounded-full bg-warning/80 animate-traffic-5" style="top:50%;transform:translateY(-50%)"></span>
                </div>
            </div>
        `;
    }
    if (eventKey === 'replication_issue') {
        return `
            <div class="relative flex items-center justify-center h-10 w-10 shrink-0">
                <span class="absolute h-9 w-9 rounded-full border-2 border-dashed border-warning/40 animate-spin-cw"></span>
                <span class="absolute h-6 w-6 rounded-full border-2 border-dashed border-warning/60 animate-spin-ccw"></span>
                <div class="relative z-10 h-6 w-6 rounded-full bg-warning flex items-center justify-center ce2-shadow-warning">
                    ${iconSvg('fork', 'h-3 w-3 text-white')}
                </div>
            </div>
        `;
    }
    if (eventKey === 'slow_queries') {
        return `
            <div class="relative flex items-center justify-center h-10 w-10 shrink-0 overflow-hidden">
                <div class="flex items-center">
                    <div class="h-8 w-8 rounded-full bg-amber-400 flex items-center justify-center ce2-shadow-amber">
                        ${iconSvg('snail', 'h-4 w-4 text-white')}
                    </div>
                </div>
            </div>
        `;
    }
    if (eventKey === 'job_execution_delay') {
        return `
            <div class="relative flex items-center justify-center h-10 w-10 shrink-0">
                <div class="h-8 w-8 rounded-full bg-accent flex items-center justify-center ce2-shadow-accent animate-clock-tick">
                    ${iconSvg('clock', 'h-4 w-4 text-white')}
                </div>
            </div>
        `;
    }
    if (eventKey === 'inter_dc_replication') {
        return `
            <div class="relative flex items-center justify-center h-10 w-10 shrink-0">
                <span class="absolute top-0.5 left-0.5 h-2.5 w-2.5 rounded-sm bg-warning animate-dc-node-blink ce2-node"></span>
                <span class="absolute bottom-0.5 right-0.5 h-2.5 w-2.5 rounded-sm bg-warning/40 animate-dc-node-blink ce2-node" style="animation-delay:0.9s"></span>
                <svg class="absolute inset-0 w-full h-full" viewBox="0 0 40 40" fill="none">
                    <line x1="6" y1="6" x2="34" y2="34" stroke="rgba(245,158,11,0.9)" stroke-width="1.5" stroke-dasharray="4 3" class="animate-link-dash"></line>
                </svg>
                <div class="relative z-10 h-7 w-7 rounded-full bg-warning flex items-center justify-center ce2-shadow-warning animate-globe-pulse">
                    ${iconSvg('globe', 'h-3.5 w-3.5 text-white')}
                </div>
            </div>
        `;
    }
    if (eventKey === 'long_running_jobs') {
        return `
            <div class="relative flex flex-col items-center justify-center h-10 w-10 shrink-0 gap-1">
                <div class="relative">
                    <div class="ce2-gear animate-gear-slow" aria-hidden="true">
                        ${iconSvg('settings2', 'h-4 w-4 text-white')}
                    </div>
                    <div class="h-7 w-7 rounded-full bg-amber-400 flex items-center justify-center ce2-shadow-amber relative z-10">
                        ${iconSvg('timer', 'h-3.5 w-3.5 text-white animate-hourglass-flip')}
                    </div>
                </div>
            </div>
        `;
    }
    return `
        <div class="relative flex items-center justify-center h-10 w-10 shrink-0">
            <div class="h-8 w-8 rounded-full bg-accent flex items-center justify-center ce2-shadow-accent">
                ${iconSvg('clock', 'h-4 w-4 text-white')}
            </div>
        </div>
    `;
}

function cardTheme(eventKey) {
    // Mirrors dashboard-delight cardTheme structure.
    const t = {
        queries_in_queue:      { bg: 'ce2-bg-danger',  border: 'ce2-border-danger',  badge: 'ce2-badge-danger',  countColor: 'ce2-count-danger',  accentBar: 'ce2-accent-danger',  animClass: 'animate-siren' },
        app_server_down:       { bg: 'ce2-bg-danger',  border: 'ce2-border-danger',  badge: 'ce2-badge-danger',  countColor: 'ce2-count-danger',  accentBar: 'ce2-accent-danger' },
        db_connection_failed:  { bg: 'ce2-bg-warning', border: 'ce2-border-warning', badge: 'ce2-badge-warning', countColor: 'ce2-count-warning', accentBar: 'ce2-accent-warning' },
        tmp_disk_full:         { bg: 'ce2-bg-warning', border: 'ce2-border-warning', badge: 'ce2-badge-warning', countColor: 'ce2-count-warning', accentBar: 'ce2-accent-warning' },
        high_user_connections: { bg: 'ce2-bg-warning', border: 'ce2-border-warning', badge: 'ce2-badge-warning', countColor: 'ce2-count-warning', accentBar: 'ce2-accent-warning' },
        replication_issue:     { bg: 'ce2-bg-warning', border: 'ce2-border-warning', badge: 'ce2-badge-warning', countColor: 'ce2-count-warning', accentBar: 'ce2-accent-warning' },
        slow_queries:          { bg: 'ce2-bg-amber',   border: 'ce2-border-amber',   badge: 'ce2-badge-amber',   countColor: 'ce2-count-amber',   accentBar: 'ce2-accent-amber' },
        job_execution_delay:   { bg: 'ce2-bg-accent',  border: 'ce2-border-accent',  badge: 'ce2-badge-accent',  countColor: 'ce2-count-accent',  accentBar: 'ce2-accent-accent' },
        inter_dc_replication:  { bg: 'ce2-bg-warning', border: 'ce2-border-warning', badge: 'ce2-badge-warning', countColor: 'ce2-count-warning', accentBar: 'ce2-accent-warning' },
        long_running_jobs:     { bg: 'ce2-bg-amber',   border: 'ce2-border-amber',   badge: 'ce2-badge-amber',   countColor: 'ce2-count-amber',   accentBar: 'ce2-accent-amber' },
        default_event:         { bg: 'ce2-bg-accent',  border: 'ce2-border-accent',  badge: 'ce2-badge-accent',  countColor: 'ce2-count-accent',  accentBar: 'ce2-accent-accent' },
    };
    return t[eventKey] || t.default_event;
}

const EVENT_COPY = {
    queries_in_queue:      { title: 'MySQL Queries In Queue', subtitle: 'All threads held by long-running queries. New queries stacking up.' },
    app_server_down:       { title: 'App Server Process Down', subtitle: 'OutOfMemory error — JVM heap exhausted. Server process hanging.' },
    db_connection_failed:  { title: 'DB Connection Calls Failed', subtitle: 'Connection pool exhausted. Application unable to reach database.' },
    tmp_disk_full:         { title: '/tmp Disk Partition Full', subtitle: 'Partition at 97%. MySQL temp files unable to write. Queries failing.' },
    high_user_connections: { title: 'MySQL High User Connections', subtitle: 'Active connections at 92% of max_connections.' },
    replication_issue:     { title: 'MySQL Replication Issue', subtitle: 'Slave SQL thread stopped. Replication lag exceeds threshold.' },
    slow_queries:          { title: 'MySQL Slow Queries', subtitle: 'Queries exceeding SLA in last 10 minutes. Missing indexes.' },
    job_execution_delay:   { title: 'TE Job Execution Delay', subtitle: 'Scheduled jobs delayed. Executor queue saturated.' },
    inter_dc_replication:  { title: 'Inter-DC MySQL Replication Issue', subtitle: 'Cross-datacenter replication broken. Replica lag increasing.' },
    long_running_jobs:     { title: 'TaskEngine Long Running Jobs', subtitle: '9 jobs exceeding max runtime (30 min). Blocking executor threads. Queue stalled.' },
    default_event:         { title: '', subtitle: 'New event type detected. Review the event details and update the mapping if a dedicated card is needed.' },
};

function buildServerLabel(ev) {
    return ev.serverType || 'Server';
}

function formatEventStartTime(s) {
    const dt = parseLocalDateTime(s);
    const parsed = dt || (s ? new Date(String(s).replace(' ', 'T')) : null);
    if (!parsed || Number.isNaN(parsed.getTime())) return s || '';
    const hh = String(parsed.getHours()).padStart(2, '0');
    const mm = String(parsed.getMinutes()).padStart(2, '0');
    const day = String(parsed.getDate()).padStart(2, '0');
    const month = parsed.toLocaleString('en-GB', { month: 'short' });
    return `${hh}:${mm} ${day} ${month}`;
}

function criticalIdentity(ev) {
    return String(ev.key || `${ev.eventType || ''}|${ev.serverType || ''}|${ev.dc || ''}`);
}

function criticalDomKey(s) {
    return encodeURIComponent(String(s || ''));
}

function getAssignedName(ev) {
    return String(ev.assignedTo || ev.assigned_to || '').trim();
}

function closeCriticalReassignMenus() {
    document.querySelectorAll('.ce2-reassign-pop').forEach(el => {
        el.hidden = true;
    });
}

function closeCriticalStatusMenus() {
    document.querySelectorAll('.ce2-status-pop').forEach(el => {
        el.hidden = true;
    });
}

if (!window.__ce2MenusOutsideClickBound) {
    window.__ce2MenusOutsideClickBound = true;
    document.addEventListener('click', (e) => {
        const target = e.target;
        if (!target || typeof target.closest !== 'function') return;
        if (!target.closest('.ce2-reassign-wrap')) closeCriticalReassignMenus();
        if (!target.closest('.ce2-status-wrap')) closeCriticalStatusMenus();
    });
}

function authHeaders() {
    const h = { 'Content-Type': 'application/json' };
    if (typeof window.getCsrfToken === 'function') {
        const token = window.getCsrfToken();
        if (token) h['X-CSRFToken'] = token;
    }
    return h;
}

function findCriticalEventByRef(source, assignRef) {
    const ref = String(assignRef ?? '');
    if (!ref) return null;
    return source.find(
        (item) =>
            (item.id != null && String(item.id) === ref) ||
            criticalIdentity(item) === ref
    );
}

function patchCriticalEvent(assignRef, username) {
    const list = window.appData?.criticalEvents;
    if (!Array.isArray(list)) return;
    const ev = findCriticalEventByRef(list, assignRef);
    if (ev) {
        ev.assignedTo = username || 'Unassigned';
        ev.assigned_to = username || '';
    }
}

async function persistCriticalAssignment(ev, username) {
    const rawId = ev?.id ?? ev?.eventId ?? ev?.event_id;
    const eventId = Number(rawId);
    const hasBackendId = Number.isFinite(eventId) && eventId > 0;
    if (!hasBackendId) {
        throw new Error('Cannot reassign: event has no server id.');
    }
    const res = await fetch(`${API_BASE}/events/updateAssignment`, {
        method: 'POST',
        credentials: 'include',
        headers: authHeaders(),
        body: JSON.stringify({ eventId, assigned_to: username || '' }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data.error || `HTTP ${res.status}`);
}

async function persistCriticalAssignmentByEventId(eventId, username) {
    const numericId = Number(eventId);
    const hasBackendId = Number.isFinite(numericId) && numericId > 0;
    if (!hasBackendId) {
        throw new Error('Cannot reassign: event has no server id.');
    }
    const res = await fetch(`${API_BASE}/events/updateAssignment`, {
        method: 'POST',
        credentials: 'include',
        headers: authHeaders(),
        body: JSON.stringify({ eventId: numericId, assigned_to: username || '' }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data.error || `HTTP ${res.status}`);
}

function patchCriticalEventByEventId(eventId, username) {
    const list = window.appData?.criticalEvents;
    if (!Array.isArray(list)) return;
    const id = String(eventId);
    const ev = list.find((item) => String(item?.id ?? item?.eventId ?? item?.event_id) === id);
    if (!ev) return;
    ev.assignedTo = username || 'Unassigned';
    ev.assigned_to = username || '';
}

function normalizeStatusForUi(status) {
    const s = String(status || '').trim();
    if (!s) return 'Open';
    const u = s.toUpperCase().replace(/\s+/g, '');
    if (u === 'OPEN') return 'Open';
    if (u === 'INPROGRESS' || u === 'IN_PROGRESS') return 'In Progress';
    if (u === 'CLOSED') return 'Closed';
    return s;
}

function patchCriticalStatusByEventId(eventId, status) {
    const list = window.appData?.criticalEvents;
    if (!Array.isArray(list)) return;
    const id = String(eventId);
    const ev = list.find((item) => String(item?.id ?? item?.eventId ?? item?.event_id) === id);
    if (ev) ev.status = normalizeStatusForUi(status);
}

function patchEventsStatusByEventId(eventId, status) {
    const list = window.appData?.events;
    if (!Array.isArray(list)) return;
    const id = String(eventId);
    const ev = list.find((item) => String(item?.id ?? item?.eventId ?? item?.event_id) === id);
    if (ev) ev.status = normalizeStatusForUi(status);
}

async function persistCriticalStatusByEventId(eventId, status) {
    const numericId = Number(eventId);
    if (!Number.isFinite(numericId) || numericId <= 0) {
        throw new Error('Cannot update status: event has no server id.');
    }
    const res = await fetch(`${API_BASE}/events/updateStatus`, {
        method: 'POST',
        credentials: 'include',
        headers: authHeaders(),
        body: JSON.stringify({ eventId: numericId, status }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data.error || `HTTP ${res.status}`);
}

window.criticalAssignByEventId = async function (eventId, username) {
    const uname = String(username || '').trim();
    closeCriticalReassignMenus();
    try {
        await persistCriticalAssignmentByEventId(eventId, uname);
        patchCriticalEventByEventId(eventId, uname);
        if (window.renderCurrentTab) window.renderCurrentTab();
    } catch (e) {
        console.error(e);
        alert(e.message || 'Assignment failed');
    }
};

window.criticalAssignFromButton = async function (btn) {
    const username = String(btn?.dataset?.username || '').trim();
    if (!username) return;

    const eventIdRaw = btn?.dataset?.eventId;
    const numericEventId = Number(eventIdRaw);
    if (Number.isFinite(numericEventId) && numericEventId > 0) {
        await window.criticalAssignByEventId(numericEventId, username);
        return;
    }

    const assignRef = String(btn?.dataset?.assignRef || '');
    if (!assignRef) return;
    await window.criticalAssign(assignRef, username);
};

window.criticalPickFromButton = async function (btn) {
    const assignRef = String(btn?.dataset?.assignRef || '');
    if (!assignRef) return;
    await window.criticalPick(assignRef);
};

window.criticalOpenCommentsFromButton = function (btn) {
    const eventId = String(btn?.dataset?.eventId || '');
    if (!eventId) return;
    if (typeof window.openComments === 'function') {
        window.openComments('event', eventId);
    }
};

window.criticalSelectStatusFromButton = async function (btn) {
    const eventId = String(btn?.dataset?.eventId || '');
    const status = String(btn?.dataset?.status || '');
    if (!eventId || !status) return;
    await window.criticalSelectStatus(eventId, status);
};

window.criticalPick = async function (assignRef) {
    const user = window.appData?.currentUser;
    const username = String(user?.username || '').trim();
    if (!username) {
        alert('Please sign in to assign yourself.');
        return;
    }
    await window.criticalAssign(assignRef, username);
};

window.criticalAssign = async function (assignRef, username) {
    const events = window.appData?.criticalEvents;
    const source = Array.isArray(events) ? events : [];
    const ev = findCriticalEventByRef(source, assignRef);
    if (!ev) {
        const numericRef = Number(assignRef);
        if (Number.isFinite(numericRef) && numericRef > 0) {
            await window.criticalAssignByEventId(numericRef, username);
        }
        return;
    }
    const uname = String(username || '').trim();
    closeCriticalReassignMenus();
    try {
        await persistCriticalAssignment(ev, uname);
        patchCriticalEvent(String(assignRef), uname);
        if (window.renderCurrentTab) window.renderCurrentTab();
    } catch (e) {
        console.error(e);
        alert(e.message || 'Assignment failed');
    }
};

window.criticalToggleReassign = function (domKey) {
    const pop = document.getElementById(`ce2-reassign-${domKey}`);
    if (!pop) return;
    const wasHidden = pop.hidden;
    closeCriticalReassignMenus();
    if (wasHidden) pop.hidden = false;
};

window.criticalToggleStatus = function (domKey) {
    const pop = document.getElementById(`ce2-status-${domKey}`);
    if (!pop) return;
    const wasHidden = pop.hidden;
    closeCriticalStatusMenus();
    if (wasHidden) pop.hidden = false;
};

window.criticalSelectStatus = async function (eventId, status) {
    closeCriticalStatusMenus();
    try {
        await persistCriticalStatusByEventId(eventId, status);
        patchCriticalStatusByEventId(eventId, status);
        patchEventsStatusByEventId(eventId, status);
        if (window.renderCurrentTab) window.renderCurrentTab();
    } catch (e) {
        console.error(e);
        alert(e.message || 'Status update failed');
    }
};

export function renderCriticalEvents() {
    const sourceEvents = window.appData?.criticalEvents || [];
    const events = sourceEvents.map((ev, index) => {
        const baseKey = criticalIdentity(ev);
        const eventId = ev?.id ?? ev?.eventId ?? ev?.event_id;
        const rowUnique = eventId != null && String(eventId).trim() !== ''
            ? String(eventId)
            : String(ev?.startTime || ev?.start_time || ev?.timestamp || ev?.lastSeen || index);
        const key = `${baseKey}|${rowUnique}`;
        const assigned = getAssignedName(ev);
        return {
            ...ev,
            assignedTo: assigned || 'Unassigned',
            assigned_to: assigned || '',
            _criticalKey: key,
        };
    });

    const sorted = [...events].sort((a, b) => {
        const ar = Number(a?.rankValue);
        const br = Number(b?.rankValue);
        const aRank = Number.isFinite(ar) ? ar : Number.POSITIVE_INFINITY;
        const bRank = Number.isFinite(br) ? br : Number.POSITIVE_INFINITY;
        if (aRank !== bRank) return aRank - bRank;
        const bt = parseLocalDateTime(b.lastSeen)?.getTime() ?? 0;
        const at = parseLocalDateTime(a.lastSeen)?.getTime() ?? 0;
        return bt - at;
    });

    const counts = {
        Critical: events.filter(e => e.severity === 'Critical').length,
        High: events.filter(e => e.severity === 'High').length,
        Medium: events.filter(e => e.severity === 'Medium').length,
    };

    return `
        <div class="ce2-summary">
            <div class="ce2-strip">
                <span class="ce2-dot ce2-dot-danger"></span>
                <span class="ce2-strip-text ce2-text-danger">${counts.Critical} Critical</span>
            </div>
            <div class="ce2-strip">
                <span class="ce2-dot ce2-dot-warning"></span>
                <span class="ce2-strip-text ce2-text-warning">${counts.High} High</span>
            </div>
            <div class="ce2-strip">
                <span class="ce2-dot ce2-dot-amber"></span>
                <span class="ce2-strip-text ce2-text-amber">${counts.Medium} Medium</span>
            </div>
        </div>

        <div class="ce2-grid">
            ${sorted.length > 0 ? sorted.map(ev => {
                const eventKey = getEventKey(ev.eventType);
                const theme = cardTheme(eventKey);
                const defaultCopy = EVENT_COPY.default_event || { title: '', subtitle: '' };
                const mappedCopy = EVENT_COPY[eventKey] || defaultCopy;
                const copy = {
                    title: mappedCopy.title || ev.eventType || '',
                    subtitle: mappedCopy.subtitle || '',
                };
                const server = buildServerLabel(ev);
                const assigned = getAssignedName(ev) || 'Unassigned';
                const startTimeRaw = ev.startTime || ev.start_time || ev.timestamp || ev.lastSeen || '';
                const eventStartTime = formatEventStartTime(String(startTimeRaw));
                const dcValue = (ev.dc || '').trim() || 'NA';
                const isAssigned = assigned.toLowerCase() !== 'unassigned';
                const members = (Array.isArray(window.appData?.users) ? window.appData.users : [])
                    .map(u => String(u?.username || '').trim())
                    .filter(Boolean);
                const assignedLower = assigned.toLowerCase();
                const reassignList = members.filter(name => name.toLowerCase() !== assignedLower);
                const assignRef = ev.id != null && ev.id !== '' ? String(ev.id) : String(ev._criticalKey);
                const domKey = criticalDomKey(ev._criticalKey);
                const safeDomKey = escapeAttr(domKey);
                const eventId = ev.id != null ? String(ev.id) : String(ev._criticalKey);
                const numericEventId = Number(eventId);
                const hasNumericEventId = Number.isFinite(numericEventId) && numericEventId > 0;
                const statusValue = normalizeStatusForUi(ev.status);
                const statusClass = statusValue === 'Closed'
                    ? 'ce2-status-closed'
                    : (statusValue === 'In Progress' ? 'ce2-status-progress' : 'ce2-status-open');
                                                                        const miUrl = String(ev.miLink || ev.MI || '').trim();
                const groupValue = ev?.group;
                const hasPrimeGroup = Array.isArray(groupValue)
                    ? groupValue.some((g) => String(g || '').toLowerCase().includes('prime'))
                    : String(groupValue || '').toLowerCase().includes('prime');
                return `
                    <div class="ce2-card ${theme.bg} ${theme.border} ${theme.animClass || ''} ce2-sev-${(ev.severity || 'high').toLowerCase()}">
                        <div class="ce2-accent ${theme.accentBar}"></div>
                        <div class="ce2-event-id">ID: ${escapeHtml(eventId)}</div>

                        <div class="ce2-pad">
                            <div class="ce2-row1">
                                ${sceneHtml(eventKey)}
                                <div class="ce2-main">
                                    <div class="ce2-meta">
                                        <span class="ce2-badge ${theme.badge}">${escapeHtml(ev.severity)}</span>
                                        ${ev.ipAddress ? `<span class="ce2-ip">${escapeHtml(ev.ipAddress)}</span>` : ''}
                                        ${hasPrimeGroup ? `
                                            <span class="ce2-prime" aria-label="Prime">
                                                <svg class="ce2-prime-icon" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                                                    <path d="M3 7.5a1 1 0 0 1 1.62-.78L8 9.5l3.13-4.17a1.1 1.1 0 0 1 1.74 0L16 9.5l3.38-2.78A1 1 0 0 1 21 7.5l-1.6 8.2a1.25 1.25 0 0 1-1.23 1.01H5.83a1.25 1.25 0 0 1-1.23-1.01L3 7.5Zm2.15 10.9h13.7a1.15 1.15 0 1 1 0 2.3H5.15a1.15 1.15 0 0 1 0-2.3Z"/>
                                                </svg>
                                                <span class="ce2-prime-label">PRIME</span>
                                            </span>
                                        ` : ''}
                                    </div>
                                    <div class="ce2-title">${escapeHtml(copy.title)}</div>
                                    <div class="ce2-subtitle">${escapeHtml(copy.subtitle)}</div>
                                </div>
                            </div>

                            <div class="ce2-row2">
                                <div class="ce2-kv">
                                    <div class="ce2-k">DC</div>
                                    <div class="ce2-v2">${escapeHtml(dcValue)}</div>
                                </div>
                                <div class="ce2-sep"></div>
                                <div class="ce2-kv">
                                    <div class="ce2-k">START TIME</div>
                                    <div class="ce2-v2">${escapeHtml(eventStartTime)}</div>
                                </div>
                                <div class="ce2-sep"></div>
                                <div class="ce2-kv">
                                    <div class="ce2-k">LINK</div>
                                    <div class="ce2-v2">
                                        ${miUrl
                                            ? `<a class="ce2-mi-link" href="${escapeAttr(miUrl)}" target="_blank" rel="noopener noreferrer">MI</a>`
                                            : '<span>-</span>'
                                        }
                                    </div>
                                </div>
                            </div>

                            <div class="ce2-row3">
                                <div class="ce2-row3-left">
                                    <div class="ce2-assignee">${escapeHtml(assigned)}</div>
                                </div>
                                <div class="ce2-row3-right">
                                    <button class="ce2-comment-btn" title="Comments" data-event-id="${escapeAttr(eventId)}" onclick="window.criticalOpenCommentsFromButton(this)" aria-label="Comments">
                                        <svg width="14" height="14" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true">
                                            <path d="M3 4h14v9H8l-5 3V4z"/>
                                        </svg>
                                    </button>
                                    <div class="ce2-status-wrap">
                                        <button class="ce2-status-btn ${statusClass}" onclick="window.criticalToggleStatus('${safeDomKey}')" aria-haspopup="menu" aria-expanded="false">
                                            <span>${escapeHtml(statusValue)}</span>
                                            <svg width="12" height="12" viewBox="0 0 20 20" fill="currentColor" aria-hidden="true">
                                                <path fill-rule="evenodd" d="M5.23 7.21a.75.75 0 011.06.02L10 11.168l3.71-3.938a.75.75 0 111.08 1.04l-4.25 4.5a.75.75 0 01-1.08 0l-4.25-4.5a.75.75 0 01.02-1.06z" clip-rule="evenodd"/>
                                            </svg>
                                        </button>
                                        <div class="ce2-status-pop" id="ce2-status-${safeDomKey}" hidden>
                                            <button class="ce2-status-opt" data-event-id="${escapeAttr(eventId)}" data-status="Open" onclick="window.criticalSelectStatusFromButton(this)">
                                                <span class="ce2-status-pill ce2-status-open">Open</span>
                                            </button>
                                            <button class="ce2-status-opt" data-event-id="${escapeAttr(eventId)}" data-status="In Progress" onclick="window.criticalSelectStatusFromButton(this)">
                                                <span class="ce2-status-pill ce2-status-progress">In Progress</span>
                                            </button>
                                            <button class="ce2-status-opt" data-event-id="${escapeAttr(eventId)}" data-status="Closed" onclick="window.criticalSelectStatusFromButton(this)">
                                                <span class="ce2-status-pill ce2-status-closed">Closed</span>
                                            </button>
                                        </div>
                                    </div>
                                    <div class="ce2-actions">
                                    ${isAssigned
                                        ? `
                                            <div class="ce2-reassign-wrap">
                                                <button class="ce2-pick-btn" onclick="window.criticalToggleReassign('${safeDomKey}')">Reassign</button>
                                                <div class="ce2-reassign-pop" id="ce2-reassign-${safeDomKey}" hidden>
                                                    ${reassignList.length
                                                        ? reassignList.map(name => `
                                                            <button
                                                                class="ce2-pick-btn"
                                                                data-username="${escapeAttr(name)}"
                                                                data-event-id="${hasNumericEventId ? String(numericEventId) : ''}"
                                                                data-assign-ref="${escapeAttr(assignRef)}"
                                                                onclick="window.criticalAssignFromButton(this)"
                                                            >${escapeHtml(name)}</button>
                                                        `).join('')
                                                        : `<div class="ce2-reassign-empty">No users loaded</div>`
                                                    }
                                                </div>
                                            </div>
                                          `
                                                                                : `<button class="ce2-pick-btn" data-assign-ref="${escapeAttr(assignRef)}" onclick="window.criticalPickFromButton(this)">Pick</button>`
                                    }
                                </div>
                                </div>
                            </div>
                        </div>
                    </div>
                `;
            }).join('') : `
                <div class="empty-state">
                    <div class="empty-state-title">No Critical Events</div>
                    <div class="empty-state-text">There are no critical events in the selected window.</div>
                </div>
            `}
        </div>
    `;
}

