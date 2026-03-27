-- ATS (Addis Transport System) - Initial Schema
-- =============================================

-- Users Table (Passengers & Drivers)
CREATE TABLE IF NOT EXISTS users (
  user_id    INTEGER PRIMARY KEY AUTOINCREMENT,
  name       TEXT NOT NULL,
  phone      TEXT UNIQUE NOT NULL,
  password   TEXT NOT NULL,
  role       TEXT CHECK(role IN ('passenger','driver')) NOT NULL DEFAULT 'passenger',
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

-- Driver Status Table
CREATE TABLE IF NOT EXISTS driver_status (
  driver_id    INTEGER PRIMARY KEY,
  location     TEXT NOT NULL DEFAULT 'Unknown',
  availability INTEGER NOT NULL DEFAULT 1,
  last_updated DATETIME DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (driver_id) REFERENCES users(user_id)
);

-- Ride Requests Table
CREATE TABLE IF NOT EXISTS ride_requests (
  ride_id          INTEGER PRIMARY KEY AUTOINCREMENT,
  passenger_id     INTEGER NOT NULL,
  driver_id        INTEGER,
  pickup_location  TEXT NOT NULL,
  dropoff_location TEXT NOT NULL,
  status           TEXT CHECK(status IN ('pending','accepted','in_progress','completed','cancelled')) NOT NULL DEFAULT 'pending',
  fare_estimate    TEXT DEFAULT '0 ETB',
  created_at       DATETIME DEFAULT CURRENT_TIMESTAMP,
  updated_at       DATETIME DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (passenger_id) REFERENCES users(user_id),
  FOREIGN KEY (driver_id)    REFERENCES users(user_id)
);

-- Bus/Train Schedules Table
CREATE TABLE IF NOT EXISTS schedules (
  route_id         INTEGER PRIMARY KEY AUTOINCREMENT,
  transport_type   TEXT CHECK(transport_type IN ('bus','train')) NOT NULL,
  route_name       TEXT NOT NULL,
  source           TEXT NOT NULL,
  destination      TEXT NOT NULL,
  departure_time   TEXT NOT NULL,
  arrival_time     TEXT NOT NULL,
  fare             TEXT NOT NULL,
  frequency_mins   INTEGER DEFAULT 30,
  is_active        INTEGER NOT NULL DEFAULT 1,
  created_at       DATETIME DEFAULT CURRENT_TIMESTAMP
);

-- Offline Queue Table
CREATE TABLE IF NOT EXISTS offline_queue (
  queue_id   INTEGER PRIMARY KEY AUTOINCREMENT,
  data_type  TEXT CHECK(data_type IN ('ride-request','driver-update','registration')) NOT NULL,
  json_data  TEXT NOT NULL,
  synced     INTEGER NOT NULL DEFAULT 0,
  timestamp  DATETIME DEFAULT CURRENT_TIMESTAMP
);

-- Indexes
CREATE INDEX IF NOT EXISTS idx_ride_requests_passenger ON ride_requests(passenger_id);
CREATE INDEX IF NOT EXISTS idx_ride_requests_driver    ON ride_requests(driver_id);
CREATE INDEX IF NOT EXISTS idx_ride_requests_status    ON ride_requests(status);
CREATE INDEX IF NOT EXISTS idx_users_phone             ON users(phone);
CREATE INDEX IF NOT EXISTS idx_schedules_type          ON schedules(transport_type);
CREATE INDEX IF NOT EXISTS idx_offline_queue_synced    ON offline_queue(synced);
