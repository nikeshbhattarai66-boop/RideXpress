// user.js
// Passenger pages: Book a Ride, Ride History (with feedback) and Contact Us.

(function () {
    'use strict';

    const auth = window.auth;
    const RX = window.RX;
    if (!auth || !RX) return;
    const { $, $$, escapeHtml, formatRs, parseRs, showAlert, showConfirm, showPopup, hidePopups, showError, hideError, clearErrors } = RX;

    const STATUS_CLASS = {
        'Requested': 'status-requested',
        'Accepted': 'status-accepted',
        'In Progress': 'status-in-progress',
        'Completed': 'status-completed',
        'Cancelled': 'status-cancelled'
    };

    function toISODate(date) {
        const d = new Date(date);
        const pad = n => String(n).padStart(2, '0');
        return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
    }

    function starsHtml(rating) {
        if (!rating) return '-';
        let html = '';
        for (let i = 1; i <= 5; i++) {
            if (rating >= i) html += '<i class="fas fa-star"></i>\n';
            else if (rating >= i - 0.5) html += '<i class="fas fa-star-half-alt"></i>\n';
            else html += '<i class="far fa-star"></i>\n';
        }
        return html + Number(rating).toFixed(1);
    }

    /* =====================================================================
       BOOK A RIDE
       ===================================================================== */
    function initBooking() {
        const section = $('#booking-section');
        if (!section) return;

        const pickupInput = $('#pickup');
        const destinationInput = $('#destination');
        const rideTypeSelect = $('#ride-type');
        const passengersSelect = $('#passengers');
        const scheduledInput = $('#scheduled-time');
        const vehicleCards = $$('.vehicle-card', section);
        const mapFrame = $('#route-map');
        const fares = auth.getFares();
        const defaults = { pickup: pickupInput.value, destination: destinationInput.value };

        // Show the current fares (admins can change them in Settings)
        vehicleCards.forEach(card => {
            const vehicle = card.getAttribute('data-vehicle');
            const price = card.querySelector('.vehicle-price');
            if (price && fares[vehicle] !== undefined) price.textContent = formatRs(fares[vehicle]);
        });

        function selectedCard() {
            return vehicleCards.find(c => c.classList.contains('selected')) || vehicleCards[0];
        }

        function updateOverlay() {
            const card = selectedCard();
            $('#overlay-pickup').textContent = pickupInput.value.trim() || 'Enter pickup location';
            $('#overlay-destination').textContent = destinationInput.value.trim() || 'Enter destination';
            if (card) {
                $('#overlay-vehicle').textContent = card.getAttribute('data-vehicle');
                $('#overlay-eta').textContent = card.querySelector('.vehicle-time').textContent;
            }
        }

        function selectVehicle(card) {
            vehicleCards.forEach(c => c.classList.remove('selected'));
            card.classList.add('selected');
            updateOverlay();
        }

        vehicleCards.forEach(card => {
            card.setAttribute('role', 'button');
            card.addEventListener('click', () => selectVehicle(card));
            card.addEventListener('keydown', event => {
                if (event.key === 'Enter' || event.key === ' ') {
                    event.preventDefault();
                    selectVehicle(card);
                }
            });
        });

        [pickupInput, destinationInput].forEach(input => {
            input.addEventListener('input', () => {
                hideError($(`#${input.id}-error`));
                updateOverlay();
            });
        });

        function toLocalInputValue(date) {
            const pad = n => String(n).padStart(2, '0');
            return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
        }

        function syncScheduleField() {
            const scheduled = rideTypeSelect.value === 'Scheduled Ride';
            scheduledInput.disabled = !scheduled;
            scheduledInput.min = toLocalInputValue(new Date());
            if (!scheduled) {
                scheduledInput.value = '';
                hideError($('#scheduled-time-error'));
            }
        }
        rideTypeSelect.addEventListener('change', syncScheduleField);
        syncScheduleField();

        function updateMap() {
            if (!mapFrame) return;
            const from = pickupInput.value.trim();
            const to = destinationInput.value.trim();
            if (!from || !to) return;
            mapFrame.src = 'https://maps.google.com/maps?saddr=' + encodeURIComponent(from + ', Nepal') +
                '&daddr=' + encodeURIComponent(to + ', Nepal') + '&output=embed';
        }

        function validateBooking() {
            let ok = true;
            clearErrors(section);
            const from = pickupInput.value.trim();
            const to = destinationInput.value.trim();
            if (!from) { showError($('#pickup-error'), 'Please enter a pickup location'); ok = false; }
            if (!to) { showError($('#destination-error'), 'Please enter a destination'); ok = false; }
            if (from && to && from.toLowerCase() === to.toLowerCase()) {
                showError($('#destination-error'), 'Destination must be different from pickup location');
                ok = false;
            }
            if (rideTypeSelect.value === 'Scheduled Ride') {
                const when = new Date(scheduledInput.value);
                if (!scheduledInput.value || isNaN(when.getTime())) {
                    showError($('#scheduled-time-error'), 'Please choose a date and time for your scheduled ride');
                    ok = false;
                } else if (when.getTime() < Date.now()) {
                    showError($('#scheduled-time-error'), 'Scheduled time must be in the future');
                    ok = false;
                }
            }
            if (!ok) {
                const firstError = $('.form-control.error', section);
                if (firstError) firstError.scrollIntoView({ behavior: 'smooth', block: 'center' });
            }
            return ok;
        }

        $('.find-rides-btn', section).addEventListener('click', () => {
            if (!pickupInput.value.trim() || !destinationInput.value.trim()) {
                validateBooking();
                showAlert('Error', 'Please enter both pickup and destination locations', 'error');
                return;
            }
            if (!validateBooking()) return;
            updateMap();
            updateOverlay();
            showAlert('Rides Available', `${vehicleCards.length} vehicle types are available from ${pickupInput.value.trim()} to ${destinationInput.value.trim()}. Choose your vehicle below.`, 'success', () => {
                const options = $('.vehicle-options', section);
                if (options) options.scrollIntoView({ behavior: 'smooth', block: 'center' });
            });
        });

        $('.call-driver-btn', section).addEventListener('click', () => {
            showAlert('Calling', 'Connecting you with your driver...', 'info');
        });

        // Confirm ride -> confirmation popup with the real details
        let pendingRide = null;
        $('.confirm-ride-btn', section).addEventListener('click', () => {
            if (!validateBooking()) return;
            const card = selectedCard();
            const vehicle = card.getAttribute('data-vehicle');
            const scheduled = rideTypeSelect.value === 'Scheduled Ride' ? scheduledInput.value : '';
            pendingRide = {
                pickup: pickupInput.value.trim(),
                destination: destinationInput.value.trim(),
                rideType: rideTypeSelect.value,
                passengers: passengersSelect.value,
                scheduledTime: scheduled,
                vehicle,
                eta: card.querySelector('.vehicle-time').textContent,
                fare: Number(fares[vehicle]) || parseRs(card.querySelector('.vehicle-price').textContent)
            };
            $('#confirm-from').textContent = pendingRide.pickup;
            $('#confirm-to').textContent = pendingRide.destination;
            $('#confirm-ride-type').textContent = pendingRide.rideType;
            $('#confirm-passengers').textContent = pendingRide.passengers;
            $('#confirm-schedule-row').style.display = scheduled ? 'flex' : 'none';
            $('#confirm-schedule').textContent = scheduled ? RX.formatDate(scheduled, true) : '';
            $('#confirm-eta').textContent = pendingRide.eta;
            $('#confirm-vehicle').textContent = vehicle;
            $('#confirm-fare').textContent = formatRs(pendingRide.fare);
            showPopup($('#confirmation-popup'));
        });

        $('#confirmation-submit').addEventListener('click', event => {
            event.preventDefault();
            const user = auth.getCurrentUser();
            if (!user || !pendingRide) { hidePopups(); return; }
            pendingRide.payment = $('#confirm-payment').value;
            pendingRide.userEmail = user.email;
            pendingRide.userName = user.name;
            auth.addRide(pendingRide);
            pendingRide = null;
            showPopup($('#ride-confirmed-popup'));
        });

        $('#ride-confirmed-ok').addEventListener('click', () => {
            hidePopups();
            window.location.href = 'ride-history.html';
        });

        // Cancel booking
        $('.cancel-booking-btn', section).addEventListener('click', () => {
            showPopup($('#cancel-confirmation-popup'));
        });

        $('#cancel-ride-yes').addEventListener('click', () => {
            hidePopups();
            pickupInput.value = defaults.pickup;
            destinationInput.value = defaults.destination;
            rideTypeSelect.selectedIndex = 0;
            passengersSelect.selectedIndex = 0;
            syncScheduleField();
            selectVehicle(vehicleCards[0]);
            clearErrors(section);
            window.location.href = '../../index.html';
        });

        updateOverlay();
    }

    /* =====================================================================
       RIDE HISTORY
       ===================================================================== */
    function initHistory() {
        const section = $('#history-section');
        if (!section) return;

        const PAGE_SIZE = 5;
        const tabState = {};

        function userRowHtml(ride) {
            const date = new Date(ride.createdAt);
            const canCancel = ride.status === 'Requested' || ride.status === 'Accepted';
            const canRate = ride.status === 'Completed' && !ride.rating;
            return `
                <tr data-date="${toISODate(date)}" data-ride-id="${escapeHtml(ride.id)}" class="stored-ride">
                    <td>
                        <div class="ride-date">${escapeHtml(RX.formatDate(ride.createdAt))}</div>
                        <div class="ride-time">${escapeHtml(date.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' }))}</div>
                    </td>
                    <td>
                        <div class="ride-locations">
                            <div class="ride-from"><i class="fas fa-map-marker-alt"></i> <span>${escapeHtml(ride.pickup)}</span></div>
                            <div class="ride-to"><i class="fas fa-flag"></i> <span>${escapeHtml(ride.destination)}</span></div>
                        </div>
                    </td>
                    <td>
                        <div class="ride-driver">
                            <div class="driver-avatar"><i class="fas fa-user"></i></div>
                            <div>
                                <div>${escapeHtml(ride.riderName || 'Awaiting rider')}</div>
                                <div class="ride-time">${escapeHtml(ride.vehicle)}</div>
                            </div>
                        </div>
                    </td>
                    <td class="ride-fare">${formatRs(ride.fare)}</td>
                    <td class="ride-rating">${starsHtml(ride.rating)}</td>
                    <td><span class="ride-status ${STATUS_CLASS[ride.status] || 'status-in-progress'}">${escapeHtml(ride.status)}</span></td>
                    <td>
                        <div class="ride-actions">
                            <button class="action-btn btn-view view-ride-btn">View</button>
                            ${canRate ? '<button class="action-btn btn-rate rate-ride-btn">Rate</button>' : ''}
                            ${canCancel ? '<button class="action-btn btn-cancel cancel-ride-btn">Cancel</button>' : ''}
                        </div>
                    </td>
                </tr>`;
        }

        function riderRowHtml(ride) {
            const date = new Date(ride.createdAt);
            return `
                <tr data-date="${toISODate(date)}" data-ride-id="${escapeHtml(ride.id)}" class="stored-ride">
                    <td>
                        <div class="ride-date">${escapeHtml(RX.formatDate(ride.createdAt))}</div>
                        <div class="ride-time">${escapeHtml(date.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' }))}</div>
                    </td>
                    <td>
                        <div class="ride-locations">
                            <div class="ride-from"><i class="fas fa-map-marker-alt"></i> <span>${escapeHtml(ride.pickup)}</span></div>
                            <div class="ride-to"><i class="fas fa-flag"></i> <span>${escapeHtml(ride.destination)}</span></div>
                        </div>
                    </td>
                    <td>
                        <div class="ride-driver">
                            <div class="driver-avatar"><i class="fas fa-user"></i></div>
                            <div>
                                <div>${escapeHtml(ride.userName)}</div>
                                <div class="ride-time">${escapeHtml(ride.passengers)}</div>
                            </div>
                        </div>
                    </td>
                    <td class="ride-fare">${formatRs(ride.fare)}</td>
                    <td class="ride-rating">${starsHtml(ride.rating)}</td>
                    <td><span class="ride-status ${STATUS_CLASS[ride.status] || 'status-in-progress'}">${escapeHtml(ride.status)}</span></td>
                    <td><div class="ride-actions"><button class="action-btn btn-view view-ride-btn">View</button></div></td>
                </tr>`;
        }

        function loadStoredRides() {
            const user = auth.getCurrentUser();
            $$('tr.stored-ride', section).forEach(tr => tr.remove());
            if (!user) return;
            const rides = auth.getRides();
            const userBody = $('#user-history-tab .history-body');
            const riderBody = $('#rider-history-tab .history-body');
            const mine = rides.filter(r => r.userEmail === user.email);
            if (userBody && mine.length) userBody.insertAdjacentHTML('afterbegin', mine.map(userRowHtml).join(''));
            const driven = rides.filter(r => r.riderEmail === user.email);
            if (riderBody && driven.length) riderBody.insertAdjacentHTML('afterbegin', driven.map(riderRowHtml).join(''));
            buildFeedbackOptions(mine);
        }

        function rowMatchesFilter(row, filter) {
            if (filter === 'all' || filter === 'earnings') return true;
            const date = new Date(row.getAttribute('data-date') + 'T00:00:00');
            if (isNaN(date.getTime())) return false;
            const today = new Date();
            today.setHours(0, 0, 0, 0);
            const days = (today - date) / 86400000;
            if (filter === 'today') return days === 0;
            if (filter === 'week') return days >= 0 && days < 7;
            if (filter === 'month') return date.getMonth() === today.getMonth() && date.getFullYear() === today.getFullYear();
            if (filter === '3months') return days >= 0 && days <= 92;
            return true;
        }

        function refreshTab(tab) {
            const state = tabState[tab.id] || (tabState[tab.id] = { filter: 'all', search: '', page: 1 });
            const body = $('.history-body', tab);
            if (!body) return;
            let rows = $$('tr', body);
            rows.forEach(row => { row.style.display = 'none'; });

            const search = state.search.toLowerCase();
            let visible = rows.filter(row => rowMatchesFilter(row, state.filter) && (!search || row.textContent.toLowerCase().includes(search)));
            if (state.filter === 'earnings') {
                visible.sort((a, b) => parseRs($('.ride-fare', b).textContent) - parseRs($('.ride-fare', a).textContent));
                visible.forEach(row => body.appendChild(row));
            }

            const pages = Math.max(1, Math.ceil(visible.length / PAGE_SIZE));
            state.page = Math.min(state.page, pages);
            visible.slice((state.page - 1) * PAGE_SIZE, state.page * PAGE_SIZE).forEach(row => { row.style.display = ''; });

            const pagination = $('.history-pagination', tab);
            if (pagination) {
                pagination.innerHTML = '';
                if (pages > 1) {
                    for (let i = 1; i <= pages; i++) {
                        const btn = document.createElement('div');
                        btn.className = 'pagination-btn' + (i === state.page ? ' active' : '');
                        btn.textContent = i;
                        btn.addEventListener('click', () => { state.page = i; refreshTab(tab); });
                        pagination.appendChild(btn);
                    }
                    if (state.page < pages) {
                        const next = document.createElement('div');
                        next.className = 'pagination-btn';
                        next.textContent = '>';
                        next.addEventListener('click', () => { state.page += 1; refreshTab(tab); });
                        pagination.appendChild(next);
                    }
                }
            }

            const total = visible
                .filter(row => !/cancel/i.test(($('.ride-status', row) || {}).textContent || ''))
                .reduce((sum, row) => sum + parseRs($('.ride-fare', row).textContent), 0);
            const shown = visible.slice((state.page - 1) * PAGE_SIZE, state.page * PAGE_SIZE).length;
            const count = $('.summary-count', tab);
            if (count) count.textContent = visible.length ? `Showing ${shown} of ${visible.length} rides` : 'No rides found';
            const totalEl = $('.summary-total', tab);
            if (totalEl) totalEl.textContent = formatRs(total);

            let empty = $('.history-empty', tab);
            if (!visible.length) {
                if (!empty) {
                    empty = document.createElement('p');
                    empty.className = 'history-empty';
                    empty.textContent = 'No rides match your filter.';
                    body.closest('table').insertAdjacentElement('afterend', empty);
                }
            } else if (empty) {
                empty.remove();
            }
        }

        $$('.history-tab-content', section).forEach(tab => {
            $$('.filter-btn', tab).forEach(button => {
                button.addEventListener('click', () => {
                    $$('.filter-btn', tab).forEach(b => b.classList.remove('active'));
                    button.classList.add('active');
                    const state = tabState[tab.id] || (tabState[tab.id] = { filter: 'all', search: '', page: 1 });
                    state.filter = button.getAttribute('data-filter') || 'all';
                    state.page = 1;
                    refreshTab(tab);
                });
            });
            const search = $('.history-search-input', tab);
            if (search) {
                search.addEventListener('input', () => {
                    const state = tabState[tab.id] || (tabState[tab.id] = { filter: 'all', search: '', page: 1 });
                    state.search = search.value.trim();
                    state.page = 1;
                    refreshTab(tab);
                });
            }
        });

        // Tabs
        const historyTabs = $$('.history-tab', section);
        function activateTab(tab) {
            const tabId = tab.getAttribute('data-tab');
            historyTabs.forEach(t => {
                t.classList.toggle('active', t === tab);
                t.setAttribute('aria-selected', String(t === tab));
            });
            $$('.history-tab-content', section).forEach(content => {
                content.classList.toggle('active', content.id === `${tabId}-tab`);
            });
        }
        historyTabs.forEach(tab => {
            tab.addEventListener('click', () => activateTab(tab));
            tab.addEventListener('keydown', event => {
                if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); activateTab(tab); }
            });
        });
        const user = auth.getCurrentUser();
        if (user && user.role === 'rider') {
            const riderTab = historyTabs.find(t => t.getAttribute('data-tab') === 'rider-history');
            if (riderTab) activateTab(riderTab);
        }

        // Row actions
        function rowDetails(row) {
            const cells = row.querySelectorAll('td');
            const date = cells[0] ? cells[0].innerText.replace(/\s+/g, ' ').trim() : '';
            const from = ($('.ride-from span', row) || {}).textContent || '';
            const to = ($('.ride-to span', row) || {}).textContent || '';
            const person = cells[2] ? cells[2].innerText.replace(/\s*\n\s*/g, ' • ').trim() : '';
            const fare = ($('.ride-fare', row) || {}).textContent || '';
            const status = ($('.ride-status', row) || {}).textContent || '';
            const rating = ($('.ride-rating', row) || {}).textContent.replace(/\s+/g, ' ').trim();
            const isRiderTab = !!row.closest('#rider-history-tab');
            return { date, from, to, person, fare, status, rating, isRiderTab };
        }

        section.addEventListener('click', async event => {
            const button = event.target.closest('.action-btn');
            if (!button) return;
            const row = button.closest('tr');
            const d = rowDetails(row);
            const rideId = row.getAttribute('data-ride-id');

            if (button.classList.contains('view-ride-btn')) {
                const stored = rideId ? auth.getRides().find(r => r.id === rideId) : null;
                let message = `Date: ${d.date}\nFrom: ${d.from}\nTo: ${d.to}\n${d.isRiderTab ? 'Passenger' : 'Driver'}: ${d.person}\nFare: ${d.fare}\nRating: ${d.rating || '-'}\nStatus: ${d.status}`;
                if (stored) message = `Ride ID: ${stored.id}\n` + message + `\nRide type: ${stored.rideType}\nPayment: ${stored.payment}`;
                showAlert('Ride Details', message, 'info');
            } else if (button.classList.contains('rate-ride-btn')) {
                const select = $('#feedback-ride');
                const value = rideId || row.getAttribute('data-feedback-value');
                if (select && value) select.value = value;
                const form = $('.feedback-section');
                if (form) form.scrollIntoView({ behavior: 'smooth', block: 'start' });
            } else if (button.classList.contains('cancel-ride-btn')) {
                const ok = await showConfirm('Cancel Ride', `Are you sure you want to cancel this ride from ${d.from} to ${d.to}?`, { okText: 'Yes, Cancel Ride', cancelText: 'No, Keep Ride', type: 'warning' });
                if (!ok) return;
                if (rideId) auth.updateRide(rideId, { status: 'Cancelled' });
                const statusEl = $('.ride-status', row);
                statusEl.className = 'ride-status status-cancelled';
                statusEl.textContent = 'Cancelled';
                button.remove();
                refreshTab(row.closest('.history-tab-content'));
                showAlert('Ride Cancelled', 'Your ride has been cancelled.', 'success');
            }
        });

        // Feedback form
        const feedbackSelect = $('#feedback-ride');
        const staticOptions = feedbackSelect ? $$('option', feedbackSelect).map(o => o.cloneNode(true)) : [];

        // Link the demo rows' "Rate" buttons to their feedback options
        $$('#user-history-tab .history-body tr').forEach((row, index) => {
            if (staticOptions[index + 1]) row.setAttribute('data-feedback-value', staticOptions[index + 1].value);
        });

        function buildFeedbackOptions(myRides) {
            if (!feedbackSelect) return;
            feedbackSelect.innerHTML = '';
            staticOptions.slice(0, 1).forEach(o => feedbackSelect.appendChild(o.cloneNode(true)));
            myRides.filter(r => r.status === 'Completed').forEach(ride => {
                const option = document.createElement('option');
                option.value = ride.id;
                option.textContent = `${RX.formatDate(ride.createdAt)} - ${ride.pickup} to ${ride.destination}`;
                feedbackSelect.appendChild(option);
            });
            staticOptions.slice(1).forEach(o => feedbackSelect.appendChild(o.cloneNode(true)));
        }

        const stars = $$('.feedback-star', section);
        let currentRating = 0;
        function paintStars(value, className) {
            stars.forEach((star, index) => star.classList.toggle(className, index < value));
        }
        function setRating(value) {
            currentRating = value;
            paintStars(value, 'active');
        }
        stars.forEach(star => {
            const value = parseInt(star.getAttribute('data-rating'), 10);
            star.addEventListener('click', () => setRating(value));
            star.addEventListener('keydown', event => {
                if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); setRating(value); }
            });
            star.addEventListener('mouseover', () => paintStars(value, 'hover'));
            star.addEventListener('mouseout', () => paintStars(0, 'hover'));
        });

        const thankYou = $('#feedback-thankyou');
        function resetFeedback() {
            if (feedbackSelect) feedbackSelect.value = '';
            setRating(0);
            $('#feedback-comment').value = '';
        }

        const feedbackCancel = $('#feedback-cancel');
        if (feedbackCancel) feedbackCancel.addEventListener('click', () => {
            resetFeedback();
            thankYou.style.display = 'none';
        });

        const feedbackSubmit = $('#feedback-submit');
        if (feedbackSubmit) feedbackSubmit.addEventListener('click', () => {
            const ride = feedbackSelect.value;
            const comment = $('#feedback-comment').value.trim();
            if (!ride) { showAlert('Error', 'Please select a ride to review', 'error'); return; }
            if (currentRating === 0) { showAlert('Error', 'Please provide a rating', 'error'); return; }
            if (!comment) { showAlert('Error', 'Please provide your feedback comments', 'error'); return; }

            const user = auth.getCurrentUser();
            const label = feedbackSelect.options[feedbackSelect.selectedIndex].textContent.trim();
            auth.addFeedback({ userEmail: user ? user.email : '', userName: user ? user.name : 'Guest', ride, rideLabel: label, rating: currentRating, comment });
            if (auth.getRides().some(r => r.id === ride)) {
                auth.updateRide(ride, { rating: currentRating });
                loadStoredRides();
                $$('.history-tab-content', section).forEach(refreshTab);
            }

            thankYou.style.display = 'block';
            resetFeedback();
            feedbackSubmit.disabled = true;
            setTimeout(() => {
                thankYou.style.display = 'none';
                feedbackSubmit.disabled = false;
            }, 3000);
        });

        function renderAll() {
            loadStoredRides();
            $$('.history-tab-content', section).forEach(refreshTab);
        }
        renderAll();
        document.addEventListener('rx:login', renderAll);
    }

    /* =====================================================================
       CONTACT US
       ===================================================================== */
    function initContact() {
        const section = $('#contact-section');
        if (!section) return;
        const fields = ['name', 'email', 'subject', 'message'];
        const input = name => $(`#contact-${name}`);

        function prefill() {
            const user = auth.getCurrentUser();
            if (!user) return;
            if (!input('name').value) input('name').value = user.name || '';
            if (!input('email').value) input('email').value = user.email || '';
        }

        function clearForm() {
            fields.forEach(f => { input(f).value = ''; });
            clearErrors(section);
            prefill();
        }

        fields.forEach(f => input(f).addEventListener('input', () => hideError($(`#contact-${f}-error`))));

        $('#contact-cancel').addEventListener('click', event => {
            event.preventDefault();
            clearForm();
        });

        $('#contact-submit').addEventListener('click', event => {
            event.preventDefault();
            clearErrors(section);
            const data = {};
            fields.forEach(f => { data[f] = input(f).value.trim(); });
            let ok = true;
            if (!data.name) { showError($('#contact-name-error'), 'Please enter your name'); ok = false; }
            if (!data.email) { showError($('#contact-email-error'), 'Please enter your email'); ok = false; }
            else if (!RX.isValidEmail(data.email)) { showError($('#contact-email-error'), 'Please enter a valid email address'); ok = false; }
            if (!data.subject) { showError($('#contact-subject-error'), 'Please enter a subject'); ok = false; }
            if (!data.message || data.message.length < 10) { showError($('#contact-message-error'), 'Please enter a message (at least 10 characters)'); ok = false; }
            if (!ok) return;

            auth.addMessage(data);
            showAlert('Success', 'Thank you for your message! We will get back to you soon.', 'success');
            clearForm();
        });

        prefill();
        document.addEventListener('rx:login', prefill);
    }

    initBooking();
    initHistory();
    initContact();
})();
