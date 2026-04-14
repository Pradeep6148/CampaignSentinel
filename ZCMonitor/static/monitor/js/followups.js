import { createFollowupItem, openModal, closeModal } from './ui-components.js';

const API_BASE = '/monitor';
const STATUS_OPTIONS = [
    { value: 'all', label: 'All Status' },
    { value: 'Open', label: 'Open' },
    { value: 'In Progress', label: 'In Progress' },
    { value: 'Completed', label: 'Completed' }
];

function authHeaders() {
    const h = { 'Content-Type': 'application/json' };
    const name = 'csrftoken';
    const cookies = document.cookie.split(';');
    for (let i = 0; i < cookies.length; i++) {
        const parts = cookies[i].trim().split('=');
        if (parts[0] === name) {
            h['X-CSRFToken'] = parts.slice(1).join('=').trim();
            break;
        }
    }
    return h;
}

export function renderFollowups() {
    const followups = window.appData.followups || [];
    const users = window.appData.users || [];
    const assignedFilter = window.appData.followupFilterAssignedTo || 'all';
    const statusFilter = window.appData.followupFilterStatus || 'all';
    const total = window.appData.followupTotal ?? followups.length;

    return `
        <div class="page-header">
            <div>
                <h1 class="page-title">Followups</h1>
                <div class="page-subtitle">${total} items · Track and manage your team's tasks</div>
            </div>
            <button class="btn btn-primary" onclick="window.showAddFollowupModal()">
                <svg width="20" height="20" viewBox="0 0 20 20" fill="currentColor">
                    <path fill-rule="evenodd" d="M10 3a1 1 0 011 1v5h5a1 1 0 110 2h-5v5a1 1 0 11-2 0v-5H4a1 1 0 110-2h5V4a1 1 0 011-1z"/>
                </svg>
                Add Followup
            </button>
        </div>

        <div class="followups-toolbar">
            <div class="followups-filter-bar">
                <div class="followups-filter-wrap">
                    <label class="followups-filter-label" for="followupFilterAssignedTo">Assigned To</label>
                    <select class="form-select followups-filter-select" id="followupFilterAssignedTo" onchange="window.changeFollowupFilter('assigned_to', this.value)">
                        <option value="all">All Users</option>
                        ${(users || []).map(u => `<option value="${u.id}" ${String(assignedFilter) === String(u.id) ? 'selected' : ''}>${u.username || u.id}</option>`).join('')}
                    </select>
                </div>
                <div class="followups-filter-wrap">
                    <label class="followups-filter-label" for="followupFilterStatus">Status</label>
                    <select class="form-select followups-filter-select" id="followupFilterStatus" onchange="window.changeFollowupFilter('status', this.value)">
                        ${STATUS_OPTIONS.map(s => `<option value="${s.value}" ${statusFilter === s.value ? 'selected' : ''}>${s.label}</option>`).join('')}
                    </select>
                </div>
            </div>
        </div>

        <div class="followups-grid-wrap">
            ${followups.length > 0 ? `
                <div class="followups-grid">
                    ${followups.map(followup => createFollowupItem(followup)).join('')}
                </div>
            ` : `
                <div class="empty-state">
                    <div class="empty-state-icon">
                        <svg width="40" height="40" viewBox="0 0 20 20" fill="currentColor">
                            <path fill-rule="evenodd" d="M6 2a1 1 0 00-1 1v1H4a2 2 0 00-2 2v10a2 2 0 002 2h12a2 2 0 002-2V6a2 2 0 00-2-2h-1V3a1 1 0 10-2 0v1H7V3a1 1 0 00-1-1zm0 5a1 1 0 000 2h8a1 1 0 100-2H6z"/>
                        </svg>
                    </div>
                    <div class="empty-state-title">No Followups</div>
                    <div class="empty-state-text">Click "Add Followup" to create your first followup item, or adjust filters.</div>
                </div>
            `}
        </div>
    `;
}

export function showAddFollowupModal() {
    const users = Array.isArray(window.appData.users) ? window.appData.users : [];
    const today = new Date().toISOString().split('T')[0];

    const content = `
        <form id="addFollowupForm">
            <div class="form-group">
                <label class="form-label">Title</label>
                <input type="text" class="form-input" name="title" required>
            </div>

            <div class="form-group">
                <label class="form-label">Originating Team</label>
                <select class="form-select" name="team" required>
                    <option value="">Select Team</option>
                    <option value="Zorro">Zorro</option>
                    <option value="SAS">SAS</option>
                </select>
            </div>

            <div class="form-group">
                <label class="form-label">Description</label>
                <textarea class="form-textarea" name="description" required></textarea>
            </div>

            <div class="form-group">
                <label class="form-label">Assigned To</label>
                <select class="form-select" name="followedBy">
                    <option value="">Select User</option>
                    ${users.map(user => `<option value="${user.id}">${user.username || user.email || user.id}</option>`).join('')}
                </select>
            </div>

            <div class="form-group">
                <label class="form-label">ETA</label>
                <input type="date" class="form-input" name="eta" min="${new Date().toISOString().split('T')[0]}" required>
            </div>

            <div class="modal-footer">
                <button type="button" class="btn btn-secondary" onclick="window.closeModal()">Cancel</button>
                <button type="submit" class="btn btn-primary">Add Followup</button>
            </div>
        </form>
    `;

    openModal('Add New Followup', content);

    setTimeout(() => {
        const form = document.getElementById('addFollowupForm');
        if (form) form.addEventListener('submit', handleAddFollowup);
    }, 0);
}

