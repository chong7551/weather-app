const fs = require("node:fs");
const path = require("node:path");
const { DatabaseSync } = require("node:sqlite");

const DATA_DIR = path.resolve(__dirname, "..", "data");
const DB_PATH = path.join(DATA_DIR, "weather.db");

fs.mkdirSync(DATA_DIR, { recursive: true });

const db = new DatabaseSync(DB_PATH);

db.exec(`
  PRAGMA journal_mode = WAL;
  PRAGMA foreign_keys = ON;

  CREATE TABLE IF NOT EXISTS locations (
    location_key TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    lat REAL NOT NULL,
    lon REAL NOT NULL,
    source TEXT NOT NULL DEFAULT 'manual',
    is_preset INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS weather_snapshots (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    location_key TEXT NOT NULL,
    location_name TEXT NOT NULL,
    lat REAL NOT NULL,
    lon REAL NOT NULL,
    observed_at TEXT NOT NULL,
    temperature_c REAL,
    apparent_temp_c REAL,
    humidity REAL,
    wind_speed REAL,
    precipitation REAL,
    uv_index_max REAL,
    pressure_hpa REAL,
    weather_code INTEGER,
    is_day INTEGER,
    payload_json TEXT NOT NULL,
    fetched_at TEXT NOT NULL
  );

  CREATE INDEX IF NOT EXISTS idx_weather_loc_fetched
    ON weather_snapshots (location_key, fetched_at DESC);

  CREATE TABLE IF NOT EXISTS air_quality_snapshots (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    location_key TEXT NOT NULL,
    pm10 REAL,
    pm2_5 REAL,
    us_aqi REAL,
    european_aqi REAL,
    ozone REAL,
    no2 REAL,
    so2 REAL,
    co REAL,
    payload_json TEXT NOT NULL,
    fetched_at TEXT NOT NULL
  );

  CREATE INDEX IF NOT EXISTS idx_aq_loc_fetched
    ON air_quality_snapshots (location_key, fetched_at DESC);

  CREATE TABLE IF NOT EXISTS earthquakes (
    usgs_id TEXT PRIMARY KEY,
    magnitude REAL NOT NULL,
    place TEXT NOT NULL,
    depth_km REAL,
    lat REAL NOT NULL,
    lon REAL NOT NULL,
    event_time TEXT NOT NULL,
    url TEXT,
    fetched_at TEXT NOT NULL
  );

  CREATE INDEX IF NOT EXISTS idx_eq_event_time
    ON earthquakes (event_time DESC);

  CREATE TABLE IF NOT EXISTS exchange_rates (
    base_currency TEXT NOT NULL,
    target_currency TEXT NOT NULL,
    rate REAL NOT NULL,
    rate_date TEXT NOT NULL,
    fetched_at TEXT NOT NULL,
    PRIMARY KEY (base_currency, target_currency, rate_date)
  );

  CREATE TABLE IF NOT EXISTS ingest_runs (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    job_type TEXT NOT NULL,
    status TEXT NOT NULL,
    records_written INTEGER NOT NULL DEFAULT 0,
    detail TEXT,
    started_at TEXT NOT NULL,
    finished_at TEXT NOT NULL
  );
`);

function makeLocationKey(lat, lon) {
  return `${Number(lat).toFixed(2)}:${Number(lon).toFixed(2)}`;
}

function nowIso() {
  return new Date().toISOString();
}

function upsertLocation({ name, lat, lon, source = "manual", isPreset = false }) {
  const key = makeLocationKey(lat, lon);
  const now = nowIso();
  const stmt = db.prepare(`
    INSERT INTO locations (location_key, name, lat, lon, source, is_preset, created_at, updated_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    ON CONFLICT(location_key) DO UPDATE SET
      name = excluded.name,
      lat = excluded.lat,
      lon = excluded.lon,
      source = CASE WHEN locations.is_preset = 1 THEN locations.source ELSE excluded.source END,
      is_preset = MAX(locations.is_preset, excluded.is_preset),
      updated_at = excluded.updated_at
  `);
  stmt.run(key, name, Number(lat), Number(lon), source, isPreset ? 1 : 0, now, now);
  return key;
}

function getLocationByKey(locationKey) {
  return db
    .prepare("SELECT * FROM locations WHERE location_key = ?")
    .get(locationKey);
}

