import 'reflect-metadata';
import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { Test } from '@nestjs/testing';
import mongoose from 'mongoose';
import request from 'supertest';
import { addMonths, monthOf, today } from '../src/common/dates.js';

// These tests delete their database, so they never use MONGODB_URI.
const uri = process.env.TEST_MONGODB_URI ?? 'mongodb://localhost:27017/yasir_town_crm_test?replicaSet=rs0';
Object.assign(process.env, {
  MONGODB_URI: uri,
  JWT_SECRET: 'test-secret-that-is-longer-than-32-characters',
  ADMIN_USERNAME: 'owner',
  ADMIN_PASSWORD: 'owner-password',
  APP_URL: 'http://localhost',
  SMTP_HOST: '',
  CLOUDINARY_CLOUD_NAME: '',
});

let app: NestExpressApplication;
type Agent = ReturnType<typeof request.agent>;
let owner: Agent;
let staff: Agent;
let rentStaff: Agent;
const thisMonth = monthOf(today());

const dropDatabase = async () => {
  assert.match(new URL(uri).pathname, /_test$/, 'the test database name must end in _test');
  const connection = await mongoose.createConnection(uri).asPromise();
  await connection.dropDatabase();
  await connection.close();
};

async function login(name: string, password: string): Promise<Agent> {
  const agent = request.agent(app.getHttpServer());
  await agent.post('/api/auth/login').send({ login: name, password }).expect(200);
  return agent;
}

const person = (username: string, phone: string, businesses: string[]) => ({
  name: username, username, phone, email: `${username}@example.com`, password: 'staff-password', role: 'staff', businesses, salary: 30000,
});

let nextPlot = 100;
const saleBody = (changes: object = {}) => ({
  phase: 1, type: 'plot', plotNo: String(nextPlot++), area: '5 marla',
  actualPrice: 1_000_000, advance: 0, installmentCount: 40, monthlyInstallment: 25_000,
  firstMonth: addMonths(thisMonth, -2), saleDate: `${addMonths(thisMonth, -2)}-01`,
  extras: [], documentIds: [],
  customer: { name: 'Muhammad Akram', phone: '0300-5550101' },
  advancePayment: { method: 'tid' },
  ...changes,
});
const sell = async (changes: object = {}) =>
  (await staff.post('/api/plots/sales').send(saleBody(changes)).expect(201)).body as { saleId: string; advancePaymentId: string | null };
const getSale = async (id: string) => (await staff.get(`/api/plots/sales/${id}`).expect(200)).body;
const pay = (id: string, months: string[], extra: object = {}, agent = staff) =>
  agent.post(`/api/plots/sales/${id}/installments`).send({ months, paidOn: today(), method: 'tid', ...extra });
const monthsFrom = (count: number, start = addMonths(thisMonth, -2)) => Array.from({ length: count }, (_, i) => addMonths(start, i));

before(async () => {
  await dropDatabase();
  const { AppModule } = await import('../src/app.module.js');
  const { setupApp } = await import('../src/setup-app.js');
  const testing = await Test.createTestingModule({ imports: [AppModule] }).compile();
  app = testing.createNestApplication<NestExpressApplication>({ logger: ['error'] });
  setupApp(app);
  await app.init();
  owner = await login('owner', 'owner-password');
  const created = await owner.post('/api/staff').send(person('imran', '0301-2222222', ['plots'])).expect(201);
  assert.deepEqual(created.body.email, { sent: false, reason: 'not_configured' });
  await owner.post('/api/staff').send(person('bilal', '0302-3333333', ['rent'])).expect(201);
  staff = await login('+92 301 2222222', 'staff-password');
  rentStaff = await login('bilal', 'staff-password');
});

after(async () => {
  await app?.close();
  await dropDatabase();
});

test('login is needed, and a wrong password is refused', async () => {
  await request(app.getHttpServer()).get('/api/plots/list').expect(401);
  await request(app.getHttpServer()).post('/api/auth/login').send({ login: 'owner', password: 'wrong' }).expect(401);
  await request(app.getHttpServer()).post('/api/auth/login').send({ login: { $ne: null }, password: 'x' }).expect(400);
});

test('passwords never leave the server', async () => {
  const list = await owner.get('/api/staff').expect(200);
  assert.equal(list.body.length, 2);
  assert.doesNotMatch(JSON.stringify(list.body), /passwordHash|\$2/);
});

