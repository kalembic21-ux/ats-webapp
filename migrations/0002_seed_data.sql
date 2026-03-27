-- ATS Seed Data
-- ==============

-- Demo Users (password: "demo123" stored as plain text for demo; use hashed in production)
INSERT OR IGNORE INTO users (name, phone, password, role) VALUES
  ('Demo Passenger', '251911123456', 'demo123', 'passenger'),
  ('Abel Tesfaye',   '251922111001', 'pass123',  'driver'),
  ('Meron Dawit',    '251922111002', 'pass123',  'driver'),
  ('Dawit Kebede',   '251922111003', 'pass123',  'driver'),
  ('Sara Haile',     '251933200001', 'pass123',  'passenger'),
  ('Yonas Girma',    '251933200002', 'pass123',  'passenger');

-- Driver Statuses
INSERT OR IGNORE INTO driver_status (driver_id, location, availability) VALUES
  (2, 'Meskel Square',          1),
  (3, 'Bole Road',              1),
  (4, 'Mexico Square',          0);

-- Bus Schedules
INSERT OR IGNORE INTO schedules (transport_type, route_name, source, destination, departure_time, arrival_time, fare, frequency_mins) VALUES
  ('bus', 'Route 1', 'Meskel Square', 'Bole',    '05:30', '06:10', '15 ETB', 20),
  ('bus', 'Route 2', 'Piassa',        'Mexico',  '06:00', '06:30', '12 ETB', 30),
  ('bus', 'Route 3', 'Kazanchis',     'Ayat',    '06:15', '07:10', '20 ETB', 40),
  ('bus', 'Route 4', 'Bole',          'Saris',   '07:00', '07:45', '18 ETB', 25),
  ('bus', 'Route 5', 'Piassa',        'Kality',  '08:00', '08:50', '22 ETB', 35);

-- Train Schedules
INSERT OR IGNORE INTO schedules (transport_type, route_name, source, destination, departure_time, arrival_time, fare, frequency_mins) VALUES
  ('train', 'LRT Line 1', 'Lideta',    'Kaliti',      '06:00', '06:45', '8 ETB',  30),
  ('train', 'LRT Line 2', 'Ayat',      'Tor Hailoch', '07:10', '07:55', '10 ETB', 40),
  ('train', 'LRT Line 3', 'Kality',    'Lebu',        '08:00', '08:40', '12 ETB', 45),
  ('train', 'LRT Line 1', 'Kaliti',    'Lideta',      '06:30', '07:15', '8 ETB',  30),
  ('train', 'LRT Line 2', 'Tor Hailoch','Ayat',       '07:40', '08:25', '10 ETB', 40);

-- Sample Ride Requests
INSERT OR IGNORE INTO ride_requests (passenger_id, driver_id, pickup_location, dropoff_location, status, fare_estimate) VALUES
  (1, 2, 'Bole Medhanialem', 'Piassa',        'completed', '45 ETB'),
  (5, 3, 'Mexico Square',    'Meskel Square', 'completed', '30 ETB'),
  (6, NULL,'4 Kilo',          'Bole Airport',  'pending',   '80 ETB');
