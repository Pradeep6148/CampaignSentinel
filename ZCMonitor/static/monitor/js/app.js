import { renderDashboard } from './dashboard.js';
import { renderEvents } from './events.js';
import { renderCriticalEvents } from './critical-events.js';
import { renderFollowups, showAddFollowupModal, showEditFollowupModal, updateFollowupStatus } from './followups.js';
import { renderIncidentOps, loadIncidentOpsData, setupIncidentOpsChrome } from './incident-ops.js';
import { renderUsers, showAddUserModal } from './users.js';
import { openDrawer, closeDrawer as closeDrawerUi, closeModal, createCommentItem } from './ui-components.js';

const MOCK_USERS = [
    { id: 'user_1', username: 'Sarah Chen', email: 'sarah@example.com', role: 'Admin', avatar: 'https://images.pexels.com/photos/774909/pexels-photo-774909.jpeg?auto=compress&cs=tinysrgb&w=100&h=100&fit=crop' },
    { id: 'user_2', username: 'Michael Park', email: 'michael@example.com', role: 'Moderator', avatar: 'https://images.pexels.com/photos/220453/pexels-photo-220453.jpeg?auto=compress&cs=tinysrgb&w=100&h=100&fit=crop' },
    { id: 'user_3', username: 'Jessica Wu', email: 'jessica@example.com', role: 'SRE', avatar: 'https://images.pexels.com/photos/415829/pexels-photo-415829.jpeg?auto=compress&cs=tinysrgb&w=100&h=100&fit=crop' },
    { id: 'user_4', username: 'David Lee', email: 'david@example.com', role: 'SRE', avatar: 'https://images.pexels.com/photos/1222271/pexels-photo-1222271.jpeg?auto=compress&cs=tinysrgb&w=100&h=100&fit=crop' },
    { id: 'user_5', username: 'Emma Johnson', email: 'emma@example.com', role: 'Moderator', avatar: 'https://images.pexels.com/photos/1239291/pexels-photo-1239291.jpeg?auto=compress&cs=tinysrgb&w=100&h=100&fit=crop' }
];

let MOCK_EVENTS = [
    {
        id: 'event_1',
        dc: 'US-WEST-1',
        serverType: 'AppServer',
        ipAddress: '192.168.1.101',
        eventType: 'MySQl Queries_In_Queue',
        rank: 'High',
        assignedUserId: 'user_1',
        timestamp: new Date(Date.now() - 30 * 60 * 1000).toISOString(),
        status: 'Open',
        MI:'https://www.google.com',
        comments: []
    },
    {
        id: 'event_2',
        dc: 'EU-CENTRAL-1',
        serverType: 'DB Server',
        ipAddress: '10.0.2.45',
        eventType: 'Database Connection Pool Exhausted',
        rank: 'High',
        assignedUserId: 'user_2',
        timestamp: new Date(Date.now() - 45 * 60 * 1000).toISOString(),
        status: 'In Progress',
        comments: [
            { id: 'c1', userId: 'user_2', text: 'Investigating the issue. Checking active connections.', timestamp: new Date(Date.now() - 30 * 60 * 1000).toISOString() }
        ]
    },
    {
        id: 'event_3',
        dc: 'ASIA-EAST-1',
        serverType: 'AppServer',
        ipAddress: '172.16.0.88',
        eventType: 'Memory Leak Detected',
        rank: 'Medium',
        assignedUserId: 'user_3',
        timestamp: new Date(Date.now() - 2 * 60 * 60 * 1000).toISOString(),
        status: 'Open',
        comments: []
    },
    {
        id: 'event_4',
        dc: 'US-EAST-1',
        serverType: 'AppServer',
        ipAddress: '192.168.5.22',
        eventType: 'Disk Space Warning',
        rank: 'Low',
        assignedUserId: 'user_4',
        timestamp: new Date(Date.now() - 5 * 60 * 60 * 1000).toISOString(),
        status: 'Open',
        comments: []
    },
    {
        id: 'event_5',
        dc: 'EU-WEST-2',
        serverType: 'DB Server',
        ipAddress: '10.1.3.67',
        eventType: 'Slow Query Performance',
        rank: 'Medium',
        assignedUserId: 'user_1',
        timestamp: new Date(Date.now() - 3 * 60 * 60 * 1000).toISOString(),
        status: 'Closed',
        comments: []
    },
    {
        id: 'event_6',
        dc: 'US-WEST-2',
        serverType: 'AppServer',
        ipAddress: '192.168.8.45',
        eventType: 'SSL Certificate Expiring Soon',
        rank: 'High',
        assignedUserId: 'user_5',
        timestamp: new Date(Date.now() - 20 * 60 * 1000).toISOString(),
        status: 'In Progress',
        comments: []
    },
    {
        id: 'event_7',
        dc: 'ASIA-SOUTH-1',
        serverType: 'DB Server',
        ipAddress: '10.2.4.91',
        eventType: 'Replication Lag Detected',
        rank: 'Medium',
        assignedUserId: 'user_2',
        timestamp: new Date(Date.now() - 6 * 60 * 60 * 1000).toISOString(),
        status: 'Open',
        comments: []
    },
    {
        id: 'event_8',
        dc: 'EU-NORTH-1',
        serverType: 'AppServer',
        ipAddress: '172.20.1.33',
        eventType: 'Network Latency Spike',
        rank: 'Low',
        assignedUserId: 'user_3',
        timestamp: new Date(Date.now() - 1 * 24 * 60 * 60 * 1000).toISOString(),
        status: 'Closed',
        comments: []
    }
];



// This will store the events from Django
let eventsList = [];

// Use dummy data for dashboard/events for now (API data can overwrite when backend shape matches).
const USE_DUMMY_EVENTS_FOR_NOW = false;

const EVENTS_PAGE_SIZE = 20;
const EVENTS_REFRESH_INTERVAL_MS = 2 * 60 * 1000;
let eventsRefreshTimerId = null;

const API_BASE = '/monitor';
const UI_STATE_STORAGE_KEY = 'zcmonitor-ui-state-v1';
const VALID_TABS = new Set(['dashboard', 'events', 'critical', 'followups', 'incident_ops', 'users']);

function getUiStateStorage() {
    try {
        return window.sessionStorage;
    } catch (e) {
        return null;
    }
}

function readUiState() {
    const storage = getUiStateStorage();
    if (!storage) return null;
    try {
        const raw = storage.getItem(UI_STATE_STORAGE_KEY);
        return raw ? JSON.parse(raw) : null;
    } catch (e) {
        return null;
    }
}

