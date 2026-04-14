import { createUserRow, openModal, closeModal } from './ui-components.js';

export function renderUsers() {
    const users = window.appData.users || [];

    return `
        <div class="page-header">
            <h1 class="page-title">Users</h1>
            <button class="btn btn-primary" onclick="window.showAddUserModal()">
                <svg width="20" height="20" viewBox="0 0 20 20" fill="currentColor">
                    <path d="M8 9a3 3 0 100-6 3 3 0 000 6zM8 11a6 6 0 016 6H2a6 6 0 016-6zM16 7a1 1 0 10-2 0v1h-1a1 1 0 100 2h1v1a1 1 0 102 0v-1h1a1 1 0 100-2h-1V7z"/>
                </svg>
                Add User
            </button>
        </div>

        <div class="card">
            ${users.length > 0 ? `
                <div class="table-container">
                    <table>
                        <thead>
                            <tr>
                                <th>User</th>
                                <th>Role</th>
                                <th>Email</th>
                            </tr>
                        </thead>
                        <tbody>
                            ${users.map(user => createUserRow(user)).join('')}
                        </tbody>
                    </table>
                </div>
            ` : `
                <div class="empty-state">
                    <div class="empty-state-icon">
                        <svg width="40" height="40" viewBox="0 0 20 20" fill="currentColor">
                            <path d="M9 6a3 3 0 11-6 0 3 3 0 016 0zM17 6a3 3 0 11-6 0 3 3 0 016 0zM12.93 17c.046-.327.07-.66.07-1a6.97 6.97 0 00-1.5-4.33A5 5 0 0119 16v1h-6.07zM6 11a5 5 0 015 5v1H1v-1a5 5 0 015-5z"/>
                        </svg>
                    </div>
                    <div class="empty-state-title">No Users</div>
                    <div class="empty-state-text">Click "Add User" to create your first user.</div>
                </div>
            `}
        </div>
    `;
}

export function showAddUserModal() {
    const content = `
        <form id="addUserForm">
            <div class="form-group">
                <label class="form-label">Username</label>
                <input type="text" class="form-input" name="username" required>
            </div>

            <div class="form-group">
                <label class="form-label">Email</label>
                <input type="email" class="form-input" name="email" required>
            </div>

            <div class="form-group">
                <label class="form-label">Password</label>
                <div class="password-input-wrapper">
                    <input type="password" class="form-input" name="password" id="addUserPassword" required>
                    <button type="button" class="password-toggle" onclick="window.togglePasswordVisibility('addUserPassword', this)" title="Show password" aria-label="Show password">
                        <svg class="icon-eye-open" width="20" height="20" viewBox="0 0 20 20" fill="currentColor">
                            <path d="M10 12a2 2 0 100-4 2 2 0 000 4z"/>
                            <path fill-rule="evenodd" d="M.458 10C1.732 5.943 5.522 3 10 3s8.268 2.943 9.542 7c-1.274 4.057-5.064 7-9.542 7S1.732 14.057.458 10zM14 10a4 4 0 11-8 0 4 4 0 018 0z"/>
                        </svg>
                        <svg class="icon-eye-closed" width="20" height="20" viewBox="0 0 20 20" fill="currentColor" style="display:none;">
                            <path fill-rule="evenodd" d="M3.707 2.293a1 1 0 00-1.414 1.414l14 14a1 1 0 001.414-1.414l-1.473-1.473A10.014 10.014 0 0019.542 10C18.268 5.943 14.478 3 10 3a9.958 9.958 0 00-4.512 1.074l-1.78-1.781zm4.261 4.26l1.514 1.515a2.003 2.003 0 012.45 2.45l1.514 1.514a4 4 0 00-5.478-5.478z"/>
                            <path d="M12.454 16.697L9.75 13.992a4 4 0 01-3.742-3.741L2.335 6.578A9.98 9.98 0 00.458 10c1.274 4.057 5.065 7 9.542 7 .847 0 1.669-.105 2.454-.303z"/>
                        </svg>
                    </button>
                </div>
            </div>

            <div class="form-group">
                <label class="form-label">Role</label>
                <select class="form-select" name="role" required>
                    <option value="">Select Role</option>
                    <option value="Admin">Admin</option>
                    <option value="Moderator">Moderator</option>
                    <option value="SRE">SRE</option>
                </select>
            </div>

            <div class="form-group">
                <label class="form-label">Avatar URL (optional)</label>
                <input type="url" class="form-input" name="avatar" placeholder="https://example.com/avatar.jpg">
            </div>

            <div class="modal-footer">
                <button type="button" class="btn btn-secondary" onclick="window.closeModal()">Cancel</button>
                <button type="submit" class="btn btn-primary">Add User</button>
            </div>
        </form>
    `;

    openModal('Add New User', content);

    window.togglePasswordVisibility = function (inputId, btn) {
        const input = document.getElementById(inputId);
        if (!input) return;
        const isPassword = input.type === 'password';
        input.type = isPassword ? 'text' : 'password';
        const openIcon = btn.querySelector('.icon-eye-open');
        const closedIcon = btn.querySelector('.icon-eye-closed');
        if (openIcon && closedIcon) {
            openIcon.style.display = isPassword ? 'none' : 'block';
            closedIcon.style.display = isPassword ? 'block' : 'none';
        }
        btn.setAttribute('title', isPassword ? 'Hide password' : 'Show password');
        btn.setAttribute('aria-label', isPassword ? 'Hide password' : 'Show password');
    };

    setTimeout(() => {
        document.getElementById('addUserForm').addEventListener('submit', handleAddUser);
    }, 0);
}

async function handleAddUser(e) {
    e.preventDefault();
    const formData = new FormData(e.target);

    const body = {
        username: formData.get('username'),
        email: formData.get('email'),
        password: formData.get('password'),
        role: formData.get('role'),
        avatar: formData.get('avatar') || null
    };

    try {
        const response = await fetch('/monitor/users', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(body)
        });
        const data = await response.json();
        if (!response.ok) {
            alert(data.error || 'Failed to add user');
            return;
        }
        closeModal();
        if (window.fetchUsersFromBackend) window.fetchUsersFromBackend();
    } catch (err) {
        console.error('Error adding user:', err);
        alert('Failed to add user');
    }
}
