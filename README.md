# Sabari Studio Payment Dashboard

Responsive React + Vite dashboard for recording and reviewing payments received by Sabari Studio. This is a payment record manager, not a payment gateway.

## Local setup

1. Use Node.js 22.
2. Copy `.env.example` to `.env` and set `VITE_API_URL=http://localhost:5000/api`.
3. Run `npm install` and `npm run dev`.
4. Start the separate `sabari-studio-api` project, configure its MongoDB and administrator environment, and seed an admin account before signing in.

The app's `/login` page signs in the private administrator account. The dashboard starts with the current month in India Standard Time. Use filters to view other months and years, combine customer/mode/date filters, record or edit payments, and review real-record monthly and payment-mode charts. Dashboard totals show the filtered frame amount, amount received, outstanding balance, and Paid/Pending transaction counts. Manage frame sizes and default prices at `/frames`; each frame-based payment loads those defaults but lets you override each item's amount for that order. The API saves each entered price and subtotal with the payment, leaving the master prices unchanged. Existing payments recorded without a frame remain editable.

## Frontend deployment

Deploy this repository as its own Vercel project:

- Root Directory: repository root
- Framework Preset: Vite
- Install Command: `npm install`
- Build Command: `npm run build`
- Output Directory: `dist`

Set the Vercel environment variable `VITE_API_URL` to the backend deployment origin with `/api`, for example `https://your-api.vercel.app/api`. Rebuild/redeploy after changing this variable. The SPA rewrite is configured in `vercel.json`.

The backend must list the deployed frontend origin in `FRONTEND_URL`, and both apps must use HTTPS in production for the secure cross-origin administrator session cookie.
