// UI Components - Reusable component functions

const LOCAL_USER_AVATARS = {
    pradeep: '/static/monitor/img/pradeep.png',
    chelin: '/static/monitor/img/chelin.png',
};

function getLocalAvatarForUsername(username) {
    const name = String(username || '').trim().toLowerCase();
    if (!name) return '';
    const firstName = name.split(/\s+/)[0];
    return LOCAL_USER_AVATARS[name] || LOCAL_USER_AVATARS[firstName] || '';
}

export function createAvatar(user, size = 'default') {
    const sizeClass = size === 'large' ? 'avatar-lg' : '';
    const avatarUrl =
        (user?.username ? getLocalAvatarForUsername(user.username) : '') ||
        (user?.username ? getDefaultAvatarForUsername(user.username) : null) ||
        user?.avatar;
    if (avatarUrl) {
        return `<div class="avatar ${sizeClass}"><img src="${avatarUrl}" alt="${user.username || ''}"></div>`;
    }
    const initials = (user?.username || '?').substring(0, 2).toUpperCase();
    return `<div class="avatar ${sizeClass}">${initials}</div>`;
}

export function createAvatarWithBadge(user, count) {
    const avatarUrl =
        (user?.username ? getLocalAvatarForUsername(user.username) : '') ||
        (user?.username ? getDefaultAvatarForUsername(user.username) : null) ||
        user?.avatar;
    const avatarHtml = avatarUrl
        ? `<img src="${avatarUrl}" alt="${user.username || ''}">`
        : (user?.username || '?').substring(0, 2).toUpperCase();

    return `
        <div class="avatar-with-badge">
            <div class="avatar avatar-lg">${avatarHtml}</div>
            <div class="avatar-badge">${count}</div>
        </div>
    `;
}

export function createBadge(text, type = 'info') {
    return `<span class="badge badge-${type}">${text}</span>`;
}

export function createStatCard(label, value, icon) {
    return `
        <div class="stat-card">
            <div class="stat-icon">${icon}</div>
            <div class="stat-label">${label}</div>
            <div class="stat-value">${value}</div>
        </div>
    `;
}

