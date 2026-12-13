# Tasty Burger

A React and Bootstrap storefront extended with a Node.js and Express API, MongoDB transactions, JWT and bcrypt authentication, and Razorpay test checkout. The original homepage, logo, menu photography, navigation, carousel, auth forms and Bootstrap cards are retained. Vite replaces Create React App. Firebase accounts do not transfer automatically.

## Quick local demo

Install Node.js 22.13 or a newer 22.x release. In the repository root run

```sh
npm ci
npm ci --prefix server
npm run demo
```

Open http://localhost:3000 and choose Login → Sign up. The console prints a temporary admin email and random password. Use a separate browser session for the manager. The demo downloads a MongoDB binary on first launch and runs an isolated single-node replica set. It deliberately disables email, uploads and online payments. Use cash on delivery or choose Demo payment and select a simulated success, decline or cancellation. No money moves. Simulated orders are labeled Demo and excluded from revenue. Declined and cancelled attempts retain the cart. The simulator is enabled by npm run demo, disabled by default for persistent servers and enabled in the portfolio Blueprint with both PORTFOLIO_MODE=true and DEMO_PAYMENTS=true. Use a dedicated demo database and fictional personal data only. Remove both flags before any real business use. Ctrl+C ends the demo and discards its data. Ports 3000 and 5000 must be free.

Try searching for Crispy, opening the item, writing a review, saving it to the wishlist and adding it to the bag. Add an Indian address, apply TASTY10 and place a cash order. In Admin → Orders, mark it Preparing, Out for delivery and Delivered. The customer's Orders screen polls every 20 seconds. The dashboard counts paid orders as revenue and shows the last seven dates with sales in IST.

## Persistent development

1. Install both sets of dependencies as above. Copy server/.env.example to server/.env. Set MONGO_URI to the Atlas connection string including a dedicated database name, or use a running MongoDB replica set. A standalone MongoDB process cannot provide checkout transactions.
2. Generate a random JWT_SECRET with `node -e "console.log(require('node:crypto').randomBytes(48).toString('hex'))"`. Set CLIENT_URL to http://localhost:3000 without a trailing slash. Choose ADMIN_EMAIL and a unique strong ADMIN_PASSWORD of 8–72 bytes.
3. Run `npm --prefix server run seed` once before opening registration. It inserts eight original dishes when the collection is empty and creates an admin without promoting an existing customer. Remove the bootstrap credentials from server/.env after seeding.
4. Run `npm --prefix server start` and `npm start` in separate terminals. The frontend defaults to http://localhost:5000/api. Only the public API address belongs in the root .env. Never put private values in VITE_ variables.
5. To use Razorpay, set the test key pair, enable automatic capture and configure the signed webhook below. For new images set CLOUDINARY_URL to the account's SDK environment URL before starting the server. Existing /menu/burger-11.jpg through /menu/burger-18.jpg work without Cloudinary. Provide MAIL_FROM and RESEND_API_KEY for confirmation email, or SMTP_URL with MAIL_FROM locally. Without either provider no email is sent. Mail errors are logged without rolling back orders.

## Business rules

- Monetary values are integer paise. The backend recalculates each quote and checks its total and account version before submission. Delivery costs ₹40 below a ₹500 subtotal. TASTY10 saves 10%. The demo tax is 5% after discount. These are configurable product assumptions in server/controllers/orders.js.
- A customer or manager may cancel a Placed cash order before preparation. Paid online orders are locked because this version has no refund workflow. A failed or dismissed payment keeps the bag. A signed captured event can reconcile a late success. If checkout is interrupted use Check payment in Orders before ordering again.
- Tokens expire after eight hours and are kept in session storage. Each protected request checks the account in MongoDB. Administrators can block customers, manage categories and dishes, and advance orders one step at a time.
- Reviews are public, one editable rating per signed-in account per dish. The Reviews carousel shows recent submissions. Images uploaded to Cloudinary remain in the media library when a dish is deleted.

## Deployment

1. Publish the feature branch to your GitHub repository and select that branch in the hosting dashboards, or merge it first. Use an Atlas free cluster, a database user scoped to the application database and network access for the local seed machine and Render outbound addresses. Seed that database before launch. Keep database credentials outside Git.
2. Reserve the Netlify site URL for the root of this repository. Use render.yaml as a Render Blueprint for the API. The service installs production dependencies in server and checks /health. Set CLIENT_URL to the exact HTTPS Netlify origin without a slash. Enter MONGO_URI in Render. Payment, email and image provider credentials are optional. Render generates a JWT secret. Keep admin bootstrap credentials off the hosted service.
3. In Netlify set VITE_API_URL to the HTTPS Render URL ending in /api and build again. netlify.toml selects dist and rewrites deep links to index.html. Check a direct refresh on /menu and /orders.
4. Optional for a separate Razorpay test setup. In the Razorpay test dashboard point payment.captured at the Render origin followed by /api/webhooks/razorpay. Use a distinct random webhook secret matching RAZORPAY_WEBHOOK_SECRET. Use only rzp_test_ keys. Check [Razorpay Standard Checkout](https://razorpay.com/docs/payments/payment-gateway/web-integration/standard/integration-steps/) and [Render free service limits](https://render.com/docs/free/). Prefer the HTTPS email API on Render. Verify the sending domain with your provider.
5. Before sharing a public link, test registration, cash order, test card success, failure and dismissal, signed webhook delivery, confirmation email, image upload and order fulfilment. Confirm the original store contact number, opening hours and address are appropriate for publication.

## Verification

```sh
npm test
npm run smoke
npm run build
```

The API tests use real temporary MongoDB transactions, Supertest, an isolated Razorpay HTTP fixture and real HMAC checks. The smoke test requires Chrome and free ports 3101 and 5101. It exercises the production bundle with a temporary API and checks document width at 320, 390, 768, 1024, 1366 and 1920 CSS pixels. These tests do not contact the external payment, email or image services.

### Email verification for new accounts

On Render, set BREVO_API_KEY and MAIL_FROM (a plain sender email verified in Brevo), then set REQUIRE_EMAIL_OTP=true to keep registration closed if credentials are removed. Save and redeploy. A configured Brevo, Resend or SMTP transport automatically requires OTP on signup. Without a transport and without the flag, demo registration remains available. Existing users continue to sign in with their password. Never put the key in Vite or Netlify.

POST /api/register returns 202 with verificationRequired when a code is sent. Repeat with the original fields and the six-digit otp to create the account. Codes expire after ten minutes, allow five attempts and can be replaced after a minute.
