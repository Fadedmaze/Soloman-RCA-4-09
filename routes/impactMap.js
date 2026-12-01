// routes/impactMap.js
// Impact map page + JSON API for the public site.
//
// Usage in your main server file (index.js / app.js):
//   const impactMapRoutes = require('./routes/impactMap');
//   app.use(impactMapRoutes(knex));

const express = require('express');

// Only these pillar values are accepted from the URL, so users can't
// send arbitrary text into our query.
const ALLOWED_PILLARS = ['education', 'basic-needs', 'jobs'];

// One query does the work:
//  - only APPROVED field entries count (the brief's review rule)
//  - coordinates are rounded to 2 decimals (~1 km) so the public map
//    shows the general project area, never an exact home
//  - a photo is only returned if consent was recorded
//  - the newest approved entry supplies the story shown in the popup
const MAP_QUERY = `
  WITH approved AS (
    SELECT fe.*,
           ROW_NUMBER() OVER (PARTITION BY fe.project_id
                              ORDER BY fe.entry_date DESC, fe.field_entry_id DESC) AS rn
    FROM field_entry fe
    WHERE fe.review_status = 'approved'
  )
  SELECT p.project_id,
         p.project_name,
         p.is_business,
         p.village_name,
         p.province,
         pl.pillar_name,
         pl.pillar_slug,
         ROUND(p.latitude, 2)::float  AS lat,
         ROUND(p.longitude, 2)::float AS lng,
         COALESCE(SUM(a.people_served), 0)::int AS people_served,
         COUNT(*)::int                         AS approved_entries,
         MAX(a.entry_date)                     AS last_update,
         MAX(CASE WHEN a.rn = 1 THEN a.note END) AS latest_story,
         MAX(CASE WHEN a.rn = 1 AND a.photo_consent THEN a.photo_url END) AS photo_url
  FROM project p
  JOIN pillar   pl ON pl.pillar_id = p.pillar_id
  JOIN approved a  ON a.project_id = p.project_id
  WHERE (?::text IS NULL OR pl.pillar_slug = ?)
  GROUP BY p.project_id, pl.pillar_name, pl.pillar_slug
  ORDER BY p.project_name;
`;

module.exports = function impactMapRoutes(knex) {
  const router = express.Router();

  // Shared helper so the page and the API return the same data.
  async function getMapProjects(pillar) {
    const result = await knex.raw(MAP_QUERY, [pillar, pillar]);
    return result.rows;
  }

  // GET /api/map-projects?pillar=education
  // Returns JSON so the map script can load pins after the page is visible
  // (keeps the first page load small on slow connections).
  router.get('/api/map-projects', async (req, res) => {
    const pillar = ALLOWED_PILLARS.includes(req.query.pillar) ? req.query.pillar : null;
    try {
      const projects = await getMapProjects(pillar);
      res.set('Cache-Control', 'public, max-age=300'); // 5 min cache saves mobile data
      res.json({ asOf: new Date().toISOString(), projects });
    } catch (err) {
      console.error('Impact map query failed:', err);
      res.status(500).json({ error: 'Could not load map data right now.' });
    }
  });

  // GET /impact-map  -> the public page
  router.get('/impact-map', async (req, res) => {
    try {
      // Rendered server-side too, so the project list works even if
      // JavaScript or the map tiles fail to load.
      const projects = await getMapProjects(null);
      res.render('impact-map', { projects });
    } catch (err) {
      console.error('Impact map page failed:', err);
      res.status(500).render('impact-map', { projects: [] });
    }
  });

  return router;
};
