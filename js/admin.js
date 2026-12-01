// admin.js
// Admin pages: dashboard (charts + tabs), users, riders, rides and settings.

(function () {
    'use strict';

    const auth = window.auth;
    const RX = window.RX;
    if (!auth || !RX) return;
    const { $, $$, escapeHtml, formatRs, showAlert, showConfirm } = RX;

    const admin = auth.getCurrentUser();
    if (!admin || admin.role !== 'admin') return;

    const STATUS_CLASS = {
        'Requested': 'status-requested',
        'Accepted': 'status-accepted',
        'In Progress': 'status-in-progress',
        'Completed': 'status-completed',
        'Cancelled': 'status-cancelled'
    };

    // Sample rides from the original design, shown alongside real bookings.
    const DEMO_RIDES = [
        { id: 'RIDE1001', createdAt: '2023-06-15T09:30:00', userName: 'Sarah Johnson', riderName: 'Rajan Adhakari', pickup: 'Boudha, Kathmandu', destination: 'Fun Park', vehicle: 'Standard', fare: 456.50, status: 'Completed', demo: true },
        { id: 'RIDE1002', createdAt: '2023-06-14T17:15:00', userName: 'Michael Brown', riderName: 'Barx Malla', pickup: 'Mitrapark', destination: 'TIA Airport', vehicle: 'Premium', fare: 541.75, status: 'Completed', demo: true },
        { id: 'RIDE1003', createdAt: '2023-06-12T07:45:00', userName: 'Emily Chen', riderName: 'Preet Bhattarai', pickup: 'Koteshwor', destination: 'Gwarko Flyover', vehicle: 'Bike', fare: 140.00, status: 'Completed', demo: true },
        { id: 'RIDE1004', createdAt: '2023-06-10T22:20:00', userName: 'David Wilson', riderName: 'Robert Brown', pickup: 'Garden of Dreams', destination: 'Masala beads, Thamel', vehicle: 'Comfort', fare: 794.30, status: 'Completed', demo: true },
        { id: 'RIDE1005', createdAt: '2023-06-08T14:30:00', userName: 'Rajesh Shrestha', riderName: 'Sujan Tamang', pickup: 'New Road', destination: 'Patan Durbar Square', vehicle: 'Standard', fare: 320.00, status: 'In Progress', demo: true }
    ];

    function allRides() {
        return auth.getRides().concat(DEMO_RIDES);
    }

    function statusBadge(status) {
        return `<span class="ride-status ${STATUS_CLASS[status] || 'status-in-progress'}">${escapeHtml(status)}</span>`;
    }

    function emptyRow(cols, text) {
        return `<tr><td colspan="${cols}" class="table-empty">${escapeHtml(text)}</td></tr>`;
    }

    function wireSearch(input, render) {
        if (input) input.addEventListener('input', render);
    }

    /* ---------- Dashboard ---------- */
    function initDashboard() {
        if (!$('#admin-section')) return;

        // Data tabs (Drivers / Vehicles / Rides / Feedback)
        const tabs = $$('.data-tabs .admin-tab');
        const contents = $$('.admin-tab-content');
        function activate(tab) {
            const tabId = tab.getAttribute('data-tab');
            tabs.forEach(t => {
                t.classList.toggle('active', t === tab);
                t.setAttribute('aria-selected', String(t === tab));
            });
            contents.forEach(c => c.classList.toggle('active', c.id === `${tabId}-tab`));
        }
        tabs.forEach(tab => {
            tab.addEventListener('click', () => activate(tab));
            tab.addEventListener('keydown', event => {
                if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); activate(tab); }
            });
        });

        // View buttons on drivers / vehicles tables
        $$('.view-driver-btn, .view-vehicle-btn').forEach(button => {
            button.addEventListener('click', () => {
                const table = button.closest('table');
                const headers = $$('th', table).map(th => th.textContent.trim());
                const cells = $$('td', button.closest('tr'));
                const lines = cells.slice(0, -1).map((td, i) => `${headers[i]}: ${td.textContent.trim()}`);
                const title = button.classList.contains('view-driver-btn') ? 'Driver Details' : 'Vehicle Details';
                showAlert(title, lines.join('\n'), 'info');
            });
        });

        // Recent rides
        const recent = $('#admin-recent-rides');
        if (recent) {
            const rides = allRides().slice(0, 8);
            recent.innerHTML = rides.length ? rides.map(ride => `
                <tr>
                    <td>${escapeHtml(ride.id)}</td>
                    <td>${escapeHtml(ride.userName)}</td>
                    <td>${escapeHtml(ride.pickup)} → ${escapeHtml(ride.destination)}</td>
                    <td>${escapeHtml(ride.vehicle)}</td>
                    <td>${formatRs(ride.fare)}</td>
                    <td>${statusBadge(ride.status)}</td>
                </tr>`).join('') : emptyRow(6, 'No rides yet.');
        }

        // Feedback + contact messages
        const feedbackBody = $('#admin-feedback-body');
        if (feedbackBody) {
            const feedback = auth.getFeedback();
            feedbackBody.innerHTML = feedback.length ? feedback.map(f => `
                <tr>
                    <td>${escapeHtml(RX.formatDate(f.createdAt))}</td>
                    <td>${escapeHtml(f.userName)}</td>
                    <td>${escapeHtml(f.rideLabel)}</td>
                    <td>${'★'.repeat(f.rating)}${'☆'.repeat(5 - f.rating)}</td>
                    <td class="cell-wrap">${escapeHtml(f.comment)}</td>
                </tr>`).join('') : emptyRow(5, 'No feedback submitted yet.');
        }
        const messagesBody = $('#admin-messages-body');
        if (messagesBody) {
            const messages = auth.getMessages();
            messagesBody.innerHTML = messages.length ? messages.map(m => `
                <tr>
                    <td>${escapeHtml(RX.formatDate(m.createdAt))}</td>
                    <td>${escapeHtml(m.name)}</td>
                    <td><a href="mailto:${escapeHtml(m.email)}">${escapeHtml(m.email)}</a></td>
                    <td>${escapeHtml(m.subject)}</td>
                    <td class="cell-wrap">${escapeHtml(m.message)}</td>
                </tr>`).join('') : emptyRow(5, 'No contact messages yet.');
        }

        initCharts();
    }

    function initCharts() {
        if (typeof window.Chart === 'undefined') {
            // Chart.js is loaded with "defer"; wait for it, then give up quietly if offline.
            if (document.readyState !== 'complete') {
                window.addEventListener('load', () => {
                    if (typeof window.Chart !== 'undefined') drawCharts();
                    else markChartsUnavailable();
                }, { once: true });
            } else {
                markChartsUnavailable();
            }
            return;
        }
        drawCharts();
    }

    function markChartsUnavailable() {
        $$('.chart-container').forEach(container => {
            container.innerHTML = '<p class="chart-unavailable">Charts need an internet connection to load.</p>';
        });
    }

    function drawCharts() {
        const Chart = window.Chart;
        const noBorder = { border: { display: false } };

        const dailyRides = document.getElementById('dailyRidesChart');
        if (dailyRides) new Chart(dailyRides, {
            type: 'line',
            data: {
                labels: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'],
                datasets: [{
                    label: 'Rides per Day',
                    data: [1200, 1900, 1500, 2100, 1800, 2500, 2200],
                    backgroundColor: 'rgba(255, 111, 0, 0.2)',
                    borderColor: 'rgba(255, 111, 0, 1)',
                    borderWidth: 2,
                    tension: 0.3,
                    fill: true
                }]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                plugins: { legend: { display: false } },
                scales: { y: Object.assign({ beginAtZero: true }, noBorder), x: { grid: { display: false } } }
            }
        });

        const revenue = document.getElementById('revenueChart');
        if (revenue) new Chart(revenue, {
            type: 'doughnut',
            data: {
                labels: ['Standard', 'Premium', 'Comfort', 'Bike'],
                datasets: [{
                    data: [45, 25, 20, 10],
                    backgroundColor: ['rgba(255, 111, 0, 0.8)', 'rgba(230, 81, 0, 0.8)', 'rgba(255, 160, 0, 0.8)', 'rgba(255, 193, 7, 0.8)'],
                    borderColor: ['rgba(255, 111, 0, 1)', 'rgba(230, 81, 0, 1)', 'rgba(255, 160, 0, 1)', 'rgba(255, 193, 7, 1)'],
                    borderWidth: 1
                }]
            },
            options: { responsive: true, maintainAspectRatio: false, plugins: { legend: { position: 'bottom' } } }
        });

        const userGrowth = document.getElementById('userGrowthChart');
        if (userGrowth) new Chart(userGrowth, {
            type: 'bar',
            data: {
                labels: ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun'],
                datasets: [{
                    label: 'New Users',
                    data: [500, 800, 650, 900, 1200, 1500],
                    backgroundColor: 'rgba(46, 204, 113, 0.7)',
                    borderColor: 'rgba(46, 204, 113, 1)',
                    borderWidth: 1
                }]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                plugins: { legend: { display: false } },
                scales: { y: Object.assign({ beginAtZero: true }, noBorder), x: { grid: { display: false } } }
            }
        });

        const ratings = document.getElementById('ratingsChart');
        if (ratings) new Chart(ratings, {
            type: 'polarArea',
            data: {
                labels: ['5 Stars', '4 Stars', '3 Stars', '2 Stars', '1 Star'],
                datasets: [{
                    data: [1200, 800, 300, 100, 50],
                    backgroundColor: ['rgba(46, 204, 113, 0.7)', 'rgba(52, 152, 219, 0.7)', 'rgba(241, 196, 15, 0.7)', 'rgba(243, 156, 18, 0.7)', 'rgba(231, 76, 60, 0.7)'],
                    borderColor: ['rgba(46, 204, 113, 1)', 'rgba(52, 152, 219, 1)', 'rgba(241, 196, 15, 1)', 'rgba(243, 156, 18, 1)', 'rgba(231, 76, 60, 1)'],
                    borderWidth: 1
                }]
            },
            options: { responsive: true, maintainAspectRatio: false, plugins: { legend: { position: 'bottom' } } }
        });
    }

    /* ---------- Users & riders ---------- */
    function initPeople(role, bodyId, searchId, countId) {
        const body = $(bodyId);
        if (!body) return;
        const search = $(searchId);
        const rides = auth.getRides();

        function render() {
            const term = (search ? search.value : '').trim().toLowerCase();
            const people = auth.getUsers()
                .filter(u => u.role === role)
                .filter(u => !term || [u.name, u.email, u.phone, u.vehicle].join(' ').toLowerCase().includes(term));

            if (!people.length) {
                body.innerHTML = emptyRow(6, term ? 'No matches found.' : `No ${role}s registered yet.`);
            } else if (role === 'user') {
                body.innerHTML = people.map(u => `
                    <tr data-email="${escapeHtml(u.email)}">
                        <td>${escapeHtml(u.name)}</td>
                        <td>${escapeHtml(u.email)}</td>
                        <td>${escapeHtml(u.phone || '-')}</td>
                        <td>${escapeHtml(RX.formatDate(u.createdAt))}</td>
                        <td>${rides.filter(r => r.userEmail === u.email).length}</td>
                        <td class="table-actions">${deleteButton(u)}</td>
                    </tr>`).join('');
            } else {
                body.innerHTML = people.map(u => {
                    const status = u.status || 'Active';
                    return `
                    <tr data-email="${escapeHtml(u.email)}">
                        <td>${escapeHtml(u.name)}</td>
                        <td>${escapeHtml(u.email)}</td>
                        <td>${escapeHtml(u.phone || '-')}</td>
                        <td>${escapeHtml(u.vehicle || '-')}</td>
                        <td><span style="color: var(${status === 'Active' ? '--success' : '--warning'});">${escapeHtml(status)}</span></td>
                        <td class="table-actions">
                            <button class="btn btn-outline toggle-status-btn" style="color: var(--primary); border-color: var(--primary);">${status === 'Active' ? 'Suspend' : 'Activate'}</button>
                            ${deleteButton(u)}
                        </td>
                    </tr>`;
                }).join('');
            }
            const total = auth.getUsers().filter(u => u.role === role).length;
            $(countId).textContent = `${people.length} of ${total} ${role}${total === 1 ? '' : 's'}`;
        }

        function deleteButton(u) {
            if (auth.isSeedAccount(u.email)) return '<span class="muted-text">Demo account</span>';
            return '<button class="btn btn-danger delete-user-btn">Delete</button>';
        }

        body.addEventListener('click', async event => {
            const row = event.target.closest('tr');
            if (!row || !row.dataset.email) return;
            const email = row.dataset.email;
            if (event.target.closest('.delete-user-btn')) {
                const ok = await showConfirm('Delete Account', `Delete the account for ${email}? This cannot be undone.`, { okText: 'Delete', cancelText: 'Keep', type: 'warning' });
                if (!ok) return;
                auth.deleteUser(email);
                render();
                showAlert('Deleted', 'The account has been removed.', 'success');
            } else if (event.target.closest('.toggle-status-btn')) {
                const user = auth.findUser(email);
                const next = (user.status || 'Active') === 'Active' ? 'Suspended' : 'Active';
                auth.updateUser(email, { status: next });
                render();
            }
        });

        wireSearch(search, render);
        render();
    }

    /* ---------- All rides ---------- */
    function initRides() {
        const body = $('#rides-body');
        if (!body) return;
        const search = $('#rides-search');
        let status = 'all';

        $$('#admin-ride-filters .filter-btn').forEach(button => {
            button.addEventListener('click', () => {
                $$('#admin-ride-filters .filter-btn').forEach(b => b.classList.remove('active'));
                button.classList.add('active');
                status = button.getAttribute('data-status');
                render();
            });
        });

        function render() {
            const term = (search ? search.value : '').trim().toLowerCase();
            const rides = allRides()
                .filter(r => status === 'all' || r.status === status)
                .filter(r => !term || [r.id, r.userName, r.riderName, r.pickup, r.destination, r.vehicle].join(' ').toLowerCase().includes(term));

            body.innerHTML = rides.length ? rides.map(ride => `
                <tr data-ride-id="${escapeHtml(ride.id)}">
                    <td>${escapeHtml(ride.id)}${ride.demo ? '<div class="ride-time">sample</div>' : ''}</td>
                    <td>${escapeHtml(RX.formatDate(ride.createdAt))}</td>
                    <td>${escapeHtml(ride.userName)}</td>
                    <td>${escapeHtml(ride.riderName || '-')}</td>
                    <td>${escapeHtml(ride.pickup)} → ${escapeHtml(ride.destination)}</td>
                    <td>${escapeHtml(ride.vehicle)}</td>
                    <td>${formatRs(ride.fare)}</td>
                    <td>${statusBadge(ride.status)}</td>
                    <td class="table-actions">${!ride.demo && (ride.status === 'Requested' || ride.status === 'Accepted')
                        ? '<button class="btn btn-danger admin-cancel-ride-btn">Cancel</button>' : '-'}</td>
                </tr>`).join('') : emptyRow(9, 'No rides match this filter.');

            const total = rides.filter(r => r.status !== 'Cancelled').reduce((sum, r) => sum + Number(r.fare || 0), 0);
            $('#rides-count').textContent = `${rides.length} ride${rides.length === 1 ? '' : 's'}`;
            $('#rides-total').textContent = formatRs(total);
        }

        body.addEventListener('click', async event => {
            const button = event.target.closest('.admin-cancel-ride-btn');
            if (!button) return;
            const id = button.closest('tr').getAttribute('data-ride-id');
            const ok = await showConfirm('Cancel Ride', `Cancel ride ${id}?`, { okText: 'Cancel Ride', cancelText: 'Keep', type: 'warning' });
            if (!ok) return;
            auth.updateRide(id, { status: 'Cancelled' });
            render();
        });

        wireSearch(search, render);
        render();
    }

    /* ---------- Settings ---------- */
    function initSettings() {
        const form = $('#fare-settings-form');
        if (!form) return;
        const inputs = { Standard: '#fare-standard', Premium: '#fare-premium', Comfort: '#fare-comfort', Bike: '#fare-bike' };

        function fill(fares) {
            Object.keys(inputs).forEach(key => { $(inputs[key]).value = Number(fares[key]).toFixed(2); });
        }

        form.addEventListener('submit', event => {
            event.preventDefault();
            const fares = {};
            for (const key of Object.keys(inputs)) {
                const value = parseFloat($(inputs[key]).value);
                if (isNaN(value) || value <= 0) {
                    showAlert('Invalid Fare', `Please enter a valid fare for ${key}.`, 'error');
                    return;
                }
                fares[key] = Math.round(value * 100) / 100;
            }
            auth.saveFares(fares);
            showAlert('Saved', 'Fares updated. New bookings will use these prices.', 'success');
        });

        $('#fare-reset').addEventListener('click', () => {
            auth.saveFares(Object.assign({}, auth.DEFAULT_FARES));
            fill(auth.DEFAULT_FARES);
            showAlert('Reset', 'Fares restored to the default prices.', 'success');
        });

        $('#clear-demo-data').addEventListener('click', async () => {
            const ok = await showConfirm('Clear Data', 'Remove all booked rides, feedback and contact messages from this browser?', { okText: 'Clear', cancelText: 'Keep', type: 'warning' });
            if (!ok) return;
            auth.clearActivity();
            showAlert('Cleared', 'Rides, feedback and messages have been removed.', 'success');
        });

        fill(auth.getFares());
    }

    initDashboard();
    initPeople('user', '#users-body', '#users-search', '#users-count');
    initPeople('rider', '#riders-body', '#riders-search', '#riders-count');
    initRides();
    initSettings();
})();