export function createEventCard(event) {
    const priorityClass = `priority-${event.rank.toLowerCase()}`;
    const priorityBadge = createBadge(event.rank, event.rank.toLowerCase());
    const serverIcon = event.serverType === 'AppServer'
        ? '<svg width="24" height="24" viewBox="0 0 20 20" fill="currentColor"><path fill-rule="evenodd" d="M2 5a2 2 0 012-2h12a2 2 0 012 2v10a2 2 0 01-2 2H4a2 2 0 01-2-2V5zm3.293 1.293a1 1 0 011.414 0l3 3a1 1 0 010 1.414l-3 3a1 1 0 01-1.414-1.414L7.586 10 5.293 7.707a1 1 0 010-1.414zM11 12a1 1 0 100 2h3a1 1 0 100-2h-3z"/></svg>'
        : '<svg width="24" height="24" viewBox="0 0 20 20" fill="currentColor"><path d="M3 12v3c0 1.657 3.134 3 7 3s7-1.343 7-3v-3c0 1.657-3.134 3-7 3s-7-1.343-7-3z"/><path d="M3 7v3c0 1.657 3.134 3 7 3s7-1.343 7-3V7c0 1.657-3.134 3-7 3S3 8.657 3 7z"/><path d="M17 5c0 1.657-3.134 3-7 3S3 6.657 3 5s3.134-3 7-3 7 1.343 7 3z"/></svg>';

    const eventTime = formatEventDateTime(new Date(event.timestamp));
    const eventIdDisplay = event.eventId != null ? event.eventId : event.id;
    const user = getUserById(event.assignedUserId);
    const avatar = createAvatar(user);

    return `
        <div class="event-card ${priorityClass}" data-event-id="${event.id}">
            <div class="event-icon ${priorityClass}">
                ${serverIcon}
            </div>
            <div class="event-content">
                <div class="event-header">
                    <div>
                        <div class="event-title">${event.eventType}</div>
                    </div>
                    ${priorityBadge}
                </div>
                <div class="event-meta">
                    <div class="event-meta-item">
                        <span class="event-id-pill">#${eventIdDisplay}</span>
                    </div>
                    <div class="event-meta-item">
                        <svg width="16" height="16" viewBox="0 0 20 20" fill="currentColor">
                            <path fill-rule="evenodd" d="M5.05 4.05a7 7 0 119.9 9.9L10 18.9l-4.95-4.95a7 7 0 010-9.9zM10 11a2 2 0 100-4 2 2 0 000 4z"/>
                        </svg>
                        ${event.dc}
                    </div>
                    <div class="event-meta-item">
                        <svg width="16" height="16" viewBox="0 0 20 20" fill="currentColor">
                            <path fill-rule="evenodd" d="M12.395 2.553a1 1 0 00-1.45-.385c-.345.23-.614.558-.822.88-.214.33-.403.713-.57 1.116-.334.804-.614 1.768-.84 2.734a31.365 31.365 0 00-.613 3.58 2.64 2.64 0 01-.945-1.067c-.328-.68-.398-1.534-.398-2.654A1 1 0 005.05 6.05 6.981 6.981 0 003 11a7 7 0 1011.95-4.95c-.592-.591-.98-.985-1.348-1.467-.363-.476-.724-1.063-1.207-2.03zM12.12 15.12A3 3 0 017 13s.879.5 2.5.5c0-1 .5-4 1.25-4.5.5 1 .786 1.293 1.371 1.879A2.99 2.99 0 0113 13a2.99 2.99 0 01-.879 2.121z"/>
                        </svg>
                        ${event.serverType}
                    </div>
                    <div class="event-meta-item">
                        <svg width="16" height="16" viewBox="0 0 20 20" fill="currentColor">
                            <path fill-rule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm1-12a1 1 0 10-2 0v4a1 1 0 00.293.707l2.828 2.829a1 1 0 101.415-1.415L11 9.586V6z"/>
                        </svg>
                        ${eventTime}
                    </div>
                    <div class="event-meta-item">
                        ${event.ipAddress}
                    </div>
                    ${event.MI ? `<div class="event-meta-item mi-link" onclick="window.open('${event.MI}', '_blank')">MI</div>` : ''}

                </div>
                <div class="event-actions">
                    ${avatar}
                    <select class="form-select" style="width: auto;" onchange="window.updateEventStatus('${event.id}', this.value)">
                        <option value="Open" ${event.status === 'Open' ? 'selected' : ''}>Open</option>
                        <option value="In Progress" ${event.status === 'In Progress' ? 'selected' : ''}>In Progress</option>
                        <option value="Closed" ${event.status === 'Closed' ? 'selected' : ''}>Closed</option>
                    </select>
                    <button class="btn btn-secondary btn-sm" onclick="window.openComments('event', '${event.id}')">
                        <svg width="16" height="16" viewBox="0 0 20 20" fill="currentColor">
                            <path fill-rule="evenodd" d="M18 10c0 3.866-3.582 7-8 7a8.841 8.841 0 01-4.083-.98L2 17l1.338-3.123C2.493 12.767 2 11.434 2 10c0-3.866 3.582-7 8-7s8 3.134 8 7zM7 9H5v2h2V9zm8 0h-2v2h2V9zM9 9h2v2H9V9z"/>
                        </svg>
                        Comments
                    </button>
                </div>
            </div>
        </div>
    `;
}

