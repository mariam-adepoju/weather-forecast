//State Managements
const state = {
    currentCelsius: 0,
    isCelsius: true,
    forecastData: null
};
//DOM Elements
const elements = {
    form: document.getElementById("weatherForm"),
    cityInput: document.getElementById("cityInput"),
    unitToggle: document.getElementById("unitToggle"),
    error: document.getElementById("errorMsg"),
    weatherDisplay: document.getElementById("weatherDisplay"),

    cityName: document.getElementById("cityName"),
    tempDisplay: document.getElementById("tempDisplay"),
    description: document.getElementById("desc"),
    humidity: document.getElementById("humidity"),
    wind: document.getElementById("wind"),
    uv: document.getElementById("uv"),
    weatherIcon: document.getElementById("weatherIcon"),

    forecastGrid: document.getElementById("forecastGrid"),
    historyContainer: document.getElementById("historyContainer")
};
//Helper function to fetch data from APIs with error handling
async function fetchAPI(url) {
    const response = await fetch(url);
    if (!response.ok) throw new Error(`HTTP ${response.status}: ${response.statusText}`);
    return await response.json();
}
// handles search form submission, fetches geocoding data,updates city array
async function handleSearch(city) {
    if (!city.trim()) return;
    toggleLoading(true);
    try {
        const geo = await fetchAPI(`https://geocoding-api.open-meteo.com/v1/search?name=${(city)}&count=1&language=en&format=json`);
        if (!geo.results || geo.results.length === 0) throw new Error("City not found.");
        const { latitude, longitude, name, country } = geo.results[0];
        await updateWeatherEngine(latitude, longitude, name, country);
        updateHistory(name);
        elements.cityInput.value = "";
    } catch (e) {
        showError(e.message);
    }
}
// fetches weather data based on lat/lon and updates the UI accordingly
async function updateWeatherEngine(lat, lon, cityName, country) {
    try {
        const url = `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}&current=temperature_2m,relative_humidity_2m,wind_speed_10m,weather_code&daily=temperature_2m_max,temperature_2m_min,weather_code,uv_index_max&timezone=auto`;
        const weather = await fetchAPI(url);
        displayCurrentWeather(weather, cityName, country);
        displayForecast(weather.daily);
        elements.weatherDisplay.classList.remove('hidden');
        elements.error.innerText = "";
    } catch (err) {
        showError(err.message);
    }
}
//UI Rendering logic
function displayCurrentWeather(data, cityName, country) {
    state.currentCelsius = data.current.temperature_2m;
    const weather = getWeatherDescription(data.current.weather_code);
    elements.cityName.innerText = `${cityName}, ${country}`;
    elements.tempDisplay.innerText = `${state.currentCelsius}°C`;
    elements.description.innerText = weather.desc;
    elements.weatherIcon.innerText = weather.icon;
    elements.humidity.innerText = `${data.current.relative_humidity_2m}%`;
    elements.wind.innerText = `${data.current.wind_speed_10m} km/h`;
    elements.uv.innerText = data.daily.uv_index_max[0];
}
// stores forecast data in state and triggers forecast grid rendering
function displayForecast(daily) {
    state.forecastData = daily;
    renderForecastGrid();
}
// renders 5-day forecast grid based on stored forecast data and current unit preference
function renderForecastGrid() {
    const daily = state.forecastData;
    if (!daily) return;
    const unit = state.isCelsius ? "°C" : "°F";
    const forecastCards = [];
    for (let i = 0; i < 5; i++) {
        const date = new Date(daily.time[i]);
        const dayName = i === 0 ? "Today" : date.toLocaleDateString("en-US", { weekday: "long" });
        const weather = getWeatherDescription(daily.weather_code[i]);
        // Calculate units
        const max = state.isCelsius ? daily.temperature_2m_max[i] : (daily.temperature_2m_max[i] * 9 / 5 + 32);
        const min = state.isCelsius ? daily.temperature_2m_min[i] : (daily.temperature_2m_min[i] * 9 / 5 + 32);
        forecastCards.push(`
            <div class="forecast-item">
                <span class="forecast-day">${dayName}</span>
                <span class="forecast-icon">${weather.icon}</span>
                <div class="forecast-temp">
                    <strong>${Math.round(max)}${unit}</strong>
                    <span>${Math.round(min)}${unit}</span>
                </div>
            </div>
        `);
    }
    elements.forecastGrid.innerHTML = forecastCards.join("");
}
// shows loading state and hides weather display when loading
function toggleLoading(isLoading) {
    elements.error.innerText = isLoading ? "Loading..." : "";
    if (isLoading) elements.weatherDisplay.classList.add('hidden');
}

