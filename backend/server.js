const http = require("node:http");
const fs = require("node:fs");
const path = require("node:path");
const db = require("./db");
const ingest = require("./ingest");

const PORT = Number(process.env.PORT || 18765);
const PUBLIC_ROOT = path.resolve(__dirname, "..");

const MIME_TYPES = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "application/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".ico": "image/x-icon",
};

function sendJson(res, statusCode, data) {
  const body = JSON.stringify(data);
  res.writeHead(statusCode, {
    "Content-Type": "application/json; charset=utf-8",
    "Cache-Control": "no-store",
  });
  res.end(body);
}

function serveStaticFile(res, urlPath) {
  const cleanPath = urlPath === "/" ? "index.html" : urlPath.replace(/^\/+/, "");
  if (cleanPath.startsWith("backend/") || cleanPath.startsWith("data/")) {
    sendJson(res, 403, { error: "Forbidden" });
    return;
  }

  const resolved = path.resolve(PUBLIC_ROOT, cleanPath);
  if (!resolved.startsWith(PUBLIC_ROOT + path.sep) && resolved !== path.join(PUBLIC_ROOT, "index.html")) {
    sendJson(res, 403, { error: "Forbidden" });
    return;
  }

  fs.readFile(resolved, (err, content) => {
    if (err) {
      sendJson(res, 404, { error: "Not found" });
      return;
    }
    const ext = path.extname(resolved).toLowerCase();
    res.writeHead(200, {
      "Content-Type": MIME_TYPES[ext] || "application/octet-stream",
    });
    res.end(content);
  });
}

async function handleApi(req, res, url) {
  const pathname = url.pathname;

  if (pathname === "/api/health" && req.method === "GET") {
    sendJson(res, 200, {
      ok: true,
      service: "weather-app-backend",
      stats: db.getDbStats(),
    });
    return;
  }

  if (pathname === "/api/stats" && req.method === "GET") {
    sendJson(res, 200, db.getDbStats());
    return;
  }

  if (pathname === "/api/reverse-geocode" && req.method === "GET") {
    const lat = Number(url.searchParams.get("lat"));
    const lon = Number(url.searchParams.get("lon"));
    if (!Number.isFinite(lat) || !Number.isFinite(lon)) {
      sendJson(res, 400, { error: "Valid lat and lon are required" });
      return;
    }
    const name = await ingest.reverseGeocodeBackend(lat, lon);
    sendJson(res, 200, { name, lat, lon });
    return;
  }

  if (pathname === "/api/geocode" && req.method === "GET") {
    const query = (url.searchParams.get("q") || "").trim();
    if (!query) {
      sendJson(res, 200, { results: [] });
      return;
    }
    const results = await ingest.searchCitiesBackend(query);
    sendJson(res, 200, { results });
    return;
  }

  if (pathname === "/api/ingest" && req.method === "POST") {
    const summary = await ingest.runFullIngestion(true);
    sendJson(res, 200, { ok: true, ...summary });
    return;
  }

  if (pathname === "/api/dashboard" && req.method === "GET") {
    const latParam = url.searchParams.get("lat");
    const lonParam = url.searchParams.get("lon");
    const lat = latParam !== null ? Number(latParam) : 37.5665;
    const lon = lonParam !== null ? Number(lonParam) : 126.978;

    if (!Number.isFinite(lat) || !Number.isFinite(lon)) {
      sendJson(res, 400, { error: "Invalid coordinates" });
      return;
    }

    const source = url.searchParams.get("source") || "manual";
    const forceRefresh = url.searchParams.get("refresh") === "1";
    let name = (url.searchParams.get("name") || "").trim();
    if (!name) {
      name = await ingest.reverseGeocodeBackend(lat, lon);
    }

    const [locData, eqSeed, fxSeed] = await Promise.all([
      ingest.ensureLocationData({ name, lat, lon, source, forceRefresh }),
      db.getRecentEarthquakes(1).length === 0 ? ingest.ingestEarthquakes() : Promise.resolve(null),
      db.getLatestExchangeRates().rates.length === 0 ? ingest.ingestExchangeRates() : Promise.resolve(null),
    ]);
    void eqSeed;
    void fxSeed;

    sendJson(res, 200, {
      location: {
        locationKey: locData.locationKey,
        name,
        lat,
        lon,
        source,
      },
      weather: locData.weather,
      airQuality: locData.airQuality,
      fetchedAt: locData.fetchedAt,
      fromCache: locData.fromCache,
      staleFallback: Boolean(locData.staleFallback),
      history: db.getWeatherHistory(locData.locationKey, 8),
      presetCities: db.listPresetLocations(),
      earthquakes: db.getRecentEarthquakes(8),
      exchangeRates: db.getLatestExchangeRates(),
      dbStats: db.getDbStats(),
    });
    return;
  }

  sendJson(res, 404, { error: "API route not found" });
}

const server = http.createServer(async (req, res) => {
  try {
    const url = new URL(req.url || "/", `http://${req.headers.host || "localhost"}`);
    if (url.pathname.startsWith("/api/")) {
      await handleApi(req, res, url);
      return;
    }
    serveStaticFile(res, url.pathname);
  } catch (err) {
    console.error("Request error:", err);
    sendJson(res, 500, { error: err.message || "Internal server error" });
  }
});

server.listen(PORT, () => {
  console.log(`Weather backend & static server listening on http://localhost:${PORT}/`);
  console.log(`SQLite database: ${db.DB_PATH}`);

  // Initial ingestion of preset cities + USGS earthquakes + ECB exchange rates
  ingest
    .runFullIngestion(false)
    .then((summary) => {
      console.log(
        `Initial ingestion complete: cities=${summary.citiesIngested}, eq=${summary.earthquakesIngested}, fx=${summary.exchangeRatesIngested}`
      );
    })
    .catch((err) => console.error("Initial ingestion error:", err));

  // Periodic background refresh every 15 minutes
  const timer = setInterval(() => {
    ingest.runFullIngestion(true).catch((err) => console.error("Scheduled ingestion error:", err));
  }, 15 * 60 * 1000);
  timer.unref();
});
