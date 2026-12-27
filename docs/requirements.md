# Yasir Town CRM requirements

Dec 12, 2026 · @faraz

## Summary

The CRM runs Yasir Town's money in one place: plot installments for Phase 1 and Phase 2, rented shops and houses, and the Shahi Farm House. The client approved the simple design: big picture buttons, Urdu and English words, and a few taps per job. It will be used mostly on a phone, so every screen is built for mobile first.

- **Owner (super admin)** sees everything: money in, money out, savings, who owes, and receipts waiting for approval.
- **Three separate businesses:** Plots, Rent and Farm House. The owner switches between them with a dropdown. Each staff member is assigned to one or more businesses and sees only those; one business can have two or more staff.
- **Counter staff** cut receipts for installments, rent and farm house entries, and enter the transaction ID of the transfer to the owner's account.
- **A receipt counts only when its payment is verified**, by the owner with one tap after he checks the transaction ID in his bank app.
- Customer receipts and the plot khata keep exactly the paper formats the office already uses.

The prototype is built first as an artifact for review; the production version is a NestJS backend with MongoDB and a separate React frontend.

## Phases and plots

- Yasir Town has two phases: **Phase 1** and **Phase 2**.
- Plot numbers repeat across phases, so a plot is always identified by **phase + plot number** (shown as "Phase 2 · Plot 12"). The same pair can never be sold twice while a sale on it is active.
- **Adding plots first is optional**. In the sale form staff type the phase and plot number: if the plot is not in the CRM, the sale creates it as Sold; if it is already Sold, the sale is blocked. Optionally, the owner or Plots staff can add plots beforehand (one at a time or by number range) to see which are free. A plot is **Available** until it is sold, then **Sold**. A sold plot can never be sold again while its sale is active. Every plot gets a unique \*\*plot code\*\* made by the system from phase, type and number, for example P1-12 and P2-12 for plots and P2-S12 for a shop. The code shows on the plot list, plot and customer pages and slips, and can be searched.
- Each plot sale (one khata page) records: the customer, phase, plot or shop number, area (marla or sq ft), **actual price**, advance, **number of installments** (chosen by the customer at the time of sale), monthly installment, first installment month, reference (معرفت), and extra charges such as gas or wiring. The app works out the **installment total** = advance + number of installments x monthly installment. It is normally higher than the actual price, and the app shows the difference.
- **Customers** are kept separately (name, father’s name, CNIC, phone, address), so one customer can own several plots and has one page with all of them.
- **Plot documents (optional):** at the time of sale, staff can upload the plot's full documentation (allotment letter, transfer papers, map, CNIC copies). Files can be added later too.
- Each sale keeps a ledger page number, exactly like the paper khata (for example page 148).

## Installments and monthly dashboard

- **Monthly installments:** a sale has the number of installments the customer chose, one per month from the first installment month. Each is due by the last day of its month.
- **Full payment only.** An installment is paid in full or not at all. A customer can pay one or more whole installments at once. A payment always clears the **oldest unpaid installment first** (assumed; to confirm).
- **Plot list:** shows every plot with phase + plot number, customer, installments paid out of the total (for example “12 / 40 paid”) and the amount remaining.
- **Customer page:** the customer’s details, all their plots, and the full payment history: what was paid on which date, how many installments are paid and how many and how much remain.
- **Carry forward:** an unpaid installment rolls into the next month. Example with a Rs 25,000 installment and nothing paid from September:
  - September: 25,000 this month, 0 carry forward, 25,000 total
  - October: 25,000 this month, 25,000 carry forward, 50,000 total
  - November: 25,000 this month, 50,000 carry forward, 75,000 total
- **Monthly dashboard (Plots):** pick a month, and the system calculates the collection. Boxes: **This month** (installments due this month, and from how many plots), **Carry forward** (unpaid from earlier months), **Total to collect** (this month + carry forward), **Received** and **Remaining**. Below the boxes is the list of customers who still owe, each with this month, carry forward and total. The owner and Plots staff both see it; other staff don’t.
- **Deferred for now (not built):** late fee, automatic cancellation after missed installments, and restore. The owner asked to keep it simple; these can be added later.
- **One slip per installment:** when the customer pays staff, each installment gets its own slip, handed over at once with no status or verification wording on it. In the CRM those installments become **Pending and cannot be collected again**. Paying September, October and November together gives three slips, so every month has its own slip and the owner can look up any customer’s slip for any month.
- **Approve (super admin only): only the owner has the Approve button. He uses it after checking that the money reached his account, and the installment becomes Paid**. A rejected slip goes back to staff with a reason and the installment becomes unpaid again. The dashboard shows received money split into Approved and Pending.

## Rental properties

