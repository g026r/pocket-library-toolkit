# Pocket Library Toolkit Web Application

<img width="1370" height="991" alt="Screenshot 2027-01-01 at 14 09 16" src="https://github.com/user-attachments/assets/fef60670-a68d-4b0e-bee2-5a729becd08f" />

A lightweight client-side web application for editing Analogue Pocket library entry names, playtimes, and date added in `list.bin` and `playtimes.bin` files.

Just drag & drop your System directory to run.

Does not support editing of thumbnails or deleting entries. Maybe sometime in the future.

Does not support adding entries & is unlikely to ever support it. So don't ask.

## Running Locally

To run the web application locally simply download the web directory & double-click or open `index.html` directly in any modern web browser.

## Running Automated Tests

Node.js test scripts are included to validate file parsing, sorting, date handling, UI wiring, and roundtrip serialization against the sample files in `testdata`:

```bash
node web/pocket-binary.test.js
node web/pocket-thumbnail.test.js
node web/app.test.js
```

It is recommended to run them with a non-UTC `TZ` (e.g. `TZ=America/New_York`) to confirm that date handling is timezone-independent; CI runs them this way.