export function createFollowupItem(followup) {
    const assignedId = followup.assigned_to ?? followup.assignedUserId ?? followup.followedBy;
    const user = getUserById(assignedId);
    const avatar = createAvatar(user);
    const assignedName = user?.username || 'Unassigned';
    const priorityRaw = String(followup.priority || 'Low').trim();
    const p = priorityRaw.toLowerCase();
    const priorityClass = p.includes('crit') ? 'critical' : (p.includes('high') ? 'high' : (p.includes('medium') ? 'medium' : 'low'));
    const teamSlug = String(followup.team || '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
    const fuId = followup.id != null ? `FU-${followup.id}` : 'FU';
    const EDIT_SMALL_ICON = '<i class="fa-solid fa-pencil" aria-hidden="true"></i>';
    const COMMENT_SMALL_ICON = '<i class="fa-regular fa-comment" aria-hidden="true"></i>';
    const DELETE_SMALL_ICON = '<i class="fa-solid fa-trash" aria-hidden="true"></i>';
    const TAG_ICON = '<i class="fa-solid fa-tag" aria-hidden="true"></i>';

    return `
        <article class="followup-card-item">
            <div class="followup-card-topline">
                <div class="followup-card-topline-left">
                    <span class="followup-id-text">${escapeHtml(fuId)}</span>
                    <span class="followup-priority-pill followup-priority-${priorityClass}">${escapeHtml(priorityRaw.toLowerCase())}</span>
                </div>
                <button class="followup-more-btn" aria-label="More options" title="More">
                    <svg width="14" height="14" viewBox="0 0 20 20" fill="currentColor" aria-hidden="true">
                        <path d="M10 6a1.5 1.5 0 110-3 1.5 1.5 0 010 3zm0 5.5a1.5 1.5 0 110-3 1.5 1.5 0 010 3zM11.5 15.5a1.5 1.5 0 11-3 0 1.5 1.5 0 013 0z"/>
                    </svg>
                </button>
            </div>

            <div class="followup-card-head">
                <div class="followup-title" data-full="${escapeHtml(followup.title || '')}" title="${escapeHtml(followup.title || '')}">${escapeHtml(followup.title || '')}</div>
            </div>

            <div class="followup-description" data-full="${escapeHtml(followup.description || '')}" title="${escapeHtml(followup.description || '')}">${escapeHtml(followup.description || '')}</div>

            <div class="followup-card-meta">
                <div class="followup-card-tags">
                    <span class="followup-team-chip followup-team-${teamSlug}">${TAG_ICON}<span>${escapeHtml(followup.team || '')}</span></span>
                </div>
                <div class="followup-card-eta">
                    <svg width="14" height="14" viewBox="0 0 20 20" fill="currentColor" aria-hidden="true">
                        <path fill-rule="evenodd" d="M6 2a1 1 0 10-2 0v1H3a2 2 0 00-2 2v2h18V5a2 2 0 00-2-2h-1V2a1 1 0 10-2 0v1H6V2zM19 9H1v8a2 2 0 002 2h14a2 2 0 002-2V9z" clip-rule="evenodd"/>
                    </svg>
                    <span>${formatDate(followup.eta)}</span>
                </div>
            </div>

            <div class="followup-card-divider"></div>

            <div class="followup-card-footer">
                <div class="followup-card-assignee">
                    ${avatar}
                    <span>${escapeHtml(assignedName)}</span>
                </div>
                <div class="followup-card-actions">
                    <button class="followup-icon-btn" onclick="window.showEditFollowupModal(${followup.id})" title="Edit">${EDIT_SMALL_ICON}</button>
                    <button class="followup-icon-btn" onclick="window.openComments('followup', '${followup.id}')" title="Comments">${COMMENT_SMALL_ICON}</button>
                    <button class="followup-icon-btn followup-delete-btn" onclick="window.deleteFollowup(${followup.id})" title="Delete">${DELETE_SMALL_ICON}</button>
                </div>
            </div>
        </article>
    `;
}

export function createUserRow(user) {
    const avatar = createAvatar(user);
    const roleBadge = createBadge(user.role, user.role === 'Admin' ? 'high' : user.role === 'Moderator' ? 'medium' : 'info');

    return `
        <tr>
            <td>
                <div style="display: flex; align-items: center; gap: 12px;">
                    ${avatar}
                    <span style="font-weight: 600;">${user.username}</span>
                </div>
            </td>
            <td>${roleBadge}</td>
            <td>${user.email || 'N/A'}</td>
        </tr>
    `;
}

const REPLY_ICON = '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 10h10a8 8 0 0 1 8 8v2M3 10l6 6M3 10l6-6"/></svg>';
const EDIT_ICON = '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/></svg>';
const DELETE_ICON = '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 6h18"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6"/><path d="M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/><line x1="10" y1="11" x2="10" y2="17"/><line x1="14" y1="11" x2="14" y2="17"/></svg>';

/** Build one comment node. Flat list: replies are separate items; use parentAuthor/parentCreatedAt/parentContent for reply bubble. */
export function createCommentItem(comment, options = {}) {
    if (!comment || typeof comment !== 'object') return '';
    const currentUserId = options.currentUserId != null ? options.currentUserId : (window.appData && window.appData.currentUserId);
    const isReply = !!(comment.parentId != null && (comment.parentAuthor != null || comment.parentContent != null));
    const user = comment.user || getUserById(comment.userId);
    const avatar = createAvatar(user);
    const timestamp = comment.created_at || comment.timestamp;
    const timeDisplay = timestamp ? formatCommentTime(timestamp) : '';
    const content = comment.content != null ? comment.content : (comment.text != null ? comment.text : '');
    const msgId = comment.id != null ? comment.id : comment.msg_id;
    const canEdit = currentUserId != null && (comment.userId === currentUserId || (user && user.id === currentUserId));
    const replyBubbleClass = isReply ? ' comment-item--reply-bubble' : '';
    const editHandler = options.commentType === 'followup' ? 'window.editFollowupComment' : 'window.editEventComment';
    const editBtn = canEdit
        ? `<button type="button" class="comment-action-icon" title="Edit" onclick="${editHandler}(${msgId})">${EDIT_ICON}</button>`
        : '';
    const replyBtn = options.allowReply !== false
        ? `<button type="button" class="comment-action-icon" title="Reply" onclick="window.startReplyToComment(${msgId})">${REPLY_ICON}</button>`
        : '';

    const quotedBlock = isReply && (comment.parentAuthor != null || comment.parentContent != null) ? (() => {
        const parentName = comment.parentAuthor != null ? comment.parentAuthor : 'Unknown';
        const parentTime = comment.parentCreatedAt ? formatCommentTime(comment.parentCreatedAt) : '';
        const parentContent = comment.parentContent != null ? comment.parentContent : '';
        return `
            <div class="comment-reply-quoted">
                <div class="comment-reply-quoted-header">
                    <span class="comment-reply-icon">${REPLY_ICON}</span>
                    <span class="comment-reply-quoted-author">${escapeHtml(parentName)}</span>
                    <span class="comment-reply-quoted-time">${escapeHtml(parentTime)}</span>
                </div>
                <div class="comment-reply-quoted-text">${escapeHtml(parentContent)}</div>
            </div>
        `;
    })() : '';

    const contentBlock = quotedBlock
        ? `<div class="comment-reply-content">${escapeHtml(content)}</div>`
        : `<div class="comment-text">${escapeHtml(content)}</div>`;

    return `
        <div class="comment-item${replyBubbleClass}" data-msg-id="${msgId}">
            <div class="comment-header">
                ${avatar}
                <div style="flex: 1;">
                    <div class="comment-author">${(user && user.username) || 'Unknown'}</div>
                    <div class="comment-time">${timeDisplay}</div>
                </div>
                <div class="comment-actions">${replyBtn} ${editBtn}</div>
            </div>
            ${quotedBlock}
            ${contentBlock}
        </div>
    `;
}
function escapeHtml(s) {
    if (s == null) return '';
    const div = document.createElement('div');
    div.textContent = s;
    return div.innerHTML;
}

/** Format date as hh:mm DD Mon (e.g. 14:30 19 Feb) for event cards */
export function formatEventDateTime(date) {
    const d = new Date(date);
    const hours = String(d.getHours()).padStart(2, '0');
    const minutes = String(d.getMinutes()).padStart(2, '0');
    const day = d.getDate();
    const month = d.toLocaleDateString('en-US', { month: 'short' });
    return `${hours}:${minutes} ${day} ${month}`;
}

/** Format comment timestamp: if today show only hh:mm, else hh:mm DD Mon (e.g. 15:08 12 Mar) */
export function formatCommentTime(timestamp) {
    if (!timestamp) return '';
    const d = new Date(timestamp);
    const now = new Date();
    const hours = String(d.getHours()).padStart(2, '0');
    const minutes = String(d.getMinutes()).padStart(2, '0');
    const isToday = d.getDate() === now.getDate() &&
        d.getMonth() === now.getMonth() &&
        d.getFullYear() === now.getFullYear();
    if (isToday) return `${hours}:${minutes}`;
    const day = d.getDate();
    const month = d.toLocaleDateString('en-US', { month: 'short' });
    return `${hours}:${minutes} ${day} ${month}`;
}

export function formatTimeAgo(date) {
    const seconds = Math.floor((new Date() - date) / 1000);

    if (seconds < 60) return 'Just now';
    const minutes = Math.floor(seconds / 60);
    if (minutes < 60) return `${minutes}m ago`;
    const hours = Math.floor(minutes / 60);
    if (hours < 24) return `${hours}h ago`;
    const days = Math.floor(hours / 24);
    if (days < 7) return `${days}d ago`;
    const weeks = Math.floor(days / 7);
    return `${weeks}w ago`;
}

export function formatDate(dateString) {
    const date = new Date(dateString);
    const options = { month: 'short', day: 'numeric', year: 'numeric' };
    return date.toLocaleDateString('en-US', options);
}

function normalizeName(name) {
    if (name == null) return '';
    return String(name).toLowerCase().replace(/[^a-z]/g, '');
}

function getDefaultAvatarForUsername(name) {
    const n = typeof name === 'string' ? normalizeName(name) : (name != null && typeof name === 'number' ? '' : '');
    if (n === 'pradeep') return '/static/monitor/img/pradeep.png';
    if (n === 'chelin') return '/static/monitor/img/chelin.png';
    return null;
}

export function getUserById(userId) {
    const users = window.appData?.users || [];
    const user = users.find(u =>
        u.id == userId ||
        normalizeName(u.username) === normalizeName(userId)
    );
    if (user) {
        const avatar = getDefaultAvatarForUsername(user.username) || user.avatar || null;
        return { ...user, avatar };
    }
    const displayName = typeof userId === 'string' ? userId : (typeof userId === 'number' ? 'Unknown' : 'Unknown');
    const fallbackAvatar = getDefaultAvatarForUsername(userId);
    return { id: userId, username: displayName, avatar: fallbackAvatar };
}

export function openModal(title, content) {
    const modalContent = document.getElementById('modalContent');
    modalContent.innerHTML = `
        <div class="modal-header">
            <h2 class="modal-title">${title}</h2>
            <button class="modal-close" onclick="window.closeModal()">
                <svg width="20" height="20" viewBox="0 0 20 20" fill="currentColor">
                    <path fill-rule="evenodd" d="M4.293 4.293a1 1 0 011.414 0L10 8.586l4.293-4.293a1 1 0 111.414 1.414L11.414 10l4.293 4.293a1 1 0 01-1.414 1.414L10 11.414l-4.293 4.293a1 1 0 01-1.414-1.414L8.586 10 4.293 5.707a1 1 0 010-1.414z"/>
                </svg>
            </button>
        </div>
        ${content}
    `;
    document.getElementById('modalOverlay').classList.add('open');
    document.getElementById('modal').classList.add('open');
}

export function closeModal() {
    const modalEl = document.getElementById('modal');
    if (modalEl) modalEl.classList.remove('modal--ops');
    document.getElementById('modalOverlay').classList.remove('open');
    if (modalEl) modalEl.classList.remove('open');
}

export function openDrawer() {
    document.getElementById('drawerOverlay').classList.add('open');
    document.getElementById('commentDrawer').classList.add('open');
    document.body.classList.add('drawer-open');
}

export function closeDrawer() {
    document.getElementById('drawerOverlay').classList.remove('open');
    document.getElementById('commentDrawer').classList.remove('open');
    document.body.classList.remove('drawer-open');
}
