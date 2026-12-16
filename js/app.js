import { getForecast, searchCities } from "./api.js";

const app = document.querySelector(".app");
const citiesMenu = document.getElementById("cities-menu");
const citiesMenuButton = document.getElementById("cities-menu-button");
const citiesList = document.getElementById("cities-list");
const addCityForm = document.getElementById("add-city-form");
const cityInput = document.getElementById("city-input");
const citySuggestions = document.getElementById("city-suggestions");
const cityError = document.getElementById("city-error");
const locationName = document.getElementById("location-name");
const citiesRow = document.getElementById("cities-row");
const refreshButton = document.getElementById("refresh-button");

const MAX_VISIBLE_CITIES = 3;
const STORAGE_KEY = "weather-app:cities";

let cities = [];
let activeCityIndex = 0;
let activeLoaders = [];

function saveCities() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify({ cities, activeCityIndex }));
}

function loadSavedCities() {
  const raw = localStorage.getItem(STORAGE_KEY);
  if (!raw) return null;

  try {
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed.cities) || parsed.cities.length === 0) return null;
    return parsed;
  } catch (error) {
    return null;
  }
}

const CONDITION_LABELS = {
  sun: "Ясно, солнечно",
  rain: "Дождь",
  snow: "Снег",
  storm: "Гроза",
  fog: "Туман",
};

const CONDITION_ICONS = {
  sun: '<circle cx="50" cy="50" r="28" fill="currentColor"/>',
  rain: '<path d="M50,23 C63,43 73,53 73,63 a22,22 0 1 1 -45,0 c0,-10 10,-20 22,-40 z" fill="currentColor"/>',
  snow:
    '<circle cx="35" cy="37.5" r="7.5" fill="currentColor"/>' +
    '<circle cx="65" cy="37.5" r="7.5" fill="currentColor"/>' +
    '<circle cx="50" cy="55" r="7.5" fill="currentColor"/>' +
    '<circle cx="35" cy="72.5" r="7.5" fill="currentColor"/>' +
    '<circle cx="65" cy="72.5" r="7.5" fill="currentColor"/>',
  storm:
    '<circle cx="50" cy="45" r="24" fill="currentColor"/>' +
    '<circle cx="28" cy="58" r="18" fill="currentColor"/>' +
    '<circle cx="72" cy="58" r="18" fill="currentColor"/>' +
    '<circle cx="40" cy="68" r="16" fill="currentColor"/>' +
    '<circle cx="60" cy="68" r="16" fill="currentColor"/>' +
    '<circle cx="50" cy="60" r="20" fill="currentColor"/>',
  fog:
    '<rect x="25" y="30" width="50" height="14" rx="7" fill="currentColor"/>' +
    '<rect x="15" y="50" width="70" height="14" rx="7" fill="currentColor"/>' +
    '<rect x="30" y="70" width="40" height="14" rx="7" fill="currentColor"/>',
};

function textColorFor(condition) {
  return condition === "sun" ? "#ffffff" : `var(--color-${condition}-accent)`;
}

function iconColorFor(condition) {
  if (condition === "rain" || condition === "fog" || condition === "snow" || condition === "wind") {
    return `var(--color-${condition}-icon)`;
  }
  return `var(--color-${condition}-accent)`;
}

function codeToCondition(code) {
  if (code === 0 || code === 1) return "sun";
  if (code === 2 || code === 3 || code === 45 || code === 48) return "fog";
  if ((code >= 51 && code <= 67) || (code >= 80 && code <= 82)) return "rain";
  if ((code >= 71 && code <= 77) || code === 85 || code === 86) return "snow";
  if (code >= 95) return "storm";
  return "sun";
}

function buildForecastList(list, data) {
  const days = ["Сегодня", "Завтра", "Послезавтра"];

  list.innerHTML = "";

  data.daily.time.slice(0, 3).forEach((date, index) => {
    const condition = codeToCondition(data.daily.weather_code[index]);
    const max = Math.round(data.daily.temperature_2m_max[index]);

    const card = document.createElement("li");
    card.className = "forecast-card";
    card.style.setProperty("--card-bg", `var(--color-${condition}-bg)`);
    card.style.setProperty("--card-color", textColorFor(condition));
    card.style.setProperty("--card-icon-color", iconColorFor(condition));
    card.innerHTML = `
      <p class="forecast-card__day">${days[index]}</p>
      <span class="forecast-card__icon"><svg viewBox="0 0 100 100" aria-hidden="true">${CONDITION_ICONS[condition]}</svg></span>
      <p class="forecast-card__temp">${max}°C</p>
    `;
    list.appendChild(card);
  });
}

