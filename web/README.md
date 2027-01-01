# Pocket Library Toolkit Web Application

<img width="1357" height="1285" alt="Screenshot 2026-11-06 at 15 07 00" src="https://github.com/user-attachments/assets/c4b5a0ae-ce2a-4564-aa84-b84f8b2b15d7" />

A lightweight client-side web application for editing Analogue Pocket library entry names, playtimes, and date added in `list.bin` and `playtimes.bin` files.

Just drag & drop your System directory to run.

Does not support editing of thumbnails. Maybe sometime in the future.

## Running Locally

To run the web application locally simply download the web directory & double-click or open `index.html` directly in any modern web browser.

## Running Automated Tests

Node.js test scripts are included to validate file parsing, sorting, date handling, UI wiring, and roundtrip serialization against the sample files in `testdata`:

```bash
node web/pocket-binary.test.js
node web/pocket-thumbnail.test.js
node web/app.test.js
```

Run them with a non-UTC `TZ` (e.g. `TZ=America/New_York`) to confirm date handling is timezone-independent; CI runs them this way.
