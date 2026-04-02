#!/usr/bin/env python3
"""
PralayShield — Raspberry Pi Sensor Server
==========================================
Reads real sensors and serves JSON on http://0.0.0.0:5000/sensors

Sensors supported (adapt to your wiring):
  • DHT22  — temperature + humidity   (GPIO 4)
  • MQ-2   — smoke / gas PPM          (SPI via MCP3008, CH0 = smoke, CH1 = gas)
  • HC-SR501 — PIR motion detection   (GPIO 17)
  • HC-SR04 — ultrasonic flood level  (Trigger GPIO 23, Echo GPIO 24)

Install dependencies on Pi:
  sudo apt update
  sudo apt install -y python3-pip python3-rpi.gpio
  pip3 install flask flask-cors Adafruit-DHT spidev

Run:
  python3 pi_server.py

CORS is enabled so the browser can fetch from http://192.168.137.146:5000/sensors
"""

import time
import math
import json
import logging
import threading
from flask import Flask, jsonify
from flask_cors import CORS

# ── Optional hardware imports (skip gracefully in simulation mode) ──────────
SIMULATION_MODE = False
try:
    import RPi.GPIO as GPIO
    import Adafruit_DHT
    import spidev
except ImportError:
    SIMULATION_MODE = True
    print("⚠️  RPi.GPIO / Adafruit_DHT not found — running in SIMULATION mode")

# ── GPIO Pin Definitions ────────────────────────────────────────────────────
DHT_SENSOR   = None  # Adafruit_DHT.DHT22 when available
DHT_PIN      = 4
PIR_PIN      = 17
TRIG_PIN     = 23
ECHO_PIN     = 24
MCP_SPI_CH_SMOKE = 0  # MCP3008 channel 0 → MQ-2 smoke output
MCP_SPI_CH_GAS   = 1  # MCP3008 channel 1 → MQ-2 gas output

app = Flask(__name__)
CORS(app)  # Allow cross-origin requests from the web app

logging.basicConfig(level=logging.INFO, format="%(asctime)s [Pi] %(message)s")

# ── SPI for MCP3008 (reads analog sensors) ──────────────────────────────────
spi = None

def init_hardware():
    global spi, DHT_SENSOR
    if SIMULATION_MODE:
        return

    GPIO.setmode(GPIO.BCM)
    GPIO.setwarnings(False)

    # PIR motion sensor
    GPIO.setup(PIR_PIN, GPIO.IN)

    # Ultrasonic flood sensor
    GPIO.setup(TRIG_PIN, GPIO.OUT)
    GPIO.setup(ECHO_PIN, GPIO.IN)
    GPIO.output(TRIG_PIN, GPIO.LOW)

    # SPI for MCP3008 (analog read)
    spi = spidev.SpiDev()
    spi.open(0, 0)
    spi.max_speed_hz = 1_350_000

    DHT_SENSOR = Adafruit_DHT.DHT22
    logging.info("✅ Hardware GPIO initialized")


def read_mcp3008(channel):
    """Read 10-bit value from MCP3008 on given channel (0–7)."""
    if spi is None:
        return 0
    data = spi.xfer2([1, (8 + channel) << 4, 0])
    return ((data[1] & 3) << 8) + data[2]


def read_temperature_humidity():
    """Returns (temp_c, humidity%) from DHT22, or simulated values."""
    if SIMULATION_MODE or DHT_SENSOR is None:
        import random
        return round(25 + random.uniform(-3, 12), 1), round(55 + random.uniform(-10, 20), 1)
    humidity, temperature = Adafruit_DHT.read_retry(DHT_SENSOR, DHT_PIN)
    if temperature is None: temperature = 0.0
    if humidity    is None: humidity    = 0.0
    return round(float(temperature), 1), round(float(humidity), 1)


def read_smoke_ppm():
    """Returns smoke PPM from MQ-2 analog output via MCP3008."""
    if SIMULATION_MODE:
        import random
        return round(120 + random.uniform(-30, 80))
    raw = read_mcp3008(MCP_SPI_CH_SMOKE)         # 0–1023
    voltage = raw * (3.3 / 1023.0)
    ppm = max(0, round((voltage / 3.3) * 500))   # linear map → 0–500 PPM
    return ppm


