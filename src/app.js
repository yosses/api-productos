const express = require('express');
const { Pool } = require('pg');
const { MongoClient } = require('mongodb');
const { createClient } = require('redis');

const DATABASE_URL = process.env.DATABASE_URL || 'postgresql://app:app@localhost:5432/appdb';
const MONGO_URL = process.env.MONGO_URL || 'mongodb://localhost:27017';
const REDIS_URL = process.env.REDIS_URL || 'redis://localhost:6379';

const pool = new Pool({ connectionString: DATABASE_URL });
const mongo = new MongoClient(MONGO_URL);
const cache = createClient({ url: REDIS_URL });
cache.on('error', (e) => console.error('Redis:', e.message));

const app = express();
app.use(express.json());

app.use((req, res, next) => {
  console.log(`${req.method} ${req.url}`);
  next();
});

app.get('/health', (req, res) => res.json({ status: 'ok' }));

app.post('/productos', async (req, res) => {
  const { nombre, precio } = req.body;
  if (!nombre || typeof precio !== 'number') {
    return res.status(400).json({ error: 'nombre (texto) y precio (número) son obligatorios' });
  }
  const { rows } = await pool.query(
    'INSERT INTO productos (nombre, precio) VALUES ($1, $2) RETURNING id, nombre, precio',
    [nombre, precio]
  );
  const producto = rows[0];
  await mongo.db('appdb').collection('eventos').insertOne({
    evento: 'producto_creado',
    producto_id: producto.id,
  });
  await cache.publish('productos', JSON.stringify(producto));
  res.status(201).json(producto);
});

app.get('/productos/all', async(req, res) => {
  const {rows} = await pool.query('SELECT id, nombre, precio FROM productos ORDER BY id');
  res.json(rows);
});

app.get('/productos/:id', async (req, res) => {
  const clave = `producto:${req.params.id}`;
  const enCache = await cache.get(clave);
  if (enCache) return res.json({ ...JSON.parse(enCache), origen: 'redis' });

  const { rows } = await pool.query(
    'SELECT id, nombre, precio FROM productos WHERE id = $1',
    [req.params.id]
  );
  if (rows.length === 0) return res.status(404).json({ error: 'No encontrado' });
  await cache.set(clave, JSON.stringify(rows[0]), { EX: 60 });
  res.json({ ...rows[0], origen: 'postgres' });
});

app.put('/productos/:id', async (req, res) => {
  const { nombre, precio } = req.body;
  if (!nombre || typeof precio !== 'number') {
    return res.status(400).json({ error: 'nombre (texto) y precio (número) son obligatorios' });
  }

  const { rows } = await pool.query(
    'UPDATE productos SET nombre = $1, precio = $2 WHERE id = $3 RETURNING id, nombre, precio',
    [nombre, precio, req.params.id]
  );
  if(rows.length === 0) return res.status(404).json({Error: 'No encontrado'})

  await cache.del('producto:$req.param.id');
  res.json(rows[0]);
}); 

app.delete('/productos/:id', async (req, res) => {
  const { rows } = await pool.query(
    'DELETE FROM productos WHERE id = $1 RETURNING id', [req.params.id]
  );
  if(rows.length === 0) return res.status(404).json({Error: 'No encontrado'})

  await cache.del('producto:$req.param.id');
  res.status(204).json(producto);
}); 

app.get('/eventos', async (req, res) => {
  const docs = await mongo
    .db('appdb')
    .collection('eventos')
    .find({}, { projection: { _id: 0 } })
    .limit(20)
    .toArray();
  res.json(docs);
});

app.use((err, req, res, next) => {
  console.error(err);
  res.status(500).json({ error: 'Error interno' });
});

async function iniciar() {
  for (let i = 0; i < 15; i++) {
    try {
      await pool.query(
        'CREATE TABLE IF NOT EXISTS productos (id SERIAL PRIMARY KEY, nombre TEXT NOT NULL, precio DOUBLE PRECISION NOT NULL)'
      );
      break;
    } catch (e) {
      await new Promise((r) => setTimeout(r, 2000)); // espera a que Postgres esté listo
    }
  }
  await mongo.connect();
  await cache.connect();
}

module.exports = { app, iniciar };