- Rental properties (shops, houses, portions, flats) are **not tied to a phase**. Each is an open entry with a free-text name and address, for example "Shop 3, Main Bazar" or "Upper portion, House 21".
- **Tenant files:** when a property is rented, staff upload two files for the tenant:
  1. the 12-month rent agreement (Punjab format)
  2. the police verification paper (tenant registration)
- **Full rent only.** Rent is always paid in full for the month, never split.
- **12-month agreement:** each agreement has a start date, an end date 12 months later, and a monthly rent. The app shows it as Active, Expiring soon (30 days or less left) or Expired.
- **Renewal at +10%:** on renewal, the new rent is the old rent plus 10% (rounded to the nearest Rs 100). Staff upload the new signed agreement.
- **Renewal without a new file:** if no new agreement is uploaded, the Super Admin, or a manager given the "Renew rent" permission, can still renew for the next 12 months at the new rent. The app records who renewed and that the agreement file is missing, so it can be uploaded later.
- Each month gets its own bill number so payments never mix up.

## Shahi Farm House

- "Dera" is renamed **Farm House**. There is only one: **Shahi Farm House**.
- Activities: **Swimming pool**, **Cricket court**, **Badminton court**.
- It works as an **open ledger (کھلا کھاتہ)**. There are no fixed prices. For each entry, staff pick the activity, type the customer name (optional) and type the amount received by hand, with an optional note (for example "2 hours, 6 people").
- The farm house screen shows today's total, this month's total, and the totals by activity.
- Farm house entries follow the same payment verification as plots and rent (see below).

## Payments and verification

There is **no payment gateway** in this project: no Easypaisa, JazzCash or Raast QR integration. A receipt counts only after the owner checks the transfer in his own bank app and approves it.

### How verification works

1. The counter staff take cash and transfer it to the owner's account.
2. On the receipt they enter the **transaction ID (TID)** and, if possible, attach a **screenshot** of the transfer.
3. The receipt is saved as **Pending**. The customer still gets the slip right away; the Pending status shows only inside the CRM.
4. The owner sees all pending receipts in one list on his phone, checks his bank app, and taps **Approve** or **Reject**. Approve makes the installment Paid; a rejected one returns to staff with a reason and the installment becomes unpaid again.
5. The same TID can never be used twice, so one transfer cannot cover two receipts.

If the owner receives cash himself, he can mark the receipt “Cash to owner”, and it is approved at once.

## Receipts, khata format and language

- **Customer receipt:** the plot receipt copies the paper receipt book exactly, in Urdu, right to left: scheme name and phone at the top, receipt number, installment month, buyer name, payment date, address, plot or shop number, area, amount in figures, amount in words, "received" line, the terms notes, and the manager's signature line. Rent and farm house receipts use the same layout with their own fields.
- **Khata (ledger page):** each plot sale has a khata page that copies the paper ledger: page number, area, rate, total price, reference, installment, term, buyer name and extra charges at the top, then the table with columns date, receipt number, amount paid, total (balance before) and balance remaining.
- Slips carry no status stamp; the Pending / Paid status lives only in the CRM.
- **Language:** the app mixes Urdu and English. English is the main, larger text in headings, buttons, tiles and menus, with a small Urdu helper line underneath so counter staff understand what to do. Customer receipts and the khata stay in Urdu. Money and dates use English digits so they are easy to read on a phone.
- **Mobile first:** the whole app is built for a phone screen first (big buttons, bottom menu, one column), and also works on a laptop.

## Roles and permissions

| Role | Can do |
| --- | --- |
| Super Admin (owner) | Everything in all three businesses: switches business from the dropdown, settings, adds staff and assigns their businesses, approves or rejects payments, renews rent |
| Manager | Their assigned businesses, expenses and salaries; renews rent only if the owner gives the "Renew rent" permission |
| Plot staff | Customers, plot sales, installment receipts, plot documents, plot list, customer pages and the Plots monthly dashboard |
| Rent staff | Properties, tenants, agreement uploads, rent receipts |
| Farm house staff | Farm house ledger entries |

Staff can create receipts with a TID, but only the owner can approve them.

When the owner adds a staff member, he picks their business (Plots, Rent or Farm House) from a dropdown; a person can work for more than one. A business can have several staff, for example two on Plots. Staff never see another business’s data, and the server enforces this too.

## Data model

Collections in the MongoDB database:

