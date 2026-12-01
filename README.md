# SRCA Website

Website for the Solomon Rise & Care Association (BYU INTEX, Fall 2026).
Stack: Node.js, Express, EJS, Knex, PostgreSQL (AWS RDS in production, deployed on Elastic Beanstalk).

## Run it locally

1. Install Node.js 18+ and PostgreSQL.
2. Create the database and load the tables and sample data:
   ```bash
   createdb -U postgres srca
   psql -U postgres -d srca -f db/impact_map.sql
   ```
3. Copy `.env.example` to `.env` and put in your local Postgres password.
4. Install packages and start the server:
   ```bash
   npm install
   npm run dev
   ```
5. Open http://localhost:3000 and http://localhost:3000/impact-map

## Project structure

```
index.js              Server setup, database connection, route wiring
routes/               One file per feature (add yours here)
views/                EJS pages
views/partials/       Shared header and footer (every page includes these)
public/css, public/js Static files
db/                   SQL scripts
```

## Adding a feature

1. Branch off `main`: `git checkout -b feature/your-feature`
2. Add a route file in `routes/` and a page in `views/` that includes the header and footer partials.
3. Wire the route in `index.js`.
4. Open a pull request into `main`.

## Features

### Impact map (`/impact-map`)
- Shows projects and businesses on a map of the Solomon Islands (Leaflet + OpenStreetMap tiles, an external API).
- Only field entries with `review_status = 'approved'` appear.
- Public locations are rounded to about 1 km so no one's home is pinned; photos only show when consent was recorded.
- `/api/map-projects` returns the same data as JSON (optional `?pillar=education|basic-needs|jobs`).
- A text list under the map keeps it usable without JavaScript, for screen readers, and on slow connections.

### Health check (`/health`)
Returns `{"status":"ok"}` when the app is running and can reach the database. Use it as the Beanstalk health check path.
