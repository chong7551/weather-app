const db = require("./db");

const PRESET_CITIES = [
  { name: "서울특별시", lat: 37.5665, lon: 126.978 },
  { name: "부산광역시", lat: 35.1796, lon: 129.0756 },
  { name: "제주시", lat: 33.4996, lon: 126.5312 },
  { name: "인천광역시", lat: 37.4563, lon: 126.7052 },
  { name: "대구광역시", lat: 35.8714, lon: 128.6014 },
  { name: "도쿄", lat: 35.6762, lon: 139.6503 },
  { name: "뉴욕", lat: 40.7128, lon: -74.006 },
  { name: "런던", lat: 51.5072, lon: -0.1276 },
];

async function fetchJson(url, timeoutMs = 12000) {
  const res = await fetch(url, { signal: AbortSignal.timeout(timeoutMs) });
  if (!res.ok) {
    throw new Error(`HTTP ${res.status} from ${new URL(url).hostname}`);
  }
  return res.json();
}

async function fetchOpenMeteoWeather(lat, lon) {
  const params = new URLSearchParams({
    latitude: Number(lat).toFixed(4),
    longitude: Number(lon).toFixed(4),
    current: [
      "temperature_2m",
      "relative_humidity_2m",
      "apparent_temperature",
      "is_day",
      "precipitation",
      "weather_code",
      "wind_speed_10m",
      "surface_pressure",
    ].join(","),
    hourly: "temperature_2m,weather_code,precipitation_probability,is_day",
    daily: [
      "weather_code",
      "temperature_2m_max",
      "temperature_2m_min",
      "sunrise",
      "sunset",
      "precipitation_probability_max",
      "uv_index_max",
    ].join(","),
    wind_speed_unit: "ms",
    timezone: "auto",
    forecast_days: "7",
  });
  return fetchJson(`https://api.open-meteo.com/v1/forecast?${params.toString()}`);
}

async function fetchOpenMeteoAirQuality(lat, lon) {
  const params = new URLSearchParams({
    latitude: Number(lat).toFixed(4),
    longitude: Number(lon).toFixed(4),
    current: [
      "pm10",
      "pm2_5",
      "us_aqi",
      "european_aqi",
      "ozone",
      "nitrogen_dioxide",
      "sulphur_dioxide",
      "carbon_monoxide",
    ].join(","),
    timezone: "auto",
  });
  return fetchJson(`https://air-quality-api.open-meteo.com/v1/air-quality?${params.toString()}`);
}

async function reverseGeocodeBackend(lat, lon) {
  const url = `https://api.bigdatacloud.net/data/reverse-geocode-client?latitude=${lat}&longitude=${lon}&localityLanguage=ko`;
  try {
    const data = await fetchJson(url, 8000);
    const parts = [data.city || data.locality, data.principalSubdivision, data.countryName]
      .filter(Boolean)
      .filter((v, idx, arr) => arr.indexOf(v) === idx);
    if (parts.length > 0) {
      return parts.slice(0, 2).join(", ");
    }
  } catch (_) {
    // Fallback to coordinate label
  }
  return `위치 (${Number(lat).toFixed(2)}°, ${Number(lon).toFixed(2)}°)`;
}

async function searchCitiesBackend(query) {
  const url = `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(query)}&count=6&language=ko&format=json`;
  const data = await fetchJson(url, 8000);
  return data.results || [];
}

async function ensureLocationData({ name, lat, lon, source = "manual", isPreset = false, forceRefresh = false }) {
  const locationKey = db.upsertLocation({ name, lat, lon, source, isPreset });
  const cachedWeather = db.getLatestWeatherSnapshot(locationKey, 15);
  const cachedAq = db.getLatestAirQualitySnapshot(locationKey, 15);

  if (!forceRefresh && cachedWeather?.isFresh && cachedAq?.isFresh) {
    return {
      locationKey,
      weather: cachedWeather.payload,
      airQuality: cachedAq.payload,
      fetchedAt: cachedWeather.fetchedAt,
      fromCache: true,
    };
  }

  const startedAt = new Date().toISOString();
  try {
    const [weatherPayload, aqPayload] = await Promise.all([
      fetchOpenMeteoWeather(lat, lon),
      fetchOpenMeteoAirQuality(lat, lon),
    ]);

    const fetchedAt = db.saveWeatherSnapshot(locationKey, name, lat, lon, weatherPayload);
    db.saveAirQualitySnapshot(locationKey, aqPayload);

    db.recordIngestRun({
      jobType: "location_weather_aq",
      status: "success",
      recordsWritten: 2,
      detail: `${name} (${locationKey})`,
      startedAt,
      finishedAt: new Date().toISOString(),
    });

    return {
      locationKey,
      weather: weatherPayload,
      airQuality: aqPayload,
      fetchedAt,
      fromCache: false,
    };
  } catch (err) {
    db.recordIngestRun({
      jobType: "location_weather_aq",
      status: "error",
      recordsWritten: 0,
      detail: `${name}: ${err.message}`,
      startedAt,
      finishedAt: new Date().toISOString(),
    });

    if (cachedWeather && cachedAq) {
      return {
        locationKey,
        weather: cachedWeather.payload,
        airQuality: cachedAq.payload,
        fetchedAt: cachedWeather.fetchedAt,
        fromCache: true,
        staleFallback: true,
      };
    }
    throw err;
  }
}

