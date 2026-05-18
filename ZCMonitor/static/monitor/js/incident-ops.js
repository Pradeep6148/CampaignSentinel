import { openModal, closeModal } from './ui-components.js';

const API_BASE = '/monitor';

const DC_OPTIONS = ['US', 'IN', 'EU', 'JP', 'CA', 'SA', 'CN', 'INEC', 'AU', 'UBI', 'CT'];
const PRODUCT_OPTIONS = ['Campaign', 'MA'];
const SEVERITY_OPTIONS = ['High', 'Medium', 'Low'];
const OWNER_OPTIONS = ['Chelin', 'Pradeep'];
const MODULE_OPTIONS = ['SMS', 'Server', 'Client', 'Contacts', 'PageSense', 'Journey', 'Sending'];
const STATUS_OPTIONS = ['Open', 'Inprogress', 'Completed'];
const IMPACT_OPTIONS = ['Product level', 'DC level', 'Cluster level'];

const SUBTAB_LABELS = {
  prd: 'PRD',
  incidents: 'Incidents',
  operations: 'Operations',
  tickets: 'Tickets',
};

const LIST_PATH = {
  prd: 'incident-ops/prd',
  incidents: 'incident-ops/incidents',
  operations: 'incident-ops/operations',
  tickets: 'incident-ops/tickets',
};

