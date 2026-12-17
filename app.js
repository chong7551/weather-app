(() => {
  const STORAGE_KEY = "location_weather_last_place_v1";

  const state = {
    unit: "C",
    weatherData: null,
    locationInfo: null,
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
    btnRecenterMap: document.getElementById("btn-recenter-map"),
    kakaoMapEl: document.getElementById("kakao-map"),
    mapFallback: document.getElementById("map-fallback"),
    mapFallbackText: document.getElementById("map-fallback-text"),
    unitButtons: document.querySelectorAll(".unit-btn"),
    quickChips: document.querySelectorAll(".chip"),
    locationBadge: document.getElementById("location-badge"),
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

  async function reverseGeocode(lat, lon) {
    const url = `https://api.bigdatacloud.net/data/reverse-geocode-client?latitude=${lat}&longitude=${lon}&localityLanguage=ko`;
    try {
      const res = await fetch(url);
      if (!res.ok) throw new Error("Reverse geocode failed");
      const data = await res.json();
      const parts = [data.city || data.locality, data.principalSubdivision, data.countryName]
        .filter(Boolean)
        .filter((v, i, arr) => arr.indexOf(v) === i);
      if (parts.length > 0) {
        return parts.slice(0, 2).join(", ");
      }
    } catch (_) {
      // Fallback to coordinates if reverse geocoding is unavailable
    }
    return `현재 위치 (${lat.toFixed(2)}°, ${lon.toFixed(2)}°)`;
  }

  async function fetchWeather(lat, lon) {
    const params = new URLSearchParams({
      latitude: lat.toFixed(4),
      longitude: lon.toFixed(4),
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

    const res = await fetch(`https://api.open-meteo.com/v1/forecast?${params.toString()}`);
    if (!res.ok) {
      throw new Error(`기상 데이터를 불러오지 못했습니다 (HTTP ${res.status})`);
    }
    return res.json();
  }

  function saveLastLocation(info) {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(info));
    } catch (_) {
      // Ignore storage quota / privacy mode errors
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

  async function loadWeatherForLocation(locationInfo, statusMessage) {
    setStatus(statusMessage || `${locationInfo.name}의 날씨를 불러오는 중입니다...`, "loading");
    try {
      const data = await fetchWeather(locationInfo.lat, locationInfo.lon);
      state.weatherData = data;
      state.locationInfo = locationInfo;
      saveLastLocation(locationInfo);
      renderWeather();
      setStatus(`${locationInfo.name} 기준 최신 기상 정보를 표시 중입니다.`, "success");
    } catch (err) {
      setStatus(err.message || "날씨 정보를 가져오는 중 오류가 발생했습니다.", "error");
    }
  }

  function renderWeather() {
    const data = state.weatherData;
    const loc = state.locationInfo;
    if (!data || !loc) return;

    const current = data.current;
    const daily = data.daily;
    const hourly = data.hourly;
    const meta = getWmoMeta(current.weather_code, current.is_day);

    els.body.className = meta.theme;
    els.weatherContent.classList.remove("hidden");

    const sourceLabelMap = {
      gps: "브라우저 GPS 위치",
      map: "지도 선택 위치",
    };
    els.locationBadge.textContent = sourceLabelMap[loc.source] || "선택된 위치";
    els.coordsText.textContent = `위도 ${loc.lat.toFixed(4)}° · 경도 ${loc.lon.toFixed(4)}°`;
    els.locationName.textContent = loc.name;
    els.updatedTime.textContent = `관측 시각: ${current.time.replace("T", " ")} (${data.timezone_abbreviation || "현지"})`;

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

  function detectBrowserLocation() {
    if (!("geolocation" in navigator)) {
      handleLocationFallback("이 브라우저는 Geolocation API를 지원하지 않습니다. 기본 위치로 표시합니다.");
      return;
    }

    setStatus("브라우저에서 현재 위치 권한을 요청하고 있습니다...", "loading");

    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        const { latitude, longitude, accuracy } = pos.coords;
        setStatus("좌표를 확인했습니다. 지역 이름과 날씨를 가져오는 중...", "loading");
        const placeName = await reverseGeocode(latitude, longitude);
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
      name: "서울특별시 (기본 위치)",
      lat: 37.5665,
      lon: 126.978,
      source: "manual",
    };

    try {
      const data = await fetchWeather(fallback.lat, fallback.lon);
      state.weatherData = data;
      state.locationInfo = fallback;
      renderWeather();
      setStatus(`${reasonMessage} (임시 표시: ${fallback.name})`, "error");
    } catch (_) {
      setStatus(reasonMessage, "error");
    }
  }

  async function searchCities(query) {
    const trimmed = query.trim();
    if (!trimmed) {
      els.searchResults.classList.add("hidden");
      return;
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

  // Event Listeners
  els.btnLocate.addEventListener("click", () => {
    els.searchResults.classList.add("hidden");
    detectBrowserLocation();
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
      renderWeather();
    });
  });

  els.btnRecenterMap.addEventListener("click", () => {
    if (!state.kakaoMap || !state.locationInfo) return;
    const center = new window.kakao.maps.LatLng(state.locationInfo.lat, state.locationInfo.lon);
    state.kakaoMap.relayout();
    state.kakaoMap.panTo(center);
  });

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

    const marker = new window.kakao.maps.Marker({
      position: center,
      map,
    });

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
      setStatus("지도에서 선택한 위치의 주소를 확인 중...", "loading");
      let placeName = await kakaoReverseGeocode(clickedLat, clickedLon);
      if (!placeName) {
        placeName = await reverseGeocode(clickedLat, clickedLon);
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

    if (!state.locationInfo || !state.weatherData) return;

    if (!state.kakaoMap) {
      createKakaoMapInstance();
    }

    if (!state.kakaoMap) return;

    const { lat, lon, name } = state.locationInfo;
    const pos = new window.kakao.maps.LatLng(lat, lon);
    const current = state.weatherData.current;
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

  // Start by initializing Kakao Maps SDK and requesting browser location
  initKakaoSdk();
  detectBrowserLocation();
})();
