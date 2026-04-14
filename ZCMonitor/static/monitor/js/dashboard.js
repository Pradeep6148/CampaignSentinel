import { formatDate, getUserById } from './ui-components.js';

/** Mirrors Django `NEED_MOCK_DATA_DASHBOARD` (injected as `window.ZC_DASHBOARD_USE_MOCK`). */
function useDashboardMocks() {
    return typeof window !== 'undefined' && window.ZC_DASHBOARD_USE_MOCK === true;
}

const MOCK_KPI = {
    campaignUsers: 13000,
    maUsers: 8200,
    campaignsSent: 452,
};

/** Same shape as `buildDailyStacks` rows (label + counts). */
const MOCK_CHART_ROWS = [
    { key: 'm1', label: '2 Apr', critical: 3, high: 5, medium: 2 },
    { key: 'm2', label: '3 Apr', critical: 1, high: 4, medium: 6 },
    { key: 'm3', label: '4 Apr', critical: 4, high: 3, medium: 3 },
    { key: 'm4', label: '5 Apr', critical: 2, high: 6, medium: 4 },
    { key: 'm5', label: '6 Apr', critical: 5, high: 2, medium: 5 },
    { key: 'm6', label: '7 Apr', critical: 1, high: 7, medium: 3 },
    { key: 'm7', label: '8 Apr', critical: 3, high: 4, medium: 2 },
    { key: 'm8', label: '9 Apr', critical: 6, high: 3, medium: 4 },
    { key: 'm9', label: '10 Apr', critical: 2, high: 5, medium: 6 },
    { key: 'm10', label: '11 Apr', critical: 4, high: 4, medium: 3 },
];

const MOCK_SYSTEM_HEALTH = {
    totalEvents: 156,
    criticalEvents: 3,
    openEvents: 28,
    resolvedToday: 12,
    mttr: '4h 12m',
};

const MOCK_TOP_USERS = [
    {
        user: { username: 'Pradeep Sharma', id: 'mock_u1' },
        count: 14,
        events: [
            'MYSQL_QUERIES_IN_QUEUE',
            'DB_CONNECTION_FAILED',
            'MYSQL_SLAVE_LAG_ALERT',
            'APPSERVER_HTTP_5XX_SPIKE',
            'INTER_DC_REPLICATION',
        ],
    },
    {
        user: { username: 'Chelin Marcos', id: 'mock_u2' },
        count: 11,
        events: [
            'APPSERVER_PROCESS_DOWN',
            'CAMPAIGN_THROTTLE_HIT',
            'MA_WEBHOOK_TIMEOUT',
            'QUEUE_DEPTH_HIGH',
            'SSL_CERT_EXPIRY_WARN',
        ],
    },
    {
        user: { username: 'Aditya Verma', id: 'mock_u3' },
        count: 9,
        events: ['MYSQL_SLOW_QUERIES', 'TE_JOB_EXECUTION_DELAY'],
    },
    {
        user: { username: 'Nora Blanchard', id: 'mock_u4' },
        count: 7,
        events: ['TMP_DISK_PARTITION_FULL'],
    },
    {
        user: { username: 'Ravi Kumar', id: 'mock_u5' },
        count: 6,
        events: ['MYSQL_HIGH_USER_CONNECTION', 'INTER_DC_REPLICATION'],
    },
    {
        user: { username: 'Sara Chen', id: 'mock_u6' },
        count: 5,
        events: ['TASKENGINE_LONG_RUNNING'],
    },
];

function mockEtaToday(h, m) {
    const d = new Date();
    d.setHours(h, m, 0, 0);
    return d.toISOString();
}

const MOCK_FOLLOWUPS_TODAY = [
    { id: 'FU-50', title: 'Validate campaign burst queue', team: 'Zorro', eta: mockEtaToday(9, 0), priority: 'high', status: 'Open' },
    { id: 'FU-40', title: 'DB replica lag check — EU', team: 'Zorro', eta: mockEtaToday(11, 30), priority: 'medium', status: 'Open' },
    { id: 'FU-35', title: 'Watchdog: sync job backlog', team: 'Raptor', eta: mockEtaToday(14, 0), priority: 'low', status: 'Open' },
    { id: 'FU-34', title: 'Rotate API signing keys — campaigns', team: 'Zorro', eta: mockEtaToday(8, 15), priority: 'high', status: 'Open' },
    { id: 'FU-33', title: 'Review MA webhook retry budget', team: 'Raptor', eta: mockEtaToday(10, 0), priority: 'medium', status: 'Open' },
    { id: 'FU-32', title: 'Shard rebalance dry-run sign-off', team: 'Zorro', eta: mockEtaToday(12, 45), priority: 'low', status: 'Open' },
    { id: 'FU-31', title: 'Cliq alert noise audit (P1)', team: 'Raptor', eta: mockEtaToday(13, 10), priority: 'high', status: 'Open' },
    { id: 'FU-30', title: 'Campaign throttle config sanity check', team: 'Zorro', eta: mockEtaToday(15, 20), priority: 'medium', status: 'Open' },
    { id: 'FU-29', title: 'Backup window overlap with batch job', team: 'Infra', eta: mockEtaToday(16, 0), priority: 'high', status: 'Open' },
    { id: 'FU-28', title: 'Document rollback for release 2.14', team: 'Raptor', eta: mockEtaToday(16, 45), priority: 'low', status: 'Open' },
    { id: 'FU-27', title: 'Purge cold storage tombstones — US', team: 'Infra', eta: mockEtaToday(17, 30), priority: 'medium', status: 'Open' },
    { id: 'FU-26', title: 'Latency SLO spot-check — IN edge', team: 'Zorro', eta: mockEtaToday(18, 0), priority: 'high', status: 'Open' },
];

