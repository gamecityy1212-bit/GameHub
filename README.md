# Game Hub – Slot Booking & Profit Tracker

Staff log in, check Screen 1 / Screen 2 for a date and time, book with nickname, price (₹) and prepaid option,
and review daily profit on a calendar. Yesterday's profit is on the Home page. Backend: Firebase (Auth + Firestore).

## Structure
```
slot-arena/
├── firebase.json            Hosting + Firestore config
├── firestore.rules          Security rules
└── public/
    ├── index.html           Page 1: login
    ├── home.html            Page 2: profit cards, slot check, booking, payments to collect
    ├── profit.html          Page 3: Profit History calendar
    ├── assets/              Game Hub logo image
    ├── css/styles.css       Theme
    └── js/
        ├── config.js        Firebase keys, cafe name, hours (09:00 to 24:00), screens   <- edit
        ├── db.js            Firestore (or demo data): getRange, watchRange, addBooking, markReceived
        ├── auth.js          Login, logout, page guard
        ├── slots.js         Overlap logic, validation, money helpers
        ├── login.js         Page 1 logic
        ├── home.js          Page 2 logic
        └── profit.js        Page 3 logic
```

## Run (demo mode, no Firebase needed)
```
cd slot-arena
npx serve public
```
Log in: `player1` / `demo123`. Sample bookings are created for the last 3 days.

## Connect Firebase
1. Firebase console: create project, add Web app, paste the config into `public/js/config.js`.
2. Authentication: enable Email/Password, add users like `raj@slotarena.app` (login ID `raj`).
3. Firestore: create a database (production mode).
4. `npm i -g firebase-tools`, `firebase login`, `firebase init` (Hosting + Firestore, public dir `public`, do not overwrite files), `firebase deploy`.

## Booking document (collection `bookings`)
date, screen (1/2), start, end ("24:00" = midnight), nickname, price, prepaid, paymentStatus
(prepaid / pending / received), amountReceived, receivedAt, status, uid, createdAt.
Profit of a day = sum of `amountReceived` on that date. For a pending booking, use **Add payment** as many times as needed (for example, ₹50 and then ₹150); the running received amount counts toward profit and the booking remains pending until fully paid.
