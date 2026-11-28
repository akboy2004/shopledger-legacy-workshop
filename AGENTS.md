# Repository Guidelines

## Project Structure

ShopLedger is a retail and wholesale billing app with inventory tracking and khata (customer credit) accounts. Start with [the architecture diagram](docs/architecture.png) for the order flow.

- `server.js` serves the browser UI, mounts the Express routers under `/api`, and handles printable HTML invoices.
- `routes/` contains request handlers for products, orders, customers, and reports. Trace checkout from `POST /api/orders` in `routes/orders.js`.
- `lib/` holds pricing, coupons, GST, inventory, orders, customer balances, dates, invoices, reports, and persistence. Use `lib/store.js` for application reads and writes to `data/db.json`.
- `public/` contains the HTML page, JavaScript in `js/app.js`, and styles in `css/style.css`. Shop details, coupon definitions, and tax slabs live in `config.js`.

## Local Development

- `npm install` installs Express and the JSON body parser.
- `npm start` runs `node server.js`. Open `http://localhost:3000`, or set `PORT` to choose another port. Express serves the frontend directly without a build step.
- `npm test` runs a placeholder that exits with an error. The repository has no automated test suite, coverage target, or established test filename convention.

## Coding Style

Match the surrounding CommonJS code. Use two-space indentation, single-quoted strings, semicolons, and camelCase function and variable names such as `getSellableStock`. Existing modules use lowercase filenames, `require`, and `exports` or `module.exports`. Keep HTTP handling in `routes/` and reusable calculations in `lib/`. No formatter or linter is configured.

## Verification

For checkout changes, use a disposable copy of the app and its data. Placing orders, cancelling them, and recording settlements all rewrite `data/db.json`. Compare the cart preview, stored order, and printable invoice for the same purchase. For khata changes, check the customer's balance before and after the transaction. For inventory changes, check both physical and reserved quantities.

## Commits and Pull Requests

History uses short, lowercase subjects such as `invoice page for accountant`. Describe the affected behavior in the same style. In a pull request, explain the change and how you verified it. Link a related issue when available and include a screenshot for visible UI changes.