function writeUiState(uiState) {
    const storage = getUiStateStorage();
    if (!storage) return;
    try {
        storage.setItem(UI_STATE_STORAGE_KEY, JSON.stringify(uiState));
    } catch (e) {
        // Ignore storage failures so the UI still works normally.
    }
}

function clearUiState() {
    const storage = getUiStateStorage();
    if (!storage) return;
    try {
        storage.removeItem(UI_STATE_STORAGE_KEY);
    } catch (e) {
        // Ignore storage failures so the UI still works normally.
    }
}

function isCommentDrawerOpen() {
    const drawer = document.getElementById('commentDrawer');
    return !!drawer && drawer.classList.contains('open');
}

function getRecordId(item, fallbackId) {
    const rawId = item?.eventId ?? item?.event_id ?? item?.id ?? fallbackId;
    return rawId == null ? '' : String(rawId);
}

function findItemById(collections, id) {
    const targetId = String(id ?? '');
    if (!targetId) return null;

    for (const collection of collections) {
        if (!Array.isArray(collection)) continue;
        const match = collection.find((item) => getRecordId(item, '') === targetId);
        if (match) return match;
    }

    return null;
}

function findEventForComments(id) {
    return findItemById([
        window.appData?.events,
        window.appData?.criticalEvents,
        USE_DUMMY_EVENTS_FOR_NOW ? MOCK_EVENTS : null,
    ], id);
}

function findFollowupForComments(id) {
    return findItemById([
        window.appData?.followups,
        MOCK_FOLLOWUPS,
    ], id);
}

function resolveCommentMeta(type, id, fallbackMeta = null) {
    const fallbackId = String(id ?? '');

    if (type === 'event') {
        const event = findEventForComments(id);
        const title = String(event?.eventType || fallbackMeta?.title || 'Event Comments').trim();
        const eventId = getRecordId(event, fallbackId);
        return {
            title: title || 'Event Comments',
            meta: eventId ? `Event ID: ${eventId}` : (fallbackMeta?.meta || ''),
        };
    }

    if (type === 'followup') {
        const followup = findFollowupForComments(id);
        const title = String(followup?.title || fallbackMeta?.title || 'Followup Comments').trim();
        const followupId = getRecordId(followup, fallbackId);
        return {
            title: title || 'Followup Comments',
            meta: followupId ? `Followup ID: ${followupId}` : (fallbackMeta?.meta || ''),
        };
    }

    return {
        title: fallbackMeta?.title || 'Comments',
        meta: fallbackMeta?.meta || '',
    };
}

function updateDrawerHeader() {
    const titleEl = document.getElementById('drawerHeaderTitle');
    const metaEl = document.getElementById('drawerHeaderMeta');
    if (!titleEl || !metaEl) return;

    const ctx = window.appData?.currentCommentContext;
    if (!ctx) {
        titleEl.textContent = 'Comments';
        metaEl.textContent = '';
        metaEl.hidden = true;
        return;
    }

    const resolvedMeta = resolveCommentMeta(ctx.type, ctx.id, window.appData.currentCommentMeta);
    window.appData.currentCommentMeta = resolvedMeta;

    titleEl.textContent = resolvedMeta.title || 'Comments';
    metaEl.textContent = resolvedMeta.meta || '';
    metaEl.hidden = !resolvedMeta.meta;
}

function persistUiState() {
    writeUiState({
        currentTab: VALID_TABS.has(window.appData?.currentTab) ? window.appData.currentTab : 'dashboard',
        incidentOpsSubTab: window.appData.incidentOpsSubTab || 'prd',
        currentCommentContext: isCommentDrawerOpen() ? (window.appData?.currentCommentContext || null) : null,
        currentCommentMeta: isCommentDrawerOpen() ? (window.appData?.currentCommentMeta || null) : null,
        drawerOpen: isCommentDrawerOpen(),
    });
}

function restoreUiState() {
    const uiState = readUiState() || {};
    let tab = uiState.currentTab;
    if (tab === 'severity') tab = 'dashboard';
    const restoredTab = VALID_TABS.has(tab) ? tab : 'dashboard';

    window.appData.currentTab = restoredTab;
    window.appData.incidentOpsSubTab = uiState.incidentOpsSubTab || 'prd';
    window.appData.currentCommentContext = uiState.currentCommentContext && uiState.currentCommentContext.type && uiState.currentCommentContext.id != null
        ? { type: uiState.currentCommentContext.type, id: uiState.currentCommentContext.id }
        : null;
    window.appData.currentCommentMeta = uiState.currentCommentMeta || null;
    window.appData.replyToCommentId = null;

    return uiState;
}

function closeCommentsDrawer() {
    const input = document.getElementById('commentInput');
    if (input) input.value = '';

    window.appData.replyToCommentId = null;
    window.appData.currentCommentContext = null;
    window.appData.currentCommentMeta = null;

    closeDrawerUi();
    updateDrawerHeader();
    persistUiState();
}

function getCsrfToken() {
    const name = 'csrftoken';
    const cookies = document.cookie.split(';');
    for (let i = 0; i < cookies.length; i++) {
        const parts = cookies[i].trim().split('=');
        if (parts[0] === name) return parts.slice(1).join('=').trim();
    }
    return '';
}

function authHeaders() {
    const h = { 'Content-Type': 'application/json' };
    const token = getCsrfToken();
    if (token) h['X-CSRFToken'] = token;
    return h;
}

window.getCsrfToken = getCsrfToken;

async function checkAuth() {
    try {
        const response = await fetch(`${API_BASE}/me`, { method: 'GET', credentials: 'include' });
        if (response.ok) {
            const user = await response.json();
            window.appData = window.appData || {};
            window.appData.currentUser = user;
            window.appData.currentUserId = user.id;
            return true;
        }
        return false;
    } catch (e) {
        return false;
    }
}

function showLoginScreen() {
    const loginScreen = document.getElementById('loginScreen');
    const appContainer = document.getElementById('appContainer');
    if (loginScreen) loginScreen.style.display = 'flex';
    if (appContainer) appContainer.style.display = 'none';
}

function showApp() {
    const loginScreen = document.getElementById('loginScreen');
    const appContainer = document.getElementById('appContainer');
    if (loginScreen) loginScreen.style.display = 'none';
    if (appContainer) appContainer.style.display = 'block';
}

