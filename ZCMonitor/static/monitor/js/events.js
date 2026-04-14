import { createEventCard } from './ui-components.js';

const RANK_OPTIONS = ['Critical', 'High', 'Medium', 'Low'];
const STATUS_OPTIONS = [
    { value: 'open_and_inprogress', label: 'Open and Inprogress' },
    { value: 'Open', label: 'Open' },
    { value: 'In Progress', label: 'In Progress' },
    { value: 'Closed', label: 'Closed' }
];

const SEARCH_ICON = '<svg width="18" height="18" viewBox="0 0 20 20" fill="currentColor" class="events-search-icon"><path fill-rule="evenodd" d="M8 4a4 4 0 100 8 4 4 0 000-8zM2 8a6 6 0 1110.89 3.476l4.817 4.817a1 1 0 01-1.414 1.414l-4.816-4.816A6 6 0 012 8z" clip-rule="evenodd"/></svg>';
const FILTER_ICON = '<svg width="16" height="16" viewBox="0 0 20 20" fill="currentColor" class="events-filter-funnel"><path fill-rule="evenodd" d="M3 3a1 1 0 011-1h12a1 1 0 011 1v3a1 1 0 01-.293.707L12 11.414V15a1 1 0 01-.293.707l-2 2A1 1 0 018 17v-5.586L3.293 6.707A1 1 0 013 6V3z" clip-rule="evenodd"/></svg>';

/** Users with SRE role (includes 'Member' for backward compatibility with older data) */
function getSreUsers() {
    const users = window.appData?.users || [];
    return users.filter(u => u.role === 'SRE' || u.role === 'Member');
}

/** Escape string for safe use in an HTML attribute value */
function escapeAttr(s) {
    if (s == null) return '';
    return String(s)
        .replace(/&/g, '&amp;')
        .replace(/"/g, '&quot;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;');
}

/** Client-side search: filter current page events by query (eventType, dc, serverType, ipAddress, status, rank) */
function filterEventsBySearch(events, query) {
    if (!query || !query.trim()) return events;
    const q = query.trim().toLowerCase();
    return events.filter(e => {
        const eventType = (e.eventType || '').toLowerCase();
        const dc = (e.dc || '').toLowerCase();
        const serverType = (e.serverType || '').toLowerCase();
        const ipAddress = (e.ipAddress || '').toLowerCase();
        const status = (e.status || '').toLowerCase();
        const rank = (e.rank || '').toLowerCase();
        return eventType.includes(q) || dc.includes(q) || serverType.includes(q) ||
            ipAddress.includes(q) || status.includes(q) || rank.includes(q);
    });
}

export function renderEvents() {
    const events = window.appData?.events || [];
    const sortedEvents = sortEventsByPriority(events);
    const searchQuery = (window.appData?.eventSearchQuery || '').trim();
    const filteredEvents = filterEventsBySearch(sortedEvents, searchQuery);

    const rankFilter = window.appData?.eventFilterRank || 'all';
    const statusFilter = window.appData?.eventFilterStatus || 'open_and_inprogress';
    const assignedFilter = window.appData?.eventFilterAssignedUserId || 'all';
    const sreUsers = getSreUsers();

    const page = window.appData?.eventPage ?? 1;
    const pageSize = window.appData?.eventPageSize ?? 20;
    const total = window.appData?.eventTotal ?? 0;
    const maxPage = Math.max(1, Math.ceil(total / pageSize));
    const canPrev = page > 1;
    const canNext = page < maxPage;

    return `
        <div class="page-header events-page-header">
            <h1 class="page-title">Events Tracking</h1>
        </div>
        <div class="events-toolbar">
            <div class="events-search-wrap">
                ${SEARCH_ICON}
                <input type="text" class="events-search-input" id="eventSearchInput" placeholder="Search events..." value="${escapeAttr(searchQuery)}" oninput="window.setEventSearch(this.value)" aria-label="Search events">
            </div>
            <div class="events-filter-bar">
                <div class="events-filter-wrap events-filter-severity">
                    ${FILTER_ICON}
                    <select class="form-select events-filter-select" id="eventFilterRank" onchange="window.changeEventFilter('rank', this.value)">
                        <option value="all">All Severity</option>
                        ${RANK_OPTIONS.map(r => `<option value="${r}" ${rankFilter === r ? 'selected' : ''}>${r}</option>`).join('')}
                    </select>
                </div>
                <select class="form-select events-filter-select" id="eventFilterStatus" onchange="window.changeEventFilter('status', this.value)">
                    <option value="all">All</option>
                    ${STATUS_OPTIONS.map(s => `<option value="${s.value}" ${statusFilter === s.value ? 'selected' : ''}>${s.label}</option>`).join('')}
                </select>
                <select class="form-select events-filter-select" id="eventFilterAssignedUser" onchange="window.changeEventFilter('assignedUserId', this.value)">
                    <option value="all">All Users</option>
                    ${sreUsers.map(u => `<option value="${u.id}" ${String(assignedFilter) === String(u.id) ? 'selected' : ''}>${u.username}</option>`).join('')}
                </select>
            </div>
        </div>

        <div class="events-grid">
            ${filteredEvents.length > 0
                ? filteredEvents.map(event => createEventCard(event)).join('')
                : `
                    <div class="empty-state">
                        <div class="empty-state-icon">
                            <svg width="40" height="40" viewBox="0 0 20 20" fill="currentColor">
                                <path d="M10 2a6 6 0 00-6 6v3.586l-.707.707A1 1 0 004 14h12a1 1 0 00.707-1.707L16 11.586V8a6 6 0 00-6-6zM10 18a3 3 0 01-3-3h6a3 3 0 01-3 3z"/>
                            </svg>
                        </div>
                        <div class="empty-state-title">No Events</div>
                        <div class="empty-state-text">There are no events to display at this time.</div>
                    </div>
                `
            }
        </div>
        ${filteredEvents.length === 0 && sortedEvents.length > 0 ? '<p class="events-search-no-match">No events match your search on this page.</p>' : ''}

        <div class="events-pagination">
            <button type="button" class="events-pagination-btn" onclick="window.goToEventsPage(-1)" ${!canPrev ? 'disabled' : ''}><span class="events-pagination-chevron">‹</span> Previous</button>
            <span class="events-page-num">${page}</span>
            <button type="button" class="events-pagination-btn" onclick="window.goToEventsPage(1)" ${!canNext ? 'disabled' : ''}>Next <span class="events-pagination-chevron">›</span></button>
        </div>
    `;
}

function sortEventsByPriority(events) {
    // Sort purely by timestamp (newest first)
    return [...events].sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp));
}