function createCityCard(city, isActive) {
  const card = document.createElement("div");
  card.className = "city-card";
  card.innerHTML = `
    <div class="city-card__hero">
      <p class="city-card__name">${city.name}</p>
      <div class="city-card__loading">
        <span class="spinner" aria-hidden="true"></span>
        <p>Загрузка погоды…</p>
      </div>
      <div class="current-weather__content" hidden>
        <div class="current-weather__temp-row">
          <div class="current-weather__temp-group">
            <p class="current-weather__temp"></p>
            <span class="current-weather__icon"></span>
          </div>
          <div class="current-weather__minmax">
            <p class="current-weather__max"></p>
            <p class="current-weather__min"></p>
          </div>
        </div>
        <p class="current-weather__condition"></p>
      </div>
      <div class="city-card__error" hidden>
        <p>Не удалось загрузить погоду. Попробуйте обновить.</p>
      </div>
    </div>
    <ul class="forecast__list"></ul>
  `;

  const loadingEl = card.querySelector(".city-card__loading");
  const contentEl = card.querySelector(".current-weather__content");
  const errorEl = card.querySelector(".city-card__error");
  const forecastListEl = card.querySelector(".forecast__list");

  async function load() {
    loadingEl.hidden = false;
    contentEl.hidden = true;
    errorEl.hidden = true;
    forecastListEl.innerHTML = "";

    try {
      const data = await getForecast(city.latitude, city.longitude);
      const condition = codeToCondition(data.current.weather_code);

      const temp = Math.round(data.current.temperature_2m);
      const max = Math.round(data.daily.temperature_2m_max[0]);
      const min = Math.round(data.daily.temperature_2m_min[0]);

      card.querySelector(".current-weather__temp").innerHTML = `${temp}<span class="current-weather__unit">°C</span>`;
      card.querySelector(".current-weather__icon").innerHTML = `<svg viewBox="0 0 100 100" aria-hidden="true">${CONDITION_ICONS[condition]}</svg>`;
      card.querySelector(".current-weather__max").textContent = `↑ ${max}°C`;
      card.querySelector(".current-weather__min").textContent = `↓ ${min}°C`;
      card.querySelector(".current-weather__condition").textContent = CONDITION_LABELS[condition];

      card.style.setProperty("--current-condition-bg", `var(--color-${condition}-bg)`);
      card.style.setProperty("--current-condition-color", textColorFor(condition));
      card.style.setProperty("--current-condition-icon-color", iconColorFor(condition));

      if (isActive) {
        app.style.setProperty("--current-condition-bg", `var(--color-${condition}-bg)`);
        app.style.setProperty("--current-condition-color", textColorFor(condition));
        app.style.setProperty("--current-condition-icon-color", iconColorFor(condition));
      }

      buildForecastList(forecastListEl, data);
      contentEl.hidden = false;
    } catch (error) {
      errorEl.hidden = false;
    } finally {
      loadingEl.hidden = true;
    }
  }

  return { element: card, load };
}

function renderCitiesRow() {
  citiesRow.innerHTML = "";
  activeLoaders = [];

  if (cities.length === 0) return;

  const active = cities[activeCityIndex];
  const others = cities.filter((_, index) => index !== activeCityIndex);
  const [left, right] = others;
  const order = [left, active, right].filter(Boolean).slice(0, MAX_VISIBLE_CITIES);

  order.forEach((city) => {
    const { element, load } = createCityCard(city, city === active);
    citiesRow.appendChild(element);
    activeLoaders.push(load);
    load();
  });
}

function refreshWeather() {
  activeLoaders.forEach((load) => load());
}

function openCitiesMenu() {
  citiesMenu.hidden = false;
  citiesMenuButton.setAttribute("aria-expanded", "true");
}

function closeCitiesMenu() {
  citiesMenu.hidden = true;
  citiesMenuButton.setAttribute("aria-expanded", "false");
}

function toggleCitiesMenu() {
  if (citiesMenu.hidden) {
    openCitiesMenu();
    cityInput.focus();
  } else {
    closeCitiesMenu();
  }
}

function renderCitiesList() {
  citiesList.innerHTML = "";

  cities.forEach((city, index) => {
    const item = document.createElement("li");
    item.className = "city-tab" + (index === activeCityIndex ? " city-tab--active" : "");

    const nameButton = document.createElement("button");
    nameButton.type = "button";
    nameButton.className = "city-tab__name";
    nameButton.textContent = city.name;
    nameButton.addEventListener("click", () => selectCity(index));

    const removeButton = document.createElement("button");
    removeButton.type = "button";
    removeButton.className = "city-tab__remove";
    removeButton.setAttribute("aria-label", `Удалить ${city.name}`);
    removeButton.textContent = "×";
    removeButton.addEventListener("click", (event) => {
      event.stopPropagation();
      removeCity(index);
    });

    item.appendChild(nameButton);
    item.appendChild(removeButton);
    citiesList.appendChild(item);
  });
}