async function fetchDashboardStats(period) {
    const raw = period || window.appData.dashboardFilter || 'today';
    const p = raw === 'day' ? 'today' : raw;
    try {
        const response = await fetch(`${API_BASE}/dashboardStats?period=${encodeURIComponent(p)}`, { credentials: 'include' });
        const data = await response.json();
        if (!response.ok) throw new Error(data.error || 'Failed to load dashboard stats');
        if (data.topActiveUsers && Array.isArray(data.topActiveUsers)) {
            window.appData.users = window.appData.users || [];
            const have = new Set(window.appData.users.map((u) => String(u.id)));
            data.topActiveUsers.forEach((row) => {
                if (row.user && row.user.id != null && !have.has(String(row.user.id))) {
                    window.appData.users.push(row.user);
                    have.add(String(row.user.id));
                }
            });
        }
        return data;
    } catch (err) {
        console.error('Dashboard stats fetch failed:', err);
        return null;
    }
}

async function fetchEventsFromBackend(page) {
    if (USE_DUMMY_EVENTS_FOR_NOW) return;
    const p = page != null ? page : (window.appData?.eventPage ?? 1);
    const limit = EVENTS_PAGE_SIZE;
    const offset = (p - 1) * limit;
    const params = new URLSearchParams({
        limit: String(limit),
        offset: String(offset),
        severity: window.appData?.eventFilterRank || 'all',
        status: window.appData?.eventFilterStatus || 'open_and_inprogress',
        assignedUserId: window.appData?.eventFilterAssignedUserId || 'all'
    });
    try {
        const response = await fetch(`${API_BASE}/fetchEvents?${params}`, {
            method: 'GET',
            credentials: 'include',
            headers: { 'Content-Type': 'application/json' }
        });
        if (!response.ok) throw new Error(`HTTP error! status: ${response.status}`);
        const data = await response.json();
        console.log('data: ', data);
        window.appData = window.appData || {};
        window.appData.events = Array.isArray(data.events) ? data.events : [];
        window.appData.eventTotal = data.total != null ? data.total : 0;
        window.appData.eventPage = p;
        if (window.renderCurrentTab) window.renderCurrentTab();
    } catch (error) {
        console.error('Error fetching events:', error);
    }
}

async function fetchCriticalEventsFromBackend() {
    const toCriticalSeverity = (rank, rankValue) => {
        const r = String(rank || '').toLowerCase();
        if (r === 'critical' || r === 'high' || r === 'medium' || r === 'low') {
            return r.charAt(0).toUpperCase() + r.slice(1);
        }
        const rv = Number(rankValue);
        if (Number.isFinite(rv)) {
            if (rv >= 1 && rv <= 3) return 'Critical';
            if (rv >= 4 && rv <= 6) return 'High';
            if (rv >= 7 && rv <= 9) return 'Medium';
            if (rv >= 10) return 'Low';
        }
        return 'High';
    };

    // Same API as Events Tracking; Critical tab always excludes closed/low (rank >= 10) below.
    const params = new URLSearchParams({
        limit: '100',
        offset: '0',
        severity: 'all',
        status: 'open_and_inprogress',
        assignedUserId: 'all',
        _ts: String(Date.now()),
    });
    try {
        const response = await fetch(`${API_BASE}/fetchEvents?${params}`, {
            method: 'GET',
            cache: 'no-store',
            credentials: 'include',
            headers: { 'Content-Type': 'application/json' }
        });
        const data = await response.json().catch(() => ({}));
        if (!response.ok) throw new Error(data.error || `HTTP ${response.status}`);
        const source = Array.isArray(data.events) ? data.events : [];
        const filtered = source.filter((ev) => {
            const rv = Number(ev?.rankValue);
            if (Number.isFinite(rv) && rv >= 16) return false;
            const st = String(ev?.status || '').toLowerCase().replace(/\s+/g, '');
            if (st === 'closed') return false;
            return true;
        });
        window.appData.criticalEvents = filtered.map((ev) => {
            const eventType = String(ev?.eventType || '');
            const serverType = String(ev?.serverType || '');
            const dc = String(ev?.dc || '');
            return {
                id: ev?.id ?? ev?.event_id,
                key: `${eventType}|${serverType}|${dc}`,
                eventType,
                serverType,
                dc,
                count: 1,
                lastSeen: ev?.timestamp || '',
                startTime: ev?.timestamp || '',
                rankValue: ev?.rankValue,
                severity: toCriticalSeverity(ev?.rank, ev?.rankValue),
                miLink: ev?.MI || '',
                assignedTo: ev?.assignedUserId || '',
                assigned_to: ev?.assignedUserId || '',
                status: ev?.status || '',
                ipAddress: ev?.ipAddress || '',
                group: ev?.group ?? ev?.Group ?? '',
            };
        });
        if (window.renderCurrentTab) window.renderCurrentTab();
    } catch (e) {
        console.error('Error fetching critical events:', e);
        window.appData.criticalEvents = [];
        if (window.renderCurrentTab) window.renderCurrentTab();
    }
}

function startEventsRefreshTimer() {
    stopEventsRefreshTimer();
    eventsRefreshTimerId = setInterval(() => {
        if (window.appData?.currentTab === 'events') fetchEventsFromBackend(window.appData.eventPage);
    }, EVENTS_REFRESH_INTERVAL_MS);
}

function stopEventsRefreshTimer() {
    if (eventsRefreshTimerId) {
        clearInterval(eventsRefreshTimerId);
        eventsRefreshTimerId = null;
    }
}

async function fetchUsersFromBackend() {
    try {
        const response = await fetch(`${API_BASE}/users`, {
            method: 'GET',
            credentials: 'include',
            headers: { 'Content-Type': 'application/json' }
        });
        if (!response.ok) throw new Error(`HTTP error! status: ${response.status}`);
        const data = await response.json();
        window.appData = window.appData || {};
        window.appData.users = Array.isArray(data) ? data : [];
        if (window.renderCurrentTab) window.renderCurrentTab();
    } catch (error) {
        console.error('Error fetching users:', error);
    }
}

