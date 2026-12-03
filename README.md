# TripTally — Full-Stack Group Expense Splitter

TripTally helps friends track shared costs during a trip and calculates simple suggested repayments.

## Features
- Create trips with a destination, currency, and group members.
- Add expenses, choose who paid, and select who shares each cost.
- Automatically calculates each member's net balance.
- Suggests who should pay whom to settle up.
- Search trips, delete expenses or trips, and switch to dark mode.
- Stores data in `data/trips.json`, so it persists after restarting the server.

## Requirements
- Node.js 18 or newer.

## Run locally
1. Extract the ZIP.
2. Open the **TripTally-FullStack** folder in VS Code (the folder containing `package.json`).
3. Open a terminal and run:

   ```powershell
   npm.cmd start
   ```

4. Visit http://localhost:3000

No `npm install` is needed. The app uses only Node.js built-in modules.

## API
- `GET /api/trips` — list trips
- `POST /api/trips` — create a trip
- `GET /api/trips/:id` — get trip details
- `DELETE /api/trips/:id` — delete a trip
- `POST /api/trips/:id/expenses` — add an expense
- `DELETE /api/trips/:id/expenses/:expenseId` — delete an expense

## Project structure
```text
TripTally-FullStack/
├── data/
│   └── trips.json
├── public/
│   ├── app.js
│   ├── index.html
│   └── style.css
├── package.json
├── README.md
└── server.js
```
