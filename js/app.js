// ============================================
// RosterMaster - Главный JS файл
// ============================================

// === Constants ===
const SESSION_KEY = 'auth_session_v1';
const DATA_KEY = 'app_data_v1';

// === Enums ===
const Role = {
    ADMIN: 'ADMIN',
    TEAM: 'TEAM'
};

// === Seed Data ===
const seedData = {
    admins: [
        { id: 'admin1', login: 'admin', password: '123', isActive: true }
    ],
    teams: [
        { 
            id: 'team1', 
            name: 'Красные Драконы', 
            login: 'red', 
            password: '123', 
            isActive: true, 
            rosterUpdatedAt: Date.now() 
        },
        { 
            id: 'team2', 
            name: 'Синие Акулы', 
            login: 'blue', 
            password: '123', 
            isActive: true, 
            rosterUpdatedAt: Date.now() 
        }
    ],
    players: [
        { 
            id: 'p1', 
            teamId: 'team1', 
            fullName: 'Иван Иванов', 
            birthDate: '1990-01-01', 
            createdAt: Date.now(), 
            updatedAt: Date.now() 
        },
        { 
            id: 'p2', 
            teamId: 'team1', 
            fullName: 'Петр Петров', 
            birthDate: '1992-05-15', 
            createdAt: Date.now(), 
            updatedAt: Date.now() 
        },
        { 
            id: 'p3', 
            teamId: 'team1', 
            fullName: 'Сергей Сидоров', 
            birthDate: '1995-10-20', 
            createdAt: Date.now(), 
            updatedAt: Date.now() 
        },
        { 
            id: 'p4', 
            teamId: 'team2', 
            fullName: 'Алексей Смирнов', 
            birthDate: '1988-03-12', 
            createdAt: Date.now(), 
            updatedAt: Date.now() 
        }
    ],
    rosters: [
        { id: 'r1', teamId: 'team1' },
        { id: 'r2', teamId: 'team2' }
    ],
    rosterItems: [],
    adminTeamSeen: [],
    tournaments: []
};

