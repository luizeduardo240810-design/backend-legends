import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import mercadopago from 'mercadopago';
import sqlite3 from 'sqlite3';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import path from 'path';
import bodyParser from 'body-parser';
import { fileURLToPath } from 'url';

dotenv.config();
const MP_TOKEN = process.env.MP_TOKEN || '';
const JWT_SECRET = process.env.JWT_SECRET || 'devsecret';
const FRONTEND_URL = process.env.FRONTEND_URL || '*';

if (MP_TOKEN) {
  mercadopago.configurations.setAccessToken(MP_TOKEN);
} else {
  console.warn('MP_TOKEN not set — Mercado Pago calls will fail until you set it.');
}

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
app.use(cors({ origin: FRONTEND_URL === '*' ? true : FRONTEND_URL }));
app.use(express.json());
app.use(bodyParser.urlencoded({ extended: true }));

// Serve static public files if any (for quick testing)
app.use('/public', express.static(path.join(__dirname, 'public')));

// simple sqlite DB (file: data.db)
const dbFile = path.join(__dirname, 'data.db');
const db = new sqlite3.Database(dbFile);

db.serialize(() => {
  db.run(`CREATE TABLE IF NOT EXISTS users (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    email TEXT UNIQUE,
    password TEXT
  )`);
});

// Register
app.post('/api/register', (req, res) => {
  const { email, password } = req.body;
  if (!email || !password) return res.status(400).json({ error: 'Dados inválidos' });
  const hash = bcrypt.hashSync(password, 10);
  const stmt = db.prepare('INSERT INTO users (email,password) VALUES (?,?)');
  stmt.run(email, hash, function(err) {
    if (err) return res.status(400).json({ error: 'Email já cadastrado' });
    res.json({ success: true });
  });
});

// Login
app.post('/api/login', (req, res) => {
  const { email, password } = req.body;
  if (!email || !password) return res.status(400).json({ error: 'Dados inválidos' });
  db.get('SELECT * FROM users WHERE email = ?', [email], (err, row) => {
    if (err || !row) return res.status(404).json({ error: 'Usuário não encontrado' });
    if (!bcrypt.compareSync(password, row.password)) return res.status(401).json({ error: 'Senha inválida' });
    const token = jwt.sign({ id: row.id, email: row.email }, JWT_SECRET, { expiresIn: '7d' });
    res.json({ token });
  });
});

// Create Mercado Pago preference
app.post('/api/create_preference', async (req, res) => {
  try {
    const auth = req.headers.authorization || '';
    const token = auth.replace('Bearer ', '');
    if (!token) return res.status(401).json({ error: 'Não autorizado' });
    jwt.verify(token, JWT_SECRET);
  } catch(e) {
    return res.status(401).json({ error: 'Token inválido' });
  }

  const { items } = req.body;
  if (!items || !items.length) return res.status(400).json({ error: 'Carrinho vazio' });

  if (!MP_TOKEN) {
    return res.status(500).json({ error: 'Mercado Pago não configurado no servidor (MP_TOKEN faltando)' });
  }

  const preference = {
    items: items.map(i => ({ title: i.title, quantity: Number(i.quantity)||1, unit_price: Number(i.unit_price||i.price) })),
    payment_methods: { installments: 1, excluded_payment_types: [{ id: 'ticket' }] },
    back_urls: {
      success: process.env.FRONTEND_URL ? process.env.FRONTEND_URL + '/success.html' : 'https://example.com/success',
      failure: process.env.FRONTEND_URL ? process.env.FRONTEND_URL + '/failure.html' : 'https://example.com/failure',
      pending: process.env.FRONTEND_URL ? process.env.FRONTEND_URL + '/pending.html' : 'https://example.com/pending'
    },
    auto_return: 'approved',
    notification_url: process.env.BACKEND_URL ? process.env.BACKEND_URL + '/api/webhook' : undefined
  };

  try {
    const response = await mercadopago.preferences.create(preference);
    return res.json(response.body);
  } catch(err) {
    console.error('MP error', err);
    return res.status(500).json({ error: err.message || 'Erro Mercado Pago' });
  }
});

// Webhook receiver (for Mercado Pago notifications)
app.post('/api/webhook', (req, res) => {
  console.log('Webhook:', req.body);
  res.status(200).send('OK');
});

// Basic health check
app.get('/health', (req, res) => res.json({ ok: true }));

const PORT = process.env.PORT || 10000;
app.listen(PORT, () => console.log(`Server listening on port ${PORT}`));