const MOCK_CRITICAL_EVENTS_BASE = [
    {
        id: 'EVT-2024-0041',
        serverType: 'DB Server',
        eventType: 'Connection Timeout',
        dc: 'AU',
        title: 'Max connection pool reached (250/250). New connections rejected.',
        rank: 'Critical',
        status: 'Investigating',
        timestamp: new Date(Date.now() - 2 * 60 * 1000).toISOString(),
    },
    {
        id: 'EVT-2024-0038',
        serverType: 'App Server',
        eventType: 'Memory Threshold',
        dc: 'IN',
        title: 'Heap usage at 94%. GC pressure elevated above threshold.',
        rank: 'High',
        status: 'Open',
        timestamp: new Date(Date.now() - 18 * 60 * 1000).toISOString(),
    },
    {
        id: 'EVT-2024-0035',
        serverType: 'DB Server',
        eventType: 'Slow Query',
        dc: 'US',
        title: 'Query on users.subscriptions exceeds 8s SLA. Index missing.',
        rank: 'Medium',
        status: 'Open',
        timestamp: new Date(Date.now() - 34 * 60 * 1000).toISOString(),
    },
];

const MOCK_CRITICAL_EVENTS_EXTRA_TYPES = [
    'Replica Lag',
    'SSL Handshake Fail',
    'Queue Depth',
    'CPU Saturation',
    'Stale Lock',
    'Inter-DC Latency',
    'Circuit Open',
    'Rate Limit Breach',
    'OOM Risk',
    'Checkpoint Slow',
];

const MOCK_CRITICAL_EVENTS = [
    ...MOCK_CRITICAL_EVENTS_BASE,
    ...Array.from({ length: 10 }, (_, i) => {
        const mins = 48 + i * 9;
        const dcs = ['AU', 'IN', 'US'];
        const ranks = ['Critical', 'High', 'Medium'];
        return {
            id: `EVT-DEMO-${310 + i}`,
            serverType: i % 2 === 0 ? 'DB Server' : 'App Server',
            eventType: MOCK_CRITICAL_EVENTS_EXTRA_TYPES[i % MOCK_CRITICAL_EVENTS_EXTRA_TYPES.length],
            dc: dcs[i % 3],
            title: `Synthetic drill event ${i + 1} for scroll testing in Recent Critical Events.`,
            rank: ranks[i % 3],
            status: i % 2 === 0 ? 'Open' : 'Investigating',
            timestamp: new Date(Date.now() - mins * 60 * 1000).toISOString(),
        };
    }),
];

const MOCK_SERVICE = {
    campaigns: {
        latency: '142ms',
        latencyTrend: 'up',
        latPct: 71,
        req: 1240,
        reqTrend: 'flat',
        reqPct: 83,
    },
    ma: {
        latency: '89ms',
        latencyTrend: 'down',
        latPct: 44,
        req: 870,
        reqTrend: 'up',
        reqPct: 58,
    },
};

function kpiImageUrls() {
    const z = (typeof window !== 'undefined' && window.ZCM_STATIC) || {};
    return {
        campaignUsers: z.imgCampaignUsers || '/static/monitor/img/ZCampaign-removebg-preview.png',
        maUsers: z.imgMaUsers || '/static/monitor/img/MA-removebg-preview.png',
    };
}

function escapeHtml(s) {
    if (s == null) return '';
    const div = document.createElement('div');
    div.textContent = String(s);
    return div.innerHTML;
}

function formatCompact(n) {
    const x = Number(n);
    if (!Number.isFinite(x) || x < 0) return '0';
    if (x >= 1_000_000) return `${(x / 1_000_000).toFixed(1).replace(/\.0$/, '')}M`;
    if (x >= 1000) return `${(x / 1000).toFixed(1).replace(/\.0$/, '')}K`;
    return String(Math.round(x));
}

function initialsFromName(name) {
    const parts = String(name || '')
        .trim()
        .split(/\s+/);
    if (parts.length >= 2) return (parts[0][0] + parts[1][0]).toUpperCase();
    const s = parts[0] || '?';
    return s.slice(0, 2).toUpperCase();
}

