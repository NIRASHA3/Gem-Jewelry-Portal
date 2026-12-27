# Serendib Gems & Jewelry

A Sri Lankan gemstone store, acquisition desk and bespoke jewelry service. The React client calls a JWT-protected Express API. Prisma stores business records in PostgreSQL. Uploaded files stay on the API host.

## Structure

- `frontend/src` contains React Router pages, Axios requests, shared forms and Tailwind CSS styling. Vite serves the app. Generated sample artwork lives in `frontend/public`.
- `backend/server.js` handles accounts, inventory, reservations and design requests. `core.js` provides bcrypt/JWT authentication, role checks, Zod validation and Multer uploads.
- `backend/purchases.js` enforces case access and workflow transitions. Each action and audit entry share a serializable transaction. Seller declarations and gemologist reports use separate tables.
- `backend/prisma` contains the schema, initial SQL migration and demo seed. `backend/uploads` is created on startup.

## Local setup

Use Node.js 22.12+ or 24, npm and a running PostgreSQL server. Run these PowerShell commands from the repository root. Adjust the PostgreSQL version or create the empty gemportal database in pgAdmin.

```powershell
& 'C:\Program Files\PostgreSQL\18\bin\createdb.exe' -U postgres gemportal
Set-Location backend
npm.cmd ci
Copy-Item .env.example .env
node -e "console.log(require('node:crypto').randomBytes(32).toString('hex'))"
notepad.exe .env
```

Set DATABASE_URL to `postgresql://postgres:YOUR_PASSWORD@localhost:5432/gemportal?schema=public` with a URL-encoded password. Set JWT_SECRET to the random value printed above. Keep PORT=5000 and FRONTEND_URL=http://localhost:5173 for the default setup. Keep .env private.

```powershell
npx.cmd prisma generate
npx.cmd prisma migrate deploy
npm.cmd run seed
npm.cmd run dev
```

In a second terminal from the repository root run the following.

```powershell
Set-Location frontend
npm.cmd ci
Copy-Item .env.example .env
npm.cmd run dev
```

Open http://localhost:5173. VITE_API_URL defaults to http://localhost:5000/api. Use `npx.cmd prisma migrate dev --name change_name` in backend for future schema changes.

## Demo accounts

All five use `Ceylon123!` in a newly seeded database.

| Account | Access |
| --- | --- |
| customer@gemportal.lk | Own orders, submissions and designs |
| admin@gemportal.lk | Inventory, order processing, acquisitions and quotes |
| gemologist@gemportal.lk | Assigned inspections, reports and valuations |
| compliance@gemportal.lk | Pending identity checks |
| finance@gemportal.lk | Payment approval and settlement |

## Walkthrough

1. Reserve an available gem as customer. In admin orders, cancel to release it or confirm payment and complete the order.
2. Submit a stone as customer. Admin requests corrections or prequalifies. Customer submits demo identity details. Compliance verifies and admin schedules the assigned gemologist.
3. Record receipt and custody, start inspection, record certificate findings, save a report and enter a valuation. Compare highlighted changes against the original declaration.
4. Admin issues a dated offer. Customer requests a revision, rejects for return, or accepts. Admin prepares the agreement. Customer signs and selects a payout method.
5. Finance approves and records a simulated payment reference. Admin adds the paid stone to inventory, completes the case and edits the hidden listing to add an image and make it AVAILABLE. Only verified report fields and manually verified certificate data transfer.
6. Request jewelry with a personal or company stone. Admin updates the quote and design status. Check the customer request history.

The seed includes six stones, five cases at different stages and two jewelry requests. For a short demo start with the pending payout. Demo offers last seven days. Expired offers block acceptance and can be marked expired from the case.

Use fictional data only. Payments, signatures, checks and valuations are manual simulations. Uploaded media is accessible to anyone with its URL. Use image URLs or tile:0 through tile:5 for sample inventory images.
