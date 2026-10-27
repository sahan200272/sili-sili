# Sili Sili Polythene Store

A mobile-first web app to run the shop: products with retail and wholesale prices, a billing screen, stock, customers with credit and special prices, and simple reports. It also has a public product page where customers can check prices and whether something is in stock.

Runs free on Cloudflare (Workers + D1 database).

---

## What's inside

| Part | Where |
|---|---|
| Public product page (no login) | `/` |
| Owner login / first-time setup | `/login`, `/setup` |
| Home (today's sales, low stock, latest bills) | `/admin` |
| New bill (Retail / Wholesale switch) | `/admin/billing` |
| Products, stock correction, archive | `/admin/products` |
| Stock in (from suppliers) | `/admin/stock` |
| Customers, credit book, special prices | `/admin/customers` |
| Bills list, bill view, cancel a bill | `/admin/sales` |
| Monthly reports, best sellers, profit | `/admin/reports` |
| Password, categories, backup downloads | `/admin/settings` |

### How prices are chosen on a bill

For each item, the first rule that applies wins:

1. A price typed in on this bill (tap the price on the bill line)
2. The chosen customer's saved special price
3. Wholesale bill: wholesale price
4. Retail bill and the quantity reached the product's "wholesale price from" quantity: wholesale price (can be turned off per line)
5. Retail price

The same rule runs in the browser and again on the server when the bill is saved (`src/lib/pricing.ts`).

### Barcode scanner

A USB (or Bluetooth "keyboard mode") scanner types the code fast and presses Enter; the app tells that apart from normal typing (`src/lib/use-barcode-scanner.ts`).

- New bill: a scan adds the product (again = one more). Scanning on any other shop page opens New bill with the product.
- Unknown barcode: **Link to a product** saves it on an existing product; **Add as new product** opens the form with the barcode filled in, then returns to the bill.
- Product form: scan to fill the **Barcode** field. Products list: scan to find a product. Stock in: scan to pick the product.
- No two products can share a barcode.

### End-of-day summary and WhatsApp bills

- **Day summary** (Home → End of day summary, or Bills → Day summary): every product sold that day with quantity (retail / wholesale) and amount, plus sales, cash in, credit given and paid back, discounts and profit. **Print summary** prints it on the receipt printer; **WhatsApp** shares it.
- **WhatsApp** on the saved-bill screen and on each bill: opens a window with the customer's saved phone and the bill message, then WhatsApp ready to send (`src/lib/messages.ts`).

### Receipt printing (58 mm thermal printer)

**Print** on the saved-bill screen and **Print bill** on any bill print a 58 mm receipt (`src/app/receipt/[id]`). It goes through the computer's normal printer, so the printer's Windows driver must be installed. The footer line is `receiptFooter` in `src/config/shop.ts`; the phone and address there also print at the top.

To print straight away without the print window, make the receipt printer the Windows default printer and open the app from a Chrome shortcut with silent printing:

```
"C:\Program Files\Google\Chrome\Application\chrome.exe" --kiosk-printing --user-data-dir="C:\SiliSiliPOS" --app=https://sili-sili.silisili-store.workers.dev/admin
```

### Tech

Next.js 16 (App Router) + TypeScript, Tailwind CSS 4, Drizzle ORM, Cloudflare D1 (SQLite), deployed with OpenNext to Cloudflare Workers. Login uses PBKDF2 password hashing and server-side sessions; no third-party auth service.

---

## 1. Run it on your computer first

You need **Node.js 22 or newer** (https://nodejs.org, choose LTS) and **Git** (https://git-scm.com).

```bash
cd sili-sili
npm install
npm run db:migrate:local     # creates the local database
npm run db:sample            # optional: adds sample polythene products to try with
npm run dev
```

Open http://localhost:3000/login. The first time, it sends you to **Create the owner account**.

To test on your phone on the same Wi-Fi, open `http://<your-computer-ip>:3000`.

To start the local database again from empty, delete the `.wrangler` folder and run `npm run db:migrate:local` again.

---

## 2. Put the code on GitHub

1. Create a free account at https://github.com.
2. Click **New repository**, name it `sili-sili`, choose **Private**, and don't add a README (this project has one).
3. In the project folder:

```bash
git add .
git commit -m "First version"
git branch -M main
git remote add origin https://github.com/<your-username>/sili-sili.git
git push -u origin main
```

(The project already has a git repository with this first version committed, so `git add` / `git commit` may say there's nothing new. That's fine.)

---

## 3. Put it online with Cloudflare (free)

1. Create a free account at https://dash.cloudflare.com/sign-up. No card is needed.
2. In the project folder, log in and create the database:

```bash
npx wrangler login
npx wrangler d1 create sili-sili-db
```

3. The second command prints a `database_id`. Open `wrangler.jsonc` and replace `00000000-0000-0000-0000-000000000000` with that id.
4. Create the tables in the online database, then deploy:

```bash
npm run db:migrate:remote
npm run deploy
```

5. The deploy prints your web address, like `https://sili-sili.<your-name>.workers.dev`.

> **Do this straight away:** open `<your address>/setup` and create the owner account. Until an owner exists, anyone who finds the address could create it. Once it exists, `/setup` is closed for good.

Don't run `db:sample` against the online database unless you want the sample products there.

### Optional: automatic deploys from GitHub

In the Cloudflare dashboard you can connect the GitHub repository to the `sili-sili` Worker (Workers & Pages → sili-sili → Settings → Build) so every push to `main` deploys. Use `npx opennextjs-cloudflare build` as the build command and `npx opennextjs-cloudflare deploy` as the deploy command. Until then, run `npm run deploy` yourself after changes.

### Optional: your own domain

A domain like `silisili.lk` can be added under the Worker's **Settings → Domains & Routes**. The domain itself costs money; Cloudflare doesn't charge for connecting it.

---

## 4. Install it on the phone

Open the web address in **Chrome** (Android) or **Safari** (iPhone), log in, then:

- Android Chrome: menu ⋮ → **Add to Home screen** / **Install app**
- iPhone Safari: Share → **Add to Home Screen**

It opens full screen, straight to the shop's home page.

---

## 5. Everyday care

**Backups.** Settings → **Full backup** downloads everything as a file (keep it in Google Drive). **Sales for Excel** and **Products for Excel** download CSV files that open in Excel or Google Sheets.

Cloudflare also keeps 7 days of database history on the free plan. To roll the database back to a moment in time:

```bash
npx wrangler d1 time-travel info sili-sili-db
npx wrangler d1 time-travel restore sili-sili-db --timestamp=2026-10-23T10:00:00+05:30
```

**Shop name, phone, address.** Edit `src/config/shop.ts`, then deploy again.

**Free plan limits.** The free D1 plan allows millions of row reads and 100,000 row writes per day. A bill writes roughly 3 rows per item, so a single shop is far inside this.

---

## 6. Changing the app later

```bash
npm run dev          # work locally
npm run typecheck    # check for mistakes
npm run lint
npm run preview      # run the real Cloudflare build locally on http://localhost:8787
npm run deploy       # publish
```

If you change the database tables in `src/db/schema.ts`:

```bash
npm run db:generate          # creates a new file in drizzle/
npm run db:migrate:local
npm run db:migrate:remote    # before deploying the new code
npm run deploy
```

### Project layout

```
src/
  app/
    page.tsx, catalog.tsx      public product page
    (auth)/                    login and first-time setup
    admin/                     everything behind the login
      billing/                 billing screen, checkout, save-bill action
      products/ stock/ customers/ sales/ reports/ settings/ backup/
  components/                  shared UI (buttons, fields, sheet)
  config/shop.ts               shop name, phone, address, units
  db/schema.ts                 database tables
  lib/                         auth, pricing rule, money and Sri Lanka time helpers, report queries
drizzle/                       database migrations
scripts/sample-data.sql        sample products for local testing
```

Money is stored in cents (Rs 125.50 is saved as 12550) to avoid rounding errors. All dates and "today" use Sri Lanka time.

### Ideas for phase 2

Staff accounts (the database already has a role for them), Sinhala language, thermal printer bills, barcode scanning with the phone camera, expenses, supplier payables, and working offline.