- **users**: name, phone, role (admin, manager, staff), businesses\[\] (plots, rent, farm), permissions (for example canRenew), salary, active.
- **plots**: code (for example P2-12, unique), phase, type, plotNo, area, price, status (available, sold). Unique on phase + type + plotNo.
- **customers**: name, father’s name, CNIC, phone, address.
- **plotSales**: customerId, plotId, actualPrice, advance, installmentCount, monthlyInstallment, installmentTotal, firstMonth, ledgerPage, reference, extras, documents\[\], status (active, completed).
- **plotPayments**: saleId, receiptNo, billNos\[\] (months covered), installments count, amount, date, method (tid or cash to owner), tid, screenshot, status (pending, approved, rejected), approvedBy, takenBy.
- **plotSlips**: paymentId, saleId, customerId, slipNo, month, amount, status (pending, approved, rejected), approvedBy, approvedOn, rejectReason.
- **properties**: name, type (shop, house, portion, flat), address, notes.
- **agreements**: propertyId, tenant details, start, end, rent, agreementFile, policeFile, renewedFrom, renewedBy.
- **rentPayments**: propertyId, agreementId, month, billNo, receiptNo, amount, method, tid, screenshot, status.
- **farmEntries**: date, activity, customer, amount, note, method, tid, status.
- **expenses**: date, category, where (plot, property, farm house, office), amount, voucherNo, paidBy.
- **settings**: business name, phone, rent increase (10%), receipt terms text. (No late fee or cancel settings for now.)

Files (agreements, police papers, plot documents, screenshots) are stored in file storage and linked by URL.

## Build phases

The app is built in 7 build phases. These are steps of the software build, not Yasir Town Phase 1 and Phase 2 (the parts of the housing scheme).

### Build Phase 1: Login, businesses and staff

1. **Login:** everyone logs in with phone or username and a password.
2. **Three businesses:** Plots, Rent and Farm House are separate. The owner switches between them with a dropdown at the top.
3. **Staff:**
   - The owner enters name, phone, password and salary, and picks the staff member’s business from a dropdown (a person can work for more than one).
   - One business can have two or more staff.
   - Staff see only their own business. Settings and Approve are for the owner only, and the server enforces this too.
4. **Settings (owner only):** business name, address, phone and receipt terms.
5. **Mobile layout:** bottom menu on a phone, top tabs on a laptop. English main text with a small Urdu helper line.
6. **Database:** all the collections in the data model are created now, so later phases don’t redesign them.

**After Build Phase 1:** login and staff work; the Plots page is still empty.

### Build Phase 2: Plots, installments and dashboard

1. **Selling a plot:**
   - Staff type the town phase, plot number, type, area and actual price. Adding plots beforehand is optional: if the plot isn’t in the CRM, the sale creates it.
   - Every plot gets a unique code made by the system: P1-12, P2-12, P2-S12 for a shop.
   - A sold plot can’t be sold again.
   - Customer details: name, father’s name, CNIC, phone, address. Plot documents can be uploaded (optional).
2. **Installment plan:** staff enter the advance, the number of installments the customer wants, and the monthly amount. Example: 2,00,000 + 40 x 25,000 = **12,00,000**, while the actual price is 10,00,000; the app shows the extra 2,00,000.
3. **Taking a payment:**
   - The customer pays staff and gets the slip right away. The slip has no status on it.
   - Each installment gets its own slip: 3 months paid together = 3 slips.
   - The oldest unpaid installment is cleared first.
4. **Approval:** the entry comes into the CRM as **Pending** and can’t be collected again. When the super admin checks his account and taps Approve, it becomes **Paid**. Reject sends it back to staff with a reason.
5. **Plot list:** all plots with code, customer name, “12 / 40 paid”, amount remaining, and search.
6. **Customer page:** details, all their plots, every month’s slip, how much paid and how much remaining.
7. **Carry forward:** if September’s 25,000 isn’t paid, October shows 50,000 and November 75,000.
8. **Monthly dashboard (owner and Plots staff):** boxes for This month, Carry forward, Total to collect, Received (approved), Pending and Remaining, plus the list of customers who still owe.

9. **Paper receipt:** the slip in the exact Urdu format of the office receipt book, with print and PDF. The header, address, phone and terms come from Settings.
10. **Khata page:** each sale's ledger page in the format of the paper khata, with print and PDF.

**After Build Phase 2:** the Plots business can run on the app.

**Not yet:** late fee, cancel and restore (deferred), collecting extra charges such as gas or wiring (not needed; they are only noted on the sale and khata), and Rent and Farm House work (later phases).

### Build Phases 3 to 7

3. Shared payment flow: the same slip and approve flow for Rent and Farm House. (The plot receipt and khata moved to Build Phase 2.)
4. Rental properties: properties, tenants, 12-month agreements with uploads, full-month rent, +10% renewal.
5. Shahi Farm House: open ledger for pool, cricket and badminton with typed amounts.
6. Expenses, salaries and accounts: vouchers, salaries, profit by business, who still owes.
7. Data import, hardening and launch: import old khata records, backups, audit log, security review, go live.

## Open questions

1. Should receipts also go to the customer on WhatsApp or SMS?
2. Is the Phase 2 receipt header (Al-Madina Town Developers) the same for Phase 1, or does each phase have its own header?
3. Should a payment always clear the oldest unpaid installment first? (Assumed yes.)
4. Can a customer pay future installments in advance? If yes, the dashboard counts them in the month they were received.
