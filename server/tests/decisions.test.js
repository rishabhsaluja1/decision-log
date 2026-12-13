import { test, before, after, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import mongoose from 'mongoose';
import request from 'supertest';
import { MongoMemoryServer } from 'mongodb-memory-server';
import { createApp } from '../src/app.js';
import { Decision } from '../src/models/Decision.js';

let mongod;
const app = createApp();

const payload = (over = {}) => ({
  title: 'Use Redis for caching',
  context: 'Database reads are slow under load.',
  author: 'Tester',
  options: [{ title: 'Redis' }, { title: 'In-memory' }],
  tags: ['Cache'],
  ...over,
});
const create = async (over) => (await request(app).post('/api/decisions').send(payload(over))).body;
const accept = (id) => request(app).patch(`/api/decisions/${id}/status`).send({ status: 'accepted', outcome: 'Go with it' });

before(async () => {
  // Use TEST_MONGO_URI if provided, otherwise spin up an in-memory MongoDB.
  if (process.env.TEST_MONGO_URI) {
    await mongoose.connect(process.env.TEST_MONGO_URI);
  } else {
    mongod = await MongoMemoryServer.create();
    await mongoose.connect(mongod.getUri());
  }
});
after(async () => {
  await mongoose.disconnect();
  if (mongod) await mongod.stop();
});
beforeEach(async () => {
  await Decision.deleteMany({});
  await mongoose.connection.collection('counters').deleteMany({});
});

test('creates a decision, normalises tags and numbers sequentially', async () => {
  const a = await request(app).post('/api/decisions').send(payload());
  assert.equal(a.status, 201);
  assert.equal(a.body.number, 1);
  assert.equal(a.body.status, 'proposed');
  assert.deepEqual(a.body.tags, ['cache']);
  assert.equal((await create()).number, 2);
});

test('rejects invalid payloads with field-level details', async () => {
  const res = await request(app).post('/api/decisions').send(payload({ title: 'x', options: [{ title: 'Only one' }] }));
  assert.equal(res.status, 400);
  assert.ok(res.body.error.details.some((d) => d.field === 'title'));
  assert.ok(res.body.error.details.some((d) => d.field === 'options'));
});

test('returns 400 for a malformed id and 404 for a missing one', async () => {
  assert.equal((await request(app).get('/api/decisions/nope')).status, 400);
  assert.equal((await request(app).get(`/api/decisions/${new mongoose.Types.ObjectId()}`)).status, 404);
});

test('accepting requires an outcome; illegal transitions return 409', async () => {
  const d = await create();
  const noOutcome = await request(app).patch(`/api/decisions/${d._id}/status`).send({ status: 'accepted' });
  assert.equal(noOutcome.status, 400);
  assert.equal((await accept(d._id)).status, 200);
  const back = await request(app).patch(`/api/decisions/${d._id}/status`).send({ status: 'rejected' });
  assert.equal(back.status, 409);
});

test('locks core fields after acceptance but still allows tags', async () => {
  const d = await create();
  await accept(d._id);
  assert.equal((await request(app).patch(`/api/decisions/${d._id}`).send({ title: 'New title' })).status, 409);
  assert.equal((await request(app).patch(`/api/decisions/${d._id}`).send({ tags: ['infra'] })).status, 200);
});

test('supersede flow links both decisions and updates status', async () => {
  const a = await create();
  const b = await create({ title: 'Use Memcached instead' });
  await accept(a._id);
  const res = await request(app).post(`/api/decisions/${a._id}/supersede`).send({ by: b._id });
  assert.equal(res.status, 200);
  const old = (await request(app).get(`/api/decisions/${a._id}`)).body;
  assert.equal(old.status, 'superseded');
  assert.equal(old.supersededBy.number, b.number);
  const neu = (await request(app).get(`/api/decisions/${b._id}`)).body;
  assert.equal(neu.supersedes.number, a.number);
});

test('supersede rejects non-accepted targets, self-links and cycles', async () => {
  const a = await create();
  const b = await create({ title: 'Second option wins' });
  assert.equal((await request(app).post(`/api/decisions/${a._id}/supersede`).send({ by: b._id })).status, 409);
  await accept(a._id);
  assert.equal((await request(app).post(`/api/decisions/${a._id}/supersede`).send({ by: a._id })).status, 400);
  await request(app).post(`/api/decisions/${a._id}/supersede`).send({ by: b._id });
  await accept(b._id);
  // b supersedes a, so a superseding b would form a loop
  const cycle = await request(app).post(`/api/decisions/${b._id}/supersede`).send({ by: a._id });
  assert.equal(cycle.status, 409);
});

test('creating a decision with a related id that does not exist returns 400', async () => {
  const missingId = new mongoose.Types.ObjectId();
  const res = await request(app).post('/api/decisions').send({
    title: 'Missing related decision',
    context: 'related points to nonexistent ID',
    author: 'Tester',
    options: [{ title: 'Option A' }, { title: 'Option B' }],
    tags: ['Test'],
    related: [missingId],
  });
  assert.equal(res.status, 400);
  const errBody = await res.body.error;
  assert.ok(errBody.details.some((d) => d.field === 'related'));
  assert.equal(errBody.message, 'One or more related decisions do not exist');
});

test('filters by status, tag and search text with pagination metadata', async () => {
  const a = await create({ tags: ['db'] });
  await create({ title: 'Adopt Kubernetes', tags: ['infra'] });
  await accept(a._id);
  const byStatus = (await request(app).get('/api/decisions?status=accepted')).body;
  assert.equal(byStatus.total, 1);
  assert.equal((await request(app).get('/api/decisions?tag=infra')).body.items.length, 1);
  assert.equal((await request(app).get('/api/decisions?q=kubernetes')).body.items.length, 1);
  assert.equal((await request(app).get('/api/decisions?limit=1')).body.pages, 2);
  assert.equal((await request(app).get('/api/decisions?status=bogus')).status, 400);
});

test('blocks deleting chained decisions; deleting others cleans up references', async () => {
  const a = await create();
  const b = await create({ title: 'Related decision here', related: [a._id] });
  assert.equal((await request(app).delete(`/api/decisions/${a._id}`)).status, 204);
  assert.deepEqual((await request(app).get(`/api/decisions/${b._id}`)).body.related, []);
  const c = await create({ title: 'Third decision here' });
  await accept(b._id);
  await request(app).post(`/api/decisions/${b._id}/supersede`).send({ by: c._id });
  assert.equal((await request(app).delete(`/api/decisions/${c._id}`)).status, 409);
});

test('stats aggregates counts by status and top tags', async () => {
  const a = await create({ tags: ['db', 'api'] });
  await create({ tags: ['db'] });
  await accept(a._id);
  const { body } = await request(app).get('/api/decisions/stats');
  assert.equal(body.total, 2);
  assert.equal(body.byStatus.accepted, 1);
  assert.deepEqual(body.topTags[0], { tag: 'db', count: 2 });
  assert.notEqual(body.avgDaysToDecision, null);
});