test('staff see only their own business and none of the owner pages', async () => {
  await staff.get('/api/plots/dashboard').expect(200);
  for (const path of ['dashboard', 'list', 'customers', 'slips', 'payments/pending']) {
    await rentStaff.get(`/api/plots/${path}`).expect(403);
  }
  await staff.get('/api/staff').expect(403);
  await staff.post('/api/staff').send(person('x_new', '03110000000', ['plots'])).expect(403);
  await staff.get('/api/settings').expect(200);
  await staff.put('/api/settings').send({ businessName: 'X' }).expect(403);
});

test('the owner edits the receipt header, and everyone gets it for the slip', async () => {
  const settings = (await owner.get('/api/settings').expect(200)).body;
  assert.match(settings.receiptTerms, /رجسٹری کروانے/);
  await owner.put('/api/settings').send({ ...settings, address: 'Main road', phone: '041-0000000' }).expect(200);
  const seen = (await staff.get('/api/settings').expect(200)).body;
  assert.deepEqual([seen.address, seen.receiptTitle], ['Main road', settings.receiptTitle]);
});

test('switching a person off or resetting the password ends their login', async () => {
  const { body } = await owner.post('/api/staff').send(person('asif', '0303-4444444', ['farm'])).expect(201);
  const asif = await login('asif', 'staff-password');
  const reset = await owner.post(`/api/staff/${body.user.id}/reset-password`).send({}).expect(201);
  await asif.get('/api/auth/me').expect(401);
  const again = await login('asif', reset.body.password);
  await owner.patch(`/api/staff/${body.user.id}`).send({ active: false }).expect(200);
  await again.get('/api/auth/me').expect(401);
  await request(app.getHttpServer()).post('/api/auth/login').send({ login: 'asif', password: reset.body.password }).expect(401);
});

test('a sale creates the plot with its code, and the plot cannot be sold twice', async () => {
  await sell({ phase: 2, plotNo: '012' });
  await sell({ phase: 1, plotNo: '12', customer: { name: 'B', phone: '03005550102' } });
  await sell({ phase: 2, plotNo: '12', type: 'shop', customer: { name: 'C', phone: '03005550103' } });
  const { body } = await staff.get('/api/plots/list?q=-').expect(200);
  assert.deepEqual(body.items.map((plot: { code: string }) => plot.code), ['P1-12', 'P2-12', 'P2-S12']);
  const again = await staff.post('/api/plots/sales').send(saleBody({ phase: 2, plotNo: '12' })).expect(409);
  assert.match(again.body.message, /P2-12 is already sold/);
});

test('two staff selling one plot at the same moment: one sale is saved', async () => {
  const body = saleBody({ customer: { name: 'Race', phone: '03009999999' } });
  const statuses = (await Promise.all([1, 2, 3, 4].map(() => staff.post('/api/plots/sales').send(body)))).map((r) => r.status).sort();
  assert.deepEqual(statuses, [201, 409, 409, 409]);
  // The refused sales left no customer behind.
  assert.equal((await staff.get('/api/plots/customers?q=Race')).body.total, 1);
});

test('three months paid together make three slips, pending until the owner approves', async () => {
  const { saleId } = await sell();
  const { body } = await pay(saleId, monthsFrom(3), { tid: 'abc 123' }).expect(201);
  const slips = (await staff.get(`/api/plots/payments/${body.paymentId}/print`).expect(200)).body;
  assert.deepEqual(slips.map((slip: { month: string }) => slip.month), monthsFrom(3));
  assert.equal(new Set(slips.map((slip: { slipNo: number }) => slip.slipNo)).size, 3);
  assert.equal('status' in slips[0], false);

  let sale = await getSale(saleId);
  assert.deepEqual([sale.progress.paidCount, sale.progress.pendingCount], [0, 3]);
  await staff.post(`/api/plots/payments/${body.paymentId}/approve`).expect(403);
  await owner.post(`/api/plots/payments/${body.paymentId}/approve`).expect(204);
  await owner.post(`/api/plots/payments/${body.paymentId}/reject`).send({ reason: 'late' }).expect(409);
  sale = await getSale(saleId);
  assert.deepEqual([sale.progress.paidCount, sale.progress.pendingCount, sale.progress.remainingAmount], [3, 0, 37 * 25_000]);

  const other = await sell();
  await pay(other.saleId, monthsFrom(1), { tid: 'ABC123' }).expect(409);
});

