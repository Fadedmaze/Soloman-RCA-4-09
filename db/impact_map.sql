-- =====================================================================
-- SRCA Impact Map: tables and sample data (PostgreSQL)
-- Run this against your LOCAL database first. When the AWS RDS database
-- is ready, run it there with the srca_migrator role.
--
-- Design notes:
--   * pillar is its own lookup table (3NF) so names live in one place.
--   * project holds the location. The map shows PROJECT locations,
--     not the exact GPS of each visit, so we never pin a family's home.
--   * field_entry holds what staff record. Only rows with
--     review_status = 'approved' ever reach the public map.
-- =====================================================================

DROP TABLE IF EXISTS field_entry;
DROP TABLE IF EXISTS project;
DROP TABLE IF EXISTS pillar;

CREATE TABLE pillar (
    pillar_id    SERIAL PRIMARY KEY,
    pillar_name  VARCHAR(50) NOT NULL UNIQUE,
    pillar_slug  VARCHAR(30) NOT NULL UNIQUE   -- used in URLs and filters
);

CREATE TABLE project (
    project_id    SERIAL PRIMARY KEY,
    project_name  VARCHAR(120) NOT NULL,
    pillar_id     INT NOT NULL REFERENCES pillar(pillar_id),
    is_business   BOOLEAN NOT NULL DEFAULT FALSE,
    village_name  VARCHAR(80),                 -- optional, for readable popups
    province      VARCHAR(60),
    latitude      NUMERIC(9,6) NOT NULL CHECK (latitude  BETWEEN -90  AND 90),
    longitude     NUMERIC(9,6) NOT NULL CHECK (longitude BETWEEN -180 AND 180),
    start_date    DATE
);

CREATE TABLE field_entry (
    field_entry_id  SERIAL PRIMARY KEY,
    project_id      INT NOT NULL REFERENCES project(project_id),
    entry_type      VARCHAR(20) NOT NULL
                    CHECK (entry_type IN ('visit','people_served','business_metrics','story')),
    entry_date      DATE NOT NULL,
    gps_latitude    NUMERIC(9,6),              -- captured automatically by the phone
    gps_longitude   NUMERIC(9,6),
    people_served   INT CHECK (people_served >= 0),
    note            TEXT,
    photo_url       VARCHAR(255),
    photo_consent   BOOLEAN NOT NULL DEFAULT FALSE,
    review_status   VARCHAR(10) NOT NULL DEFAULT 'pending'
                    CHECK (review_status IN ('pending','approved','rejected'))
);

CREATE INDEX idx_field_entry_project_status ON field_entry (project_id, review_status);

-- ---------------------------------------------------------------------
-- Sample data (made up for development; coordinates are approximate)
-- ---------------------------------------------------------------------
INSERT INTO pillar (pillar_name, pillar_slug) VALUES
  ('Education',         'education'),
  ('Basic human needs', 'basic-needs'),
  ('Job creation',      'jobs');

INSERT INTO project (project_name, pillar_id, is_business, village_name, province, latitude, longitude, start_date) VALUES
  ('Kukum Bakery',                3, TRUE,  'Kukum',   'Honiara',      -9.4310, 159.9800, '2025-03-01'),
  ('Gizo Primary Library',        1, FALSE, 'Gizo',    'Western',      -8.1030, 156.8410, '2025-08-15'),
  ('Auki Rainwater Tanks',        2, FALSE, 'Auki',    'Malaita',      -8.7680, 160.7020, '2025-05-10'),
  ('Auki Sewing Co-op',           3, TRUE,  'Auki',    'Malaita',      -8.7900, 160.7250, '2025-06-01'),
  ('Malu''u Garden Market',       3, TRUE,  'Malu''u', 'Malaita',      -8.3560, 160.6380, '2026-02-01'),
  ('Tulagi School Supplies',      1, FALSE, 'Tulagi',  'Central',      -9.1020, 160.1480, '2025-09-01'),
  ('Kirakira Village Well',       2, FALSE, 'Kirakira','Makira-Ulawa', -10.4540, 161.9200, '2026-01-20'),
  ('Noro Boat Works',             3, TRUE,  'Noro',    'Western',      -8.2400, 157.2000, '2026-09-01');

INSERT INTO field_entry (project_id, entry_type, entry_date, people_served, note, photo_url, photo_consent, review_status) VALUES
  (1, 'business_metrics', '2026-11-18', 24,  'Reached first profitable month. Now supplying bread to 3 schools.', NULL, FALSE, 'approved'),
  (2, 'visit',            '2026-11-09', 310, 'New library opened with 1,200 donated books.',                     NULL, FALSE, 'approved'),
  (3, 'people_served',    '2026-11-24', 210, 'Six new rainwater tanks installed for families near Auki.',        NULL, FALSE, 'approved'),
  (3, 'visit',            '2026-10-02', 95,  'Two tanks installed at the community hall.',                        NULL, FALSE, 'approved'),
  (4, 'story',            '2026-11-05', 15,  'Co-op finished 400 school uniforms for the new term.',              NULL, FALSE, 'approved'),
  (5, 'business_metrics', '2026-11-12', 21,  'First harvest sold at the Malu''u market.',                         NULL, FALSE, 'approved'),
  (6, 'visit',            '2026-10-20', 180, 'Delivered term supplies to 180 students.',                          NULL, FALSE, 'approved'),
  -- These two are NOT approved, so they must NOT appear on the public map:
  (7, 'visit',            '2026-11-27', 60,  'Well site survey completed.',                                       NULL, FALSE, 'pending'),
  (8, 'business_metrics', '2026-11-28', 7,   'Workshop set up; first canoe repair.',                              NULL, FALSE, 'rejected');