function filterEventsByPeriod(events, period) {
    const now = new Date();
    const cutoff = new Date();
    const p = period === 'day' ? 'today' : period;
    switch (p) {
        case 'today':
            cutoff.setHours(0, 0, 0, 0);
            break;
        case 'week':
            cutoff.setTime(now.getTime());
            cutoff.setDate(now.getDate() - 7);
            break;
        case 'month':
            cutoff.setTime(now.getTime());
            cutoff.setDate(now.getDate() - 30);
            break;
        default:
            cutoff.setHours(0, 0, 0, 0);
    }
    return events.filter((event) => new Date(event.timestamp) >= cutoff);
}

function calculateStats(events) {
    return {
        appServerTotal: events.filter((e) => e.serverType === 'AppServer').length,
        appServerResolved: events.filter((e) => e.serverType === 'AppServer' && e.status === 'Closed').length,
        dbServerTotal: events.filter((e) => e.serverType === 'DB Server').length,
        dbServerResolved: events.filter((e) => e.serverType === 'DB Server' && e.status === 'Closed').length,
    };
}

function bucketRank(rank) {
    const r = String(rank || '').toLowerCase();
    if (r === 'critical') return 'critical';
    if (r === 'high') return 'high';
    if (r === 'medium') return 'medium';
    return 'medium';
}

function buildDailyStacks(events, numDays = 10) {
    const rows = [];
    const now = new Date();
    for (let i = numDays - 1; i >= 0; i--) {
        const d = new Date(now);
        d.setDate(d.getDate() - i);
        d.setHours(0, 0, 0, 0);
        const key = d.toISOString().slice(0, 10);
        const label = `${d.getDate()} ${['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'][d.getMonth()]}`;
        rows.push({ key, label, critical: 0, high: 0, medium: 0 });
    }
    const keyToRow = Object.fromEntries(rows.map((r) => [r.key, r]));
    events.forEach((e) => {
        const dt = new Date(e.timestamp);
        if (Number.isNaN(dt.getTime())) return;
        const k = dt.toISOString().slice(0, 10);
        const row = keyToRow[k];
        if (!row) return;
        const b = bucketRank(e.rank);
        if (b === 'critical') row.critical += 1;
        else if (b === 'high') row.high += 1;
        else row.medium += 1;
    });
    return rows;
}

function renderStackedBars(rows) {
    const maxT = Math.max(1, ...rows.map((r) => r.critical + r.high + r.medium));
    return rows
        .map((r) => {
            const total = r.critical + r.high + r.medium;
            const h = total === 0 ? 4 : Math.round((total / maxT) * 100);
            const hc = total ? Math.round((r.critical / total) * h) : 0;
            const hh = total ? Math.round((r.high / total) * h) : 0;
            const hm = Math.max(0, h - hc - hh);
            const label = escapeHtml(r.label);
            return `
            <div class="del-bar-col-wrap" role="group" aria-label="${label}: ${total} events total">
                <div class="del-bar-chart-slot">
                    <div class="del-bar-highlight" aria-hidden="true"></div>
                    <div class="del-bar-tip" role="tooltip">
                        <div class="del-bar-tip-title">${label}</div>
                        <div class="del-bar-tip-row"><span class="del-bar-tip-dot del-bar-tip-dot--crit"></span><span>critical: <strong>${r.critical}</strong></span></div>
                        <div class="del-bar-tip-row"><span class="del-bar-tip-dot del-bar-tip-dot--high"></span><span>high: <strong>${r.high}</strong></span></div>
                        <div class="del-bar-tip-row"><span class="del-bar-tip-dot del-bar-tip-dot--med"></span><span>medium: <strong>${r.medium}</strong></span></div>
                    </div>
                    <div class="del-bar-stack" style="height:${h}%">
                        ${hc ? `<div class="del-bar-seg del-bar-crit" style="flex:${hc}"></div>` : ''}
                        ${hh ? `<div class="del-bar-seg del-bar-high" style="flex:${hh}"></div>` : ''}
                        ${hm ? `<div class="del-bar-seg del-bar-med" style="flex:${hm}"></div>` : ''}
                    </div>
                </div>
                <span class="del-bar-x">${label}</span>
            </div>`;
        })
        .join('');
}

const BUBBLE_POS = [
    { top: '12%', left: '18%' },
    { top: '8%', left: '65%' },
    { top: '45%', left: '40%' },
    { top: '55%', left: '10%' },
    { top: '38%', left: '75%' },
    { top: '72%', left: '50%' },
];
const BUBBLE_COLORS = ['#fb923c', '#a78bfa', '#38bdf8', '#34d399', '#f472b6', '#fbbf24'];
/** Max event pills shown on hover (orbit); extra assignments are omitted from the ring. */
const MAX_ORBIT_EVENTS = 5;

function orbitRadiusForCount(n) {
    if (n <= 0) return 52;
    if (n === 1) return 54;
    if (n === 2) return 58;
    if (n === 3) return 64;
    if (n === 4) return 72;
    return 80;
}

/** Pixel size of the orbit square (width/height); must clear pill labels around the ring. */
function orbitBoxSize(radius) {
    return Math.ceil(2 * (radius + 58));
}