async function fetchEventComments(eventId) {
    try {
        const response = await fetch(`${API_BASE}/events/comments?event_id=${encodeURIComponent(eventId)}`, { credentials: 'include' });
        if (!response.ok) throw new Error('Failed to load comments');
        const data = await response.json();
        const comments = Array.isArray(data.comments) ? data.comments : (Array.isArray(data) ? data : []);
        window.appData.eventComments = comments;
        const ctx = window.appData.currentCommentContext;
        if (ctx && ctx.type === 'event' && String(ctx.id) === String(eventId)) {
            renderComments();
        } else {
            renderEventCommentsList(comments);
        }
    } catch (error) {
        console.error('Error fetching event comments:', error);
        window.appData.eventComments = [];
        renderEventCommentsList([]);
    }
}

function renderEventCommentsList(comments) {
    const commentsList = document.getElementById('commentsList');
    if (!commentsList) return;
    if (!comments || comments.length === 0) {
        commentsList.innerHTML = '<div class="empty-state"><div class="empty-state-text">No comments yet</div></div>';
        return;
    }
    try {
        const opts = { currentUserId: window.appData.currentUserId };
        commentsList.innerHTML = comments.map(c => createCommentItem(c, opts)).join('');
    } catch (err) {
        console.error('Error rendering comments:', err);
        commentsList.innerHTML = '<div class="empty-state"><div class="empty-state-text">Error displaying comments</div></div>';
    }
}

const MOCK_FOLLOWUPS = [
    {
        id: 'followup_1',
        title: 'Upgrade Database Cluster',
        team: 'Zorro',
        description: 'Plan and execute database cluster upgrade to version 14.2',
        followedBy: 'user_1',
        eta: new Date(Date.now() + 2 * 24 * 60 * 60 * 1000).toISOString().split('T')[0],
        status: 'Open',
        comments: []
    },
    {
        id: 'followup_2',
        title: 'Security Audit Completion',
        team: 'SAS',
        description: 'Complete quarterly security audit and documentation',
        followedBy: 'user_2',
        eta: new Date().toISOString().split('T')[0],
        status: 'Open',
        comments: [
            { id: 'f1', userId: 'user_2', text: '80% complete. Final review in progress.', timestamp: new Date(Date.now() - 2 * 60 * 60 * 1000).toISOString() }
        ]
    },
    {
        id: 'followup_3',
        title: 'Load Balancer Configuration Review',
        team: 'Zorro',
        description: 'Review and optimize load balancer settings for peak traffic',
        followedBy: 'user_3',
        eta: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString().split('T')[0],
        status: 'Open',
        comments: []
    },
    {
        id: 'followup_4',
        title: 'Backup System Testing',
        team: 'SAS',
        description: 'Perform comprehensive backup and restore testing',
        followedBy: 'user_4',
        eta: new Date(Date.now() - 1 * 24 * 60 * 60 * 1000).toISOString().split('T')[0],
        status: 'Completed',
        comments: []
    }
];

const FOLLOWUP_PAGE_SIZE = 15;

window.appData = {
    users: [...MOCK_USERS],
    events: USE_DUMMY_EVENTS_FOR_NOW ? [...MOCK_EVENTS] : [],
    followups: [],
    criticalEvents: [],
    currentTab: 'dashboard',
    dashboardFilter: 'today',
    dashboardStats: null,
    eventFilterRank: 'all',
    eventFilterStatus: 'open_and_inprogress',
    eventFilterAssignedUserId: 'all',
    eventPage: 1,
    eventPageSize: EVENTS_PAGE_SIZE,
    eventTotal: 0,
    eventSearchQuery: '',
    currentCommentContext: null,
    currentCommentMeta: null,
    eventComments: [],
    followupComments: [],
    followupPage: 1,
    followupPageSize: FOLLOWUP_PAGE_SIZE,
    followupTotal: 0,
    followupFilterAssignedTo: 'all',
    followupFilterStatus: 'all',
    incidentOpsSubTab: 'prd',
    incidentOpsStatusFilter: 'all',
    incidentOpsItems: [],
    incidentOpsLoading: false,
    currentUserId: null,
    replyToCommentId: null
};

function initApp() {
    const restoredUiState = restoreUiState();

    setupNavigation();
    setupDelightChrome();
    setupIncidentOpsChrome();
    setupThemeToggle();
    setupDrawer();
    setupModal();
    setupLogout();

    window.renderCurrentTab = renderCurrentTab;
    window.persistUiState = persistUiState;
    window.changeDashboardFilter = changeDashboardFilter;
    window.changeEventFilter = changeEventFilter;
    window.setEventSearch = setEventSearch;
    window.updateEventStatus = updateEventStatus;
    window.updateFollowupStatus = updateFollowupStatus;
    window.openComments = openCommentsDrawer;
    window.showAddFollowupModal = showAddFollowupModal;
    window.showAddUserModal = showAddUserModal;
    window.closeModal = closeModal;
    window.closeDrawer = closeCommentsDrawer;
    window.fetchUsersFromBackend = fetchUsersFromBackend;
    window.goToEventsPage = goToEventsPage;
    window.startReplyToComment = startReplyToComment;
    window.editEventComment = editEventComment;
    window.editFollowupComment = editFollowupComment;
    window.fetchFollowupsFromBackend = fetchFollowupsFromBackend;
    window.changeFollowupFilter = changeFollowupFilter;
    window.goToFollowupPage = goToFollowupPage;
    window.showEditFollowupModal = showEditFollowupModal;
    window.deleteFollowup = deleteFollowup;

    const initialTab = VALID_TABS.has(window.appData.currentTab) ? window.appData.currentTab : 'dashboard';
    void switchTab(initialTab, { skipPersist: true }).catch((err) => console.error(err));

    if (!USE_DUMMY_EVENTS_FOR_NOW && initialTab === 'dashboard') {
        fetchEventsFromBackend(1);
    }

    if (restoredUiState.drawerOpen && window.appData.currentCommentContext) {
        openCommentsDrawer(
            window.appData.currentCommentContext.type,
            window.appData.currentCommentContext.id,
            {
                skipPersist: true,
                meta: window.appData.currentCommentMeta,
            }
        );
    } else {
        updateDrawerHeader();
    }

    persistUiState();
}

