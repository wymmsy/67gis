const FORECAST_URL = "https://api.open-meteo.com/v1/forecast";

async function request(url) {
  const response = await fetch(url);

  if (!response.ok) {
    throw new Error(`Ошибка запроса: ${response.status}`);
  }

  return response.json();
}

export function getForecast(latitude, longitude) {
  const params = new URLSearchParams({
    latitude,
    longitude,
    current: "temperature_2m,weather_code",
    daily: "weather_code,temperature_2m_max,temperature_2m_min",
    timezone: "auto",
    forecast_days: "3",
  });

  return request(`${FORECAST_URL}?${params}`);
}