function normalizeAssigneeId(ev) {
    return String(ev?.assignedUserId ?? ev?.assigned_to ?? ev?.assignedTo ?? '').trim();
}

/** Event type / title labels for open+in-progress work assigned to this user. */
function eventLabelsForUser(user, evts) {
    if (!user) return [];
    const uid = String(user.id ?? '').trim();
    const uname = String(user.username ?? '')
        .trim()
        .toLowerCase();
    const list = Array.isArray(evts) ? evts : [];
    return list
        .filter((e) => {
            const st = String(e.status || '')
                .toLowerCase()
                .replace(/\s+/g, '');
            if (st === 'closed') return false;
            const aid = normalizeAssigneeId(e).toLowerCase();
            if (uid && String(e.assignedUserId) === uid) return true;
            if (uname && aid === uname) return true;
            return false;
        })
        .map((e) => String(e.eventType || e.title || 'Event').replace(/_/g, ' ').trim())
        .filter(Boolean)
        .slice(0, MAX_ORBIT_EVENTS);
}

function orbitSpokesSvg(n, radius) {
    if (n < 1) return '';
    const lines = [];
    for (let ei = 0; ei < n; ei++) {
        const angle = (360 / n) * ei - 90;
        const rad = (angle * Math.PI) / 180;
        const x = Math.cos(rad) * radius;
        const y = Math.sin(rad) * radius;
        lines.push(`<line x1="0" y1="0" x2="${x.toFixed(2)}" y2="${y.toFixed(2)}" />`);
    }
    const ext = radius + 52;
    return `<svg class="del-orbit-spokes" viewBox="${-ext} ${-ext} ${ext * 2} ${ext * 2}" preserveAspectRatio="xMidYMid meet" aria-hidden="true">${lines.join('')}</svg>`;
}

function orbitPillsHtml(labels, radius) {
    const list = (labels || []).filter(Boolean).slice(0, MAX_ORBIT_EVENTS);
    if (!list.length) return '';
    const n = list.length;
    return list
        .map((raw, ei) => {
            const angle = (360 / n) * ei - 90;
            const rad = (angle * Math.PI) / 180;
            const x = Math.round(Math.cos(rad) * radius);
            const y = Math.round(Math.sin(rad) * radius);
            const text = String(raw).replace(/_/g, ' ').slice(0, 18);
            return `<span class="del-orbit-pill" style="--ox:${x}px;--oy:${y}px">${escapeHtml(text)}</span>`;
        })
        .join('');
}

function renderTopUsersBubbles(topUsers, assignmentEvents, useMocks) {
    const slice = topUsers.slice(0, 6);
    if (!slice.length) {
        return '<div class="del-bubbles-empty">No active users in this period</div>';
    }
    return slice
        .map((row, i) => {
            const { user, count } = row;
            const name = user?.username || 'User';
            const ini = initialsFromName(name);
            const bg = BUBBLE_COLORS[i % BUBBLE_COLORS.length];
            const pos = BUBBLE_POS[i % BUBBLE_POS.length];
            const rawLabels =
                useMocks && Array.isArray(row.events) ? row.events : eventLabelsForUser(user, assignmentEvents);
            const labels = rawLabels.filter(Boolean).slice(0, MAX_ORBIT_EVENTS);
            const hasOrbit = labels.length > 0;
            const firstName = escapeHtml(String(name).trim().split(/\s+/)[0] || name);
            const orbitR = hasOrbit ? orbitRadiusForCount(labels.length) : 52;
            const orbitPx = hasOrbit ? orbitBoxSize(orbitR) : 0;
            const spokes = hasOrbit ? orbitSpokesSvg(labels.length, orbitR) : '';
            const pills = hasOrbit ? orbitPillsHtml(labels, orbitR) : '';
            const clusterCls = hasOrbit ? 'del-bubble-cluster del-bubble-cluster--orbit' : 'del-bubble-cluster';
            const orbitStyle = hasOrbit ? `;--orbit-size:${orbitPx}px` : '';
            const rawCount = rawLabels.filter(Boolean).length;
            const more = rawCount > MAX_ORBIT_EVENTS;
            const aria = more
                ? `${name} — ${count} open assignments. Showing ${MAX_ORBIT_EVENTS} of ${rawCount} event types on hover.`
                : `${name} — ${count} open assignments`;
            return `
            <div class="${clusterCls}" style="top:${pos.top};left:${pos.left}${orbitStyle}">
                <div class="del-bubble-hit" aria-label="${escapeHtml(aria)}">
                    ${
                        hasOrbit
                            ? `<div class="del-bubble-orbit" aria-hidden="true">
                        ${spokes}
                        <div class="del-bubble-orbit-pills">${pills}</div>
                    </div>`
                            : ''
                    }
                    <div class="del-bubble-avatar" style="background:${bg}">${escapeHtml(ini)}</div>
                    <div class="del-bubble-name">${firstName}</div>
                </div>
            </div>`;
        })
        .join('');
}