function esc(s) {
  return String(s ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function escAttr(s) {
  return esc(s).replace(/'/g, '&#39;');
}

function sevClass(sev) {
  const x = String(sev || '').toLowerCase();
  if (x === 'high') return 'ops-sev ops-sev--high';
  if (x === 'low') return 'ops-sev ops-sev--low';
  return 'ops-sev ops-sev--medium';
}

function optionsHtml(arr, selected) {
  return arr
    .map((v) => `<option value="${escAttr(v)}" ${String(v) === String(selected) ? 'selected' : ''}>${esc(v)}</option>`)
    .join('');
}

function formatDt(iso) {
  if (!iso) return '—';
  try {
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return esc(iso);
    return esc(d.toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' }));
  } catch {
    return esc(iso);
  }
}

function multipartHeaders() {
  const h = {};
  const t = typeof window.getCsrfToken === 'function' ? window.getCsrfToken() : '';
  if (t) h['X-CSRFToken'] = t;
  return h;
}

async function jsonHeaders() {
  const h = { 'Content-Type': 'application/json' };
  const t = typeof window.getCsrfToken === 'function' ? window.getCsrfToken() : '';
  if (t) h['X-CSRFToken'] = t;
  return h;
}

export async function loadIncidentOpsData() {
  const sub = window.appData.incidentOpsSubTab || 'prd';
  const status = window.appData.incidentOpsStatusFilter || 'all';
  const path = LIST_PATH[sub];
  if (!path) return;
  const url = `${API_BASE}/${path}?status=${encodeURIComponent(status)}`;
  try {
    const res = await fetch(url, { credentials: 'include' });
    if (!res.ok) throw new Error(String(res.status));
    const data = await res.json();
    window.appData.incidentOpsItems = Array.isArray(data.items) ? data.items : [];
  } catch (e) {
    console.error('Incident ops fetch failed', e);
    window.appData.incidentOpsItems = [];
  }
}

function prdLikeCard(item, showImpact) {
  const sev = item.severity || 'Medium';
  const metaLine = `${esc(item.product || '')} · Owner: ${esc(item.prd_owner || '')}`;
  const impactHtml =
    showImpact && item.impact_level
      ? `<div class="ops-card-meta">Impact: ${esc(item.impact_level)}</div>`
      : '';
  return `
    <article class="ops-card" data-ops-kind="${esc(item.kind)}" data-ops-id="${item.id}">
      <div class="ops-card-top">
        <div class="ops-card-title">${esc(item.display_label || item.title)}</div>
        <span class="${sevClass(sev)}">${esc(sev)}</span>
      </div>
      <div class="ops-card-meta">${metaLine}</div>
      <div class="ops-card-tags">
        <span class="ops-tag">${esc(item.module || '')}</span>
        <span class="ops-tag">DC: ${esc(item.dc || '')}</span>
      </div>
      ${impactHtml}
      <div class="ops-card-footer">
        <select class="ops-status-select" data-ops-patch="1" data-kind="${esc(item.kind)}" data-id="${item.id}" aria-label="Status">
          ${STATUS_OPTIONS.map((s) => `<option value="${escAttr(s)}" ${item.status === s ? 'selected' : ''}>${esc(s)}</option>`).join('')}
        </select>
        <button type="button" class="ops-view-more" data-ops-view="1" data-kind="${esc(item.kind)}" data-id="${item.id}">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/><circle cx="12" cy="12" r="3"/></svg>
          View More
        </button>
      </div>
    </article>`;
}

function ticketCard(item) {
  const st = item.status === 'Closed' ? 'Closed' : 'Open';
  return `
    <article class="ops-card" data-ops-kind="ticket" data-ops-id="${item.id}">
      <div class="ops-card-top">
        <div class="ops-card-title">${esc(item.ticket_id || item.display_label)}</div>
        <span class="${st === 'Closed' ? 'ops-sev ops-sev--low' : 'ops-sev ops-sev--medium'}">${esc(st)}</span>
      </div>
      <div class="ops-card-meta">${esc(item.title || '')}</div>
      <div class="ops-card-tags">
        <span class="ops-tag">${esc(item.assigned_to || '')}</span>
        <span class="ops-tag">DC: ${esc(item.dc || '')}</span>
      </div>
      <div class="ops-card-meta">Assigned: ${formatDt(item.assigned_at)}</div>
      <div class="ops-card-footer">
        <select class="ops-status-select" data-ops-patch="1" data-kind="ticket" data-id="${item.id}" aria-label="Status">
          <option value="Open" ${st === 'Open' ? 'selected' : ''}>Open</option>
          <option value="Closed" ${st === 'Closed' ? 'selected' : ''}>Closed</option>
        </select>
        <button type="button" class="ops-view-more" data-ops-view="1" data-kind="ticket" data-id="${item.id}">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/><circle cx="12" cy="12" r="3"/></svg>
          View More
        </button>
      </div>
    </article>`;
}

function cardsHtml() {
  const sub = window.appData.incidentOpsSubTab || 'prd';
  const items = window.appData.incidentOpsItems || [];
  if (!items.length) {
    return `<div class="empty-state"><div class="empty-state-title">No items</div>
      <div class="empty-state-text">Use the Add button to create one, or change the status filter.</div></div>`;
  }
  if (sub === 'tickets') {
    return `<div class="ops-grid">${items.map((it) => ticketCard(it)).join('')}</div>`;
  }
  const showImpact = sub === 'incidents';
  return `<div class="ops-grid">${items.map((it) => prdLikeCard(it, showImpact)).join('')}</div>`;
}

function addButtonLabel() {
  const sub = window.appData.incidentOpsSubTab || 'prd';
  return `+ Add ${SUBTAB_LABELS[sub] || 'Item'}`;
}

export function renderIncidentOps() {
  const sub = window.appData.incidentOpsSubTab || 'prd';
  const items = window.appData.incidentOpsItems || [];
  const count = items.length;
  const filter = window.appData.incidentOpsStatusFilter || 'all';

  const subtabs = (['prd', 'incidents', 'operations', 'tickets']).map((k) => {
    const active = k === sub ? ' is-active' : '';
    return `<button type="button" class="ops-subtab${active}" data-ops-subtab="${k}">${esc(SUBTAB_LABELS[k])}</button>`;
  }).join('');

  const statusFilterOpts =
    sub === 'tickets'
      ? [
          { v: 'all', l: 'All Statuses' },
          { v: 'Open', l: 'Open' },
          { v: 'Closed', l: 'Closed' },
        ]
      : [{ v: 'all', l: 'All Statuses' }, ...STATUS_OPTIONS.map((s) => ({ v: s, l: s }))];
  const filterSelect = statusFilterOpts
    .map((o) => `<option value="${escAttr(o.v)}" ${filter === o.v ? 'selected' : ''}>${esc(o.l)}</option>`)
    .join('');

  return `
    <div class="ops-page incident-ops-page">
      <div class="ops-subtabs">${subtabs}</div>
      <div class="ops-toolbar">
        <div class="ops-toolbar-left">
          <span class="ops-filter-icon" aria-hidden="true">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M22 3H2l8 9v7l4 2v-9l8-9z"/></svg>
          </span>
          <select class="form-select" id="opsStatusFilter" style="min-width:160px">
            ${filterSelect}
          </select>
          <span class="ops-count">${count} item(s)</span>
        </div>
        <button type="button" class="ops-btn-add" id="opsBtnAdd">${esc(addButtonLabel())}</button>
      </div>
      ${window.appData.incidentOpsLoading ? '<div class="ops-loading">Loading…</div>' : cardsHtml()}
    </div>`;
}

function bindIncidentOpsPageOnce() {
  if (window.__opsPageBound) return;
  window.__opsPageBound = true;
  document.addEventListener('click', (e) => {
    const subBtn = e.target.closest('[data-ops-subtab]');
    if (subBtn) {
      const t = subBtn.getAttribute('data-ops-subtab');
      if (t && window.setIncidentOpsSubTab) window.setIncidentOpsSubTab(t);
      return;
    }
    const viewBtn = e.target.closest('[data-ops-view]');
    if (viewBtn) {
      const id = viewBtn.getAttribute('data-id');
      const kind = viewBtn.getAttribute('data-kind');
      if (id && kind && window.showIncidentOpsDetail) window.showIncidentOpsDetail(kind, id);
      return;
    }
    const addBtn = e.target.closest('#opsBtnAdd');
    if (addBtn && window.showIncidentOpsAddModal) window.showIncidentOpsAddModal();
  });

  document.addEventListener('change', (e) => {
    const sel = e.target.closest('#opsStatusFilter');
    if (sel) {
      window.appData.incidentOpsStatusFilter = sel.value;
      if (window.refreshIncidentOps) window.refreshIncidentOps();
      return;
    }
    const patch = e.target.closest('[data-ops-patch]');
    if (patch) {
      const id = patch.getAttribute('data-id');
      const kind = patch.getAttribute('data-kind');
      const status = patch.value;
      if (id && kind && window.patchIncidentOpsStatus) window.patchIncidentOpsStatus(kind, id, status);
    }
  });
}

function detailPath(kind, id) {
  if (kind === 'prd') return `incident-ops/prd/${id}`;
  if (kind === 'incident') return `incident-ops/incidents/${id}`;
  if (kind === 'operation') return `incident-ops/operations/${id}`;
  if (kind === 'ticket') return `incident-ops/tickets/${id}`;
  return null;
}

function buildDetailRows(d) {
  const rows = [];
  const push = (k, v) => rows.push(`<div class="ops-detail-row"><div class="ops-detail-k">${esc(k)}</div><div class="ops-detail-v">${v}</div></div>`);

  if (d.kind === 'ticket') {
    push('Ticket ID', esc(d.ticket_id));
    push('Title', esc(d.title));
    push('Description', esc(d.description || '—'));
    push('Assigned To', esc(d.assigned_to));
    push('DC', esc(d.dc));
    push('Status', esc(d.status));
    push('Assigned At', formatDt(d.assigned_at));
    push('Closed At', formatDt(d.closed_at));
    push('Comments', esc(d.comments || '—'));
  } else {
    push('Title', esc(d.display_label || d.title));
    push('Description', esc(d.description || '—'));
    push('Product', esc(d.product));
    push('DC', esc(d.dc));
    push('Severity', esc(d.severity));
    push('PRD Owner', esc(d.prd_owner));
    push('DRI', esc(d.dri || '—'));
    push('Module', esc(d.module));
    if (d.impact_level) push('Impact Level', esc(d.impact_level));
    push('Status', esc(d.status));
    push('ETA', formatDt(d.eta));
  }
  const att = Array.isArray(d.attachments) ? d.attachments : [];
  if (att.length) {
    const links = att
      .map((a) => `<a href="${escAttr(a.url)}" target="_blank" rel="noopener">${esc(a.filename || 'file')}</a>`)
      .join('<br>');
    push('Attachments', links);
  } else {
    push('Attachments', '—');
  }
  return `<div class="ops-detail-rows">${rows.join('')}</div>`;
}
function openOpsModal(title, bodyHtml) {
  const modalEl = document.getElementById('modal');
  if (modalEl) modalEl.classList.add('modal--ops');
  openModal(title, bodyHtml);
}

window.showIncidentOpsDetail = async function showIncidentOpsDetail(kind, id) {
  const path = detailPath(kind, id);
  if (!path) return;
  try {
    const res = await fetch(`${API_BASE}/${path}`, { credentials: 'include' });
    if (!res.ok) throw new Error(String(res.status));
    const d = await res.json();
    const title = d.display_label || d.title || d.ticket_id || 'Details';
    openOpsModal(
      esc(title),
      `<p class="ops-modal-sub">Full record</p>${buildDetailRows(d)}`
    );
  } catch (err) {
    console.error(err);
    openOpsModal('Details', '<p class="ops-modal-sub">Could not load item.</p>');
  }
};

function prdLikeFormFields(extraImpact) {
  const impactBlock = extraImpact
    ? `<div class="form-group"><label class="form-label">Impact Level</label><select class="form-select" name="impact_level" required autocomplete="off">${optionsHtml(IMPACT_OPTIONS, IMPACT_OPTIONS[0])}</select></div>`
    : '';
  return `
    <div class="ops-form-grid">
      <div class="form-group ops-form-full">
        <label class="form-label">Title</label>
        <input type="text" class="form-input" name="title" required autocomplete="off">
      </div>
      <div class="form-group ops-form-full">
        <label class="form-label">Description</label>
        <textarea class="form-textarea" name="description" rows="4" autocomplete="off"></textarea>
      </div>
      <div class="form-group">
        <label class="form-label">Product</label>
        <select class="form-select" name="product" autocomplete="off">${optionsHtml(PRODUCT_OPTIONS, 'Campaign')}</select>
      </div>
      <div class="form-group">
        <label class="form-label">DC</label>
        <select class="form-select" name="dc" autocomplete="off">${optionsHtml(DC_OPTIONS, 'US')}</select>
      </div>
      <div class="form-group">
        <label class="form-label">Severity</label>
        <select class="form-select" name="severity" autocomplete="off">${optionsHtml(SEVERITY_OPTIONS, 'Medium')}</select>
      </div>
      <div class="form-group">
        <label class="form-label">PRD Owner</label>
        <select class="form-select" name="prd_owner" autocomplete="off">${optionsHtml(OWNER_OPTIONS, 'Pradeep')}</select>
      </div>
      <div class="form-group">
        <label class="form-label">DRI</label>
        <input type="text" class="form-input" name="dri" placeholder="Name" autocomplete="off">
      </div>
      <div class="form-group">
        <label class="form-label">Module</label>
        <select class="form-select" name="module" autocomplete="off">${optionsHtml(MODULE_OPTIONS, 'Server')}</select>
      </div>
      ${impactBlock}
      <div class="form-group">
        <label class="form-label">Status</label>
        <select class="form-select" name="status" autocomplete="off">${optionsHtml(STATUS_OPTIONS, 'Open')}</select>
      </div>
      <div class="form-group">
        <label class="form-label">ETA</label>
        <input type="datetime-local" class="form-input" name="eta" required autocomplete="off">
      </div>
      <div class="form-group ops-form-full">
        <label class="form-label">Attachments</label>
        <input type="file" class="form-input" name="attachments" multiple>
      </div>
    </div>
    <div class="modal-footer">
      <button type="button" class="btn btn-secondary" onclick="window.closeModal()">Cancel</button>
      <button type="submit" class="btn btn-primary">Save</button>
    </div>`;
}

function ticketFormHtml() {
  return `
    <div class="ops-form-grid">
      <div class="form-group ops-form-full">
        <label class="form-label">Ticket ID</label>
        <input type="text" class="form-input" name="ticket_id" required autocomplete="off">
      </div>
      <div class="form-group ops-form-full">
        <label class="form-label">Title</label>
        <input type="text" class="form-input" name="title" required autocomplete="off">
      </div>
      <div class="form-group ops-form-full">
        <label class="form-label">Description</label>
        <textarea class="form-textarea" name="description" rows="4" autocomplete="off"></textarea>
      </div>
      <div class="form-group">
        <label class="form-label">Assigned To</label>
        <select class="form-select" name="assigned_to" autocomplete="off">${optionsHtml(OWNER_OPTIONS, 'Pradeep')}</select>
      </div>
      <div class="form-group">
        <label class="form-label">DC</label>
        <select class="form-select" name="dc" autocomplete="off">${optionsHtml(DC_OPTIONS, 'US')}</select>
      </div>
      <div class="form-group">
        <label class="form-label">Assigned At</label>
        <input type="datetime-local" class="form-input" name="assigned_at" autocomplete="off">
      </div>
      <div class="form-group">
        <label class="form-label">Closed At</label>
        <input type="datetime-local" class="form-input" name="closed_at" autocomplete="off">
      </div>
      <div class="form-group ops-form-full">
        <label class="form-label">Comments</label>
        <textarea class="form-textarea" name="comments" rows="3" autocomplete="off"></textarea>
      </div>
      <div class="form-group ops-form-full">
        <label class="form-label">Attachments</label>
        <input type="file" class="form-input" name="attachments" multiple>
      </div>
    </div>
    <div class="modal-footer">
      <button type="button" class="btn btn-secondary" onclick="window.closeModal()">Cancel</button>
      <button type="submit" class="btn btn-primary">Save</button>
    </div>`;
}

window.showIncidentOpsAddModal = function showIncidentOpsAddModal() {
  const sub = window.appData.incidentOpsSubTab || 'prd';
  let title = `Add ${SUBTAB_LABELS[sub]}`;
  let inner = '';
  if (sub === 'tickets') {
    inner = `<form id="opsAddForm" class="ops-add-form" autocomplete="off">${ticketFormHtml()}</form>`;
  } else {
    const extra = sub === 'incidents';
    inner = `<form id="opsAddForm" class="ops-add-form" autocomplete="off">${prdLikeFormFields(extra)}</form>`;
  }
  openOpsModal(title, `<p class="ops-modal-sub">Fill in the details below.</p>${inner}`);
  const form = document.getElementById('opsAddForm');
  if (!form) return;
  if (sub !== 'tickets') {
    const etaEl = form.querySelector('input[name="eta"]');
    if (etaEl && !etaEl.value) {
      const d = new Date();
      d.setMinutes(d.getMinutes() - d.getTimezoneOffset());
      etaEl.value = d.toISOString().slice(0, 16);
    }
  }
  form.addEventListener(
    'submit',
    async (ev) => {
      ev.preventDefault();
      const fd = new FormData(form);
      const path = LIST_PATH[sub];
      if (!path) return;
      try {
        const res = await fetch(`${API_BASE}/${path}`, {
          method: 'POST',
          credentials: 'include',
          headers: multipartHeaders(),
          body: fd,
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok) throw new Error(data.error || `HTTP ${res.status}`);
        closeModal();
        if (window.refreshIncidentOps) await window.refreshIncidentOps();
      } catch (e) {
        alert(e.message || 'Save failed');
      }
    },
    { once: true }
  );
};

window.patchIncidentOpsStatus = async function patchIncidentOpsStatus(kind, id, status) {
  const path = detailPath(kind, id);
  if (!path) return;
  try {
    const res = await fetch(`${API_BASE}/${path}`, {
      method: 'PATCH',
      credentials: 'include',
      headers: await jsonHeaders(),
      body: JSON.stringify({ status }),
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err.error || res.statusText);
    }
    const updated = await res.json();
    const items = window.appData.incidentOpsItems || [];
    const idx = items.findIndex((x) => String(x.id) === String(id) && x.kind === kind);
    if (idx >= 0) items[idx] = { ...items[idx], ...updated };
    if (window.renderCurrentTab) window.renderCurrentTab();
  } catch (e) {
    console.error(e);
    if (window.refreshIncidentOps) await window.refreshIncidentOps();
  }
};

window.refreshIncidentOps = async function refreshIncidentOps() {
  window.appData.incidentOpsLoading = true;
  if (window.renderCurrentTab) window.renderCurrentTab();
  await loadIncidentOpsData();
  window.appData.incidentOpsLoading = false;
  if (window.renderCurrentTab) window.renderCurrentTab();
};

window.setIncidentOpsSubTab = async function setIncidentOpsSubTab(tab) {
  window.appData.incidentOpsSubTab = tab;
  window.appData.incidentOpsStatusFilter = 'all';
  if (window.persistUiState) window.persistUiState();
  await window.refreshIncidentOps();
};

export function setupIncidentOpsChrome() {
  bindIncidentOpsPageOnce();
  if (window.__opsKbdBound) return;
  window.__opsKbdBound = true;
  document.addEventListener('keydown', (e) => {
    if (!(e.ctrlKey || e.metaKey) || e.key.toLowerCase() !== 'k') return;
    if (window.appData?.currentTab !== 'incident_ops') return;
    e.preventDefault();
    document.getElementById('delHeaderSearch')?.focus();
  });
}