function setupLoginForm() {
    const form = document.getElementById('loginForm');
    const loginError = document.getElementById('loginError');
    const loginSubmit = document.getElementById('loginSubmit');
    const passwordInput = document.getElementById('loginPassword');
    const passwordToggle = document.getElementById('loginPasswordToggle');
    if (passwordToggle && passwordInput) {
        passwordToggle.addEventListener('click', () => {
            const isPassword = passwordInput.type === 'password';
            passwordInput.type = isPassword ? 'text' : 'password';
            passwordToggle.classList.toggle('is-visible', isPassword);
            passwordToggle.setAttribute('aria-label', isPassword ? 'Hide password' : 'Show password');
            passwordToggle.setAttribute('title', isPassword ? 'Hide password' : 'Show password');
        });
    }
    if (!form) return;
    form.addEventListener('submit', async (e) => {
        e.preventDefault();
        const email = (document.getElementById('loginEmail') || {}).value.trim();
        const password = (document.getElementById('loginPassword') || {}).value || '';
        if (!email || !password) return;
        if (loginError) { loginError.style.display = 'none'; loginError.textContent = ''; }
        if (loginSubmit) loginSubmit.disabled = true;
        try {
            const response = await fetch(`${API_BASE}/login`, {
                method: 'POST',
                credentials: 'include',
                headers: authHeaders(),
                body: JSON.stringify({ email, password })
            });
            const data = await response.json().catch(() => ({}));
            if (!response.ok) {
                if (loginError) {
                    loginError.textContent = data.error || 'Invalid email or password';
                    loginError.style.display = 'block';
                }
                return;
            }
            if (data.user) {
                window.appData = window.appData || {};
                window.appData.currentUser = data.user;
                window.appData.currentUserId = data.user.id;
            }
            showApp();
            initApp();
        } finally {
            if (loginSubmit) loginSubmit.disabled = false;
        }
    });
}

function setupLogout() {
    const btn = document.getElementById('logoutBtn');
    if (!btn) return;
    btn.addEventListener('click', async () => {
        try {
            await fetch(`${API_BASE}/logout`, {
                method: 'POST',
                credentials: 'include',
                headers: authHeaders(),
                body: JSON.stringify({})
            });
        } catch (e) { /* ignore */ }
        closeCommentsDrawer();
        clearUiState();
        window.appData.currentUser = null;
        window.appData.currentUserId = null;
        showLoginScreen();
    });
}

async function init() {
    const authenticated = await checkAuth();
    if (authenticated) {
        showApp();
        initApp();
    } else {
        showLoginScreen();
        setupLoginForm();
    }
}

function setupNavigation() {
    const navItems = document.querySelectorAll('.nav-item');
    navItems.forEach(item => {
        item.addEventListener('click', (e) => {
            e.preventDefault();
            const tab = item.getAttribute('data-tab');
            switchTab(tab);
        });
    });
}

async function switchTab(tab, options = {}) {
    const { skipPersist = false } = options;
    const nextTab = VALID_TABS.has(tab) ? tab : 'dashboard';

    window.appData.currentTab = nextTab;

    document.querySelectorAll('.nav-item').forEach(item => {
        item.classList.remove('active');
    });
    const activeNavItem = document.querySelector(`[data-tab="${nextTab}"]`);
    if (activeNavItem) activeNavItem.classList.add('active');

    if (nextTab === 'users') {
        stopEventsRefreshTimer();
        fetchUsersFromBackend();
    } else if (nextTab === 'events') {
        stopEventsRefreshTimer();
        window.appData.eventPage = 1;
        renderCurrentTab();
        fetchUsersFromBackend();
        fetchEventsFromBackend(1);
        startEventsRefreshTimer();
    } else if (nextTab === 'dashboard') {
        stopEventsRefreshTimer();
        fetchFollowupsFromBackend(1);
        if (typeof window !== 'undefined' && window.ZC_DASHBOARD_USE_MOCK === true) {
            renderCurrentTab();
        } else {
            fetchDashboardStats(window.appData.dashboardFilter).then((stats) => {
                if (stats) window.appData.dashboardStats = stats;
                renderCurrentTab();
            });
        }
    } else if (nextTab === 'critical') {
        stopEventsRefreshTimer();
        renderCurrentTab();
        fetchUsersFromBackend();
        fetchCriticalEventsFromBackend();
    } else if (nextTab === 'followups') {
        stopEventsRefreshTimer();
        renderCurrentTab();
        fetchUsersFromBackend();
        fetchFollowupsFromBackend(window.appData.followupPage || 1);
    } else if (nextTab === 'incident_ops') {
        stopEventsRefreshTimer();
        window.appData.incidentOpsLoading = true;
        renderCurrentTab();
        try {
            await loadIncidentOpsData();
        } finally {
            window.appData.incidentOpsLoading = false;
            renderCurrentTab();
        }
    } else {
        stopEventsRefreshTimer();
        renderCurrentTab();
    }

    if (!skipPersist) persistUiState();
}

const DELIGHT_TAB_TITLES = {
    dashboard: 'Dashboard',
    events: 'Events Tracking',
    critical: 'Critical Events',
    followups: 'Followups',
    incident_ops: 'Incident & Ops',
    users: 'Users',
};

function syncDelightHeader(tab) {
    const titleEl = document.getElementById('delAppHeaderTitle');
    const periodWrap = document.getElementById('delPeriodWrap');
    const filterEl = document.getElementById('dashboardFilter');
    const searchWrap = document.getElementById('delHeaderSearchWrap');
    if (titleEl) {
        titleEl.textContent = DELIGHT_TAB_TITLES[tab] || 'CampaignSentinel';
    }
    if (searchWrap) {
        const showSearch = tab === 'incident_ops';
        searchWrap.classList.toggle('is-hidden', !showSearch);
        searchWrap.setAttribute('aria-hidden', showSearch ? 'false' : 'true');
    }
    if (periodWrap) {
        periodWrap.classList.toggle('is-hidden', tab !== 'dashboard');
    }
    if (filterEl && tab === 'dashboard') {
        const v = window.appData.dashboardFilter || 'today';
        const allowed = ['today', 'week', 'month'];
        filterEl.value = allowed.includes(v) ? v : v === 'day' ? 'today' : 'today';
    }
    syncDelightAvatar();
}

function formatRoleLabel(role) {
    const s = String(role || '').trim();
    if (!s) return 'User';
    return s.replace(/_/g, ' ').replace(/\b\w/g, (ch) => ch.toUpperCase());
}

function headerDisplayName(u) {
    if (!u) return 'Guest';
    if (u.username && String(u.username).trim()) return String(u.username).trim();
    if (u.email) return String(u.email).split('@')[0];
    return 'Guest';
}

