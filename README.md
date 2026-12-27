# Yasir Town CRM

Plots ki installments, staff aur monthly hisaab ka CRM. Yeh build Phase 1 aur Phase 2 hai.

- `backend/`: NestJS + MongoDB
- `frontend/`: React (Vite), mobile first
- `docs/requirements.md`: saari requirements aur build phases

## Kya ready hai

**Phase 1:** login, teen business (Plots, Rent, Farm House), staff (login email par jata hai), settings.
**Phase 2:** plot sale, installment plan, har installment ki alag slip, owner ka Approve / Reject, plot list, customer page, carry forward aur monthly dashboard. Office ki paper receipt jaisi Urdu slip aur khata, dono print aur PDF ke sath. Receipt ka header, address aur phone Settings mein likhein.

Late fee, cancel, restore, Rent aur Farm House ke screens abhi nahi hain.

## Chalane ka tareeqa

Node.js 22 ya us se naya chahiye.

1. `npm run setup`
2. `backend/.env.example` ko copy karke `backend/.env` banayein aur values likhein:

   | Setting | Kahan se milegi |
   | --- | --- |
   | `MONGODB_URI` | [MongoDB Atlas](https://www.mongodb.com/atlas) > Connect > Drivers. Ya local: `docker compose up -d` |
   | `JWT_SECRET` | Koi lambi random value (command file mein likhi hai) |
   | `ADMIN_...` | Aap ka apna pehla login (super admin) |
   | `CLOUDINARY_...` | Cloudinary dashboard > API Keys |
   | `SMTP_...` | Email provider. Gmail ke liye [App Password](https://myaccount.google.com/apppasswords) |

3. Do terminals mein: `npm run dev:backend` aur `npm run dev:frontend`
4. http://localhost:5173 kholein aur `ADMIN_USERNAME` / `ADMIN_PASSWORD` se login karein.

Cloudinary ya SMTP khali ho to bhi app chalti hai: file upload band rehta hai, aur naye staff ka password email ke bajaye screen par dikhta hai.

## Live server par

`npm run build`, phir `npm start`. Ek hi server API aur React app dono deta hai. `.env` mein `APP_URL` ko asli `https://` address karein, aur nginx / Render / Railway ke peeche `TRUST_PROXY=1` rakhein.

## Tests

`npm test`. Local MongoDB replica set chahiye (`docker compose up -d`), ya `TEST_MONGODB_URI` mein aisa database dein jis ka naam `_test` par khatam ho. **Test us database ko delete kar deta hai.**

## Rules that the code protects

For developers. The money rules live in `backend/src/plots/schedule.ts`; the write paths are in `payments.service.ts` and `sales.service.ts`.

- Dates are `YYYY-MM-DD` strings in Pakistan time.
- Sales, payments and approvals run in MongoDB transactions, so the database must be a replica set (Atlas is one).
- Unique indexes stop a plot being sold twice, an installment being collected twice and a transaction ID being used twice.
- The oldest unpaid installment is always collected first. The client sends the months it showed, and the server refuses them if they are no longer the oldest.
- Dashboard: `total = received + pending + remaining`, and what remains in one month is the carry forward of the next. A payment counts in the month of its payment date. Plot advances and early installments are shown separately.
- The khata counts down from the installment total, one line per slip that was not rejected. It is worked out on each request, never stored.
- Receipts and the khata are laid out at one fixed width (`frontend/src/components/Paper.tsx`) and scaled for the screen, so print and PDF look the same from a phone.
- Access is checked on the server on every request (`backend/src/auth/access.guard.ts`).
- Uploaded files are private in Cloudinary and open through links that last five minutes.
