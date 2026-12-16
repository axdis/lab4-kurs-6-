import test from 'node:test';
import assert from 'node:assert/strict';
import request from 'supertest';
import { createApp } from './app.js';

test('health endpoint returns ok', async () => {
  const response = await request(createApp()).get('/health').expect(200);
  assert.equal(response.body.status, 'ok');
});

test('rejects product without a name', async () => {
  const response = await request(createApp()).post('/api/products').send({ price: 10 }).expect(400);
  assert.match(response.body.error, /Название/);
});

test('creates products and compares weighted ratings', async () => {
  const app = createApp();
  const first = await request(app).post('/api/products').send({ name: 'Ноутбук A', price: 1000 }).expect(201);
  const second = await request(app).post('/api/products').send({ name: 'Ноутбук B', price: 1200 }).expect(201);
  const criteria = (await request(app).get('/api/criteria').expect(200)).body;
  await request(app).put(`/api/products/${first.body.id}/ratings`).send({ criterionId: criteria[0].id, score: 8 }).expect(200);
  await request(app).put(`/api/products/${first.body.id}/ratings`).send({ criterionId: criteria[1].id, score: 6 }).expect(200);
  await request(app).put(`/api/products/${second.body.id}/ratings`).send({ criterionId: criteria[0].id, score: 10 }).expect(200);
  const comparison = await request(app)
    .get(`/api/compare?ids=${first.body.id},${second.body.id}`)
    .expect(200);
  assert.equal(comparison.body.products[0].averageScore, 7);
  assert.equal(comparison.body.products[1].averageScore, 10);
});

test('rating must be an integer from 1 to 10', async () => {
  const app = createApp();
  const product = await request(app).post('/api/products').send({ name: 'Телефон' }).expect(201);
  const criterion = (await request(app).get('/api/criteria')).body[0];
  await request(app).put(`/api/products/${product.body.id}/ratings`)
    .send({ criterionId: criterion.id, score: 11 }).expect(400);
});

test('comparison requires at least two products', async () => {
  await request(createApp()).get('/api/compare?ids=one').expect(400);
});