// === Storage Module ===
const storage = {
    // Get database
    getDB() {
        const str = localStorage.getItem(DATA_KEY);
        if (!str) {
            localStorage.setItem(DATA_KEY, JSON.stringify(seedData));
            return seedData;
        }
        return JSON.parse(str);
    },

    // Save database
    saveDB(data) {
        localStorage.setItem(DATA_KEY, JSON.stringify(data));
    },

    // Auth
    findAdmin(login) {
        return this.getDB().admins.find(a => a.login === login);
    },

    findTeamUser(login) {
        return this.getDB().teams.find(t => t.login === login);
    },

    // Teams
    getTeams() {
        return this.getDB().teams;
    },

    getTeam(id) {
        return this.getDB().teams.find(t => t.id === id);
    },

    createTeam(team) {
        const db = this.getDB();
        const newTeam = {
            ...team,
            id: `team_${Date.now()}`,
            rosterUpdatedAt: Date.now()
        };
        const newRoster = {
            id: `roster_${Date.now()}`,
            teamId: newTeam.id
        };
        db.teams.push(newTeam);
        db.rosters.push(newRoster);
        this.saveDB(db);
    },

    updateTeam(id, updates) {
        const db = this.getDB();
        db.teams = db.teams.map(t => t.id === id ? { ...t, ...updates } : t);
        this.saveDB(db);
    },

    deleteTeam(id) {
        const db = this.getDB();
        db.teams = db.teams.filter(t => t.id !== id);
        db.players = db.players.filter(p => p.teamId !== id);
        const teamRosters = db.rosters.filter(r => r.teamId === id);
        const rosterIds = teamRosters.map(r => r.id);
        db.rosterItems = db.rosterItems.filter(ri => !rosterIds.includes(ri.rosterId));
        db.rosters = db.rosters.filter(r => r.teamId !== id);
        db.adminTeamSeen = db.adminTeamSeen.filter(s => s.teamId !== id);
        this.saveDB(db);
    },

    // Admin Seen
    getAdminSeen(adminId, teamId) {
        return this.getDB().adminTeamSeen.find(s => s.adminId === adminId && s.teamId === teamId);
    },

    markTeamSeen(adminId, teamId) {
        const db = this.getDB();
        const now = Date.now();
        const existingIndex = db.adminTeamSeen.findIndex(s => s.adminId === adminId && s.teamId === teamId);
        if (existingIndex >= 0) {
            db.adminTeamSeen[existingIndex].lastSeenRosterAt = now;
        } else {
            db.adminTeamSeen.push({
                id: `seen_${Date.now()}`,
                adminId,
                teamId,
                lastSeenRosterAt: now
            });
        }

        // Сбрасываем флаг isNew для всех rosterItems этой команды
        const roster = db.rosters.find(r => r.teamId === teamId);
        if (roster) {
            db.rosterItems.forEach(item => {
                if (item.rosterId === roster.id && item.isNew) {
                    item.isNew = false;
                }
            });
        }

        this.saveDB(db);
    },

    // Players
    getPlayers(teamId) {
        const db = this.getDB();
        const teamPlayers = db.players.filter(p => p.teamId === teamId);
        const roster = db.rosters.find(r => r.teamId === teamId);
        const rosterItems = roster ? db.rosterItems.filter(ri => ri.rosterId === roster.id) : [];

        return teamPlayers.map(p => {
            const ri = rosterItems.find(item => item.playerId === p.id);
            return {
                ...p,
                inRoster: !!ri,
                rosterItemId: ri?.id,
                isConfirmed: ri?.isConfirmed || false
            };
        });
    },

    createPlayer(player) {
        const db = this.getDB();
        const duplicate = db.players.find(p =>
            p.teamId === player.teamId &&
            p.fullName.toLowerCase() === player.fullName.toLowerCase() &&
            p.birthDate === player.birthDate
        );
        if (duplicate) return { success: false, message: 'Игрок с таким ФИО и датой рождения уже существует.' };

        const newPlayer = {
            ...player,
            id: `player_${Date.now()}_${Math.random().toString(36).substr(2, 5)}`,
            createdAt: Date.now(),
            updatedAt: Date.now()
        };
        db.players.push(newPlayer);
        this.saveDB(db);
        return { success: true };
    },

    updatePlayer(id, updates) {
        const db = this.getDB();
        const player = db.players.find(p => p.id === id);
        if (!player) return { success: false, message: 'Игрок не найден' };

        if (updates.fullName || updates.birthDate) {
            const duplicate = db.players.find(p =>
                p.id !== id &&
                p.teamId === player.teamId &&
                p.fullName.toLowerCase() === (updates.fullName || player.fullName).toLowerCase() &&
                p.birthDate === (updates.birthDate || player.birthDate)
            );
            if (duplicate) return { success: false, message: 'Игрок с таким ФИО и датой рождения уже существует.' };
        }

        // Отслеживание изменений полей для игроков в заявке
        const rosterItem = db.rosterItems.find(ri => ri.playerId === id);
        const now = Date.now();
        const fieldChanges = {};

        if (rosterItem) {
            // Инициализируем fieldChanges если его нет
            if (!rosterItem.fieldChanges) {
                rosterItem.fieldChanges = {};
            }

            // Отслеживаем изменения полей
            if (updates.fullName !== undefined && updates.fullName !== player.fullName) {
                rosterItem.fieldChanges.fullName = now;
                fieldChanges.fullName = now;
            }
            if (updates.birthDate !== undefined && updates.birthDate !== player.birthDate) {
                rosterItem.fieldChanges.birthDate = now;
                fieldChanges.birthDate = now;
            }
            if (updates.photoCroppedDataUrl !== undefined && updates.photoCroppedDataUrl !== player.photoCroppedDataUrl) {
                rosterItem.fieldChanges.photoCroppedDataUrl = now;
                fieldChanges.photoCroppedDataUrl = now;
            }

            // Обновляем updatedAt rosterItem если были изменения
            if (Object.keys(fieldChanges).length > 0) {
                rosterItem.updatedAt = now;
                
                // Обновляем rosterUpdatedAt команды
                const roster = db.rosters.find(r => r.id === rosterItem.rosterId);
                if (roster) {
                    const teamIdx = db.teams.findIndex(t => t.id === roster.teamId);
                    if (teamIdx >= 0) db.teams[teamIdx].rosterUpdatedAt = now;
                }
            }
        }

        db.players = db.players.map(p => p.id === id ? { ...p, ...updates, updatedAt: now } : p);

        // Обработка удаления фото (пустая строка) - это тоже изменение
        if (updates.photoCroppedDataUrl === '' && player.photoCroppedDataUrl) {
            if (rosterItem) {
                rosterItem.isConfirmed = false;
                rosterItem.updatedAt = now;
                if (!rosterItem.fieldChanges) rosterItem.fieldChanges = {};
                rosterItem.fieldChanges.photoCroppedDataUrl = now;
                
                // Обновляем rosterUpdatedAt команды
                const roster = db.rosters.find(r => r.id === rosterItem.rosterId);
                if (roster) {
                    const teamIdx = db.teams.findIndex(t => t.id === roster.teamId);
                    if (teamIdx >= 0) db.teams[teamIdx].rosterUpdatedAt = now;
                }
            }
        }

        this.saveDB(db);
        return { success: true };
    },

    deletePlayer(id) {
        const db = this.getDB();
        db.rosterItems = db.rosterItems.filter(ri => ri.playerId !== id);
        db.players = db.players.filter(p => p.id !== id);
        this.saveDB(db);
    },

    // Roster
    getRosterItems(teamId, adminId = null) {
        const db = this.getDB();
        const roster = db.rosters.find(r => r.teamId === teamId);
        if (!roster) return [];

        const items = db.rosterItems.filter(ri => ri.rosterId === roster.id);
        const lastSeenAt = adminId ? (this.getAdminSeen(adminId, teamId)?.lastSeenRosterAt || 0) : 0;

        return items.map(item => {
            const player = db.players.find(p => p.id === item.playerId);
            if (!player) return null;

            // Определяем изменения относительно lastSeenAt
            const changes = this.getRosterItemChanges(item, lastSeenAt);
            
            return { 
                ...item, 
                player,
                changes // Информация об изменениях
            };
        }).filter(i => i !== null);
    },

    // Определяет изменения в rosterItem относительно времени последнего просмотра
    getRosterItemChanges(rosterItem, lastSeenAt) {
        if (!lastSeenAt || lastSeenAt === 0) {
            // Если никогда не просматривалось, все изменения считаются новыми
            return {
                hasChanges: true,
                isNew: rosterItem.isNew || false,
                changedFields: rosterItem.fieldChanges ? Object.keys(rosterItem.fieldChanges) : []
            };
        }

        const changes = {
            hasChanges: false,
            isNew: false,
            changedFields: []
        };

        // Проверяем, является ли игрок новым (добавлен после lastSeenAt)
        if (rosterItem.isNew && rosterItem.createdAt > lastSeenAt) {
            changes.hasChanges = true;
            changes.isNew = true;
        }

        // Проверяем изменения полей
        if (rosterItem.fieldChanges) {
            for (const [field, timestamp] of Object.entries(rosterItem.fieldChanges)) {
                if (timestamp > lastSeenAt) {
                    changes.hasChanges = true;
                    changes.changedFields.push(field);
                }
            }
        }

        // Также проверяем общее обновление
        if (rosterItem.updatedAt > lastSeenAt && !changes.hasChanges) {
            changes.hasChanges = true;
        }

        return changes;
    },

    addToRoster(teamId, playerId) {
        const db = this.getDB();
        const roster = db.rosters.find(r => r.teamId === teamId);
        if (!roster) return;

        if (db.rosterItems.some(ri => ri.rosterId === roster.id && ri.playerId === playerId)) return;

        const now = Date.now();
        db.rosterItems.push({
            id: `ri_${Date.now()}_${Math.random()}`,
            rosterId: roster.id,
            playerId,
            isConfirmed: false,
            createdAt: now,
            updatedAt: now,
            isNew: true, // Флаг нового игрока в заявке
            fieldChanges: {} // История изменений полей
        });

        const teamIdx = db.teams.findIndex(t => t.id === teamId);
        if (teamIdx >= 0) db.teams[teamIdx].rosterUpdatedAt = now;

        this.saveDB(db);
    },

    removeFromRoster(teamId, playerId) {
        const db = this.getDB();
        const roster = db.rosters.find(r => r.teamId === teamId);
        if (!roster) return;

        db.rosterItems = db.rosterItems.filter(ri => !(ri.rosterId === roster.id && ri.playerId === playerId));

        const teamIdx = db.teams.findIndex(t => t.id === teamId);
        if (teamIdx >= 0) db.teams[teamIdx].rosterUpdatedAt = Date.now();

        this.saveDB(db);
    },

    toggleRosterConfirm(teamId, rosterItemId, status) {
        const db = this.getDB();
        const item = db.rosterItems.find(ri => ri.id === rosterItemId);
        if (!item) return;

        item.isConfirmed = status;
        item.confirmedAt = status ? Date.now() : undefined;
        item.updatedAt = Date.now();

        const teamIdx = db.teams.findIndex(t => t.id === teamId);
        if (teamIdx >= 0) db.teams[teamIdx].rosterUpdatedAt = Date.now();

        this.saveDB(db);
    },

    // Tournaments
    getTournaments() {
        const db = this.getDB();
        if (!db.tournaments) {
            db.tournaments = [];
            this.saveDB(db);
        }
        return db.tournaments;
    },

    getTournament(id) {
        return this.getDB().tournaments.find(t => t.id === id);
    },

    createTournament(tournament) {
        const db = this.getDB();
        if (!db.tournaments) {
            db.tournaments = [];
        }
        const newTournament = {
            ...tournament,
            id: `tournament_${Date.now()}`,
            createdAt: Date.now(),
            updatedAt: Date.now()
        };
        db.tournaments.push(newTournament);
        this.saveDB(db);
        return { success: true };
    },

    updateTournament(id, updates) {
        const db = this.getDB();
        if (!db.tournaments) {
            db.tournaments = [];
        }
        db.tournaments = db.tournaments.map(t => 
            t.id === id ? { ...t, ...updates, updatedAt: Date.now() } : t
        );
        this.saveDB(db);
        return { success: true };
    },

    deleteTournament(id) {
        const db = this.getDB();
        if (!db.tournaments) {
            db.tournaments = [];
        }
        db.tournaments = db.tournaments.filter(t => t.id !== id);
        this.saveDB(db);
    }
};

