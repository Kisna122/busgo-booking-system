# 🚌 BusGo | Bus Ticket Booking System

BusGo is an academic frontend simulation of an online bus reservation platform. It demonstrates the journey from finding a bus to selecting seats, entering passenger details and generating a booking confirmation.


## Screenshots

### Homepage

![BusGo homepage](screenshots/homepage.webp)

### Passenger booking experience

| Login | Interactive seat selection |
| --- | --- |
| ![Login form](screenshots/login.webp) | ![Seat selection and fare summary](screenshots/seat-selection.webp) |
| **Passenger details and simulated payment** | **Booking confirmation** |
| ![Passenger details and demo payment](screenshots/passenger-payment.webp) | ![Booking confirmation](screenshots/booking-confirmation.webp) |

### Administration

| Manage buses | Create routes |
| --- | --- |
| ![Bus management dashboard](screenshots/admin-buses.webp) | ![Route creation form](screenshots/admin-routes.webp) |

![Booking administration dashboard](screenshots/admin-bookings.webp)

Screenshots show an educational booking simulation; displayed fares, payments and bookings are demo data. Contact details are masked for privacy.

## Features

- Search buses by source, destination and travel date.
- Filter bus results by bus type.
- Interactive seater and sleeper seat layouts, with booked-seat indicators.
- Select up to six seats and calculate the total fare.
- User signup, login and booking history.
- Simulated payment selection and booking confirmation.
- Admin dashboard for adding and removing buses and routes, reviewing bookings and cancelling reservations.
- Browser-local data persistence.

## Technologies

HTML5, CSS3, JavaScript, Tailwind CSS (CDN), Google Fonts and localStorage.

## Run locally

Download and extract the repository, open the project directory, and start a local web server:

```bash
python -m http.server 8000
```

Open `http://localhost:8000` in your browser. Alternatively, use VS Code Live Server. Internet access is needed for Tailwind CSS and Google Fonts.

## Demo workflow

1. Log in with the built-in **demo-only** administrator account: `admin@busgo.com` / `admin123`.
2. Add a bus and create a route with a future travel date and fare.
3. Log out, create a fictional customer account and log in.
4. Search for the route on the matching date, select seats and enter fictional passenger details.
5. Select a simulated payment method and confirm the booking.
6. Open My Bookings to view your reservation.

The app starts with empty local data, so create a bus and route before searching. Use the same browser and local server address throughout the demo.

## Project structure

```text
busgo-booking-system/
├── index.html
├── style.css
├── script.js
├── screenshots/          # Application screenshots
├── .gitignore
└── README.md
```

## Limitations and security

This is an educational demo, **not a real ticket booking or payment service**. Authentication and authorization are client-side, the administrator credential is hardcoded, and user passwords are stored in plaintext in browser localStorage. Use invented details and a throwaway password only. There is no server database, real payment gateway, shared seat inventory or production-grade security. Some dynamically rendered fields use HTML interpolation and need input sanitization before any real-world deployment.

## Learning outcomes

DOM manipulation, event handling, forms, dynamic seat layouts, local data persistence, booking workflows and responsive UI design.

## Upload status

All source files are included. JavaScript syntax has been checked; interactive browser testing is pending.