def read_gas_ppm():
    """Returns combustible gas PPM from MQ-2 CO/LPG channel."""
    if SIMULATION_MODE:
        import random
        return round(200 + random.uniform(-50, 150))
    raw = read_mcp3008(MCP_SPI_CH_GAS)
    voltage = raw * (3.3 / 1023.0)
    ppm = max(0, round((voltage / 3.3) * 1000))  # 0–1000 PPM
    return ppm


def read_motion():
    """Returns 1 if motion detected, 0 otherwise."""
    if SIMULATION_MODE:
        import random
        return 1 if random.random() < 0.2 else 0
    return int(GPIO.input(PIR_PIN))


def read_flood_level_m():
    """
    Returns flood water level in metres using HC-SR04 ultrasonic sensor.
    Measures distance from sensor (mounted at top of a reference pole)
    to water surface; converts to water depth.
    """
    POLE_HEIGHT_M = 10.0  # height of sensor above ground (metres)

    if SIMULATION_MODE:
        import random
        return round(5 + random.uniform(-1, 3), 2)

    GPIO.output(TRIG_PIN, GPIO.HIGH)
    time.sleep(0.00001)
    GPIO.output(TRIG_PIN, GPIO.LOW)

    start = timeout = time.time()
    while GPIO.input(ECHO_PIN) == 0:
        start = time.time()
        if time.time() - timeout > 0.04: return None

    stop = time.time()
    while GPIO.input(ECHO_PIN) == 1:
        stop = time.time()
        if time.time() - timeout > 0.04: return None

    dist_m = (stop - start) * 34300 / 200.0 / 100.0  # cm → m
    water_level = max(0, round(POLE_HEIGHT_M - dist_m, 2))
    return water_level


# ── Latest readings (updated by background thread) ──────────────────────────
_latest = {
    "temperature": 0,
    "humidity":    0,
    "smoke":       0,
    "gas":         0,
    "motion":      0,
    "flood":       0,
    "seismic":     0.0,   # Pi has no seismometer — always 0, USGS handles this
    "timestamp":   int(time.time()),
    "source":      "RaspberryPi-4B",
    "host":        "192.168.137.146",
    "uptime_s":    0,
}
_start_time = time.time()
_lock = threading.Lock()


def sensor_loop():
    """Background thread: read all sensors every 2 seconds."""
    while True:
        try:
            temp, hum   = read_temperature_humidity()
            smoke       = read_smoke_ppm()
            gas         = read_gas_ppm()
            motion      = read_motion()
            flood       = read_flood_level_m()
            if flood is None: flood = _latest['flood']  # keep last good value

            with _lock:
                _latest.update({
                    "temperature": temp,
                    "humidity":    hum,
                    "smoke":       smoke,
                    "gas":         gas,
                    "motion":      motion,
                    "flood":       flood,
                    "timestamp":   int(time.time()),
                    "uptime_s":    int(time.time() - _start_time),
                })
            logging.info(
                f"T={temp}°C  H={hum}%  Smoke={smoke}ppm  Gas={gas}ppm  "
                f"Motion={motion}  Flood={flood}m"
            )
        except Exception as e:
            logging.error(f"Sensor read error: {e}")
        time.sleep(2)


# ── Flask Routes ─────────────────────────────────────────────────────────────

@app.route('/sensors', methods=['GET'])
def get_sensors():
    """Returns latest sensor readings as JSON."""
    with _lock:
        data = dict(_latest)
    response = jsonify(data)
    response.headers['Cache-Control'] = 'no-store, max-age=0'
    return response


@app.route('/health', methods=['GET'])
def health():
    return jsonify({"status": "ok", "uptime_s": int(time.time() - _start_time)})


@app.route('/', methods=['GET'])
def index():
    return (
        "<h2>🍓 PralayShield Pi Sensor Server</h2>"
        "<p>Endpoints: <a href='/sensors'>/sensors</a> | <a href='/health'>/health</a></p>"
        "<p>Serving live sensor data to PralayShield dashboard</p>"
    )


# ── Entry Point ───────────────────────────────────────────────────────────────

if __name__ == '__main__':
    print("=" * 60)
    print("  🍓 PralayShield Raspberry Pi Sensor Server")
    print(f"  Mode: {'SIMULATION' if SIMULATION_MODE else 'REAL HARDWARE'}")
    print("  URL:  http://192.168.137.146:5000/sensors")
    print("=" * 60)

    init_hardware()

    # Start background polling thread
    t = threading.Thread(target=sensor_loop, daemon=True)
    t.start()

    # Start Flask (accessible on all interfaces)
    app.run(host='0.0.0.0', port=5000, debug=False, threaded=True)
