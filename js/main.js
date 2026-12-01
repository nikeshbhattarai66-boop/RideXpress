// main.js
// Shared behaviour for every RideXpress page: header, mobile menu, popups, alerts,
// login / signup (popup and full-page forms) and small helpers used by the page scripts.

(function () {
    'use strict';

    // Paste your Google OAuth Client ID here to turn on "Sign in with Google".
    // Create one at https://console.cloud.google.com/apis/credentials (type: Web application).
    const GOOGLE_CLIENT_ID = '';

    const auth = window.auth;
    const $ = (selector, scope) => (scope || document).querySelector(selector);
    const $$ = (selector, scope) => Array.from((scope || document).querySelectorAll(selector));
    const ROOT = document.body.getAttribute('data-root') || '';
    const PROTECTED_PAGES = ['book-ride.html', 'ride-history.html', 'contact.html'];

    let targetAfterLogin = null;

    // ---------- Helpers ----------
    function escapeHtml(value) {
        return String(value === undefined || value === null ? '' : value)
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;')
            .replace(/'/g, '&#39;');
    }

    function formatRs(amount) {
        const value = Number(amount) || 0;
        return 'Rs ' + value.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
    }

    function parseRs(text) {
        const value = parseFloat(String(text || '').replace(/[^0-9.]/g, ''));
        return isNaN(value) ? 0 : value;
    }

    function formatDate(iso, withTime) {
        const date = new Date(iso);
        if (isNaN(date.getTime())) return '-';
        const options = { month: 'short', day: 'numeric', year: 'numeric' };
        const text = date.toLocaleDateString('en-US', options);
        if (!withTime) return text;
        return text + ' ' + date.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' });
    }

    function isValidEmail(email) {
        return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(String(email || '').trim());
    }

    // At least 8 characters, one uppercase letter, one number and one special character.
    function isValidPassword(password) {
        return /^(?=.*[A-Z])(?=.*\d)(?=.*[^A-Za-z0-9]).{8,}$/.test(password || '');
    }

    function isValidPhone(phone) {
        const digits = String(phone || '').replace(/[\s()-]/g, '');
        return /^\+?\d{7,15}$/.test(digits);
    }

    const PASSWORD_RULE = 'Password must contain at least 8 characters, one uppercase letter, one number, and one special character';

    function showError(element, message) {
        if (!element) return;
        element.textContent = message;
        element.style.display = 'block';
        const input = element.parentElement && element.parentElement.querySelector('.form-control');
        if (input) input.classList.add('error');
    }

    function hideError(element) {
        if (!element) return;
        element.textContent = '';
        element.style.display = 'none';
        const input = element.parentElement && element.parentElement.querySelector('.form-control');
        if (input) input.classList.remove('error');
    }

    function clearErrors(scope) {
        $$('.error-message', scope).forEach(hideError);
    }

    // ---------- Popups ----------
    const overlay = $('#login-popup-overlay');

    function isOpen(popup) {
        return popup && popup.style.display === 'block' && popup.dataset.closing !== 'true';
    }

    function hideImmediately(popup) {
        clearTimeout(popup._hideTimer);
        popup.dataset.closing = 'false';
        popup.style.opacity = 0;
        popup.style.transform = 'translate(-50%, -50%) scale(0.9)';
        popup.style.display = 'none';
    }

    function showPopup(popup) {
        if (!popup) return;
        $$('.popup').forEach(p => { if (p !== popup) hideImmediately(p); });
        clearTimeout(popup._hideTimer);
        popup.dataset.closing = 'false';
        popup.style.display = 'block';
        if (overlay) {
            clearTimeout(overlay._hideTimer);
            overlay.style.display = 'block';
        }
        // Force a reflow so the transition runs.
        void popup.offsetWidth;
        popup.style.opacity = 1;
        popup.style.transform = 'translate(-50%, -50%) scale(1)';
        if (overlay) overlay.style.opacity = 1;
        document.body.classList.add('popup-open');
        const focusTarget = popup.querySelector('input:not([type="checkbox"]):not([disabled]), select, button.btn-primary');
        if (focusTarget) setTimeout(() => focusTarget.focus({ preventScroll: true }), 50);
    }

    function hidePopups() {
        $$('.popup').forEach(popup => {
            if (popup.style.display !== 'block') return;
            popup.dataset.closing = 'true';
            popup.style.opacity = 0;
            popup.style.transform = 'translate(-50%, -50%) scale(0.9)';
            clearTimeout(popup._hideTimer);
            popup._hideTimer = setTimeout(() => {
                popup.style.display = 'none';
                popup.dataset.closing = 'false';
            }, 300);
        });
        if (overlay) {
            overlay.style.opacity = 0;
            clearTimeout(overlay._hideTimer);
            overlay._hideTimer = setTimeout(() => { overlay.style.display = 'none'; }, 300);
        }
        document.body.classList.remove('popup-open');
        if (alertState.resolve) {
            const resolve = alertState.resolve;
            alertState.resolve = null;
            resolve(false);
        }
    }

    // ---------- Alert / confirm ----------
    const alertPopup = $('#custom-alert-popup');
    const alertState = { resolve: null, onOk: null };

    function setAlertContent(title, message, type) {
        $('#alert-title').textContent = title;
        $('#alert-message').textContent = message;
        const alertIcon = $('#alert-icon');
        alertIcon.innerHTML = '';
        const icon = document.createElement('i');
        icon.className = 'fas';
        switch (type) {
            case 'success': icon.classList.add('fa-check-circle', 'alert-success'); break;
            case 'warning': icon.classList.add('fa-exclamation-triangle', 'alert-warning'); break;
            case 'error': icon.classList.add('fa-times-circle', 'alert-error'); break;
            case 'question': icon.classList.add('fa-question-circle', 'alert-info'); break;
            default: icon.classList.add('fa-info-circle', 'alert-info');
        }
        alertIcon.appendChild(icon);
    }

    function showAlert(title, message, type = 'info', onOk = null) {
        if (!alertPopup) return;
        if (alertState.resolve) { const r = alertState.resolve; alertState.resolve = null; r(false); }
        setAlertContent(title, message, type);
        $('#alert-cancel').style.display = 'none';
        $('#alert-ok').textContent = 'OK';
        alertState.onOk = onOk;
        showPopup(alertPopup);
    }

    function showConfirm(title, message, options = {}) {
        return new Promise(resolve => {
            if (!alertPopup) { resolve(window.confirm(message)); return; }
            if (alertState.resolve) { const r = alertState.resolve; alertState.resolve = null; r(false); }
            setAlertContent(title, message, options.type || 'question');
            const cancel = $('#alert-cancel');
            cancel.style.display = 'inline-block';
            cancel.textContent = options.cancelText || 'Cancel';
            $('#alert-ok').textContent = options.okText || 'Yes';
            alertState.onOk = null;
            showPopup(alertPopup);
            alertState.resolve = resolve;
        });
    }

    if (alertPopup) {
        $('#alert-ok').addEventListener('click', () => {
            const resolve = alertState.resolve;
            const onOk = alertState.onOk;
            alertState.resolve = null;
            alertState.onOk = null;
            hidePopups();
            if (resolve) resolve(true);
            if (onOk) setTimeout(onOk, 320);
        });
        $('#alert-cancel').addEventListener('click', () => hidePopups());
    }

    // Generic close / cancel buttons and overlay
    $$('.popup-close, .popup-cancel').forEach(button => {
        button.addEventListener('click', event => {
            event.preventDefault();
            hidePopups();
        });
    });
    if (overlay) overlay.addEventListener('click', hidePopups);
    document.addEventListener('keydown', event => {
        if (event.key === 'Escape' && $$('.popup').some(isOpen)) hidePopups();
    });

    // ---------- Header ----------
    const header = $('header');
    const navLinksContainer = $('#nav-links');
    const mobileMenuBtn = $('#mobile-menu-btn');

    function closeMobileMenu() {
        if (!navLinksContainer || !mobileMenuBtn) return;
        navLinksContainer.classList.remove('active');
        if (header) header.classList.remove('menu-open');
        mobileMenuBtn.setAttribute('aria-expanded', 'false');
        const icon = mobileMenuBtn.querySelector('i');
        if (icon) { icon.classList.remove('fa-times'); icon.classList.add('fa-bars'); }
    }

    if (mobileMenuBtn && navLinksContainer) {
        mobileMenuBtn.addEventListener('click', event => {
            event.stopPropagation();
            const isExpanded = !navLinksContainer.classList.contains('active');
            navLinksContainer.classList.toggle('active', isExpanded);
            if (header) header.classList.toggle('menu-open', isExpanded);
            mobileMenuBtn.setAttribute('aria-expanded', String(isExpanded));
            const icon = mobileMenuBtn.querySelector('i');
            if (icon) {
                icon.classList.toggle('fa-bars', !isExpanded);
                icon.classList.toggle('fa-times', isExpanded);
            }
        });
        document.addEventListener('click', event => {
            if (header && header.classList.contains('menu-open') && !header.contains(event.target)) closeMobileMenu();
        });
        window.addEventListener('resize', () => { if (window.innerWidth > 768) closeMobileMenu(); });
    }

    // Highlight the current page in the navigation
    const currentNav = document.body.getAttribute('data-page');
    $$('.nav-links .nav-link').forEach(link => {
        if (link.getAttribute('data-nav') === currentNav) {
            link.classList.add('active');
            link.setAttribute('aria-current', 'page');
        }
    });

    function updateHeader() {
        const user = auth.getCurrentUser();
        const loginBtn = $('header .login-btn');
        const signupBtn = $('header .signup-btn');
        const logoutBtn = $('#logout-btn');
        const greeting = $('#user-greeting');
        const adminLink = $('.admin-link');
        const riderLink = $('.rider-link');

        if (user) {
            if (loginBtn) loginBtn.style.display = 'none';
            if (signupBtn) signupBtn.style.display = 'none';
            if (logoutBtn) logoutBtn.style.display = 'block';
            if (greeting) {
                greeting.textContent = 'Hi, ' + (user.name || user.email).split(' ')[0];
                greeting.title = `${user.email} (${user.role})`;
                greeting.style.display = 'inline-block';
            }
        } else {
            if (loginBtn) loginBtn.style.display = '';
            if (signupBtn) signupBtn.style.display = '';
            if (logoutBtn) logoutBtn.style.display = 'none';
            if (greeting) greeting.style.display = 'none';
        }
        if (adminLink) adminLink.style.display = user && user.role === 'admin' ? 'flex' : 'none';
        if (riderLink) riderLink.style.display = user && user.role === 'rider' ? 'flex' : 'none';
        return user;
    }

    // Pages that need any logged-in account show a "Login Required" panel otherwise.
    function applyProtection() {
        if (!document.body.hasAttribute('data-protected')) return;
        const user = auth.getCurrentUser();
        $$('.login-required').forEach(panel => {
            const contentId = panel.id.replace('-login-required', '-content');
            const content = document.getElementById(contentId);
            panel.style.display = user ? 'none' : 'block';
            if (content) content.style.display = user ? 'block' : 'none';
        });
    }

    // Role-only pages (admin / rider) redirect to the right login page.
    const requiredRole = document.body.getAttribute('data-require-role');
    if (requiredRole) {
        const allowed = auth.requireRole(requiredRole);
        if (!allowed) {
            // Hide the page while the browser redirects.
            document.documentElement.style.visibility = 'hidden';
        }
    }

    updateHeader();
    applyProtection();

    const logoutBtn = $('#logout-btn');
    if (logoutBtn) {
        logoutBtn.addEventListener('click', async () => {
            const ok = await showConfirm('Logout', 'Are you sure you want to logout?', { okText: 'Logout', cancelText: 'Stay', type: 'warning' });
            if (ok) auth.logout();
        });
    }

    // ---------- Login prompt for protected links ----------
    const loginPromptPopup = $('#login-prompt-popup');

    function showLoginPrompt(target) {
        targetAfterLogin = target || null;
        showPopup(loginPromptPopup);
    }

    function isProtectedHref(href) {
        if (!href) return false;
        const file = href.split('#')[0].split('?')[0].split('/').pop();
        return PROTECTED_PAGES.includes(file);
    }

    document.addEventListener('click', event => {
        const link = event.target.closest('a[href]');
        if (!link || auth.getCurrentUser()) return;
        const href = link.getAttribute('href');
        if (isProtectedHref(href) && !link.closest('.auth-card')) {
            event.preventDefault();
            closeMobileMenu();
            showLoginPrompt(link.href);
        }
    });

    const loginPromptConfirmBtn = $('#login-prompt-confirm');
    if (loginPromptConfirmBtn) {
        loginPromptConfirmBtn.addEventListener('click', event => {
            event.preventDefault();
            openLogin('user');
        });
    }

    // ---------- Login & signup popups ----------
    const loginPopup = $('#login-popup');
    const signupPopup = $('#signup-popup');

    function selectRole(popup, role) {
        if (!popup) return;
        const buttons = $$('.user-type-btn', popup);
        const match = buttons.find(b => b.getAttribute('data-user-type') === role) || buttons[0];
        buttons.forEach(b => b.classList.toggle('active', b === match));
        if (popup === signupPopup) toggleRiderFields();
    }

    function activeRole(popup) {
        const active = popup && $('.user-type-btn.active', popup);
        return active ? active.getAttribute('data-user-type') : 'user';
    }

    function toggleRiderFields() {
        const isRider = activeRole(signupPopup) === 'rider';
        $$('.rider-only-field', signupPopup).forEach(el => { el.style.display = isRider ? 'block' : 'none'; });
    }

    $$('.popup').forEach(popup => {
        $$('.user-type-btn', popup).forEach(button => {
            button.addEventListener('click', () => selectRole(popup, button.getAttribute('data-user-type')));
        });
    });

    function openLogin(role, email) {
        if (!loginPopup) return;
        clearErrors(loginPopup);
        if (role) selectRole(loginPopup, role);
        if (email) $('#login-email').value = email;
        showPopup(loginPopup);
    }

    function openSignup(role) {
        if (!signupPopup) return;
        clearErrors(signupPopup);
        if (role) selectRole(signupPopup, role);
        toggleRiderFields();
        showPopup(signupPopup);
    }

    $$('.login-btn').forEach(button => {
        button.addEventListener('click', event => {
            event.preventDefault();
            closeMobileMenu();
            if (button.closest('.login-required')) targetAfterLogin = window.location.href;
            openLogin(button.getAttribute('data-login-role'));
        });
    });

    $$('.signup-btn').forEach(button => {
        button.addEventListener('click', event => {
            event.preventDefault();
            closeMobileMenu();
            openSignup();
        });
    });

    function afterLogin(user) {
        hidePopups();
        if (user.role === 'admin' || user.role === 'rider') {
            window.location.href = auth.dashboardUrl(user.role);
            return;
        }
        if (targetAfterLogin && targetAfterLogin !== window.location.href) {
            window.location.href = targetAfterLogin;
            return;
        }
        updateHeader();
        applyProtection();
        document.dispatchEvent(new CustomEvent('rx:login', { detail: user }));
    }

    const loginForm = $('#login-popup-form');
    if (loginForm) {
        loginForm.addEventListener('submit', event => {
            event.preventDefault();
            const emailError = $('#login-email-error');
            const passwordError = $('#login-password-error');
            hideError(emailError);
            hideError(passwordError);

            const email = $('#login-email').value.trim();
            const password = $('#login-password').value;
            let isValid = true;

            if (!email) { showError(emailError, 'Email is required'); isValid = false; }
            else if (!isValidEmail(email)) { showError(emailError, 'Please enter a valid email address'); isValid = false; }
            if (!password) { showError(passwordError, 'Password is required'); isValid = false; }
            if (!isValid) return;

            const result = auth.login(email, password, activeRole(loginPopup), $('#remember-me').checked);
            if (!result.success) {
                showError(result.field === 'email' ? emailError : passwordError, result.message);
                return;
            }
            loginForm.reset();
            afterLogin(result.user);
        });
    }

    const signupForm = $('#signup-popup-form');
    if (signupForm) {
        signupForm.addEventListener('submit', event => {
            event.preventDefault();
            clearErrors(signupForm);
            const role = activeRole(signupPopup);
            const data = {
                role,
                name: $('#signup-name').value.trim(),
                email: $('#signup-email').value.trim(),
                phone: $('#signup-phone').value.trim(),
                vehicle: $('#signup-vehicle') ? $('#signup-vehicle').value.trim() : '',
                password: $('#signup-password').value,
                confirm: $('#signup-confirm').value
            };
            const errors = validateSignup(data);
            Object.keys(errors).forEach(field => showError($(`#signup-${field}-error`), errors[field]));
            if (Object.keys(errors).length) return;

            const result = auth.signup(data);
            if (!result.success) {
                showError($('#signup-email-error'), result.message);
                return;
            }
            signupForm.reset();
            selectRole(signupPopup, 'user');
            let opened = false;
            const goToLogin = () => {
                if (opened) return;
                opened = true;
                openLogin(role, data.email);
            };
            showAlert('Success', 'Account created successfully! You can now login.', 'success', goToLogin);
            setTimeout(() => { if (isOpen(alertPopup)) { hidePopups(); setTimeout(goToLogin, 320); } }, 2000);
        });
    }

    function validateSignup(data) {
        const errors = {};
        if (!data.name || data.name.length < 2) errors.name = 'Please enter your full name';
        if (!data.email) errors.email = 'Email is required';
        else if (!isValidEmail(data.email)) errors.email = 'Please enter a valid email address';
        if (!data.phone) errors.phone = 'Phone number is required';
        else if (!isValidPhone(data.phone)) errors.phone = 'Please enter a valid phone number';
        if (data.role === 'rider' && !data.vehicle) errors.vehicle = 'Please enter your vehicle details';
        if (!data.password) errors.password = 'Password is required';
        else if (!isValidPassword(data.password)) errors.password = PASSWORD_RULE;
        if (!data.confirm) errors.confirm = 'Please confirm your password';
        else if (data.password !== data.confirm) errors.confirm = 'Passwords do not match';
        return errors;
    }

    // ---------- Full-page login / signup forms (pages/*/login.html, signup.html) ----------
    const authForm = $('#auth-form');
    if (authForm) {
        const role = authForm.getAttribute('data-role');
        const type = authForm.getAttribute('data-type');
        const errorBox = $('#auth-error');
        const successBox = $('#auth-success');
        const params = new URLSearchParams(window.location.search);
        const emailInput = $('#auth-email');
        if (params.get('email') && emailInput) emailInput.value = params.get('email');
        if (params.get('registered') && successBox) {
            successBox.textContent = 'Account created successfully! Please login.';
            successBox.style.display = 'block';
        }
        if (params.get('next') && type === 'login' && errorBox) {
            errorBox.textContent = `Please login as ${role} to continue.`;
            errorBox.classList.add('is-info');
            errorBox.style.display = 'block';
        }

        const showBox = (box, message) => { box.textContent = message; box.style.display = 'block'; };

        authForm.addEventListener('submit', event => {
            event.preventDefault();
            clearErrors(authForm);
            errorBox.style.display = 'none';
            errorBox.classList.remove('is-info');
            successBox.style.display = 'none';

            if (type === 'login') {
                const email = emailInput.value.trim();
                const password = $('#auth-password').value;
                let isValid = true;
                if (!email) { showError($('#auth-email-error'), 'Email is required'); isValid = false; }
                else if (!isValidEmail(email)) { showError($('#auth-email-error'), 'Please enter a valid email address'); isValid = false; }
                if (!password) { showError($('#auth-password-error'), 'Password is required'); isValid = false; }
                if (!isValid) return;

                const result = auth.login(email, password, role, $('#auth-remember') && $('#auth-remember').checked);
                if (!result.success) {
                    if (result.actualRole) {
                        showBox(errorBox, `This email is registered as a ${result.actualRole}. Please use the ${result.actualRole} login page.`);
                    } else {
                        showBox(errorBox, result.message);
                    }
                    return;
                }
                showBox(successBox, 'Login successful! Redirecting...');
                const next = params.get('next');
                const safeNext = next && /^[a-z0-9-]+\.html$/i.test(next) ? next : null;
                setTimeout(() => {
                    window.location.href = safeNext || auth.dashboardUrl(result.user.role);
                }, 600);
            } else {
                const data = {
                    role,
                    name: $('#auth-name').value.trim(),
                    email: emailInput.value.trim(),
                    phone: $('#auth-phone').value.trim(),
                    vehicle: $('#auth-vehicle') ? $('#auth-vehicle').value.trim() : '',
                    password: $('#auth-password').value,
                    confirm: $('#auth-confirm').value
                };
                const errors = validateSignup(data);
                Object.keys(errors).forEach(field => showError($(`#auth-${field}-error`), errors[field]));
                if (Object.keys(errors).length) return;

                const result = auth.signup(data);
                if (!result.success) {
                    showError($('#auth-email-error'), result.message);
                    return;
                }
                authForm.reset();
                showBox(successBox, 'Account created successfully! Redirecting to login...');
                setTimeout(() => {
                    window.location.href = `login.html?registered=1&email=${encodeURIComponent(data.email)}`;
                }, 1200);
            }
        });
    }

    // ---------- Google Sign-In ----------
    function parseJwt(token) {
        try {
            const base64 = token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/');
            const json = decodeURIComponent(atob(base64).split('').map(c => '%' + ('00' + c.charCodeAt(0).toString(16)).slice(-2)).join(''));
            return JSON.parse(json);
        } catch (e) {
            return null;
        }
    }

    let googleRole = 'user';

    function handleGoogleSignIn(response) {
        const payload = response && response.credential ? parseJwt(response.credential) : null;
        if (!payload || !payload.email) {
            showAlert('Google Sign-In', 'Google sign-in failed. Please try again or use email and password.', 'error');
            return;
        }
        let user = auth.findUser(payload.email);
        if (!user) {
            if (googleRole === 'admin') {
                showAlert('Google Sign-In', 'No admin account uses this Google email.', 'error');
                return;
            }
            const randomPassword = 'G@' + Math.random().toString(36).slice(2) + 'A1';
            auth.signup({ name: payload.name || payload.email, email: payload.email, phone: '', role: googleRole, password: randomPassword, vehicle: '' });
            user = auth.findUser(payload.email);
        }
        auth.setCurrentUser(user, true);
        afterLogin(auth.getCurrentUser());
    }
    window.handleGoogleSignIn = handleGoogleSignIn;

    function loadGoogle(callback) {
        if (window.google && window.google.accounts) { callback(); return; }
        const script = document.createElement('script');
        script.src = 'https://accounts.google.com/gsi/client';
        script.async = true;
        script.onload = callback;
        script.onerror = () => showAlert('Google Sign-In', 'Could not reach Google. Check your internet connection.', 'error');
        document.head.appendChild(script);
    }

    $$('.google-signin-btn').forEach(button => {
        button.addEventListener('click', event => {
            event.preventDefault();
            const popup = button.closest('.popup');
            googleRole = activeRole(popup);
            if (!GOOGLE_CLIENT_ID) {
                showAlert('Google Sign-In', 'Google Sign-In is not set up yet. Please use your email and password for now.', 'info');
                return;
            }
            loadGoogle(() => {
                window.google.accounts.id.initialize({ client_id: GOOGLE_CLIENT_ID, callback: handleGoogleSignIn });
                window.google.accounts.id.prompt();
            });
        });
    });

    // ---------- Special offers ----------
    const OFFER_NAMES = {
        student: 'Student Discount (69% OFF your first ride)',
        festival: 'Festival Special (up to 45% OFF)'
    };

    $$('.claim-offer-btn').forEach(button => {
        button.addEventListener('click', () => {
            const user = auth.getCurrentUser();
            if (!user) {
                showLoginPrompt(window.location.href);
                return;
            }
            const offer = button.getAttribute('data-offer');
            const claimed = auth.read(auth.KEYS.offers, {}) || {};
            const mine = claimed[user.email] || [];
            if (mine.includes(offer)) {
                showAlert('Already Claimed', `You have already claimed the ${OFFER_NAMES[offer] || offer} offer. It will be applied to your next ride.`, 'info');
                return;
            }
            mine.push(offer);
            claimed[user.email] = mine;
            auth.write(auth.KEYS.offers, claimed);
            showAlert('Offer Claimed', `You have successfully claimed the ${OFFER_NAMES[offer] || offer} offer!`, 'success');
        });
    });

    // ---------- Account settings link (booking sidebar) ----------
    $$('.account-settings-link').forEach(link => {
        link.addEventListener('click', event => {
            event.preventDefault();
            const user = auth.getCurrentUser();
            if (!user) return;
            showAlert('My Account', `Name: ${user.name}\nEmail: ${user.email}\nPhone: ${user.phone || '-'}\nAccount type: ${user.role}`, 'info');
        });
    });

    // ---------- Window controls (minimize, maximize, close) ----------
    const mainContent = $('.main-content');
    $$('.window-control').forEach(control => {
        control.addEventListener('click', () => {
            if (!mainContent) return;
            const current = mainContent.style.transform;
            if (control.classList.contains('minimize-btn')) {
                const minimized = current === 'scale(0.9)';
                mainContent.style.transform = minimized ? 'scale(1)' : 'scale(0.9)';
                mainContent.style.opacity = minimized ? '1' : '0.8';
            } else if (control.classList.contains('maximize-btn')) {
                mainContent.style.transform = current === 'scale(1.1)' ? 'scale(1)' : 'scale(1.1)';
                mainContent.style.opacity = '1';
            } else if (control.classList.contains('close-btn')) {
                document.body.innerHTML = '<div class="closed-screen"><h1>RideXpress is closed</h1>' +
                    '<button class="btn btn-primary" onclick="window.location.reload()">Reopen RideXpress</button></div>';
            }
        });
    });

    // ---------- Misc ----------
    $$('.current-year').forEach(el => { el.textContent = new Date().getFullYear(); });

    const PLACEHOLDER_IMG = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(
        '<svg xmlns="http://www.w3.org/2000/svg" width="600" height="400" viewBox="0 0 600 400">' +
        '<rect width="600" height="400" fill="#FFE0C2"/><text x="300" y="215" font-family="Poppins, Arial" ' +
        'font-size="28" fill="#E65100" text-anchor="middle">RideXpress</text></svg>');
    $$('img').forEach(img => {
        if (img.closest('.google-signin-btn')) {
            img.addEventListener('error', () => { img.style.display = 'none'; }, { once: true });
            return;
        }
        img.addEventListener('error', () => { img.src = PLACEHOLDER_IMG; }, { once: true });
    });

    // Shared helpers for the page scripts
    window.RX = {
        $, $$, escapeHtml, formatRs, parseRs, formatDate,
        isValidEmail, isValidPassword, isValidPhone, PASSWORD_RULE,
        showError, hideError, clearErrors,
        showPopup, hidePopups, showAlert, showConfirm, showLoginPrompt,
        updateHeader, applyProtection
    };

    // Password change forms (rider profile, admin settings)
    $$('.password-form').forEach(form => {
        form.addEventListener('submit', event => {
            event.preventDefault();
            clearErrors(form);
            const user = auth.getCurrentUser();
            if (!user) return;
            const current = $('#current-password', form).value;
            const next = $('#new-password', form).value;
            const confirm = $('#confirm-new-password', form).value;
            let ok = true;
            if (!current) { showError($('#current-password-error', form), 'Current password is required'); ok = false; }
            if (!isValidPassword(next)) { showError($('#new-password-error', form), PASSWORD_RULE); ok = false; }
            if (next !== confirm) { showError($('#confirm-new-password-error', form), 'Passwords do not match'); ok = false; }
            if (!ok) return;
            const result = auth.changePassword(user.email, current, next);
            if (!result.success) {
                showError($('#current-password-error', form), result.message);
                return;
            }
            form.reset();
            showAlert('Password Updated', 'Your password has been changed successfully.', 'success');
        });
    });
})();