test('only the oldest unpaid months can be paid, and a double tap pays once', async () => {
  const { saleId } = await sell();
  await pay(saleId, [thisMonth]).expect(409);
  const statuses = (await Promise.all([1, 2, 3].map(() => pay(saleId, monthsFrom(1))))).map((r) => r.status).sort();
  assert.deepEqual(statuses, [201, 409, 409]);
  await pay(saleId, monthsFrom(1, addMonths(thisMonth, -1)), { paidOn: '2999-01-01' }).expect(400);
});

test('a rejected payment returns to staff and its installment can be collected again', async () => {
  const { saleId } = await sell();
  const { body } = await pay(saleId, monthsFrom(1), { tid: 'REJ1' }).expect(201);
  await owner.post(`/api/plots/payments/${body.paymentId}/reject`).send({ reason: ' ' }).expect(400);
  await owner.post(`/api/plots/payments/${body.paymentId}/reject`).send({ reason: 'Money not received' }).expect(204);
  const sentBack = (await staff.get('/api/plots/payments/sent-back').expect(200)).body;
  assert.equal(sentBack[0].rejectReason, 'Money not received');
  await staff.get(`/api/plots/payments/${body.paymentId}/print`).expect(409);
  await pay(saleId, monthsFrom(1), { tid: 'REJ1' }).expect(201);
  assert.deepEqual((await staff.get('/api/plots/payments/sent-back').expect(200)).body, []);
});

test('staff add the transaction ID later; only the owner records cash to owner', async () => {
  const { saleId } = await sell();
  const { body } = await pay(saleId, monthsFrom(1)).expect(201);
  await staff.patch(`/api/plots/payments/${body.paymentId}`).send({ tid: 'late-7788' }).expect(204);
  const pending = (await owner.get('/api/plots/payments/pending')).body;
  assert.equal(pending.find((p: { id: string }) => p.id === body.paymentId).tid, 'LATE-7788');
  const next = monthsFrom(1, addMonths(thisMonth, -1));
  await pay(saleId, next, { method: 'cash' }).expect(403);
  await pay(saleId, next, { method: 'cash' }, owner).expect(201);
  assert.equal((await getSale(saleId)).progress.paidCount, 1);
});

test('ids sent as text are saved as real references', async () => {
  const connection = await mongoose.createConnection(uri).asPromise();
  const { insertedId } = await connection.db!.collection('files').insertOne({
    name: 'transfer.jpg', mimeType: 'image/jpeg', bytes: 1, business: 'plots', publicId: 'x', resourceType: 'image', format: 'jpg',
  });
  await connection.close();
  const fileId = String(insertedId);
  const { saleId } = await sell({ documentIds: [fileId] });
  assert.deepEqual((await getSale(saleId)).documents, [{ id: fileId, name: 'transfer.jpg' }]);
  const { body } = await pay(saleId, monthsFrom(1), { screenshotId: fileId }).expect(201);
  const pending = (await owner.get('/api/plots/payments/pending')).body;
  assert.deepEqual(pending.find((p: { id: string }) => p.id === body.paymentId).screenshot, { id: fileId, name: 'transfer.jpg' });
  await pay(saleId, monthsFrom(1, addMonths(thisMonth, -1)), { screenshotId: '0'.repeat(24) }).expect(400);
});

test('the advance gets its own slip and can be collected again after a rejection', async () => {
  const { saleId, advancePaymentId } = await sell({ advance: 200_000 });
  assert.equal((await getSale(saleId)).khata.length, 1);
  assert.equal((await getSale(saleId)).advanceDue, false);
  await owner.post(`/api/plots/payments/${advancePaymentId}/reject`).send({ reason: 'Not in account' }).expect(204);
  assert.equal((await getSale(saleId)).advanceDue, true);
  assert.equal((await getSale(saleId)).khata.length, 0);
  await staff.post(`/api/plots/sales/${saleId}/advance`).send({ paidOn: today(), method: 'tid' }).expect(201);
  await staff.post(`/api/plots/sales/${saleId}/advance`).send({ paidOn: today(), method: 'tid' }).expect(409);
});

