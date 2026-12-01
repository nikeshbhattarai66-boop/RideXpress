// auth.js
// Centralized authentication + data storage for RideXpress.
// Everything is saved in the browser (localStorage), so the site works without a server.

(function () {
    'use strict';

    const KEYS = {
        users: 'rideexpress_users',
        session: 'rideexpress_session',
        rides: 'rideexpress_rides',
        feedback: 'rideexpress_feedback',
        messages: 'rideexpress_messages',
        settings: 'rideexpress_settings',
        offers: 'rideexpress_claimed_offers'
    };

    // Accounts that always exist so the site can be demonstrated straight away.
    const SEED_USERS = [
        { name: 'Nikesh Bhattarai', email: 'nikeshbhattarai662@gmail.com', password: 'Ride@1234', phone: '9825900900', role: 'admin' },
        { name: 'Nikesh (Rider)', email: 'nikesxbhatrai66@gmail.com', password: 'Ride@1234', phone: '9800000001', role: 'rider', vehicle: 'Toyota Camry • XYZ-1234' },
        { name: 'Demo User', email: 'user123@gmail.com', password: 'Ride@1234', phone: '9800000002', role: 'user' }
    ];

    const DEFAULT_FARES = { Standard: 380.50, Premium: 472.75, Comfort: 778.70, Bike: 180.00 };

    function read(key, fallback) {
        try {
            const raw = localStorage.getItem(key);
            if (raw === null) return fallback;
            const value = JSON.parse(raw);
            return value === null || value === undefined ? fallback : value;
        } catch (e) {
            return fallback;
        }
    }

    function write(key, value) {
        try {
            localStorage.setItem(key, JSON.stringify(value));
            return true;
        } catch (e) {
            return false;
        }
    }

    function normaliseEmail(email) {
        return String(email || '').trim().toLowerCase();
    }

    // Make sure the demo accounts exist (also repairs data left by older versions of the site).
    function seed() {
        let users = read(KEYS.users, []);
        if (!Array.isArray(users)) users = [];
        users = users.filter(u => u && u.email);
        SEED_USERS.forEach(seedUser => {
            if (!users.some(u => normaliseEmail(u.email) === seedUser.email)) {
                users.push(Object.assign({ createdAt: '2023-06-01T09:00:00.000Z' }, seedUser));
            }
        });
        write(KEYS.users, users);
    }

    function stripPassword(user) {
        if (!user) return null;
        const copy = Object.assign({}, user);
        delete copy.password;
        return copy;
    }

    function rootPath() {
        return (document.body && document.body.getAttribute('data-root')) || '';
    }

    const DASHBOARDS = {
        admin: 'pages/admin/dashboard.html',
        rider: 'pages/rider/dashboard.html',
        user: 'pages/user/book-ride.html'
    };

    const auth = {
        KEYS,
        DEFAULT_FARES,

        read,
        write,

        getUsers() {
            const users = read(KEYS.users, []);
            return Array.isArray(users) ? users : [];
        },

        saveUsers(users) {
            write(KEYS.users, users);
        },

        findUser(email) {
            const target = normaliseEmail(email);
            return this.getUsers().find(u => normaliseEmail(u.email) === target) || null;
        },

        getCurrentUser() {
            let session = null;
            try {
                session = JSON.parse(sessionStorage.getItem(KEYS.session) || 'null') ||
                    JSON.parse(localStorage.getItem(KEYS.session) || 'null');
            } catch (e) {
                session = null;
            }
            if (!session || !session.email) return null;
            const user = this.findUser(session.email);
            if (!user) {
                this.clearSession();
                return null;
            }
            return stripPassword(user);
        },

        setCurrentUser(user, remember) {
            const session = { email: normaliseEmail(user.email), role: user.role, loggedInAt: new Date().toISOString() };
            this.clearSession();
            try {
                (remember ? localStorage : sessionStorage).setItem(KEYS.session, JSON.stringify(session));
            } catch (e) {
                /* storage unavailable */
            }
        },

        clearSession() {
            try {
                localStorage.removeItem(KEYS.session);
                sessionStorage.removeItem(KEYS.session);
            } catch (e) {
                /* storage unavailable */
            }
        },

        signup(details) {
            const email = normaliseEmail(details.email);
            if (this.findUser(email)) {
                return { success: false, field: 'email', message: 'An account with this email already exists.' };
            }
            const newUser = {
                name: String(details.name || '').trim(),
                email,
                password: details.password,
                phone: String(details.phone || '').trim(),
                role: details.role || 'user',
                createdAt: new Date().toISOString()
            };
            if (newUser.role === 'rider') {
                newUser.vehicle = String(details.vehicle || '').trim();
                newUser.status = 'Active';
            }
            const users = this.getUsers();
            users.push(newUser);
            this.saveUsers(users);
            return { success: true, user: stripPassword(newUser), message: 'Account created successfully.' };
        },

        login(email, password, expectedRole, remember) {
            const user = this.findUser(email);
            if (!user || user.password !== password) {
                return { success: false, field: 'password', message: 'Invalid email or password.' };
            }
            if (user.status === 'Suspended') {
                return { success: false, field: 'email', message: 'This account has been suspended. Please contact support.' };
            }
            if (expectedRole && user.role !== expectedRole) {
                return {
                    success: false,
                    field: 'email',
                    message: `This email is registered as a ${user.role}, please select ${user.role} from the options above.`,
                    actualRole: user.role
                };
            }
            this.setCurrentUser(user, remember);
            return { success: true, user: stripPassword(user) };
        },

        updateUser(email, changes) {
            const users = this.getUsers();
            const index = users.findIndex(u => normaliseEmail(u.email) === normaliseEmail(email));
            if (index === -1) return null;
            users[index] = Object.assign({}, users[index], changes);
            this.saveUsers(users);
            return stripPassword(users[index]);
        },

        changePassword(email, currentPassword, newPassword) {
            const user = this.findUser(email);
            if (!user || user.password !== currentPassword) {
                return { success: false, message: 'Current password is incorrect.' };
            }
            this.updateUser(email, { password: newPassword });
            return { success: true };
        },

        deleteUser(email) {
            const users = this.getUsers().filter(u => normaliseEmail(u.email) !== normaliseEmail(email));
            this.saveUsers(users);
        },

        isSeedAccount(email) {
            return SEED_USERS.some(u => u.email === normaliseEmail(email));
        },

        logout() {
            this.clearSession();
            window.location.href = rootPath() + 'index.html';
        },

        dashboardUrl(role) {
            return rootPath() + (DASHBOARDS[role] || 'index.html');
        },

        // Guard for role-only pages (admin / rider). Returns the user when access is allowed.
        requireRole(allowedRoles) {
            const user = this.getCurrentUser();
            const roles = Array.isArray(allowedRoles) ? allowedRoles : [allowedRoles];
            const here = window.location.pathname.split('/').pop() || 'index.html';

            if (!user) {
                const role = roles[0];
                window.location.replace(rootPath() + `pages/${role}/login.html?next=${encodeURIComponent(here)}`);
                return null;
            }
            if (!roles.includes(user.role)) {
                window.location.replace(this.dashboardUrl(user.role));
                return null;
            }
            return user;
        },

        // ---------- Rides ----------
        getRides() {
            const rides = read(KEYS.rides, []);
            return Array.isArray(rides) ? rides : [];
        },

        saveRides(rides) {
            write(KEYS.rides, rides);
        },

        addRide(ride) {
            const rides = this.getRides();
            const id = 'RX' + Date.now().toString().slice(-6) + Math.floor(Math.random() * 90 + 10);
            const record = Object.assign({ id, status: 'Requested', createdAt: new Date().toISOString() }, ride);
            rides.unshift(record);
            this.saveRides(rides);
            return record;
        },

        updateRide(id, changes) {
            const rides = this.getRides();
            const index = rides.findIndex(r => r.id === id);
            if (index === -1) return null;
            rides[index] = Object.assign({}, rides[index], changes);
            this.saveRides(rides);
            return rides[index];
        },

        // ---------- Feedback & messages ----------
        addFeedback(entry) {
            const list = read(KEYS.feedback, []);
            list.unshift(Object.assign({ createdAt: new Date().toISOString() }, entry));
            write(KEYS.feedback, list);
        },

        getFeedback() {
            const list = read(KEYS.feedback, []);
            return Array.isArray(list) ? list : [];
        },

        addMessage(entry) {
            const list = read(KEYS.messages, []);
            list.unshift(Object.assign({ createdAt: new Date().toISOString() }, entry));
            write(KEYS.messages, list);
        },

        getMessages() {
            const list = read(KEYS.messages, []);
            return Array.isArray(list) ? list : [];
        },

        // ---------- Settings ----------
        getFares() {
            const settings = read(KEYS.settings, {});
            return Object.assign({}, DEFAULT_FARES, (settings && settings.fares) || {});
        },

        saveFares(fares) {
            const settings = read(KEYS.settings, {}) || {};
            settings.fares = fares;
            write(KEYS.settings, settings);
        },

        clearActivity() {
            [KEYS.rides, KEYS.feedback, KEYS.messages, KEYS.offers].forEach(key => {
                try { localStorage.removeItem(key); } catch (e) { /* ignore */ }
            });
        }
    };

    seed();
    window.auth = auth;
})();