// updates search history in localStorage and re-renders history buttons
function updateHistory(city) {
    let history = JSON.parse(localStorage.getItem('weatherHist') || '[]');
    history = [city, ...history.filter(item => item !== city)].slice(0, 5);
    localStorage.setItem('weatherHist', JSON.stringify(history));
    renderHistory();
}
// renders search history buttons and attaches click handlers to trigger searches for those cities
function renderHistory() {
    const container = elements.historyContainer;
    container.innerHTML = '';
    JSON.parse(localStorage.getItem('weatherHist') || '[]').forEach(city => {
        const btn = document.createElement('button');
        btn.innerText = city;
        btn.addEventListener('click', () => handleSearch(city));
        container.appendChild(btn);
    });
}
// maps weather codes to descriptions and icons
function getWeatherDescription(code) {
    const weatherCodes = {
        0: ["Clear sky", "☀"],
        1: ["Partly cloudy", "⛅"],
        2: ["Partly cloudy", "⛅"],
        3: ["Partly cloudy", "⛅"],
        45: ["Foggy", "🌫"],
        48: ["Foggy", "🌫"],
        51: ["Drizzle", "🌦"],
        53: ["Drizzle", "🌦"],
        55: ["Drizzle", "🌦"],
        61: ["Rain", "🌧"],
        63: ["Rain", "🌧"],
        65: ["Rain", "🌧"],
        71: ["Snow", "❄"],
        73: ["Snow", "❄"],
        75: ["Snow", "❄"],
        80: ["Rain showers", "🌦"],
        81: ["Rain showers", "🌦"],
        82: ["Rain showers", "🌦"],
        95: ["Thunderstorm", "⛈"]
    };
    return {
        desc: weatherCodes[code]?.[0] || "Unknown",
        icon: weatherCodes[code]?.[1] || "❓"
    };
}
// displays error message and hides weather display if there's an error
function showError(msg) {
    toggleLoading(false);
    elements.weatherDisplay.classList.add('hidden');
    elements.error.innerText = msg;
}
//Event Listeners
// handles form submission to trigger weather search based on user input
elements.form.addEventListener("submit", (e) => {
    e.preventDefault();
    handleSearch(elements.cityInput.value);
});
// toggles between Celsius and Fahrenheit, updates current temperature display and re-renders forecast grid with new units
elements.unitToggle.addEventListener("click", () => {
    state.isCelsius = !state.isCelsius;
    const currentTemp = state.isCelsius ? state.currentCelsius : (state.currentCelsius * 9 / 5 + 32);
    elements.tempDisplay.innerText = `${currentTemp.toFixed(1)}°${state.isCelsius ? 'C' : 'F'}`;
    elements.unitToggle.innerText = state.isCelsius ? 'Switch to °F' : 'Switch to °C';
    renderForecastGrid();
});
// on page load, render search history and attempt to get user's location to show local weather
document.addEventListener("DOMContentLoaded", () => {
    renderHistory();
    if (!navigator.onLine) {
        showError("No internet connection.");
        return;
    }
    if (navigator.geolocation) {
        toggleLoading(true);
        navigator.geolocation.getCurrentPosition(
            pos => updateWeatherEngine(pos.coords.latitude, pos.coords.longitude, "Your Location", ""),
            () => {
                toggleLoading(false);
                showError("Location access denied");
            }, { timeout: 10000 }
        );
    }
});