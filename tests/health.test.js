const request = require('supertest');
const { app } = require('../src/app');

test('GET /health response ok', async () => {
    const res = await request(app).get('/health');
    expect(res.body).toEqual({ status: 'ok'});
});