function severityClass(rank) {
    const r = String(rank || '').toLowerCase();
    if (r === 'critical') return 'del-sev-crit';
    if (r === 'high') return 'del-sev-high';
    return 'del-sev-med';
}

function relativeTime(ts) {
    const t = new Date(ts).getTime();
    if (Number.isNaN(t)) return '';
    const diff = Date.now() - t;
    const m = Math.floor(diff / 60000);
    if (m < 1) return 'Just now';
    if (m < 60) return `${m} min ago`;
    const h = Math.floor(m / 60);
    if (h < 24) return `${h}h ago`;
    return formatDate(ts);
}

function getFollowupsDueToday(followups) {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const tomorrow = new Date(today);
    tomorrow.setDate(tomorrow.getDate() + 1);
    return followups.filter((followup) => {
        const eta = new Date(followup.eta);
        return eta >= today && eta < tomorrow && followup.status !== 'Completed';
    });
}

function getCriticalEvents(events) {
    const oneHourAgo = new Date(Date.now() - 60 * 60 * 1000);
    return events
        .filter((event) => {
            if (new Date(event.timestamp) < oneHourAgo) return false;
            const st = String(event.status || '').toLowerCase().replace(/\s+/g, '');
            if (st === 'closed') return false;
            const r = String(event.rank || '').toLowerCase();
            return r === 'critical' || r === 'high' || r === 'medium';
        })
        .slice(0, 8);
}

function periodSubLabel(period) {
    const p = period === 'day' ? 'today' : period;
    if (p === 'week') return 'Last 7 days';
    if (p === 'month') return 'Last 30 days';
    return 'Today';
}

function trendClass(t) {
    if (t === 'up') return 'del-trend--up';
    if (t === 'down') return 'del-trend--down';
    return 'del-trend--flat';
}

function trendArrow(t) {
    if (t === 'up') return '↑';
    if (t === 'down') return '↓';
    return '→';
}

/** Lucide `gauge` / `activity` at 14px — matches dashboard-delight ServiceMetricsPanel row icons. */
const DEL_MINI_GAUGE =
    '<svg class="del-mini-ico del-mini-ico-svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m12 14 4-4"/><path d="M3.34 19a10 10 0 1 1 17.32 0"/></svg>';
const DEL_MINI_ACTIVITY =
    '<svg class="del-mini-ico del-mini-ico-svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M22 12h-2.48a2 2 0 0 0-1.93 1.46l-2.35 8.36a.25.25 0 0 1-.48 0L9.24 2.18a.25.25 0 0 0-.48 0l-2.35 8.36A2 2 0 0 1 4.49 12H2"/></svg>';

function renderServiceMetricsBlock(serviceMetrics) {
    const src = serviceMetrics || MOCK_SERVICE;
    const c = src.campaigns || MOCK_SERVICE.campaigns;
    const m = src.ma || MOCK_SERVICE.ma;
    return `
                    <div class="del-metrics-split">
                        <div class="del-metric-block">
                            <div class="del-metric-head">Campaigns</div>
                            <div class="del-metric-row">
                                <span class="del-metric-k">${DEL_MINI_GAUGE} Latency</span>
                                <span class="del-metric-v">${escapeHtml(c.latency)} <span class="del-trend ${trendClass(c.latencyTrend)}">${trendArrow(c.latencyTrend)}</span></span>
                            </div>
                            <div class="del-progress"><div class="del-progress-fill del-progress-fill--warn" style="width:${c.latPct}%"></div></div>
                            <div class="del-metric-row">
                                <span class="del-metric-k">${DEL_MINI_ACTIVITY} Avg Req/min</span>
                                <span class="del-metric-v">${escapeHtml(String(c.req.toLocaleString()))} <span class="del-trend ${trendClass(c.reqTrend)}">${trendArrow(c.reqTrend)}</span></span>
                            </div>
                            <div class="del-progress"><div class="del-progress-fill del-progress-fill--accent" style="width:${c.reqPct}%"></div></div>
                        </div>
                        <div class="del-metric-block del-metric-block--border">
                            <div class="del-metric-head del-metric-head--ma">MA</div>
                            <div class="del-metric-row">
                                <span class="del-metric-k">${DEL_MINI_GAUGE} Latency</span>
                                <span class="del-metric-v">${escapeHtml(m.latency)} <span class="del-trend ${trendClass(m.latencyTrend)}">${trendArrow(m.latencyTrend)}</span></span>
                            </div>
                            <div class="del-progress"><div class="del-progress-fill del-progress-fill--ok" style="width:${m.latPct}%"></div></div>
                            <div class="del-metric-row">
                                <span class="del-metric-k">${DEL_MINI_ACTIVITY} Avg Req/min</span>
                                <span class="del-metric-v">${escapeHtml(String(m.req.toLocaleString()))} <span class="del-trend ${trendClass(m.reqTrend)}">${trendArrow(m.reqTrend)}</span></span>
                            </div>
                            <div class="del-progress"><div class="del-progress-fill del-progress-fill--accent" style="width:${m.reqPct}%"></div></div>
                        </div>
                    </div>`;
}

