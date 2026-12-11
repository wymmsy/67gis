const citiesMenu = document.getElementById("cities-menu");
const citiesMenuButton = document.getElementById("cities-menu-button");
const cityInput = document.getElementById("city-input");

let currentCoords = null;

function openCitiesMenu() {
  citiesMenu.hidden = false;
  citiesMenuButton.setAttribute("aria-expanded", "true");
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
  try {
    currentCoords = await requestGeolocation();
  } catch (error) {
    openCitiesMenu();
    cityInput.focus();
  }
}

init();