function selectCity(index) {
  activeCityIndex = index;
  locationName.textContent = cities[index].name;
  renderCitiesList();
  renderCitiesRow();
  closeCitiesMenu();
  saveCities();
}

function removeCity(index) {
  cities.splice(index, 1);

  if (cities.length === 0) {
    activeCityIndex = 0;
    locationName.textContent = "Текущее местоположение";
    renderCitiesList();
    renderCitiesRow();
    saveCities();
    openCitiesMenu();
    cityInput.focus();
    return;
  }

  if (activeCityIndex >= cities.length) {
    activeCityIndex = cities.length - 1;
  } else if (index < activeCityIndex) {
    activeCityIndex -= 1;
  }

  locationName.textContent = cities[activeCityIndex].name;
  renderCitiesList();
  renderCitiesRow();
  saveCities();
}

function requestGeolocation() {
  return new Promise((resolve, reject) => {
    if (!("geolocation" in navigator)) {
      reject(new Error("Геолокация не поддерживается браузером"));
      return;
    }

    navigator.geolocation.getCurrentPosition(
      (position) => {
        resolve({
          latitude: position.coords.latitude,
          longitude: position.coords.longitude,
        });
      },
      () => {
        reject(new Error("Доступ к геолокации отклонён"));
      }
    );
  });
}

async function init() {
  const saved = loadSavedCities();

  if (saved) {
    cities = saved.cities;
    activeCityIndex = Math.min(saved.activeCityIndex || 0, cities.length - 1);
    locationName.textContent = cities[activeCityIndex].name;
    renderCitiesList();
    renderCitiesRow();
    return;
  }

  let coords;

  try {
    coords = await requestGeolocation();
  } catch (error) {
    openCitiesMenu();
    cityInput.focus();
    return;
  }

  cities = [{ name: "Текущее местоположение", latitude: coords.latitude, longitude: coords.longitude }];
  activeCityIndex = 0;
  locationName.textContent = cities[0].name;
  renderCitiesList();
  renderCitiesRow();
  saveCities();
}

function hideSuggestions() {
  citySuggestions.hidden = true;
  citySuggestions.innerHTML = "";
}

function renderSuggestions(results) {
  citySuggestions.innerHTML = "";

  if (results.length === 0) {
    hideSuggestions();
    return;
  }

  results.forEach((city) => {
    const parts = [city.name];
    if (city.admin1 && city.admin1 !== city.name) parts.push(city.admin1);
    if (city.country) parts.push(city.country);

    const item = document.createElement("li");
    item.textContent = parts.join(", ");
    item.addEventListener("click", () => applyCity(city));
    citySuggestions.appendChild(item);
  });

  citySuggestions.hidden = false;
}

function showCityError(message) {
  cityError.textContent = message;
  cityError.hidden = false;
}

function hideCityError() {
  cityError.hidden = true;
}

function applyCity(city) {
  cityInput.value = "";
  hideSuggestions();
  hideCityError();

  const existingIndex = cities.findIndex(
    (item) => item.latitude === city.latitude && item.longitude === city.longitude
  );

  if (existingIndex !== -1) {
    selectCity(existingIndex);
    return;
  }

  cities.push({ name: city.name, latitude: city.latitude, longitude: city.longitude });
  activeCityIndex = cities.length - 1;

  locationName.textContent = city.name;
  renderCitiesList();
  renderCitiesRow();
  closeCitiesMenu();
  saveCities();
}

citiesMenuButton.addEventListener("click", toggleCitiesMenu);
refreshButton.addEventListener("click", refreshWeather);

let suggestTimeout = null;

cityInput.addEventListener("input", () => {
  const query = cityInput.value.trim();

  hideCityError();
  clearTimeout(suggestTimeout);

  if (query.length < 2) {
    hideSuggestions();
    return;
  }

  suggestTimeout = setTimeout(async () => {
    const results = await searchCities(query);
    renderSuggestions(results);
  }, 300);
});

addCityForm.addEventListener("submit", async (event) => {
  event.preventDefault();

  const query = cityInput.value.trim();
  if (!query) return;

  const [city] = await searchCities(query, 1);

  if (!city) {
    showCityError("Город не найден. Проверьте название.");
    return;
  }

  applyCity(city);
});

init();
