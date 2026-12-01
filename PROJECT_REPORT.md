# RideXpress – Work Completed & Future Enhancements

1 December 2026

## Overview

RideXpress is now a working multi-page ride-booking website for three roles: User (passenger), Rider (driver) and Admin. It runs by opening `index.html`, with no server needed.

The uploaded zip held three copies of the site. The newest one, the multi-page version in `Finalone_manual_backup`, was chosen as the base. It was half-finished: its shared script crashed on load, so Login and every button did nothing. Six pages showed only their file name, and the Admin and Rider dashboards were blank. All of this was fixed and tested in a real browser on desktop and phone screen sizes. The final test run passed 60 of 60 checks with no script errors. No existing font sizes were changed.

## Bugs fixed

| Area | Problem before | Fix |
| --- | --- | --- |
| Whole site | Shared script crashed on load because it looked for buttons that only existed in the old single-page version | Rewrote the scripts so each page only runs what it has |
| Login | Any password worked; the Rider/User/Admin choice in Sign Up also changed Login | Real account check, per-popup role choice, Remember me |
| Sign Up | Accounts were never saved; no field checks | Accounts saved; name, email, phone, password and confirm checked |
| Dashboards | Admin and Rider dashboards were hidden (blank page); charts never loaded | Pages shown; Chart.js loaded and updated to its current settings |
| Placeholder pages | Six pages showed only "riders.html", "profile.html" and so on | Built real Users, Riders, Rides, Settings, My Rides and Profile pages |
| Popups | "Ride confirmed" box closed itself after a split second | Popup timing fixed; Escape and outside-click close popups |
| Booking | Confirm box always showed Jorpati → Lokanthali, 1.3 km | Shows the real pickup, destination, ride type, vehicle and fare |
| Map | Needed a Google API key, so it never showed | Embedded map that works without a key and follows your route |
| Ride history | Search, filters and page numbers did nothing; a typo broke one table row | All working; totals and "Showing X of Y" are calculated |
| Feedback stars | Stars stayed lit after the mouse moved away | Hover and selected states fixed |
| Rider stats | "Avg. Rating 8.2" with a clock icon | Renamed to "Hours Online" |
| Mobile | Booking page scrolled sideways; Sign Up and Login crowded the header | No sideways scroll; buttons moved into the ☰ menu |
| Small text fixes | Misspelled Google logo link, "Rs180", "RS 380.50", missing spaces, fixed 2023 copyright year | Corrected; year updates automatically |

## New pages and features

The biggest addition is a complete ride flow that connects all three roles:

1. A User books a ride; it is saved with the status **Requested**.
2. It appears in every Rider's **Ride Queue**; a rider accepts it.
3. The rider starts and completes it in **My Rides**, and the fare is added to their earnings.
4. The User sees each status change in **Ride History** and can rate the ride.
5. The Admin sees every ride, rating and contact message.

Other additions:

- **Admin pages:** Users and Riders lists with search and delete (riders can also be suspended), All Rides with status filters, and Settings for fares and password change.
- **Admin dashboard:** the empty Rides and Feedback tabs now show recent rides, ratings and contact messages.
- **Rider pages:** My Rides (active and completed, with total earnings) and Profile (edit name, phone, vehicle and password).
- **Login and Sign Up pages** for each role, in addition to the popups.
- **Fares set by the admin** are used on the booking page.
- **Scheduled rides** require a future date and time.
- **Offers** can be claimed once per account.
- **Privacy Policy page**, a site icon, and working footer, phone and email links.
- **Access control:** admin and rider pages send visitors to the right login page; booking, history and contact need a login.
- **Google Sign-In ready:** it switches on once a Google Client ID is added in `js/main.js`.

## Project structure and demo accounts

| Folder or file | What it holds |
| --- | --- |
| `index.html` | Home page |
| `pages/user/` | Book a Ride, Ride History, Contact Us, Login, Sign Up |
| `pages/rider/` | Dashboard, My Rides, Profile, Login, Sign Up |
| `pages/admin/` | Dashboard, Users, Riders, Rides, Settings, Login, Sign Up |
| `pages/privacy.html` | Privacy Policy |
| `css/style.css` | All styles (original design plus fixes at the end) |
| `js/auth.js` | Accounts, login sessions and saved data |
| `js/main.js` | Header, menu, popups, login and sign-up forms |
| `js/user.js`, `rider.js`, `admin.js` | Logic for each role's pages |
| `README.md` | How to run the site |
| `PROJECT_REPORT.md` | This report |

All demo accounts use the password `Ride@1234`:

| Role | Email |
| --- | --- |
| Admin | nikeshbhattarai662@gmail.com |
| Rider | nikesxbhatrai66@gmail.com |
| User | user123@gmail.com |

The old backup folders, the `third.html` copies and the empty `logout.js` were left out of the new zip; their content is in the new files.

## Future enhancements

The most important next step is a real backend, because today all data lives in one browser and passwords are stored as plain text.

| Priority | Enhancement | Why it matters |
| --- | --- | --- |
| High | Backend and database (Node.js/Express, PHP/Laravel or Firebase with MySQL, MongoDB or Firestore) | Share accounts and rides across devices; nothing is lost when browser data is cleared |
| High | Secure login: hashed passwords (bcrypt), server sessions or JWT, password reset by email | Passwords are readable in the browser today |
| High | Admin accounts created only by an existing admin | Anyone can sign up as an admin today |
| High | Turn on Google Sign-In with a real Client ID | The button is ready but not connected |
| Medium | Real maps: place search, distance and travel time (Google Maps or OpenStreetMap APIs) | Fares can be based on real distance instead of a fixed base price |
| Medium | Fare formula: base fare + per-km + per-minute, with offers applied at checkout | Claimed offers are saved but not yet deducted |
| Medium | Live ride updates (WebSockets or Firebase) and live driver location | Users and riders see changes without reloading |
| Medium | Online payments: eSewa, Khalti and ConnectIPS | Payment choice is recorded but no money moves |
| Medium | Notifications by email, SMS or push for booking, acceptance and arrival | Users know when the rider is coming |
| Medium | Admin dashboard charts from real data | Charts currently show sample numbers |
| Low | Rider document checks (licence, vehicle papers) before approval | Safer onboarding of drivers |
| Low | Ride receipts as PDF and invoice emails | Records for users and riders |
| Low | Two-way ratings (riders rate passengers) and reports | Better trust and moderation |
| Low | Nepali language option and dark mode | Wider reach and comfort |
| Low | Installable app (PWA) or mobile app | Faster access on phones |
| Low | Automated tests and hosting with HTTPS (Netlify, Vercel or a VPS) | Safer updates and a public link |

**Open question:** the headquarters card lists both "Lazimpath 10001" and "Suryabinayak". Which address is correct?
