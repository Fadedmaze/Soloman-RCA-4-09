// index.js
// Main server for the SRCA website (Express + EJS + Knex + PostgreSQL).

// Load settings from .env when running locally. On AWS Elastic Beanstalk the
// same names are set as environment properties instead (DB password comes
// from AWS Secrets Manager), so no secrets are ever stored in this repo.
require('dotenv').config();

const express = require('express');
const path = require('path');

const app = express();

// Beanstalk tells the app which port to use through PORT.
const port = process.env.PORT || 3000;

// ---------------------------------------------------------------------------
// Database connection (one shared Knex instance for the whole app)
// ---------------------------------------------------------------------------
const knex = require('knex')({
  client: 'pg',
  connection: {
    host: process.env.DB_HOST || 'localhost',
    port: Number(process.env.DB_PORT) || 5432,
    user: process.env.DB_USER || 'postgres',
    password: process.env.DB_PASSWORD || '',
    database: process.env.DB_NAME || 'srca',
    // RDS requires an encrypted connection; local Postgres usually doesn't.
    ssl: process.env.DB_SSL === 'true' ? { rejectUnauthorized: false } : false
  },
  pool: { min: 0, max: 10 }
});

// ---------------------------------------------------------------------------
// App setup
// ---------------------------------------------------------------------------
app.set('view engine', 'ejs');
app.set('views', path.join(__dirname, 'views'));

// Serves /css, /js and images from the public folder.
app.use(express.static(path.join(__dirname, 'public')));

// Lets us read form submissions (req.body).
app.use(express.urlencoded({ extended: true }));

// ---------------------------------------------------------------------------
// Routes
// Each feature lives in its own file in /routes so teammates can work on
// different features without editing the same file.
// ---------------------------------------------------------------------------
app.get('/', (req, res) => {
  res.render('index');
});

const impactMapRoutes = require('./routes/impactMap');
app.use(impactMapRoutes(knex));

// Health check for the Beanstalk load balancer: confirms the app is up
// and can reach the database.
app.get('/health', async (req, res) => {
  try {
    await knex.raw('SELECT 1');
    res.json({ status: 'ok', database: 'connected' });
  } catch (err) {
    res.status(503).json({ status: 'error', database: 'unreachable' });
  }
});

// Anything else gets a friendly 404 page.
app.use((req, res) => {
  res.status(404).render('404');
});

app.listen(port, () => {
  console.log(`SRCA site running at http://localhost:${port}`);
});
