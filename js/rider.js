// rider.js
// Rider pages: dashboard (ride queue), My Rides and Profile.

(function () {
    'use strict';

    const auth = window.auth;
    const RX = window.RX;
    if (!auth || !RX) return;
    const { $, $$, escapeHtml, formatRs, parseRs, showAlert, showConfirm, showError, clearErrors } = RX;

    const rider = auth.getCurrentUser();
    if (!rider || rider.role !== 'rider') return;

    /* ---------- Dashboard ---------- */
    function initDashboard() {
        const queueBody = $('#ride-queue-body');
        if (!queueBody) return;

        function renderQueue() {
            $$('tr.stored-ride', queueBody).forEach(tr => tr.remove());
            const requested = auth.getRides().filter(r => r.status === 'Requested');
            const html = requested.map(ride => `
                <tr class="stored-ride" data-ride-id="${escapeHtml(ride.id)}">
                    <td>${escapeHtml(ride.id)}</td>
                    <td>${escapeHtml(ride.pickup)}</td>
                    <td>${escapeHtml(ride.destination)}</td>
                    <td>—</td>
                    <td>${formatRs(ride.fare)}<div class="ride-time">${escapeHtml(ride.vehicle)}</div></td>
                    <td><button class="btn btn-primary accept-ride-btn">Accept</button></td>
                </tr>`).join('');
            queueBody.insertAdjacentHTML('afterbegin', html);
            updateEmptyState();
        }

        function updateEmptyState() {
            let empty = $('.queue-empty', queueBody);
            const hasRides = $$('tr', queueBody).some(tr => !tr.classList.contains('queue-empty'));
            if (!hasRides && !empty) {
                queueBody.insertAdjacentHTML('beforeend', '<tr class="queue-empty"><td colspan="6">No ride requests right now. New bookings will appear here.</td></tr>');
            } else if (hasRides && empty) {
                empty.remove();
            }
        }

        queueBody.addEventListener('click', async event => {
            const button = event.target.closest('.accept-ride-btn');
            if (!button) return;
            const row = button.closest('tr');
            const rideId = row.getAttribute('data-ride-id');
            const cells = row.querySelectorAll('td');
            const ok = await showConfirm('Accept Ride', `Accept ride ${rideId} from ${cells[1].textContent} to ${cells[2].textContent}?`, { okText: 'Accept', cancelText: 'Not Now' });
            if (!ok) return;

            const stored = auth.getRides().find(r => r.id === rideId);
            if (stored) {
                if (stored.status !== 'Requested') {
                    showAlert('Ride Unavailable', 'This ride has already been taken or cancelled.', 'warning');
                    renderQueue();
                    return;
                }
                auth.updateRide(rideId, { status: 'Accepted', riderEmail: rider.email, riderName: rider.name, acceptedAt: new Date().toISOString() });
            }
            row.remove();
            updateEmptyState();
            showAlert('Ride Accepted', stored
                ? 'You have accepted the ride request. You can find it under My Rides.'
                : 'You have accepted the ride request', 'success');
        });

        const callPassengerBtn = $('.call-passenger-btn');
        if (callPassengerBtn) {
            callPassengerBtn.addEventListener('click', () => showAlert('Calling', 'Connecting you with the passenger...', 'info'));
        }

        renderQueue();
    }

    /* ---------- My Rides ---------- */
    function initRides() {
        const activeBody = $('#rider-active-body');
        const completedBody = $('#rider-completed-body');
        if (!activeBody || !completedBody) return;

        const staticCompleted = $$('tr', completedBody).map(tr => tr.cloneNode(true));

        function render() {
            const mine = auth.getRides().filter(r => r.riderEmail === rider.email);
            const active = mine.filter(r => r.status === 'Accepted' || r.status === 'In Progress');
            const done = mine.filter(r => r.status === 'Completed');

            activeBody.innerHTML = active.length ? active.map(ride => `
                <tr data-ride-id="${escapeHtml(ride.id)}">
                    <td>${escapeHtml(ride.id)}</td>
                    <td>${escapeHtml(ride.userName)}<div class="ride-time">${escapeHtml(ride.passengers)}</div></td>
                    <td>${escapeHtml(ride.pickup)}</td>
                    <td>${escapeHtml(ride.destination)}</td>
                    <td>${formatRs(ride.fare)}</td>
                    <td><span class="ride-status ${ride.status === 'Accepted' ? 'status-accepted' : 'status-in-progress'}">${escapeHtml(ride.status)}</span></td>
                    <td class="table-actions">
                        ${ride.status === 'Accepted'
                            ? '<button class="btn btn-primary start-ride-btn">Start Ride</button>'
                            : '<button class="btn btn-primary complete-ride-btn">Complete</button>'}
                    </td>
                </tr>`).join('')
                : '<tr><td colspan="7">No active rides. Accept a request from your dashboard.</td></tr>';

            completedBody.innerHTML = '';
            completedBody.insertAdjacentHTML('beforeend', done.map(ride => `
                <tr>
                    <td>${escapeHtml(RX.formatDate(ride.completedAt || ride.createdAt))}</td>
                    <td>${escapeHtml(ride.userName)}</td>
                    <td>${escapeHtml(ride.pickup)} → ${escapeHtml(ride.destination)}</td>
                    <td>${formatRs(ride.fare)}</td>
                    <td><span class="ride-status status-completed">Completed</span></td>
                </tr>`).join(''));
            staticCompleted.forEach(tr => completedBody.appendChild(tr.cloneNode(true)));

            const rows = $$('tr', completedBody);
            const total = rows.reduce((sum, tr) => sum + parseRs(tr.children[3].textContent), 0);
            $('#rider-completed-count').textContent = `${rows.length} completed rides`;
            $('#rider-total-earnings').textContent = formatRs(total);
        }

        activeBody.addEventListener('click', async event => {
            const row = event.target.closest('tr');
            if (!row) return;
            const rideId = row.getAttribute('data-ride-id');
            if (event.target.closest('.start-ride-btn')) {
                auth.updateRide(rideId, { status: 'In Progress', startedAt: new Date().toISOString() });
                render();
                showAlert('Ride Started', 'Drive safely! Mark the ride complete when you reach the destination.', 'success');
            } else if (event.target.closest('.complete-ride-btn')) {
                const ok = await showConfirm('Complete Ride', 'Have you dropped the passenger at the destination?', { okText: 'Yes, Complete', cancelText: 'Not Yet' });
                if (!ok) return;
                auth.updateRide(rideId, { status: 'Completed', completedAt: new Date().toISOString() });
                render();
                showAlert('Ride Completed', 'Great job! The fare has been added to your earnings.', 'success');
            }
        });

        render();
    }

    /* ---------- Profile ---------- */
    function initProfile() {
        const form = $('#profile-form');
        if (!form) return;

        function fill() {
            const me = auth.getCurrentUser();
            $('#profile-name').value = me.name || '';
            $('#profile-email').value = me.email || '';
            $('#profile-phone').value = me.phone || '';
            $('#profile-vehicle').value = me.vehicle || '';
            $('#profile-display-name').textContent = me.name || 'Rider';
            $('#profile-display-email').textContent = me.email;
            $('#profile-display-vehicle').textContent = me.vehicle ? 'Vehicle: ' + me.vehicle : 'No vehicle added yet';
        }

        form.addEventListener('submit', event => {
            event.preventDefault();
            clearErrors(form);
            const name = $('#profile-name').value.trim();
            const phone = $('#profile-phone').value.trim();
            const vehicle = $('#profile-vehicle').value.trim();
            let ok = true;
            if (name.length < 2) { showError($('#profile-name-error'), 'Please enter your full name'); ok = false; }
            if (!RX.isValidPhone(phone)) { showError($('#profile-phone-error'), 'Please enter a valid phone number'); ok = false; }
            if (!vehicle) { showError($('#profile-vehicle-error'), 'Please enter your vehicle details'); ok = false; }
            if (!ok) return;
            auth.updateUser(rider.email, { name, phone, vehicle });
            fill();
            RX.updateHeader();
            showAlert('Profile Saved', 'Your profile has been updated.', 'success');
        });

        fill();
    }

    initDashboard();
    initRides();
    initProfile();
})();