async function ingestEarthquakes() {
  const startedAt = new Date().toISOString();
  try {
    const feed = await fetchJson("https://earthquake.usgs.gov/earthquakes/feed/v1.0/summary/2.5_day.geojson");
    const features = Array.isArray(feed.features) ? feed.features : [];
    const mapped = features
      .filter((f) => f && f.id && f.geometry && Array.isArray(f.geometry.coordinates))
      .map((f) => ({
        usgsId: String(f.id),
        magnitude: Number(f.properties?.mag ?? 0),
        place: String(f.properties?.place || "Unknown"),
        depthKm: Number(f.geometry.coordinates[2] ?? 0),
        lon: Number(f.geometry.coordinates[0]),
        lat: Number(f.geometry.coordinates[1]),
        eventTime: new Date(f.properties?.time || Date.now()).toISOString(),
        url: f.properties?.url || null,
      }));

    if (mapped.length > 0) {
      db.upsertEarthquakes(mapped);
    }

    db.recordIngestRun({
      jobType: "usgs_earthquakes",
      status: "success",
      recordsWritten: mapped.length,
      detail: `M2.5+ recent 24h (${mapped.length}건)`,
      startedAt,
      finishedAt: new Date().toISOString(),
    });
    return mapped.length;
  } catch (err) {
    db.recordIngestRun({
      jobType: "usgs_earthquakes",
      status: "error",
      recordsWritten: 0,
      detail: err.message,
      startedAt,
      finishedAt: new Date().toISOString(),
    });
    return 0;
  }
}

async function ingestExchangeRates() {
  const startedAt = new Date().toISOString();
  try {
    const data = await fetchJson("https://api.frankfurter.dev/v1/latest?base=USD&symbols=KRW,JPY,EUR,CNY,GBP");
    const r = data.rates || {};
    if (!r.KRW) {
      throw new Error("KRW rate missing");
    }

    const krwPer = {
      USD: Number(r.KRW.toFixed(2)),
      EUR: Number((r.KRW / r.EUR).toFixed(2)),
      "100JPY": Number(((r.KRW / r.JPY) * 100).toFixed(2)),
      CNY: Number((r.KRW / r.CNY).toFixed(2)),
      GBP: Number((r.KRW / r.GBP).toFixed(2)),
    };

    const rateDate = data.date || new Date().toISOString().slice(0, 10);
    for (const [baseCurrency, rateValue] of Object.entries(krwPer)) {
      db.upsertExchangeRates(baseCurrency, rateDate, { KRW: rateValue });
    }

    const count = Object.keys(krwPer).length;
    db.recordIngestRun({
      jobType: "ecb_exchange_rates",
      status: "success",
      recordsWritten: count,
      detail: `기준일 ${rateDate} (${count}통화)`,
      startedAt,
      finishedAt: new Date().toISOString(),
    });
    return count;
  } catch (err) {
    db.recordIngestRun({
      jobType: "ecb_exchange_rates",
      status: "error",
      recordsWritten: 0,
      detail: err.message,
      startedAt,
      finishedAt: new Date().toISOString(),
    });
    return 0;
  }
}

async function ingestPresetCities(forceRefresh = false) {
  let successCount = 0;
  for (const city of PRESET_CITIES) {
    try {
      await ensureLocationData({
        name: city.name,
        lat: city.lat,
        lon: city.lon,
        source: "preset",
        isPreset: true,
        forceRefresh,
      });
      successCount += 1;
    } catch (_) {
      // Keep continuing remaining preset cities
    }
  }
  return successCount;
}

async function runFullIngestion(forceRefresh = true) {
  const startedAt = new Date().toISOString();
  const [cities, eqCount, fxCount] = await Promise.all([
    ingestPresetCities(forceRefresh),
    ingestEarthquakes(),
    ingestExchangeRates(),
  ]);

  db.recordIngestRun({
    jobType: "full_pipeline",
    status: "success",
    recordsWritten: cities * 2 + eqCount + fxCount,
    detail: `도시 ${cities}곳, 지진 ${eqCount}건, 환율 ${fxCount}건`,
    startedAt,
    finishedAt: new Date().toISOString(),
  });

  return {
    citiesIngested: cities,
    earthquakesIngested: eqCount,
    exchangeRatesIngested: fxCount,
    stats: db.getDbStats(),
  };
}

if (require.main === module) {
  runFullIngestion(true)
    .then((summary) => {
      console.log(JSON.stringify(summary, null, 2));
    })
    .catch((err) => {
      console.error(err);
      process.exit(1);
    });
}

module.exports = {
  PRESET_CITIES,
  ensureLocationData,
  reverseGeocodeBackend,
  searchCitiesBackend,
  ingestEarthquakes,
  ingestExchangeRates,
  ingestPresetCities,
  runFullIngestion,
};