// === Auth Module ===
const auth = {
    login(session) {
        localStorage.setItem(SESSION_KEY, JSON.stringify(session));
    },

    logout() {
        localStorage.removeItem(SESSION_KEY);
        window.location.href = 'login.html';
    },

    getSession() {
        const str = localStorage.getItem(SESSION_KEY);
        return str ? JSON.parse(str) : null;
    },

    requireAuth(allowedRoles = []) {
        const session = this.getSession();
        if (!session) {
            window.location.href = 'login.html';
            return null;
        }
        if (allowedRoles.length > 0 && !allowedRoles.includes(session.role)) {
            window.location.href = session.role === Role.ADMIN ? 'admin-teams.html' : 'team-players.html';
            return null;
        }
        return session;
    }
};

// === UI Module ===
const UI = {
    // Toast notifications
    showToast(message, type = 'info') {
        const container = document.getElementById('toast-container') || this.createToastContainer();
        const toast = document.createElement('div');
        toast.className = `toast toast-${type}`;
        toast.textContent = message;
        container.appendChild(toast);

        setTimeout(() => {
            toast.style.opacity = '0';
            setTimeout(() => toast.remove(), 300);
        }, 3000);
    },

    createToastContainer() {
        const container = document.createElement('div');
        container.id = 'toast-container';
        container.className = 'toast-container';
        document.body.appendChild(container);
        return container;
    },

    // Modal
    openModal(modalId) {
        const modal = document.getElementById(modalId);
        if (modal) {
            modal.classList.add('active');
        }
    },

    closeModal(modalId) {
        const modal = document.getElementById(modalId);
        if (modal) {
            modal.classList.remove('active');
        }
    },

    // Confirm dialog
    async confirm(message) {
        return new Promise((resolve) => {
            // Create modal overlay if it doesn't exist
            let modal = document.getElementById('confirm-modal');
            if (!modal) {
                modal = document.createElement('div');
                modal.id = 'confirm-modal';
                modal.className = 'modal-overlay';
                modal.innerHTML = `
                    <div class="modal-content" style="max-width: 28rem;">
                        <div class="modal-header">
                            <h3 class="modal-title">Подтверждение</h3>
                            <button class="modal-close" id="confirm-close-btn">
                                <i data-lucide="x" style="width: 1.25rem; height: 1.25rem;"></i>
                            </button>
                        </div>
                        <div class="modal-body">
                            <p id="confirm-message" style="color: #475569; font-size: 0.875rem; margin-bottom: 1.5rem; line-height: 1.6; white-space: pre-line;"></p>
                            <div style="display: flex; justify-content: flex-end; gap: 0.75rem;">
                                <button id="confirm-cancel" class="btn btn-secondary" style="min-width: 6rem;">Отмена</button>
                                <button id="confirm-ok" class="btn btn-primary" style="min-width: 6rem;">OK</button>
                            </div>
                        </div>
                    </div>
                `;
                document.body.appendChild(modal);
            }
            
            // Set message (support newlines)
            const messageEl = document.getElementById('confirm-message');
            if (messageEl) {
                messageEl.textContent = message;
            }
            
            // Remove all previous event listeners by replacing buttons
            const cancelBtn = document.getElementById('confirm-cancel');
            const okBtn = document.getElementById('confirm-ok');
            const closeBtn = document.getElementById('confirm-close-btn');
            
            // Clone buttons to remove old listeners
            const newCancelBtn = cancelBtn.cloneNode(true);
            const newOkBtn = okBtn.cloneNode(true);
            const newCloseBtn = closeBtn.cloneNode(true);
            
            cancelBtn.parentNode.replaceChild(newCancelBtn, cancelBtn);
            okBtn.parentNode.replaceChild(newOkBtn, okBtn);
            closeBtn.parentNode.replaceChild(newCloseBtn, closeBtn);
            
            const cleanup = () => {
                modal.classList.remove('active');
            };
            
            const handleCancel = () => {
                cleanup();
                resolve(false);
            };
            
            const handleOk = () => {
                cleanup();
                resolve(true);
            };
            
            newCancelBtn.addEventListener('click', handleCancel);
            newOkBtn.addEventListener('click', handleOk);
            newCloseBtn.addEventListener('click', handleCancel);
            
            // Close on overlay click
            const overlayClickHandler = (e) => {
                if (e.target === modal) {
                    handleCancel();
                    modal.removeEventListener('click', overlayClickHandler);
                }
            };
            modal.addEventListener('click', overlayClickHandler);
            
            // Show modal
            modal.classList.add('active');
            
            // Update icons
            setTimeout(() => {
                if (typeof lucide !== 'undefined') {
                    lucide.createIcons();
                }
            }, 0);
        });
    },

    // Format date
    formatDate(dateString) {
        if (!dateString) return '';
        const date = new Date(dateString);
        return date.toLocaleDateString('ru-RU');
    },

    // Get initials
    getInitials(name) {
        if (!name) return '?';
        const parts = name.split(' ');
        return parts.length > 1 ? parts[0][0] + parts[1][0] : parts[0][0];
    }
};

// === Lucide Icons Helper ===
function loadLucideIcons() {
    if (typeof lucide !== 'undefined') {
        lucide.createIcons();
    }
}

// === Export for global usage ===
window.auth = auth;
window.storage = storage;
window.UI = UI;
window.Role = Role;
window.loadLucideIcons = loadLucideIcons;