function syncDelightAvatar() {
    const root = document.getElementById('delHeaderAvatar');
    if (!root) return;
    const imgEl = document.getElementById('delHeaderAvatarImg');
    const iniEl = document.getElementById('delHeaderAvatarInitials');
    const nameEl = document.getElementById('delHeaderProfileName');
    const roleEl = document.getElementById('delHeaderProfileRole');

    if (imgEl && !imgEl.dataset.delAvatarErrBound) {
        imgEl.dataset.delAvatarErrBound = '1';
        imgEl.addEventListener('error', () => {
            imgEl.hidden = true;
            imgEl.removeAttribute('src');
        });
    }

    const u = window.appData?.currentUser;
    const displayName = headerDisplayName(u);
    const roleText = u ? formatRoleLabel(u.role) : 'User';
    const seed = (u && (u.username || u.email || '')) || displayName;
    const parts = String(seed).trim().split(/\s+/);
    let ini = 'CS';
    if (parts.length >= 2 && parts[0][0] && parts[1][0]) {
        ini = (parts[0][0] + parts[1][0]).toUpperCase();
    } else if (parts[0] && parts[0].length >= 2) {
        ini = parts[0].slice(0, 2).toUpperCase();
    } else if (parts[0]) {
        ini = parts[0].slice(0, 1).toUpperCase() + (parts[0][1] || '').toUpperCase();
    }

    root.title = displayName;
    root.setAttribute('aria-label', `${displayName}, ${roleText}`);
    if (nameEl) nameEl.textContent = displayName;
    if (roleEl) roleEl.textContent = roleText;
    if (iniEl) iniEl.textContent = ini;

    if (imgEl && iniEl) {
        const url = u && u.avatar ? String(u.avatar).trim() : '';
        if (url) {
            imgEl.src = url;
            imgEl.alt = displayName;
            imgEl.hidden = false;
        } else {
            imgEl.hidden = true;
            imgEl.removeAttribute('src');
            imgEl.alt = '';
        }
    }
}

function setupDelightChrome() {
    const filterEl = document.getElementById('dashboardFilter');
    if (filterEl && !filterEl.dataset.delightBound) {
        filterEl.dataset.delightBound = '1';
        filterEl.addEventListener('change', () => {
            window.changeDashboardFilter(filterEl.value);
        });
    }
    const main = document.getElementById('main-contentBG');
    if (main && !main.dataset.tabJumpBound) {
        main.dataset.tabJumpBound = '1';
        main.addEventListener('click', (e) => {
            const jump = e.target.closest('[data-tab-jump]');
            if (!jump) return;
            e.preventDefault();
            const t = jump.getAttribute('data-tab-jump');
            if (t && VALID_TABS.has(t)) switchTab(t);
        });
    }
}

function renderCurrentTab() {
    const tabContent = document.getElementById('tabContent');
    const tab = window.appData.currentTab;

    let html = '';
    switch (tab) {
        case 'dashboard':
            html = renderDashboard();
            break;
        case 'critical':
            html = renderCriticalEvents();
            break;
        case 'events':
            html = renderEvents();
            break;
        case 'followups':
            html = renderFollowups();
            break;
        case 'incident_ops':
            html = renderIncidentOps();
            break;
        case 'users':
            html = renderUsers();
            break;
    }

    tabContent.innerHTML = html;
    syncDelightHeader(tab);
    updateDrawerHeader();
}

function changeDashboardFilter(value) {
    window.appData.dashboardFilter = value === 'day' ? 'today' : value;
    const filterEl = document.getElementById('dashboardFilter');
    if (filterEl) filterEl.value = window.appData.dashboardFilter;
    fetchFollowupsFromBackend(1);
    if (typeof window !== 'undefined' && window.ZC_DASHBOARD_USE_MOCK === true) {
        renderCurrentTab();
        return;
    }
    fetchDashboardStats(window.appData.dashboardFilter).then((stats) => {
        if (stats) window.appData.dashboardStats = stats;
        renderCurrentTab();
    });
}

function setEventSearch(value) {
    window.appData.eventSearchQuery = (value && value.trim()) || '';
    if (window.renderCurrentTab) window.renderCurrentTab();
    requestAnimationFrame(() => {
        const input = document.getElementById('eventSearchInput');
        if (input) {
            input.focus();
            const len = input.value.length;
            input.setSelectionRange(len, len);
        }
    });
}

function changeEventFilter(name, value) {
    if (name === 'rank') window.appData.eventFilterRank = value;
    if (name === 'status') window.appData.eventFilterStatus = value;
    if (name === 'assignedUserId') window.appData.eventFilterAssignedUserId = value;
    window.appData.eventPage = 1;
    fetchEventsFromBackend(1);
}

function goToEventsPage(delta) {
    const page = window.appData.eventPage || 1;
    const size = window.appData.eventPageSize || EVENTS_PAGE_SIZE;
    const total = window.appData.eventTotal || 0;
    const maxPage = Math.max(1, Math.ceil(total / size));
    const nextPage = page + delta;
    if (nextPage < 1 || nextPage > maxPage) return;
    window.appData.eventPage = nextPage;
    fetchEventsFromBackend(nextPage);
}

async function fetchFollowupsFromBackend(page) {
    try {
        const limit = 50;
        let offset = 0;
        let total = null;
        const allFollowups = [];
        const assignedTo = window.appData?.followupFilterAssignedTo || 'all';
        const status = window.appData?.followupFilterStatus || 'all';

        while (true) {
            const params = new URLSearchParams({
                limit: String(limit),
                offset: String(offset),
                assigned_to: assignedTo,
                status,
            });
            const response = await fetch(`${API_BASE}/followups?${params}`, { method: 'GET', credentials: 'include' });
            if (!response.ok) throw new Error(`HTTP ${response.status}`);
            const data = await response.json();
            const batch = Array.isArray(data.followups) ? data.followups : [];
            if (total == null) total = Number(data.total) || 0;

            allFollowups.push(...batch);
            offset += batch.length;

            if (batch.length === 0) break;
            if (allFollowups.length >= total) break;
            if (batch.length < limit) break;
        }

        window.appData.followups = allFollowups;
        window.appData.followupTotal = allFollowups.length;
        window.appData.followupPage = 1;
        if (window.renderCurrentTab) window.renderCurrentTab();
    } catch (e) {
        console.error('Error fetching followups:', e);
        window.appData.followups = [];
        window.appData.followupTotal = 0;
        window.appData.followupPage = 1;
        if (window.renderCurrentTab) window.renderCurrentTab();
    }
}

function changeFollowupFilter(name, value) {
    if (name === 'assigned_to') window.appData.followupFilterAssignedTo = value;
    if (name === 'status') window.appData.followupFilterStatus = value;
    window.appData.followupPage = 1;
    fetchFollowupsFromBackend(1);
}