test('a sale is completed when every rupee is approved', async () => {
  const { saleId } = await sell({ installmentCount: 2, advance: 100_000 });
  await pay(saleId, monthsFrom(2), {}, owner).expect(201);
  for (const payment of (await owner.get('/api/plots/payments/pending')).body.filter((p: { saleId: string }) => p.saleId === saleId)) {
    assert.equal((await getSale(saleId)).status, 'active');
    await owner.post(`/api/plots/payments/${payment.id}/approve`).expect(204);
  }
  const sale = await getSale(saleId);
  assert.deepEqual([sale.status, sale.progress.remainingAmount], ['completed', 0]);
  assert.equal(sale.khata.length, 3);
  assert.deepEqual([sale.khata[0].before, sale.khata[2].after], [sale.installmentTotal, 0]);
});

test('the owner can correct a sale until slips exist', async () => {
  const { saleId } = await sell();
  const { customer: _c, advancePayment: _a, documentIds: _d, ...body } = saleBody({ plotNo: '777', ledgerPage: '148', reference: '' });
  await staff.put(`/api/plots/sales/${saleId}`).send(body).expect(403);
  const oldCode = (await getSale(saleId)).plot.code;
  await owner.put(`/api/plots/sales/${saleId}`).send(body).expect(204);
  assert.equal((await getSale(saleId)).plot.code, 'P1-777');
  assert.equal((await staff.get(`/api/plots/list?q=${oldCode}`)).body.items[0].status, 'available');
  await pay(saleId, monthsFrom(1)).expect(201);
  await owner.put(`/api/plots/sales/${saleId}`).send({ ...body, monthlyInstallment: 1 }).expect(409);
  await owner.put(`/api/plots/sales/${saleId}`).send({ ...body, area: '7 marla', rate: 200_000 }).expect(204);
  assert.equal((await getSale(saleId)).rate, 200_000);
});

test('the dashboard adds up, and a customer page shows everything they own', async () => {
  const before = (await staff.get('/api/plots/dashboard')).body.totals;
  const { saleId } = await sell({ customer: { name: 'Nasreen Bibi', phone: '03335550103', cnic: '33100-1234567-1' } });
  const customerId = (await getSale(saleId)).customer.id;
  const second = saleBody({ customerId });
  delete (second as { customer?: object }).customer;
  await staff.post('/api/plots/sales').send(second).expect(201);
  await staff.post('/api/plots/sales').send(saleBody({ customer: { name: 'X', phone: '03000000000', cnic: '3310012345671' } })).expect(409);

  await pay(saleId, monthsFrom(1)).expect(201);
  const after = (await staff.get('/api/plots/dashboard')).body;
  assert.equal(after.totals.thisMonth - before.thisMonth, 50_000);
  assert.equal(after.totals.carryForward - before.carryForward, 100_000);
  assert.equal(after.totals.pending - before.pending, 25_000);
  assert.equal(after.totals.total, after.totals.received + after.totals.pending + after.totals.remaining);
  assert.equal(after.owing.reduce((sum: number, row: { total: number }) => sum + row.total, 0), after.totals.remaining);

  const customer = (await staff.get(`/api/plots/customers/${customerId}`)).body;
  assert.equal(customer.sales.length, 2);
  assert.equal(customer.slips.length, 1);
  assert.equal((await staff.get('/api/plots/customers?q=33100-1234567-1')).body.items[0].id, customerId);
});

test('plots can be added in a range without touching existing ones', async () => {
  await sell({ phase: 2, plotNo: '503' });
  const { body } = await staff.post('/api/plots/list').send({ phase: 2, type: 'plot', from: '501', to: '505' }).expect(201);
  assert.deepEqual(body, { added: 4, alreadyThere: 1 });
  await staff.post('/api/plots/list').send({ phase: 2, type: 'plot', from: '1', to: '5000' }).expect(400);
  await sell({ phase: 2, plotNo: '501' });
});

test('uploads are refused clearly while Cloudinary is not set up, and only photos and PDFs pass', async () => {
  const upload = (content: string, agent = staff) =>
    agent.post('/api/files').field('business', 'plots').attach('file', Buffer.from(content), 'paper.pdf');
  assert.equal((await upload('<html>')).status, 400);
  assert.equal((await upload('%PDF-1.7 test')).status, 503);
  assert.equal((await upload('%PDF-1.7 test', rentStaff)).status, 403);
});
