(() => {
  const STORAGE_KEY = "location_weather_last_place_v2";

  const state = {
    unit: "C",
    dashboard: null,
    locationInfo: null,
    backendAvailable: true,
    kakaoReady: false,
    kakaoFailed: false,
    kakaoMap: null,
    kakaoMarker: null,
    kakaoOverlay: null,
    kakaoGeocoder: null,
  };

  const els = {
    body: document.body,
    statusBanner: document.getElementById("status-banner"),
    statusText: document.getElementById("status-text"),
    weatherContent: document.getElementById("weather-content"),
    searchForm: document.getElementById("search-form"),
    cityInput: document.getElementById("city-input"),
    searchResults: document.getElementById("search-results"),
    btnLocate: document.getElementById("btn-locate"),
    btnRefreshLocation: document.getElementById("btn-refresh-location"),
    btnRecenterMap: document.getElementById("btn-recenter-map"),
    btnIngestNow: document.getElementById("btn-ingest-now"),
    kakaoMapEl: document.getElementById("kakao-map"),
    mapFallback: document.getElementById("map-fallback"),
    mapFallbackText: document.getElementById("map-fallback-text"),
    unitButtons: document.querySelectorAll(".unit-btn"),
    quickChips: document.querySelectorAll(".chip"),
    locationBadge: document.getElementById("location-badge"),
    dataSourceBadge: document.getElementById("data-source-badge"),
    coordsText: document.getElementById("coords-text"),
    locationName: document.getElementById("location-name"),
    updatedTime: document.getElementById("updated-time"),
    currentTemp: document.getElementById("current-temp"),
    weatherDesc: document.getElementById("weather-desc"),
    tempRange: document.getElementById("temp-range"),
    heroIcon: document.getElementById("hero-icon"),
    sunriseTime: document.getElementById("sunrise-time"),
    sunsetTime: document.getElementById("sunset-time"),
    metricFeels: document.getElementById("metric-feels"),
    metricHumidity: document.getElementById("metric-humidity"),
    metricHumidityNote: document.getElementById("metric-humidity-note"),
    metricWind: document.getElementById("metric-wind"),
    metricWindNote: document.getElementById("metric-wind-note"),
    metricPrecip: document.getElementById("metric-precip"),
    metricPrecipNote: document.getElementById("metric-precip-note"),
    metricUv: document.getElementById("metric-uv"),
    metricUvNote: document.getElementById("metric-uv-note"),
    metricPressure: document.getElementById("metric-pressure"),
    hourlyList: document.getElementById("hourly-list"),
    dailyList: document.getElementById("daily-list"),
    aqAdvice: document.getElementById("aq-advice"),
    aqGradeBadge: document.getElementById("aq-grade-badge"),
    aqPm10: document.getElementById("aq-pm10"),
    aqPm25: document.getElementById("aq-pm25"),
    aqEaqi: document.getElementById("aq-eaqi"),
    aqOzone: document.getElementById("aq-ozone"),
    aqNo2: document.getElementById("aq-no2"),
    aqCo: document.getElementById("aq-co"),
    eqCountBadge: document.getElementById("eq-count-badge"),
    earthquakeList: document.getElementById("earthquake-list"),
    fxDateHint: document.getElementById("fx-date-hint"),
    exchangeList: document.getElementById("exchange-list"),
    dbMetaHint: document.getElementById("db-meta-hint"),
    dbStatsGrid: document.getElementById("db-stats-grid"),
    ingestLogList: document.getElementById("ingest-log-list"),
    accuracyNote: document.getElementById("accuracy-note"),
  };

  function setStatus(message, type = "info") {
    els.statusBanner.className = "status-banner";
    if (type === "loading") els.statusBanner.classList.add("loading");
    if (type === "error") els.statusBanner.classList.add("error");
    if (type === "success") els.statusBanner.classList.add("success");
    els.statusText.textContent = message;
  }

  function formatTemp(celsius, withUnit = true) {
    if (celsius === null || celsius === undefined || Number.isNaN(celsius)) {
      return "--";
    }
    const value = state.unit === "F" ? (celsius * 9) / 5 + 32 : celsius;
    const rounded = Math.round(value);
    return withUnit ? `${rounded}°${state.unit}` : `${rounded}°`;
  }

  function formatLocalTimestamp(isoStr) {
    if (!isoStr) return "-";
    const d = new Date(isoStr);
    if (Number.isNaN(d.getTime())) return isoStr;
    return d.toLocaleString("ko-KR", {
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
    });
  }

  function getWmoMeta(code, isDay = 1) {
    const day = Boolean(isDay);
    const map = {
      0: { label: "맑음", icon: day ? "sun" : "moon", theme: day ? "theme-clear-day" : "theme-clear-night" },
      1: { label: "대체로 맑음", icon: day ? "partly-sun" : "partly-moon", theme: day ? "theme-clear-day" : "theme-clear-night" },
      2: { label: "구름 조금", icon: day ? "partly-sun" : "partly-moon", theme: "theme-cloudy" },
      3: { label: "흐림", icon: "cloud", theme: "theme-cloudy" },
      45: { label: "안개", icon: "fog", theme: "theme-cloudy" },
      48: { label: "짙은 안개", icon: "fog", theme: "theme-cloudy" },
      51: { label: "약한 이슬비", icon: "rain", theme: "theme-rain" },
      53: { label: "이슬비", icon: "rain", theme: "theme-rain" },
      55: { label: "강한 이슬비", icon: "rain", theme: "theme-rain" },
      56: { label: "어는 이슬비", icon: "rain", theme: "theme-rain" },
      57: { label: "강한 어는 이슬비", icon: "rain", theme: "theme-rain" },
      61: { label: "약한 비", icon: "rain", theme: "theme-rain" },
      63: { label: "비", icon: "rain", theme: "theme-rain" },
      65: { label: "강한 비", icon: "rain", theme: "theme-rain" },
      66: { label: "어는 비", icon: "rain", theme: "theme-rain" },
      67: { label: "강한 어는 비", icon: "rain", theme: "theme-rain" },
      71: { label: "약한 눈", icon: "snow", theme: "theme-snow" },
      73: { label: "눈", icon: "snow", theme: "theme-snow" },
      75: { label: "많은 눈", icon: "snow", theme: "theme-snow" },
      77: { label: "싸락눈", icon: "snow", theme: "theme-snow" },
      80: { label: "약한 소나기", icon: "rain", theme: "theme-rain" },
      81: { label: "소나기", icon: "rain", theme: "theme-rain" },
      82: { label: "강한 소나기", icon: "rain", theme: "theme-rain" },
      85: { label: "약한 눈보라", icon: "snow", theme: "theme-snow" },
      86: { label: "강한 눈보라", icon: "snow", theme: "theme-snow" },
      95: { label: "뇌우", icon: "storm", theme: "theme-storm" },
      96: { label: "우박 동반 뇌우", icon: "storm", theme: "theme-storm" },
      99: { label: "강한 우박 뇌우", icon: "storm", theme: "theme-storm" },
    };
    return map[code] || { label: "흐림", icon: "cloud", theme: "theme-cloudy" };
  }

  function createWeatherSvg(iconType, size = 48) {
    const svgMap = {
      sun: `
        <svg viewBox="0 0 64 64" width="${size}" height="${size}" fill="none">
          <circle cx="32" cy="32" r="14" fill="#FDE047"/>
          <g stroke="#FDE047" stroke-width="3.5" stroke-linecap="round">
            <line x1="32" y1="6" x2="32" y2="12"/>
            <line x1="32" y1="52" x2="32" y2="58"/>
            <line x1="6" y1="32" x2="12" y2="32"/>
            <line x1="52" y1="32" x2="58" y2="32"/>
            <line x1="13.6" y1="13.6" x2="17.8" y2="17.8"/>
            <line x1="46.2" y1="46.2" x2="50.4" y2="50.4"/>
            <line x1="50.4" y1="13.6" x2="46.2" y2="17.8"/>
            <line x1="17.8" y1="46.2" x2="13.6" y2="50.4"/>
          </g>
        </svg>`,
      moon: `
        <svg viewBox="0 0 64 64" width="${size}" height="${size}" fill="none">
          <path d="M41 14a18 18 0 1 0 11 31A15 15 0 0 1 41 14Z" fill="#E0E7FF"/>
          <circle cx="48" cy="18" r="2.2" fill="#FDE047"/>
          <circle cx="52" cy="27" r="1.5" fill="#FDE047"/>
        </svg>`,
      "partly-sun": `
        <svg viewBox="0 0 64 64" width="${size}" height="${size}" fill="none">
          <circle cx="24" cy="24" r="10" fill="#FDE047"/>
          <g stroke="#FDE047" stroke-width="2.8" stroke-linecap="round">
            <line x1="24" y1="8" x2="24" y2="11"/>
            <line x1="8" y1="24" x2="11" y2="24"/>
            <line x1="12.5" y1="12.5" x2="14.8" y2="14.8"/>
            <line x1="35.5" y1="12.5" x2="33.2" y2="14.8"/>
          </g>
          <path d="M22 48h24a10 10 0 0 0 1.4-19.9A13 13 0 0 0 22.3 25a9.5 9.5 0 0 0-.3 19Z" fill="#F1F5F9"/>
        </svg>`,
      "partly-moon": `
        <svg viewBox="0 0 64 64" width="${size}" height="${size}" fill="none">
          <path d="M27 12a11 11 0 1 0 7 19 9.5 9.5 0 0 1-7-19Z" fill="#C7D2FE"/>
          <path d="M21 48h25a10 10 0 0 0 1.4-19.9A13 13 0 0 0 22.3 25a9.5 9.5 0 0 0-.3 19Z" fill="#E2E8F0"/>
        </svg>`,
      cloud: `
        <svg viewBox="0 0 64 64" width="${size}" height="${size}" fill="none">
          <path d="M18 47h29a10.5 10.5 0 0 0 1.5-20.9A14 14 0 0 0 21 22.5a10 10 0 0 0-3 24.5Z" fill="#E2E8F0"/>
        </svg>`,
      fog: `
        <svg viewBox="0 0 64 64" width="${size}" height="${size}" fill="none">
          <path d="M17 37h30a9 9 0 0 0 1.2-17.9A12 12 0 0 0 24.5 16a8.5 8.5 0 0 0-7.5 21Z" fill="#CBD5E1"/>
          <g stroke="#E2E8F0" stroke-width="3" stroke-linecap="round">
            <line x1="14" y1="44" x2="50" y2="44"/>
            <line x1="18" y1="51" x2="46" y2="51"/>
          </g>
        </svg>`,
      rain: `
        <svg viewBox="0 0 64 64" width="${size}" height="${size}" fill="none">
          <path d="M17 38h30a9.5 9.5 0 0 0 1.3-18.9A12.5 12.5 0 0 0 23.5 16a9 9 0 0 0-6.5 22Z" fill="#CBD5E1"/>
          <g stroke="#38BDF8" stroke-width="3.2" stroke-linecap="round">
            <line x1="22" y1="44" x2="19" y2="53"/>
            <line x1="33" y1="44" x2="30" y2="53"/>
            <line x1="44" y1="44" x2="41" y2="53"/>
          </g>
        </svg>`,
      snow: `
        <svg viewBox="0 0 64 64" width="${size}" height="${size}" fill="none">
          <path d="M17 37h30a9.5 9.5 0 0 0 1.3-18.9A12.5 12.5 0 0 0 23.5 15a9 9 0 0 0-6.5 22Z" fill="#E2E8F0"/>
          <g fill="#E0F2FE">
            <circle cx="21" cy="46" r="2.8"/>
            <circle cx="32" cy="49" r="2.8"/>
            <circle cx="43" cy="46" r="2.8"/>
            <circle cx="27" cy="55" r="2.2"/>
            <circle cx="38" cy="55" r="2.2"/>
          </g>
        </svg>`,
      storm: `
        <svg viewBox="0 0 64 64" width="${size}" height="${size}" fill="none">
          <path d="M17 37h30a9.5 9.5 0 0 0 1.3-18.9A12.5 12.5 0 0 0 23.5 15a9 9 0 0 0-6.5 22Z" fill="#94A3B8"/>
          <path d="M35 38l-8 12h7l-3 10 11-14h-7l4-8h-4Z" fill="#FACC15"/>
        </svg>`,
    };
    return svgMap[iconType] || svgMap.cloud;
  }

  function describeHumidity(h) {
    if (h < 35) return "건조한 편";
    if (h <= 65) return "쾌적한 습도";
    return "습한 편";
  }

  function describeWind(speed) {
    if (speed < 3.5) return "약한 바람";
    if (speed < 8) return "산들바람";
    if (speed < 14) return "강한 바람";
    return "매우 강한 바람";
  }

  function describeUv(uv) {
    if (uv < 3) return "낮음";
    if (uv < 6) return "보통";
    if (uv < 8) return "높음";
    if (uv < 11) return "매우 높음";
    return "위험";
  }

  function describeAirQuality(pm25, pm10) {
    if (pm25 <= 15 && pm10 <= 30) {
      return { label: "좋음", cls: "good", advice: "공기가 맑아 야외 활동과 환기에 좋습니다." };
    }
    if (pm25 <= 35 && pm10 <= 80) {
      return { label: "보통", cls: "moderate", advice: "무난한 대기 상태입니다. 민감군은 장시간 야외 활동을 주의하세요." };
    }
    return { label: "나쁨", cls: "bad", advice: "미세먼지 농도가 높습니다. 외출 시 마스크 착용을 권장합니다." };
  }

  function formatDayLabel(dateStr, idx) {
    if (idx === 0) return "오늘";
    if (idx === 1) return "내일";
    const [y, m, d] = dateStr.split("-").map(Number);
    const date = new Date(y, m - 1, d);
    const weekdays = ["일", "월", "화", "수", "목", "금", "토"];
    return `${m}/${d} (${weekdays[date.getDay()]})`;
  }

  function formatClock(isoTime) {
    if (!isoTime || !isoTime.includes("T")) return "--:--";
    return isoTime.split("T")[1].slice(0, 5);
  }

  function saveLastLocation(info) {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(info));
    } catch (_) {
      // Ignore storage errors
    }
  }

  function readLastLocation() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      return raw ? JSON.parse(raw) : null;
    } catch (_) {
      return null;
    }
  }

  async function fetchBackendDashboard(loc, forceRefresh = false) {
    const params = new URLSearchParams({
      lat: String(loc.lat),
      lon: String(loc.lon),
      source: loc.source || "manual",
      refresh: forceRefresh ? "1" : "0",
    });
    if (loc.name) {
      params.set("name", loc.name);
    }

    const res = await fetch(`/api/dashboard?${params.toString()}`);
    if (res.status === 404 || res.status === 405) {
      throw Object.assign(new Error("BACKEND_UNAVAILABLE"), { code: "BACKEND_UNAVAILABLE" });
    }
    if (!res.ok) {
      throw new Error(`백엔드 API 오류 (HTTP ${res.status})`);
    }
    return res.json();
  }

  // Fallback for static-only hosting (e.g. GitHub Pages without Node backend)
  async function fetchStaticFallbackDashboard(loc) {
    const wParams = new URLSearchParams({
      latitude: loc.lat.toFixed(4),
      longitude: loc.lon.toFixed(4),
      current: "temperature_2m,relative_humidity_2m,apparent_temperature,is_day,precipitation,weather_code,wind_speed_10m,surface_pressure",
      hourly: "temperature_2m,weather_code,precipitation_probability,is_day",
      daily: "weather_code,temperature_2m_max,temperature_2m_min,sunrise,sunset,precipitation_probability_max,uv_index_max",
      wind_speed_unit: "ms",
      timezone: "auto",
      forecast_days: "7",
    });
    const aqParams = new URLSearchParams({
      latitude: loc.lat.toFixed(4),
      longitude: loc.lon.toFixed(4),
      current: "pm10,pm2_5,us_aqi,european_aqi,ozone,nitrogen_dioxide,sulphur_dioxide,carbon_monoxide",
      timezone: "auto",
    });

    const [weather, airQuality, eqRes, fxRes] = await Promise.all([
      fetch(`https://api.open-meteo.com/v1/forecast?${wParams}`).then((r) => r.json()),
      fetch(`https://air-quality-api.open-meteo.com/v1/air-quality?${aqParams}`).then((r) => r.json()),
      fetch("https://earthquake.usgs.gov/earthquakes/feed/v1.0/summary/2.5_day.geojson").then((r) => r.json()).catch(() => ({ features: [] })),
      fetch("https://api.frankfurter.dev/v1/latest?base=USD&symbols=KRW,JPY,EUR,CNY,GBP").then((r) => r.json()).catch(() => null),
    ]);

    const earthquakes = (eqRes.features || []).slice(0, 8).map((f) => ({
      usgs_id: f.id,
      magnitude: f.properties?.mag ?? 0,
      place: f.properties?.place || "Unknown",
      depth_km: f.geometry?.coordinates?.[2] ?? 0,
      lon: f.geometry?.coordinates?.[0] ?? 0,
      lat: f.geometry?.coordinates?.[1] ?? 0,
      event_time: new Date(f.properties?.time || Date.now()).toISOString(),
      url: f.properties?.url || null,
    }));

    const rates = [];
    if (fxRes?.rates?.KRW) {
      const r = fxRes.rates;
      const pairs = {
        USD: r.KRW,
        EUR: r.KRW / r.EUR,
        "100JPY": (r.KRW / r.JPY) * 100,
        CNY: r.KRW / r.CNY,
        GBP: r.KRW / r.GBP,
      };
      for (const [base, val] of Object.entries(pairs)) {
        rates.push({ base_currency: base, target_currency: "KRW", rate: Number(val.toFixed(2)), rate_date: fxRes.date });
      }
    }

    return {
      location: loc,
      weather,
      airQuality,
      fetchedAt: new Date().toISOString(),
      fromCache: false,
      staticMode: true,
      earthquakes,
      exchangeRates: { rateDate: fxRes?.date || null, rates },
      dbStats: null,
    };
  }

  async function loadWeatherForLocation(locationInfo, statusMessage, forceRefresh = false) {
    setStatus(statusMessage || `${locationInfo.name || "선택한 위치"} 데이터를 백엔드에서 조회 중입니다...`, "loading");
    try {
      let dashboard;
      try {
        dashboard = await fetchBackendDashboard(locationInfo, forceRefresh);
        state.backendAvailable = true;
      } catch (err) {
        if (err.code === "BACKEND_UNAVAILABLE") {
          state.backendAvailable = false;
          dashboard = await fetchStaticFallbackDashboard(locationInfo);
        } else {
          throw err;
        }
      }

      state.dashboard = dashboard;
      state.locationInfo = {
        ...dashboard.location,
        accuracy: locationInfo.accuracy,
      };
      saveLastLocation(state.locationInfo);
      renderDashboard();

      if (dashboard.staticMode) {
        setStatus(`${state.locationInfo.name} 최신 정보를 표시 중입니다 (정적 호스팅 모드).`, "success");
      } else if (dashboard.fromCache) {
        setStatus(`${state.locationInfo.name} 데이터를 백엔드 SQLite 캐시에서 불러왔습니다.`, "success");
      } else {
        setStatus(`${state.locationInfo.name} 공식 API 데이터를 새로 수집해 SQLite에 적재했습니다.`, "success");
      }
    } catch (err) {
      setStatus(err.message || "데이터를 가져오는 중 오류가 발생했습니다.", "error");
    }
  }

  function renderDashboard() {
    const dash = state.dashboard;
    const loc = state.locationInfo;
    if (!dash || !loc || !dash.weather) return;

    const data = dash.weather;
    const current = data.current;
    const daily = data.daily;
    const hourly = data.hourly;
    const meta = getWmoMeta(current.weather_code, current.is_day);

    els.body.className = meta.theme;
    els.weatherContent.classList.remove("hidden");

    const sourceLabelMap = {
      gps: "브라우저 GPS 위치",
      map: "지도 선택 위치",
      eq: "지진 발생 위치",
    };
    els.locationBadge.textContent = sourceLabelMap[loc.source] || "선택된 위치";

    if (dash.staticMode) {
      els.dataSourceBadge.textContent = "정적 모드 (직접 호출)";
    } else if (dash.fromCache) {
      els.dataSourceBadge.textContent = "SQLite 적재 캐시";
    } else {
      els.dataSourceBadge.textContent = "신규 수집 · DB 적재";
    }

    els.coordsText.textContent = `위도 ${loc.lat.toFixed(4)}° · 경도 ${loc.lon.toFixed(4)}°`;
    els.locationName.textContent = loc.name;
    els.updatedTime.textContent = `관측: ${current.time.replace("T", " ")} · 적재: ${formatLocalTimestamp(dash.fetchedAt)}`;

    if (loc.accuracy) {
      els.accuracyNote.textContent = `브라우저 위치 정확도 약 ±${Math.round(loc.accuracy)}m`;
    } else {
      els.accuracyNote.textContent = "위치 권한을 허용하면 현재 위치의 날씨를 자동으로 불러옵니다.";
    }

    els.currentTemp.textContent = formatTemp(current.temperature_2m, false);
    els.weatherDesc.textContent = meta.label;
    els.tempRange.textContent = `최고 ${formatTemp(daily.temperature_2m_max[0], false)} · 최저 ${formatTemp(daily.temperature_2m_min[0], false)}`;
    els.heroIcon.innerHTML = createWeatherSvg(meta.icon, 108);

    els.sunriseTime.textContent = formatClock(daily.sunrise[0]);
    els.sunsetTime.textContent = formatClock(daily.sunset[0]);

    els.metricFeels.textContent = formatTemp(current.apparent_temperature);
    els.metricHumidity.textContent = `${Math.round(current.relative_humidity_2m)}%`;
    els.metricHumidityNote.textContent = describeHumidity(current.relative_humidity_2m);

    els.metricWind.textContent = `${current.wind_speed_10m.toFixed(1)} m/s`;
    els.metricWindNote.textContent = describeWind(current.wind_speed_10m);

    const todayPop = daily.precipitation_probability_max[0] ?? 0;
    els.metricPrecip.textContent = `${todayPop}%`;
    els.metricPrecipNote.textContent = `현재 강수 ${current.precipitation.toFixed(1)} mm`;

    const uvMax = daily.uv_index_max[0] ?? 0;
    els.metricUv.textContent = uvMax.toFixed(1);
    els.metricUvNote.textContent = `오늘 최대 (${describeUv(uvMax)})`;

    els.metricPressure.textContent = `${Math.round(current.surface_pressure)} hPa`;

    renderHourly(hourly, current.time);
    renderDaily(daily);
    renderAirQuality(dash.airQuality);
    renderEarthquakes(dash.earthquakes || []);
    renderExchangeRates(dash.exchangeRates || {});
    renderDbStats(dash.dbStats, dash.staticMode);
    updateKakaoMap();
  }

  function renderHourly(hourly, currentTime) {
    els.hourlyList.innerHTML = "";
    const currentHourPrefix = currentTime.slice(0, 13);
    let startIdx = hourly.time.findIndex((t) => t.slice(0, 13) >= currentHourPrefix);
    if (startIdx < 0) startIdx = 0;

    const sliceEnd = Math.min(startIdx + 24, hourly.time.length);
    for (let i = startIdx; i < sliceEnd; i += 1) {
      const card = document.createElement("div");
      card.className = `hourly-item${i === startIdx ? " now" : ""}`;

      const timeEl = document.createElement("span");
      timeEl.className = "hourly-time";
      timeEl.textContent = i === startIdx ? "지금" : `${hourly.time[i].slice(11, 13)}시`;

      const iconWrap = document.createElement("div");
      iconWrap.className = "hourly-icon";
      const hMeta = getWmoMeta(hourly.weather_code[i], hourly.is_day[i]);
      iconWrap.innerHTML = createWeatherSvg(hMeta.icon, 34);

      const tempEl = document.createElement("span");
      tempEl.className = "hourly-temp";
      tempEl.textContent = formatTemp(hourly.temperature_2m[i], false);

      const popEl = document.createElement("span");
      popEl.className = "hourly-pop";
      const pop = hourly.precipitation_probability[i] ?? 0;
      popEl.textContent = pop > 0 ? `💧${pop}%` : "";

      card.append(timeEl, iconWrap, tempEl, popEl);
      els.hourlyList.appendChild(card);
    }
  }

  function renderDaily(daily) {
    els.dailyList.innerHTML = "";
    const weekMin = Math.min(...daily.temperature_2m_min);
    const weekMax = Math.max(...daily.temperature_2m_max);
    const span = Math.max(weekMax - weekMin, 1);

    for (let i = 0; i < daily.time.length; i += 1) {
      const row = document.createElement("div");
      row.className = "daily-row";

      const dayEl = document.createElement("span");
      dayEl.className = "daily-day";
      dayEl.textContent = formatDayLabel(daily.time[i], i);

      const iconWrap = document.createElement("div");
      iconWrap.className = "daily-icon";
      const dMeta = getWmoMeta(daily.weather_code[i], 1);
      iconWrap.innerHTML = createWeatherSvg(dMeta.icon, 30);

      const popEl = document.createElement("span");
      popEl.className = "daily-pop";
      const pop = daily.precipitation_probability_max[i] ?? 0;
      popEl.textContent = pop > 0 ? `💧${pop}%` : "-";

      const minEl = document.createElement("span");
      minEl.className = "daily-min";
      minEl.textContent = formatTemp(daily.temperature_2m_min[i], false);

      const barTrack = document.createElement("div");
      barTrack.className = "temp-bar-track";
      const barFill = document.createElement("div");
      barFill.className = "temp-bar-fill";
      const leftPct = ((daily.temperature_2m_min[i] - weekMin) / span) * 100;
      const widthPct = Math.max(((daily.temperature_2m_max[i] - daily.temperature_2m_min[i]) / span) * 100, 8);
      barFill.style.left = `${leftPct.toFixed(1)}%`;
      barFill.style.width = `${Math.min(widthPct, 100 - leftPct).toFixed(1)}%`;
      barTrack.appendChild(barFill);

      const maxEl = document.createElement("span");
      maxEl.className = "daily-max";
      maxEl.textContent = formatTemp(daily.temperature_2m_max[i], false);

      row.append(dayEl, iconWrap, popEl, minEl, barTrack, maxEl);
      els.dailyList.appendChild(row);
    }
  }

  function renderAirQuality(aq) {
    const cur = aq?.current;
    if (!cur) return;
    const pm10 = cur.pm10 ?? 0;
    const pm25 = cur.pm2_5 ?? 0;
    const grade = describeAirQuality(pm25, pm10);

    els.aqGradeBadge.textContent = grade.label;
    els.aqGradeBadge.className = `badge aq-badge ${grade.cls}`;
    els.aqAdvice.textContent = grade.advice;

    els.aqPm10.textContent = `${pm10.toFixed(1)} µg/m³`;
    els.aqPm25.textContent = `${pm25.toFixed(1)} µg/m³`;
    els.aqEaqi.textContent = cur.european_aqi !== undefined ? `${Math.round(cur.european_aqi)} (US ${Math.round(cur.us_aqi ?? 0)})` : "--";
    els.aqOzone.textContent = cur.ozone !== undefined ? `${cur.ozone.toFixed(1)} µg/m³` : "--";
    els.aqNo2.textContent = cur.nitrogen_dioxide !== undefined ? `${cur.nitrogen_dioxide.toFixed(1)} µg/m³` : "--";
    els.aqCo.textContent = cur.carbon_monoxide !== undefined ? `${cur.carbon_monoxide.toFixed(0)} µg/m³` : "--";
  }

  function renderEarthquakes(earthquakes) {
    els.earthquakeList.innerHTML = "";
    els.eqCountBadge.textContent = `${earthquakes.length}건`;
    if (earthquakes.length === 0) {
      const empty = document.createElement("p");
      empty.className = "feed-sub";
      empty.textContent = "적재된 최근 지진 데이터가 없습니다.";
      els.earthquakeList.appendChild(empty);
      return;
    }

    earthquakes.slice(0, 6).forEach((eq) => {
      const item = document.createElement("div");
      item.className = "feed-item";
      item.title = "클릭하면 해당 지진 발생 좌표의 날씨 및 지도 위치를 확인합니다";

      const left = document.createElement("div");
      left.className = "feed-left";

      const mag = document.createElement("span");
      mag.className = `mag-pill${eq.magnitude >= 4.5 ? " high" : ""}`;
      mag.textContent = `M ${Number(eq.magnitude).toFixed(1)}`;

      const textBox = document.createElement("div");
      textBox.style.minWidth = "0";
      const title = document.createElement("div");
      title.className = "feed-title";
      title.textContent = eq.place;

      const sub = document.createElement("div");
      sub.className = "feed-sub";
      sub.textContent = `깊이 ${Number(eq.depth_km).toFixed(1)}km · ${formatLocalTimestamp(eq.event_time)}`;

      textBox.append(title, sub);
      left.append(mag, textBox);
      item.appendChild(left);

      item.addEventListener("click", () => {
        loadWeatherForLocation({
          name: `지진 진앙 (${eq.place})`,
          lat: Number(eq.lat),
          lon: Number(eq.lon),
          source: "eq",
        });
      });

      els.earthquakeList.appendChild(item);
    });
  }

  function renderExchangeRates(fx) {
    els.exchangeList.innerHTML = "";
    els.fxDateHint.textContent = fx.rateDate ? `기준일 ${fx.rateDate} · ECB 공식 고시` : "유럽중앙은행(Frankfurter) 기준";
    const rates = fx.rates || [];
    if (rates.length === 0) {
      const empty = document.createElement("p");
      empty.className = "feed-sub";
      empty.textContent = "적재된 환율 데이터가 없습니다.";
      els.exchangeList.appendChild(empty);
      return;
    }

    const labelMap = {
      USD: "미국 달러 (1 USD)",
      "100JPY": "일본 엔 (100 JPY)",
      EUR: "유럽 유로 (1 EUR)",
      CNY: "중국 위안 (1 CNY)",
      GBP: "영국 파운드 (1 GBP)",
    };

    rates.forEach((row) => {
      const item = document.createElement("div");
      item.className = "fx-item";

      const left = document.createElement("div");
      const code = document.createElement("span");
      code.className = "fx-code";
      code.textContent = row.base_currency;

      const name = document.createElement("span");
      name.className = "fx-name";
      name.textContent = labelMap[row.base_currency] || row.base_currency;
      left.append(code, name);

      const rate = document.createElement("strong");
      rate.className = "fx-rate";
      rate.textContent = `₩${Number(row.rate).toLocaleString("ko-KR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

      item.append(left, rate);
      els.exchangeList.appendChild(item);
    });
  }

  function renderDbStats(dbStats, staticMode) {
    els.dbStatsGrid.innerHTML = "";
    els.ingestLogList.innerHTML = "";

    if (staticMode || !dbStats) {
      els.dbMetaHint.textContent = "현재 정적 호스팅 모드입니다. Node.js 백엔드(npm start) 실행 시 SQLite DB 적재 현황이 표시됩니다.";
      els.btnIngestNow.classList.add("hidden");
      return;
    }

    els.btnIngestNow.classList.remove("hidden");
    els.dbMetaHint.textContent = "SQLite(data/weather.db) 실시간 적재 상태 · 15분 주기 자동 수집";

    const c = dbStats.counts || {};
    const cards = [
      { label: "저장 위치", value: `${c.locations_count ?? 0}곳` },
      { label: "기상 스냅샷", value: `${c.weather_count ?? 0}건` },
      { label: "대기질 스냅샷", value: `${c.air_quality_count ?? 0}건` },
      { label: "지진 피드", value: `${c.earthquakes_count ?? 0}건` },
      { label: "환율 레코드", value: `${c.exchange_rates_count ?? 0}건` },
    ];

    cards.forEach((item) => {
      const box = document.createElement("div");
      box.className = "db-stat-box";
      const lbl = document.createElement("span");
      lbl.textContent = item.label;
      const val = document.createElement("strong");
      val.textContent = item.value;
      box.append(lbl, val);
      els.dbStatsGrid.appendChild(box);
    });

    (dbStats.recentRuns || []).forEach((run) => {
      const li = document.createElement("li");
      const left = document.createElement("span");
      const jobStrong = document.createElement("strong");
      jobStrong.textContent = `[${run.job_type}] `;
      left.append(jobStrong, document.createTextNode(`${run.detail || run.status} (${run.records_written}건)`));

      const right = document.createElement("span");
      right.textContent = formatLocalTimestamp(run.finished_at);
      li.append(left, right);
      els.ingestLogList.appendChild(li);
    });
  }

  async function resolvePlaceName(lat, lon) {
    try {
      const res = await fetch(`/api/reverse-geocode?lat=${lat}&lon=${lon}`);
      if (res.ok) {
        const data = await res.json();
        if (data.name) return data.name;
      }
    } catch (_) {
      // Ignore and fall back
    }
    return `현재 위치 (${lat.toFixed(2)}°, ${lon.toFixed(2)}°)`;
  }

  function detectBrowserLocation() {
    if (!("geolocation" in navigator)) {
      handleLocationFallback("이 브라우저는 Geolocation API를 지원하지 않습니다. 기본 위치로 표시합니다.");
      return;
    }

    setStatus("브라우저에서 현재 위치 권한을 요청하고 있습니다...", "loading");

    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        const { latitude, longitude, accuracy } = pos.coords;
        setStatus("좌표를 확인했습니다. 백엔드에서 지역명과 적재 데이터를 조회 중...", "loading");
        const placeName = await resolvePlaceName(latitude, longitude);
        await loadWeatherForLocation({
          name: placeName,
          lat: latitude,
          lon: longitude,
          accuracy,
          source: "gps",
        });
      },
      (err) => {
        const reasonMap = {
          1: "위치 권한이 거부되었습니다. 브라우저 주소창 옆 권한 설정을 확인하거나 도시를 검색해 주세요.",
          2: "현재 위치 정보를 확인할 수 없습니다. 도시 검색을 이용해 주세요.",
          3: "위치 확인 시간이 초과되었습니다. 다시 시도하거나 도시를 검색해 주세요.",
        };
        const msg = reasonMap[err.code] || "위치 정보를 가져오지 못했습니다.";
        handleLocationFallback(msg);
      },
      {
        enableHighAccuracy: true,
        timeout: 10000,
        maximumAge: 300000,
      }
    );
  }

  async function handleLocationFallback(reasonMessage) {
    const saved = readLastLocation();
    const fallback = saved || {
      name: "서울특별시",
      lat: 37.5665,
      lon: 126.978,
      source: "manual",
    };

    await loadWeatherForLocation(fallback, `${reasonMessage} (${fallback.name} 데이터 조회 중...)`);
  }

  async function searchCities(query) {
    const trimmed = query.trim();
    if (!trimmed) {
      els.searchResults.classList.add("hidden");
      return [];
    }

    if (state.backendAvailable) {
      const res = await fetch(`/api/geocode?q=${encodeURIComponent(trimmed)}`);
      if (res.ok) {
        const data = await res.json();
        return data.results || [];
      }
    }

    const url = `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(trimmed)}&count=6&language=ko&format=json`;
    const res = await fetch(url);
    if (!res.ok) throw new Error("도시 검색 요청에 실패했습니다.");
    const data = await res.json();
    return data.results || [];
  }

  function renderSearchDropdown(results) {
    els.searchResults.innerHTML = "";
    if (!results || results.length === 0) {
      const li = document.createElement("li");
      const btn = document.createElement("button");
      btn.type = "button";
      btn.textContent = "검색 결과가 없습니다.";
      btn.disabled = true;
      li.appendChild(btn);
      els.searchResults.appendChild(li);
      els.searchResults.classList.remove("hidden");
      return;
    }

    results.forEach((item) => {
      const li = document.createElement("li");
      const btn = document.createElement("button");
      btn.type = "button";

      const title = document.createElement("span");
      title.textContent = item.name;

      const sub = document.createElement("span");
      sub.className = "search-sub";
      sub.textContent = [item.admin1, item.country].filter(Boolean).join(", ");

      btn.append(title, sub);
      btn.addEventListener("click", () => {
        els.searchResults.classList.add("hidden");
        els.cityInput.value = item.name;
        const fullName = [item.name, item.country].filter(Boolean).join(", ");
        loadWeatherForLocation({
          name: fullName,
          lat: item.latitude,
          lon: item.longitude,
          source: "manual",
        });
      });

      li.appendChild(btn);
      els.searchResults.appendChild(li);
    });

    els.searchResults.classList.remove("hidden");
  }

  // Kakao Maps Integration
  function showMapFallback(message) {
    els.mapFallbackText.textContent = message;
    els.mapFallback.classList.remove("hidden");
  }

  function hideMapFallback() {
    els.mapFallback.classList.add("hidden");
  }

  function buildOverlayElement(name, tempText, descText) {
    const box = document.createElement("div");
    box.className = "kakao-weather-overlay";

    const nameSpan = document.createElement("span");
    nameSpan.textContent = name;

    const tempSpan = document.createElement("span");
    tempSpan.className = "overlay-temp";
    tempSpan.textContent = `${tempText} ${descText}`;

    box.append(nameSpan, tempSpan);
    return box;
  }

  function kakaoReverseGeocode(lat, lon) {
    return new Promise((resolve) => {
      if (!state.kakaoGeocoder) {
        resolve(null);
        return;
      }
      state.kakaoGeocoder.coord2RegionCode(lon, lat, (result, status) => {
        if (status === window.kakao.maps.services.Status.OK && result && result.length > 0) {
          const region = result.find((r) => r.region_type === "H") || result[0];
          const parts = [region.region_1depth_name, region.region_2depth_name, region.region_3depth_name]
            .filter(Boolean);
          resolve(parts.join(" "));
          return;
        }
        resolve(null);
      });
    });
  }

  function createKakaoMapInstance() {
    if (!state.kakaoReady || state.kakaoMap || !state.locationInfo) return;

    const { lat, lon } = state.locationInfo;
    const center = new window.kakao.maps.LatLng(lat, lon);
    const map = new window.kakao.maps.Map(els.kakaoMapEl, {
      center,
      level: 5,
    });

    map.addControl(new window.kakao.maps.MapTypeControl(), window.kakao.maps.ControlPosition.TOPRIGHT);
    map.addControl(new window.kakao.maps.ZoomControl(), window.kakao.maps.ControlPosition.RIGHT);

    const marker = new window.kakao.maps.Marker({ position: center, map });
    const overlay = new window.kakao.maps.CustomOverlay({
      position: center,
      content: buildOverlayElement(state.locationInfo.name, "", ""),
      yAnchor: 1,
      map,
    });

    state.kakaoMap = map;
    state.kakaoMarker = marker;
    state.kakaoOverlay = overlay;
    state.kakaoGeocoder = new window.kakao.maps.services.Geocoder();

    window.kakao.maps.event.addListener(map, "click", async (mouseEvent) => {
      const clickedLat = mouseEvent.latLng.getLat();
      const clickedLon = mouseEvent.latLng.getLng();
      setStatus("지도에서 선택한 위치의 주소와 데이터를 조회 중...", "loading");
      let placeName = await kakaoReverseGeocode(clickedLat, clickedLon);
      if (!placeName) {
        placeName = await resolvePlaceName(clickedLat, clickedLon);
      }
      await loadWeatherForLocation({
        name: placeName,
        lat: clickedLat,
        lon: clickedLon,
        source: "map",
      });
    });

    hideMapFallback();
  }

  function updateKakaoMap() {
    if (state.kakaoFailed) {
      showMapFallback(
        "카카오 지도를 불러오지 못했습니다. 카카오 디벨로퍼스(플랫폼 > Web)에 현재 도메인(예: http://localhost:18765)이 등록되어 있는지 확인해 주세요."
      );
      return;
    }

    if (!state.kakaoReady) {
      showMapFallback("카카오 지도를 초기화하는 중입니다...");
      return;
    }

    if (!state.locationInfo || !state.dashboard?.weather) return;

    if (!state.kakaoMap) {
      createKakaoMapInstance();
    }
    if (!state.kakaoMap) return;

    const { lat, lon, name } = state.locationInfo;
    const pos = new window.kakao.maps.LatLng(lat, lon);
    const current = state.dashboard.weather.current;
    const meta = getWmoMeta(current.weather_code, current.is_day);

    state.kakaoMap.relayout();
    state.kakaoMap.setCenter(pos);
    state.kakaoMarker.setPosition(pos);
    state.kakaoOverlay.setPosition(pos);
    state.kakaoOverlay.setContent(
      buildOverlayElement(name, formatTemp(current.temperature_2m), meta.label)
    );
  }

  function initKakaoSdk() {
    let attempts = 0;
    const maxAttempts = 40;

    const check = () => {
      if (window.__kakaoSdkLoadFailed) {
        state.kakaoFailed = true;
        updateKakaoMap();
        return;
      }

      if (window.kakao && window.kakao.maps && typeof window.kakao.maps.load === "function") {
        window.kakao.maps.load(() => {
          state.kakaoReady = true;
          updateKakaoMap();
        });
        return;
      }

      attempts += 1;
      if (attempts >= maxAttempts) {
        state.kakaoFailed = true;
        updateKakaoMap();
        return;
      }
      setTimeout(check, 150);
    };

    check();
  }

  // Event Listeners
  els.btnLocate.addEventListener("click", () => {
    els.searchResults.classList.add("hidden");
    detectBrowserLocation();
  });

  els.btnRefreshLocation.addEventListener("click", () => {
    if (!state.locationInfo) return;
    loadWeatherForLocation(
      state.locationInfo,
      `${state.locationInfo.name} 데이터를 공식 API에서 새로 수집하여 SQLite에 적재 중...`,
      true
    );
  });

  els.btnIngestNow.addEventListener("click", async () => {
    els.btnIngestNow.disabled = true;
    setStatus("백엔드에서 전체 공공데이터(주요 도시 기상·대기질, USGS 지진, ECB 환율)를 수집·적재 중...", "loading");
    try {
      const res = await fetch("/api/ingest", { method: "POST" });
      if (!res.ok) throw new Error(`수집 요청 실패 (HTTP ${res.status})`);
      const summary = await res.json();
      if (state.locationInfo) {
        await loadWeatherForLocation(
          state.locationInfo,
          `수집 완료 (도시 ${summary.citiesIngested}곳, 지진 ${summary.earthquakesIngested}건, 환율 ${summary.exchangeRatesIngested}건). 화면을 갱신합니다...`
        );
      }
    } catch (err) {
      setStatus(err.message || "공공데이터 수집 중 오류가 발생했습니다.", "error");
    } finally {
      els.btnIngestNow.disabled = false;
    }
  });

  els.searchForm.addEventListener("submit", async (e) => {
    e.preventDefault();
    const q = els.cityInput.value.trim();
    if (!q) return;

    try {
      setStatus(`"${q}" 검색 중...`, "loading");
      const results = await searchCities(q);
      renderSearchDropdown(results);
      if (results.length > 0) {
        setStatus("검색 결과에서 도시를 선택하세요.", "info");
      } else {
        setStatus(`"${q}"에 해당하는 도시를 찾지 못했습니다.`, "error");
      }
    } catch (err) {
      setStatus(err.message || "도시 검색 중 오류가 발생했습니다.", "error");
    }
  });

  document.addEventListener("click", (e) => {
    if (!els.searchForm.contains(e.target)) {
      els.searchResults.classList.add("hidden");
    }
  });

  els.quickChips.forEach((chip) => {
    chip.addEventListener("click", () => {
      els.searchResults.classList.add("hidden");
      loadWeatherForLocation({
        name: chip.dataset.name,
        lat: Number(chip.dataset.lat),
        lon: Number(chip.dataset.lon),
        source: "manual",
      });
    });
  });

  els.unitButtons.forEach((btn) => {
    btn.addEventListener("click", () => {
      const nextUnit = btn.dataset.unit;
      if (nextUnit === state.unit) return;
      state.unit = nextUnit;
      els.unitButtons.forEach((b) => b.classList.toggle("active", b.dataset.unit === nextUnit));
      renderDashboard();
    });
  });

  els.btnRecenterMap.addEventListener("click", () => {
    if (!state.kakaoMap || !state.locationInfo) return;
    const center = new window.kakao.maps.LatLng(state.locationInfo.lat, state.locationInfo.lon);
    state.kakaoMap.relayout();
    state.kakaoMap.panTo(center);
  });

  initKakaoSdk();
  detectBrowserLocation();
})();