function goToFollowupPage(delta) {
    const page = window.appData.followupPage || 1;
    const size = window.appData.followupPageSize || FOLLOWUP_PAGE_SIZE;
    const total = window.appData.followupTotal || 0;
    const maxPage = Math.max(1, Math.ceil(total / size));
    const nextPage = page + delta;
    if (nextPage < 1 || nextPage > maxPage) return;
    window.appData.followupPage = nextPage;
    fetchFollowupsFromBackend(nextPage);
}

async function deleteFollowup(followupId) {
    if (!confirm('Delete this followup? This cannot be undone.')) return;
    try {
        const response = await fetch(`${API_BASE}/followups/${followupId}`, {
            method: 'DELETE',
            credentials: 'include',
            headers: authHeaders()
        });
        const data = await response.json().catch(() => ({}));
        if (!response.ok) throw new Error(data.error || 'Failed to delete followup');
        if (window.fetchFollowupsFromBackend) window.fetchFollowupsFromBackend(window.appData.followupPage || 1);
    } catch (e) {
        console.error(e);
        alert(e.message || 'Failed to delete followup');
    }
}

async function updateEventStatus(eventId, status) {
    const event = window.appData.events.find(e => String(e.id) === String(eventId));
    if (!event) return;
    const prevStatus = event.status;
    event.status = status;
    renderCurrentTab();

    try {
        const res = await fetch(`${API_BASE}/events/updateStatus`, {
            method: 'POST',
            credentials: 'include',
            headers: authHeaders(),
            body: JSON.stringify({ eventId: Number(eventId), status })
        });
        const data = await res.json();
        if (!res.ok) {
            event.status = prevStatus;
            renderCurrentTab();
            alert(data.error || 'Failed to update status');
        }
    } catch (err) {
        event.status = prevStatus;
        renderCurrentTab();
        alert('Failed to update status');
    }
}

function setupThemeToggle() {
    const themeToggle = document.getElementById('themeToggle');
    if (!themeToggle) return;
    themeToggle.addEventListener('click', () => {
        document.body.classList.toggle('dark-mode');
    });
}

function setupDrawer() {
    const closeDrawerBtn = document.getElementById('closeDrawer');
    const drawerOverlay = document.getElementById('drawerOverlay');
    const addCommentBtn = document.getElementById('addCommentBtn');

    closeDrawerBtn.addEventListener('click', closeCommentsDrawer);
    drawerOverlay.addEventListener('click', closeCommentsDrawer);

    addCommentBtn.addEventListener('click', async () => {
        const input = document.getElementById('commentInput');
        const text = input.value.trim();
        if (!text) return;

        const { type, id } = window.appData.currentCommentContext;
        if (type === 'event') {
            try {
                const body = { event_id: id, content: text };
                if (window.appData.replyToCommentId) body.parent_id = window.appData.replyToCommentId;
                const response = await fetch(`${API_BASE}/events/comments`, {
                    method: 'POST',
                    credentials: 'include',
                    headers: authHeaders(),
                    body: JSON.stringify(body)
                });
                const data = await response.json();
                if (!response.ok) throw new Error(data.error || 'Failed to post comment');
                window.appData.replyToCommentId = null;
                input.value = '';
                fetchEventComments(id);
            } catch (e) {
                console.error(e);
                alert(e.message || 'Failed to post comment');
            }
        } else if (type === 'followup') {
            try {
                const body = { content: text };
                if (window.appData.replyToCommentId) body.parent_id = window.appData.replyToCommentId;
                const response = await fetch(`${API_BASE}/followups/${id}/comments`, {
                    method: 'POST',
                    credentials: 'include',
                    headers: authHeaders(),
                    body: JSON.stringify(body)
                });
                const data = await response.json();
                if (!response.ok) throw new Error(data.error || 'Failed to post comment');
                window.appData.replyToCommentId = null;
                input.value = '';
                fetchFollowupComments(id);
            } catch (e) {
                console.error(e);
                alert(e.message || 'Failed to post comment');
            }
        } else {
            input.value = '';
            renderComments();
        }
    });
}

function setupModal() {
    const modalOverlay = document.getElementById('modalOverlay');
    modalOverlay.addEventListener('click', closeModal);
}

async function fetchFollowupComments(followupId) {
    try {
        const response = await fetch(`${API_BASE}/followups/${followupId}/comments`, { credentials: 'include' });
        if (!response.ok) throw new Error('Failed to load comments');
        const data = await response.json();
        const comments = Array.isArray(data.comments) ? data.comments : [];
        window.appData.followupComments = comments;
        const ctx = window.appData.currentCommentContext;
        if (ctx && ctx.type === 'followup' && String(ctx.id) === String(followupId)) renderComments();
    } catch (e) {
        console.error('Error fetching followup comments:', e);
        window.appData.followupComments = [];
        renderComments();
    }
}

function openCommentsDrawer(type, id, options = {}) {
    const { skipPersist = false, meta = null } = options;

    window.appData.currentCommentContext = { type, id };
    window.appData.currentCommentMeta = meta || null;
    window.appData.replyToCommentId = null;
    updateDrawerHeader();
    openDrawer();
    if (!skipPersist) persistUiState();
    if (type === 'event') {
        document.getElementById('commentsList').innerHTML = '<div class="empty-state"><div class="empty-state-text">Loading comments...</div></div>';
        fetchEventComments(id);
    } else if (type === 'followup') {
        document.getElementById('commentsList').innerHTML = '<div class="empty-state"><div class="empty-state-text">Loading comments...</div></div>';
        fetchFollowupComments(id);
    } else {
        renderComments();
    }
}

function renderComments() {
    const { type, id } = window.appData.currentCommentContext || {};
    const commentsList = document.getElementById('commentsList');
    if (!commentsList) return;
    const replyToLabel = document.getElementById('replyToLabel');

    updateDrawerHeader();

    if (replyToLabel) {
        replyToLabel.textContent = window.appData.replyToCommentId ? `Replying to comment #${window.appData.replyToCommentId}` : '';
        replyToLabel.style.display = window.appData.replyToCommentId ? 'block' : 'none';
    }

    let comments = [];
    let commentType = 'event';
    if (type === 'event') {
        comments = window.appData.eventComments || [];
    } else if (type === 'followup') {
        comments = window.appData.followupComments || [];
        commentType = 'followup';
    }

    if (comments.length === 0) {
        commentsList.innerHTML = '<div class="empty-state"><div class="empty-state-text">No comments yet</div></div>';
    } else {
        try {
            const opts = { currentUserId: window.appData.currentUserId, commentType };
            commentsList.innerHTML = comments.map(comment => createCommentItem(comment, opts)).join('');
        } catch (err) {
            console.error('Error rendering comments:', err);
            commentsList.innerHTML = '<div class="empty-state"><div class="empty-state-text">Error displaying comments</div></div>';
        }
    }
}

