/* Simulated ESP32 / MQTT sensor feed */

function generateSensorReading() {
  const temp = (22 + Math.random() * 7).toFixed(1);
  const hum = Math.round(65 + Math.random() * 22);
  const soil = Math.round(42 + Math.random() * 30);
  const lat = (4.4700 + (Math.random() - 0.5) * 0.002).toFixed(5);
  const lng = (101.3800 + (Math.random() - 0.5) * 0.002).toFixed(5);

  return {
    temperature: temp,
    humidity: hum,
    soil,
    gps: `${lat}, ${lng}`,
    timestamp: new Date().toLocaleString()
  };
}

function refreshSensors() {
  const reading = generateSensorReading();

  const set = (id, value) => {
    const el = document.getElementById(id);
    if (el) el.textContent = value;
  };

  set("s-temp", reading.temperature);
  set("s-hum", reading.humidity);
  set("s-soil", reading.soil);
  set("s-gps", reading.gps);

  state.sensorHistory.push(reading);
  if (state.sensorHistory.length > 20) state.sensorHistory.shift();
  saveState();

  toast("ESP32 sensor feed refreshed");
  return reading;
}

function getSensorRecords(count = 5) {
  if (!state.sensorHistory.length) {
    for (let i = 0; i < count; i++) {
      state.sensorHistory.push(generateSensorReading());
    }
    saveState();
  }
  return state.sensorHistory.slice(-count).reverse();
}

function renderConsumerSensors() {
  const container = document.getElementById("v-sensors");
  if (!container) return;

  const records = getSensorRecords(4);

  container.innerHTML = records.map(r => `
    <div class="sensor-tile">
      <div class="val">${escapeHtml(r.temperature)}</div>
      <div class="unit">°C · ${escapeHtml(r.timestamp)}</div>
      <div class="label">Temperature</div>
    </div>
    <div class="sensor-tile">
      <div class="val">${escapeHtml(r.humidity)}</div>
      <div class="unit">%</div>
      <div class="label">Humidity</div>
    </div>
    <div class="sensor-tile">
      <div class="val">${escapeHtml(r.soil)}</div>
      <div class="unit">%</div>
      <div class="label">Soil Moisture</div>
    </div>
    <div class="sensor-tile">
      <div class="val">${escapeHtml(r.gps)}</div>
      <div class="unit">GPS</div>
      <div class="label">Location</div>
    </div>
  `).join("");
}
