# RideXpress

Open `index.html` in a browser. No server is needed: accounts, rides, feedback and messages are saved in the browser's localStorage.

## Demo accounts (password for all: `Ride@1234`)

| Role  | Email                          |
|-------|--------------------------------|
| Admin | nikeshbhattarai662@gmail.com   |
| Rider | nikesxbhatrai66@gmail.com      |
| User  | user123@gmail.com              |

You can also create new User / Rider accounts with **Sign Up**.

## Pages

- `index.html` – home
- `pages/user/` – book-ride, ride-history, contact, login, signup
- `pages/rider/` – dashboard, rides, profile, login, signup
- `pages/admin/` – dashboard, users, riders, rides, settings, login, signup
- `pages/privacy.html`

## How a ride flows

User books a ride → it appears in the rider's **Ride Queue** → rider accepts, starts and completes it in **My Rides** → the user sees the status in **Ride History** and can rate it → the admin sees everything in **Rides**, **Feedback** and **Settings** (fares).

## Notes

- Google Sign-In: paste your Google OAuth Client ID into `GOOGLE_CLIENT_ID` at the top of `js/main.js` to enable it.
- Icons, fonts, charts, photos and the map load from the internet.
- This is a front-end project: passwords are stored in the browser, so use a real backend before going live.