function findCommentById(comments, msgId) {
    for (const c of comments || []) {
        if (c.id === msgId || c.msg_id === msgId) return c;
    }
    return null;
}

function startReplyToComment(commentId) {
    window.appData.replyToCommentId = commentId;
    renderComments();
    const input = document.getElementById('commentInput');
    if (input) input.focus();
}

function editEventComment(msgId) {
    const comment = findCommentById(window.appData.eventComments, msgId);
    const current = comment ? (comment.content || comment.text || '') : '';
    const itemEl = document.querySelector(`.comment-item[data-msg-id="${msgId}"]`);
    if (!itemEl) return;
    const contentEl = itemEl.querySelector('.comment-text') || itemEl.querySelector('.comment-reply-content');
    if (!contentEl) return;
    const contentClass = contentEl.classList.contains('comment-reply-content') ? 'comment-reply-content' : 'comment-text';

    const originalText = contentEl.textContent || '';
    const editorWrap = document.createElement('div');
    editorWrap.className = 'comment-edit-inline';
    const textarea = document.createElement('textarea');
    textarea.className = 'comment-edit-textarea';
    textarea.value = originalText;
    textarea.rows = 3;
    textarea.setAttribute('placeholder', 'Edit your comment...');
    const actions = document.createElement('div');
    actions.className = 'comment-edit-actions';
    const cancelBtn = document.createElement('button');
    cancelBtn.type = 'button';
    cancelBtn.className = 'btn btn-secondary comment-edit-cancel';
    cancelBtn.textContent = 'Cancel';
    const saveBtn = document.createElement('button');
    saveBtn.type = 'button';
    saveBtn.className = 'btn btn-primary comment-edit-save';
    saveBtn.textContent = 'Save';

    function restoreView(text) {
        if (!editorWrap.parentNode) return;
        const newContent = document.createElement('div');
        newContent.className = contentClass;
        newContent.textContent = text;
        editorWrap.parentNode.replaceChild(newContent, editorWrap);
        if (comment) {
            if (comment.content !== undefined) comment.content = text;
            else comment.text = text;
        }
    }

    cancelBtn.addEventListener('click', () => restoreView(originalText));
    saveBtn.addEventListener('click', async () => {
        const trimmed = textarea.value.trim();
        if (!trimmed) return;
        saveBtn.disabled = true;
        try {
            const response = await fetch(`${API_BASE}/events/comments/${msgId}`, {
                method: 'PUT',
                credentials: 'include',
                headers: authHeaders(),
                body: JSON.stringify({ content: trimmed })
            });
            const data = await response.json();
            if (!response.ok) throw new Error(data.error || 'Edit failed');
            restoreView(trimmed);
        } catch (e) {
            console.error(e);
            alert(e.message || 'Failed to update comment');
        } finally {
            saveBtn.disabled = false;
        }
    });

    actions.appendChild(cancelBtn);
    actions.appendChild(saveBtn);
    editorWrap.appendChild(textarea);
    editorWrap.appendChild(actions);
    contentEl.parentNode.replaceChild(editorWrap, contentEl);
    textarea.focus();
}

function editFollowupComment(msgId) {
    const comment = findCommentById(window.appData.followupComments, msgId);
    const current = comment ? (comment.content || comment.text || '') : '';
    const itemEl = document.querySelector(`.comment-item[data-msg-id="${msgId}"]`);
    if (!itemEl) return;
    const contentEl = itemEl.querySelector('.comment-text') || itemEl.querySelector('.comment-reply-content');
    if (!contentEl) return;
    const contentClass = contentEl.classList.contains('comment-reply-content') ? 'comment-reply-content' : 'comment-text';

    const originalText = contentEl.textContent || '';
    const editorWrap = document.createElement('div');
    editorWrap.className = 'comment-edit-inline';
    const textarea = document.createElement('textarea');
    textarea.className = 'comment-edit-textarea';
    textarea.value = originalText;
    textarea.rows = 3;
    textarea.setAttribute('placeholder', 'Edit your comment...');
    const actions = document.createElement('div');
    actions.className = 'comment-edit-actions';
    const cancelBtn = document.createElement('button');
    cancelBtn.type = 'button';
    cancelBtn.className = 'btn btn-secondary comment-edit-cancel';
    cancelBtn.textContent = 'Cancel';
    const saveBtn = document.createElement('button');
    saveBtn.type = 'button';
    saveBtn.className = 'btn btn-primary comment-edit-save';
    saveBtn.textContent = 'Save';

    function restoreView(text) {
        if (!editorWrap.parentNode) return;
        const newContent = document.createElement('div');
        newContent.className = contentClass;
        newContent.textContent = text;
        editorWrap.parentNode.replaceChild(newContent, editorWrap);
        if (comment) {
            if (comment.content !== undefined) comment.content = text;
            else comment.text = text;
        }
    }

    cancelBtn.addEventListener('click', () => restoreView(originalText));
    saveBtn.addEventListener('click', async () => {
        const trimmed = textarea.value.trim();
        if (!trimmed) return;
        saveBtn.disabled = true;
        try {
            const response = await fetch(`${API_BASE}/followups/comments/${msgId}`, {
                method: 'PUT',
                credentials: 'include',
                headers: authHeaders(),
                body: JSON.stringify({ content: trimmed })
            });
            const data = await response.json();
            if (!response.ok) throw new Error(data.error || 'Edit failed');
            restoreView(trimmed);
        } catch (e) {
            console.error(e);
            alert(e.message || 'Failed to update comment');
        } finally {
            saveBtn.disabled = false;
        }
    });

    actions.appendChild(cancelBtn);
    actions.appendChild(saveBtn);
    editorWrap.appendChild(textarea);
    editorWrap.appendChild(actions);
    contentEl.parentNode.replaceChild(editorWrap, contentEl);
    textarea.focus();
}

document.addEventListener('DOMContentLoaded', init);