function listPresetLocations() {
  return db
    .prepare(`
      SELECT l.location_key, l.name, l.lat, l.lon,
        (SELECT w.temperature_c FROM weather_snapshots w
         WHERE w.location_key = l.location_key
         ORDER BY w.fetched_at DESC LIMIT 1) AS temperature_c,
        (SELECT w.weather_code FROM weather_snapshots w
         WHERE w.location_key = l.location_key
         ORDER BY w.fetched_at DESC LIMIT 1) AS weather_code,
        (SELECT w.is_day FROM weather_snapshots w
         WHERE w.location_key = l.location_key
         ORDER BY w.fetched_at DESC LIMIT 1) AS is_day
      FROM locations l
      WHERE l.is_preset = 1
      ORDER BY l.created_at ASC
    `)
    .all();
}

function saveWeatherSnapshot(locationKey, locationName, lat, lon, payload) {
  const current = payload.current || {};
  const daily = payload.daily || {};
  const fetchedAt = nowIso();
  const stmt = db.prepare(`
    INSERT INTO weather_snapshots (
      location_key, location_name, lat, lon, observed_at,
      temperature_c, apparent_temp_c, humidity, wind_speed,
      precipitation, uv_index_max, pressure_hpa, weather_code,
      is_day, payload_json, fetched_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);
  stmt.run(
    locationKey,
    locationName,
    Number(lat),
    Number(lon),
    current.time || fetchedAt,
    current.temperature_c ?? current.temperature_2m ?? null,
    current.apparent_temperature ?? null,
    current.relative_humidity_2m ?? null,
    current.wind_speed_10m ?? null,
    current.precipitation ?? null,
    Array.isArray(daily.uv_index_max) ? daily.uv_index_max[0] : null,
    current.surface_pressure ?? null,
    current.weather_code ?? null,
    current.is_day ?? 1,
    JSON.stringify(payload),
    fetchedAt
  );
  return fetchedAt;
}

function getLatestWeatherSnapshot(locationKey, maxAgeMinutes = 15) {
  const row = db
    .prepare(`
      SELECT * FROM weather_snapshots
      WHERE location_key = ?
      ORDER BY fetched_at DESC
      LIMIT 1
    `)
    .get(locationKey);

  if (!row) return null;
  const ageMs = Date.now() - Date.parse(row.fetched_at);
  const isFresh = Number.isFinite(ageMs) && ageMs <= maxAgeMinutes * 60 * 1000;
  return {
    row,
    payload: JSON.parse(row.payload_json),
    fetchedAt: row.fetched_at,
    isFresh,
  };
}

function getWeatherHistory(locationKey, limit = 10) {
  return db
    .prepare(`
      SELECT id, location_name, observed_at, temperature_c, humidity, wind_speed, weather_code, fetched_at
      FROM weather_snapshots
      WHERE location_key = ?
      ORDER BY fetched_at DESC
      LIMIT ?
    `)
    .all(locationKey, limit);
}

function saveAirQualitySnapshot(locationKey, payload) {
  const current = payload.current || {};
  const fetchedAt = nowIso();
  const stmt = db.prepare(`
    INSERT INTO air_quality_snapshots (
      location_key, pm10, pm2_5, us_aqi, european_aqi,
      ozone, no2, so2, co, payload_json, fetched_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);
  stmt.run(
    locationKey,
    current.pm10 ?? null,
    current.pm2_5 ?? null,
    current.us_aqi ?? null,
    current.european_aqi ?? null,
    current.ozone ?? null,
    current.nitrogen_dioxide ?? null,
    current.sulphur_dioxide ?? null,
    current.carbon_monoxide ?? null,
    JSON.stringify(payload),
    fetchedAt
  );
  return fetchedAt;
}

function getLatestAirQualitySnapshot(locationKey, maxAgeMinutes = 15) {
  const row = db
    .prepare(`
      SELECT * FROM air_quality_snapshots
      WHERE location_key = ?
      ORDER BY fetched_at DESC
      LIMIT 1
    `)
    .get(locationKey);

  if (!row) return null;
  const ageMs = Date.now() - Date.parse(row.fetched_at);
  const isFresh = Number.isFinite(ageMs) && ageMs <= maxAgeMinutes * 60 * 1000;
  return {
    row,
    payload: JSON.parse(row.payload_json),
    fetchedAt: row.fetched_at,
    isFresh,
  };
}

function upsertEarthquakes(items) {
  const fetchedAt = nowIso();
  const stmt = db.prepare(`
    INSERT INTO earthquakes (
      usgs_id, magnitude, place, depth_km, lat, lon, event_time, url, fetched_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
    ON CONFLICT(usgs_id) DO UPDATE SET
      magnitude = excluded.magnitude,
      place = excluded.place,
      depth_km = excluded.depth_km,
      event_time = excluded.event_time,
      url = excluded.url,
      fetched_at = excluded.fetched_at
  `);

  db.exec("BEGIN");
  try {
    for (const eq of items) {
      stmt.run(
        eq.usgsId,
        eq.magnitude,
        eq.place,
        eq.depthKm,
        eq.lat,
        eq.lon,
        eq.eventTime,
        eq.url,
        fetchedAt
      );
    }
    db.exec("COMMIT");
  } catch (err) {
    db.exec("ROLLBACK");
    throw err;
  }
  return fetchedAt;
}

function getRecentEarthquakes(limit = 8) {
  return db
    .prepare(`
      SELECT usgs_id, magnitude, place, depth_km, lat, lon, event_time, url, fetched_at
      FROM earthquakes
      ORDER BY event_time DESC
      LIMIT ?
    `)
    .all(limit);
}

function upsertExchangeRates(baseCurrency, rateDate, rates) {
  const fetchedAt = nowIso();
  const stmt = db.prepare(`
    INSERT INTO exchange_rates (base_currency, target_currency, rate, rate_date, fetched_at)
    VALUES (?, ?, ?, ?, ?)
    ON CONFLICT(base_currency, target_currency, rate_date) DO UPDATE SET
      rate = excluded.rate,
      fetched_at = excluded.fetched_at
  `);

  db.exec("BEGIN");
  try {
    for (const [target, rate] of Object.entries(rates)) {
      stmt.run(baseCurrency, target, Number(rate), rateDate, fetchedAt);
    }
    db.exec("COMMIT");
  } catch (err) {
    db.exec("ROLLBACK");
    throw err;
  }
  return fetchedAt;
}

function getLatestExchangeRates() {
  const latestDateRow = db
    .prepare("SELECT rate_date, fetched_at FROM exchange_rates ORDER BY rate_date DESC, fetched_at DESC LIMIT 1")
    .get();
  if (!latestDateRow) return { rateDate: null, fetchedAt: null, rates: [] };

  const rows = db
    .prepare(`
      SELECT base_currency, target_currency, rate, rate_date, fetched_at
      FROM exchange_rates
      WHERE rate_date = ?
      ORDER BY target_currency ASC
    `)
    .all(latestDateRow.rate_date);

  return {
    rateDate: latestDateRow.rate_date,
    fetchedAt: latestDateRow.fetched_at,
    rates: rows,
  };
}

function recordIngestRun({ jobType, status, recordsWritten, detail, startedAt, finishedAt }) {
  db.prepare(`
    INSERT INTO ingest_runs (job_type, status, records_written, detail, started_at, finished_at)
    VALUES (?, ?, ?, ?, ?, ?)
  `).run(jobType, status, recordsWritten, detail || null, startedAt, finishedAt);
}

function getDbStats() {
  const counts = db
    .prepare(`
      SELECT
        (SELECT COUNT(*) FROM locations) AS locations_count,
        (SELECT COUNT(*) FROM weather_snapshots) AS weather_count,
        (SELECT COUNT(*) FROM air_quality_snapshots) AS air_quality_count,
        (SELECT COUNT(*) FROM earthquakes) AS earthquakes_count,
        (SELECT COUNT(*) FROM exchange_rates) AS exchange_rates_count
    `)
    .get();

  const recentRuns = db
    .prepare(`
      SELECT id, job_type, status, records_written, detail, started_at, finished_at
      FROM ingest_runs
      ORDER BY id DESC
      LIMIT 6
    `)
    .all();

  return {
    dbPath: DB_PATH,
    counts,
    recentRuns,
  };
}

module.exports = {
  DB_PATH,
  makeLocationKey,
  upsertLocation,
  getLocationByKey,
  listPresetLocations,
  saveWeatherSnapshot,
  getLatestWeatherSnapshot,
  getWeatherHistory,
  saveAirQualitySnapshot,
  getLatestAirQualitySnapshot,
  upsertEarthquakes,
  getRecentEarthquakes,
  upsertExchangeRates,
  getLatestExchangeRates,
  recordIngestRun,
  getDbStats,
};