async function handleAddFollowup(e) {
    e.preventDefault();
    const form = e.target;
    const formData = new FormData(form);
    const payload = {
        title: formData.get('title'),
        team: formData.get('team'),
        description: formData.get('description') || '',
        eta: formData.get('eta'),
        followedBy: formData.get('followedBy') || null
    };
    if (!payload.title || !payload.team || !payload.eta) return;
    try {
        const response = await fetch(`${API_BASE}/followups`, {
            method: 'POST',
            credentials: 'include',
            headers: authHeaders(),
            body: JSON.stringify(payload)
        });
        const data = await response.json();
        if (!response.ok) throw new Error(data.error || 'Failed to create followup');
        closeModal();
        if (window.fetchFollowupsFromBackend) window.fetchFollowupsFromBackend(1);
    } catch (err) {
        console.error(err);
        alert(err.message || 'Failed to create followup');
    }
}

function escapeAttr(s) {
    if (s == null) return '';
    return String(s).replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

export function showEditFollowupModal(followupId) {
    const followup = window.appData.followups.find(f => String(f.id) === String(followupId));
    if (!followup) return;
    const users = Array.isArray(window.appData.users) ? window.appData.users : [];
    const etaStr = followup.eta ? (followup.eta.slice ? followup.eta.slice(0, 10) : followup.eta) : '';

    const content = `
        <form id="editFollowupForm" data-followup-id="${followup.id}">
            <div class="form-group">
                <label class="form-label">Title</label>
                <input type="text" class="form-input" name="title" value="${escapeAttr(followup.title)}" required>
            </div>

            <div class="form-group">
                <label class="form-label">Originating Team</label>
                <select class="form-select" name="team" required>
                    <option value="">Select Team</option>
                    <option value="Zorro" ${followup.team === 'Zorro' ? 'selected' : ''}>Zorro</option>
                    <option value="SAS" ${followup.team === 'SAS' ? 'selected' : ''}>SAS</option>
                </select>
            </div>

            <div class="form-group">
                <label class="form-label">Description</label>
                <textarea class="form-textarea" name="description">${escapeAttr(followup.description)}</textarea>
            </div>

            <div class="form-group">
                <label class="form-label">Assigned To</label>
                <select class="form-select" name="followedBy">
                    <option value="">Select User</option>
                    ${users.map(user => `<option value="${user.id}" ${String(followup.assigned_to ?? followup.assignedUserId ?? '') === String(user.id) ? 'selected' : ''}>${user.username}</option>`).join('')}
                </select>
            </div>

            <div class="form-group">
                <label class="form-label">ETA</label>
                <input type="date" class="form-input" name="eta" value="${etaStr}" required>
            </div>

            <div class="form-group">
                <label class="form-label">Status</label>
                <select class="form-select" name="status">
                    <option value="Open" ${followup.status === 'Open' ? 'selected' : ''}>Open</option>
                    <option value="In Progress" ${followup.status === 'In Progress' ? 'selected' : ''}>In Progress</option>
                    <option value="Completed" ${followup.status === 'Completed' ? 'selected' : ''}>Completed</option>
                </select>
            </div>

            <div class="modal-footer">
                <button type="button" class="btn btn-secondary" onclick="window.closeModal()">Cancel</button>
                <button type="submit" class="btn btn-primary">Save</button>
            </div>
        </form>
    `;

    openModal('Edit Followup', content);

    setTimeout(() => {
        const form = document.getElementById('editFollowupForm');
        if (form) form.addEventListener('submit', handleEditFollowup);
    }, 0);
}

async function handleEditFollowup(e) {
    e.preventDefault();
    const form = e.target;
    const id = form.getAttribute('data-followup-id');
    const formData = new FormData(form);
    const payload = {
        title: formData.get('title'),
        team: formData.get('team'),
        description: formData.get('description') || '',
        eta: formData.get('eta'),
        status: formData.get('status') || 'Open',
        followedBy: formData.get('followedBy') || null
    };
    try {
        const response = await fetch(`${API_BASE}/followups/${id}`, {
            method: 'PUT',
            credentials: 'include',
            headers: authHeaders(),
            body: JSON.stringify(payload)
        });
        const data = await response.json();
        if (!response.ok) throw new Error(data.error || 'Failed to update followup');
        closeModal();
        if (window.fetchFollowupsFromBackend) window.fetchFollowupsFromBackend(window.appData.followupPage);
    } catch (err) {
        console.error(err);
        alert(err.message || 'Failed to update followup');
    }
}

export async function updateFollowupStatus(followupId, status) {
    try {
        const response = await fetch(`${API_BASE}/followups/${followupId}`, {
            method: 'PUT',
            credentials: 'include',
            headers: authHeaders(),
            body: JSON.stringify({ status })
        });
        if (!response.ok) {
            const data = await response.json().catch(() => ({}));
            throw new Error(data.error || 'Failed to update status');
        }
        const followup = window.appData.followups.find(f => String(f.id) === String(followupId));
        if (followup) followup.status = status;
        if (window.renderCurrentTab) window.renderCurrentTab();
    } catch (err) {
        console.error(err);
        alert(err.message || 'Failed to update status');
    }
}