export function renderDashboard() {
    const events = window.appData.events || [];
    const followups = window.appData.followups || [];

    const filterPeriod = window.appData.dashboardFilter || 'today';
    const filteredEvents = filterEventsByPeriod(events, filterPeriod);
    const statsFromApi = window.appData.dashboardStats;
    const stats = statsFromApi || calculateStats(filteredEvents);
    const useMocks = useDashboardMocks();

    const activeEvents = events.filter((e) => String(e.status).toLowerCase() !== 'closed');
    const userCounts = {};
    activeEvents.forEach((event) => {
        const k = event.assignedUserId;
        if (k == null || k === '') return;
        userCounts[k] = (userCounts[k] || 0) + 1;
    });
    let topUsers = Object.entries(userCounts)
        .map(([userId, count]) => ({ user: getUserById(userId), count, events: [] }))
        .filter((x) => x.user)
        .sort((a, b) => b.count - a.count)
        .slice(0, 6);

    let followupsDueToday = getFollowupsDueToday(followups);
    let criticalEvents = getCriticalEvents(events);
    let chartRows = buildDailyStacks(filteredEvents, 10);

    const openCt = filteredEvents.filter((e) => {
        const s = String(e.status || '').toLowerCase().replace(/\s+/g, '');
        return s === 'open' || s === 'inprogress';
    }).length;

    let sh = {
        totalEvents: filteredEvents.length,
        criticalEvents: filteredEvents.filter((e) => e.rank === 'Critical').length,
        openEvents: openCt,
    };

    let resolvedToday = filteredEvents.filter((e) => String(e.status).toLowerCase() === 'closed').length;
    let appT = statsFromApi?.appServerTotal ?? stats.appServerTotal;
    let dbT = statsFromApi?.dbServerTotal ?? stats.dbServerTotal;
    let totalEv = sh.totalEvents ?? filteredEvents.length;

    if (!useMocks && statsFromApi) {
        if (Array.isArray(statsFromApi.chartRows) && statsFromApi.chartRows.length) {
            chartRows = statsFromApi.chartRows;
        }
        if (statsFromApi.systemHealth) {
            sh = { ...statsFromApi.systemHealth };
            if (typeof statsFromApi.systemHealth.resolvedEvents === 'number') {
                resolvedToday = statsFromApi.systemHealth.resolvedEvents;
            }
        }
        if (Array.isArray(statsFromApi.topActiveUsers) && statsFromApi.topActiveUsers.length) {
            topUsers = statsFromApi.topActiveUsers
                .map((row) => ({
                    user: row.user ? { ...row.user, id: row.user.id } : getUserById(row.username),
                    count: row.count ?? 0,
                    events: Array.isArray(row.events) ? row.events : [],
                }))
                .filter((x) => x.user);
        }
        if (Array.isArray(statsFromApi.recentCriticalEvents) && statsFromApi.recentCriticalEvents.length) {
            criticalEvents = statsFromApi.recentCriticalEvents;
        }
        if (Array.isArray(statsFromApi.followupsDueToday)) {
            followupsDueToday = statsFromApi.followupsDueToday;
        }
        if (statsFromApi.kpi) {
            appT = statsFromApi.kpi.campaignUsers ?? appT;
            dbT = statsFromApi.kpi.maUsers ?? dbT;
            totalEv = statsFromApi.kpi.campaignsSent ?? totalEv;
        }
    }

    const statSub = useMocks ? 'Last 1 Hour' : periodSubLabel(filterPeriod);

    if (useMocks) {
        appT = MOCK_KPI.campaignUsers;
        dbT = MOCK_KPI.maUsers;
        totalEv = MOCK_KPI.campaignsSent;
        chartRows = MOCK_CHART_ROWS;
        sh = {
            totalEvents: MOCK_SYSTEM_HEALTH.totalEvents,
            criticalEvents: MOCK_SYSTEM_HEALTH.criticalEvents,
            openEvents: MOCK_SYSTEM_HEALTH.openEvents,
        };
        resolvedToday = MOCK_SYSTEM_HEALTH.resolvedToday;
        topUsers = MOCK_TOP_USERS;
        criticalEvents = MOCK_CRITICAL_EVENTS;
        followupsDueToday = MOCK_FOLLOWUPS_TODAY;
    }

    const mttrDisplay = useMocks ? MOCK_SYSTEM_HEALTH.mttr : '4h 12m';
    const serviceMetricsPayload = useMocks ? null : statsFromApi?.serviceMetrics;

    const kpiImg = kpiImageUrls();

    return `
        <div class="del-dash">
            <div class="del-dash-stats">
                <div class="del-stat-pill">
                    <img class="del-stat-img" src="${escapeHtml(kpiImg.campaignUsers)}" width="24" height="24" alt="">
                    <div class="del-stat-copy">
                        <span class="del-stat-val">${escapeHtml(formatCompact(appT))}</span>
                        <span class="del-stat-lbl">Active Users in Campaign</span>
                        <span class="del-stat-sub">${escapeHtml(statSub)}</span>
                    </div>
                </div>
                <div class="del-stat-pill">
                    <img class="del-stat-img" src="${escapeHtml(kpiImg.maUsers)}" width="24" height="24" alt="">
                    <div class="del-stat-copy">
                        <span class="del-stat-val">${escapeHtml(formatCompact(dbT))}</span>
                        <span class="del-stat-lbl">Active Users in MA</span>
                        <span class="del-stat-sub">${escapeHtml(statSub)}</span>
                    </div>
                </div>
                <div class="del-stat-pill">
                    <i class="fa-solid fa-envelope-circle-check del-stat-fa" aria-hidden="true"></i>
                    <div class="del-stat-copy">
                        <span class="del-stat-val">${escapeHtml(formatCompact(totalEv))}</span>
                        <span class="del-stat-lbl">Campaigns Sent</span>
                        <span class="del-stat-sub">${escapeHtml(statSub)}</span>
                    </div>
                </div>
            </div>

            <div class="del-dash-grid del-dash-grid--r1">
                <div class="del-card del-card--chart">
                    <div class="del-card-head">
                        <div class="del-card-head-left">
                            <svg class="del-card-ico del-card-ico--accent" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 3v18h18"/><path d="M18 17V9"/><path d="M13 17V5"/><path d="M8 17v-3"/></svg>
                            <h2 class="del-card-title">Events Activity</h2>
                        </div>
                        <div class="del-legend">
                            <span class="del-leg"><i class="del-leg-dot del-leg-crit"></i>Critical</span>
                            <span class="del-leg"><i class="del-leg-dot del-leg-high"></i>High</span>
                            <span class="del-leg"><i class="del-leg-dot del-leg-med"></i>Medium</span>
                        </div>
                    </div>
                    <div class="del-chart-area">
                        <div class="del-chart-gridlines" aria-hidden="true"></div>
                        <div class="del-bar-chart">${renderStackedBars(chartRows)}</div>
                    </div>
                </div>

                <div class="del-card del-card--metrics">
                    <div class="del-card-head">
                        <div class="del-card-head-left">

                        <svg class="del-card-ico" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M22 12h-2.48a2 2 0 0 0-1.93 1.46l-2.35 8.36a.25.25 0 0 1-.48 0L9.24 2.18a.25.25 0 0 0-.48 0l-2.35 8.36A2 2 0 0 1 4.49 12H2"/></svg>
                        <h2 class="del-card-title">Service Metrics</h2>
                        </div>
                    </div>
                    ${renderServiceMetricsBlock(serviceMetricsPayload)}
                </div>

                <div class="del-card del-card--health">
                    <div class="del-card-head del-card-head--tight">
                        <div class="del-card-head-left">
                            <svg class="del-card-ico del-card-ico--accent" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="22 7 13.5 15.5 8.5 10.5 2 17"/><polyline points="16 7 22 7 22 13"/></svg>
                            <h2 class="del-card-title del-card-title--upper">System Health</h2>
                        </div>
                        <span class="del-op-pill"><span class="del-op-dot"></span>Operational</span>
                    </div>
                    <div class="del-health-rows">
                        ${delHealthRow('Total Events', sh.totalEvents, 'default')}
                        ${delHealthRow('Critical Events', sh.criticalEvents, 'danger')}
                        ${delHealthRow('Open Events', sh.openEvents, 'warning')}
                        ${delHealthRow('Resolved', resolvedToday, 'success')}
                    </div>
                </div>
            </div>

            <div class="del-dash-grid del-dash-grid--r2">
                <div class="del-card del-card--bubbles">
                    <div class="del-card-head">
                        <div>
                            <h2 class="del-card-title">Top Active Users</h2>
                            <p class="del-card-sub">Hover to see assigned events</p>
                        </div>
                    </div>
                    <div class="del-bubbles-wrap">${renderTopUsersBubbles(topUsers, filteredEvents, useMocks)}</div>
                </div>

                <div class="del-card del-card--table">
                    <div class="del-card-head del-table-head">
                        <div class="del-card-head-left">
                            <svg class="del-card-ico del-card-ico--danger" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3"/><path d="M12 9v4"/><path d="M12 17h.01"/></svg>
                            <h2 class="del-card-title">Recent Critical Events</h2>
                            <span class="del-hour-badge">Last 1 Hour</span>
                        </div>
                        <div class="del-table-tools">
                            <span class="del-tool"><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polygon points="22 3 2 3 10 12.46 10 19 14 21 14 12.46 22 3"/></svg> Filter</span>
                            <span class="del-tool"><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m21 16-4 4-4-4"/><path d="M17 20V4"/><path d="m3 8 4-4 4 4"/><path d="M7 4v16"/></svg> Sort</span>
                        </div>
                    </div>
                    <div class="del-table-scroll">
                        <table class="del-table">
                            <thead>
                                <tr>
                                    <th>Event ID</th>
                                    <th>Server</th>
                                    <th class="del-col-type">Type</th>
                                    <th>DC</th>
                                    <th>Severity</th>
                                    <th>Status</th>
                                    <th class="del-th-right">Time</th>
                                </tr>
                            </thead>
                            <tbody>
                                ${criticalEvents.length
                                    ? criticalEvents
                                          .map((e) => {
                                              const id = e.id ?? e.event_id ?? '';
                                              const sev = severityClass(e.rank);
                                              const st = String(e.status || 'open').toLowerCase();
                                              const stCls =
                                                  st === 'closed'
                                                      ? 'del-pill-resolved'
                                                      : st === 'in progress' || st === 'inprogress'
                                                        ? 'del-pill-inv'
                                                        : 'del-pill-open';
                                              const dcRaw = e.dc != null ? String(e.dc).trim() : '';
                                              const titleLine = (e.title || e.eventType || '').slice(0, 80);
                                              const dcBody = dcRaw
                                                  ? `<span class="del-dc-code">${escapeHtml(dcRaw)}</span>`
                                                  : `<span class="del-muted">${escapeHtml(titleLine)}</span>`;
                                              const dcCellHtml = `<div class="del-td-dc-inner">${dcBody}</div>`;
                                              return `<tr>
                                                <td><span class="del-mono">${escapeHtml(String(id))}</span></td>
                                                <td>${escapeHtml(e.serverType || '')}</td>
                                                <td class="del-col-type">${escapeHtml(e.eventType || '')}</td>
                                                <td class="del-td-dc">${dcCellHtml}</td>
                                                <td><span class="del-sev-pill ${sev}">${escapeHtml(String(e.rank || ''))}</span></td>
                                                <td><span class="del-status-pill ${stCls}">${escapeHtml(e.status || '')}</span></td>
                                                <td class="del-th-right del-muted">${escapeHtml(relativeTime(e.timestamp))}</td>
                                            </tr>`;
                                          })
                                          .join('')
                                    : `<tr><td colspan="7" class="del-table-empty">No critical events in the last hour</td></tr>`}
                            </tbody>
                        </table>
                    </div>
                </div>

                <div class="del-card del-card--follow">
                    <div class="del-card-head del-card-head--tight">
                        <div class="del-card-head-left">
                            <svg class="del-card-ico del-card-ico--accent" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 7.5V6a2 2 0 0 0-2-2H5a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h3.5"/><path d="M16 2v4"/><path d="M8 2v4"/><path d="M3 10h5"/><path d="M17.5 17.5 16 16.3V14"/><circle cx="16" cy="16" r="6"/></svg>
                            <h2 class="del-card-title del-card-title--upper">Followups Due Today</h2>
                        </div>
                        <button type="button" class="del-viewall" data-tab-jump="followups">View all <span aria-hidden="true">›</span></button>
                    </div>
                    <div class="del-follow-list">
                        ${followupsDueToday.length
                            ? followupsDueToday
                                  .map((f) => {
                                      const pr = String(f.priority || 'medium').toLowerCase();
                                      const dot =
                                          pr === 'high' ? 'del-f-p-high' : pr === 'low' ? 'del-f-p-low' : 'del-f-p-med';
                                      const pill =
                                          pr === 'high' ? 'del-f-pill-high' : pr === 'low' ? 'del-f-pill-low' : 'del-f-pill-med';
                                      const t = f.eta
                                          ? new Date(f.eta).toLocaleTimeString('en-US', {
                                                hour: 'numeric',
                                                minute: '2-digit',
                                            })
                                          : '';
                                      return `<div class="del-follow-row">
                                        <span class="del-f-dot ${dot}"></span>
                                        <div class="del-follow-main">
                                            <div class="del-follow-line1"><span class="del-f-id">${escapeHtml(String(f.id || ''))}</span> <span class="del-f-title">${escapeHtml(f.title || '')}</span></div>
                                            <div class="del-follow-line2"><span class="del-f-team">${escapeHtml(f.team || '')}</span><span class="del-dot-sep">·</span><span class="del-muted">${escapeHtml(t)}</span></div>
                                        </div>
                                        <span class="del-f-pill ${pill}">${escapeHtml(pr)}</span>
                                    </div>`;
                                  })
                                  .join('')
                            : '<div class="del-follow-empty">No followups due today</div>'}
                    </div>
                </div>
            </div>
        </div>
    `;
}

function delHealthRow(label, value, variant) {
    const vCls =
        variant === 'danger'
            ? 'del-hv del-hv--danger'
            : variant === 'warning'
              ? 'del-hv del-hv--warn'
              : variant === 'success'
                ? 'del-hv del-hv--ok'
                : 'del-hv';
    return `<div class="del-health-row">
        <span class="del-hk">${escapeHtml(label)}</span>
        <span class="${vCls}">${escapeHtml(String(value))}</span>
    </div>`;
}
