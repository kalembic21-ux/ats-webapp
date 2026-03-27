import { Context, Next } from 'hono'

// Run migrations once per Worker boot using a simple flag
let migrated = false

export async function dbInit(c: Context, next: Next) {
  const db: D1Database = (c.env as any).DB
  if (db && !migrated) {
    try {
      await db.exec(`
        CREATE TABLE IF NOT EXISTS users (
          user_id    INTEGER PRIMARY KEY AUTOINCREMENT,
          name       TEXT NOT NULL,
          phone      TEXT UNIQUE NOT NULL,
          password   TEXT NOT NULL,
          role       TEXT CHECK(role IN ('passenger','driver')) NOT NULL DEFAULT 'passenger',
          created_at DATETIME DEFAULT CURRENT_TIMESTAMP
        );
        CREATE TABLE IF NOT EXISTS driver_status (
          driver_id    INTEGER PRIMARY KEY,
          location     TEXT NOT NULL DEFAULT 'Unknown',
          availability INTEGER NOT NULL DEFAULT 1,
          last_updated DATETIME DEFAULT CURRENT_TIMESTAMP,
          FOREIGN KEY (driver_id) REFERENCES users(user_id)
        );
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
          FOREIGN KEY (passenger_id) REFERENCES users(user_id)
        );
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
        CREATE TABLE IF NOT EXISTS offline_queue (
          queue_id   INTEGER PRIMARY KEY AUTOINCREMENT,
          data_type  TEXT CHECK(data_type IN ('ride-request','driver-update','registration')) NOT NULL,
          json_data  TEXT NOT NULL,
          synced     INTEGER NOT NULL DEFAULT 0,
          timestamp  DATETIME DEFAULT CURRENT_TIMESTAMP
        );
      `)

      // Seed default schedules if empty
      const schedCheck = await db.prepare('SELECT COUNT(*) as cnt FROM schedules').first<{cnt:number}>()
      if (!schedCheck || schedCheck.cnt === 0) {
        await db.exec(`
          INSERT INTO schedules (transport_type,route_name,source,destination,departure_time,arrival_time,fare,frequency_mins) VALUES
            ('bus','Route 1','Meskel Square','Bole','05:30','06:10','15 ETB',20),
            ('bus','Route 2','Piassa','Mexico','06:00','06:30','12 ETB',30),
            ('bus','Route 3','Kazanchis','Ayat','06:15','07:10','20 ETB',40),
            ('bus','Route 4','Bole','Saris','07:00','07:45','18 ETB',25),
            ('bus','Route 5','Piassa','Kality','08:00','08:50','22 ETB',35),
            ('train','LRT Line 1','Lideta','Kaliti','06:00','06:45','8 ETB',30),
            ('train','LRT Line 2','Ayat','Tor Hailoch','07:10','07:55','10 ETB',40),
            ('train','LRT Line 3','Kality','Lebu','08:00','08:40','12 ETB',45),
            ('train','LRT Line 1','Kaliti','Lideta','06:30','07:15','8 ETB',30),
            ('train','LRT Line 2','Tor Hailoch','Ayat','07:40','08:25','10 ETB',40);
        `)
      }

      // Seed demo user if not present
      const userCheck = await db.prepare("SELECT COUNT(*) as cnt FROM users WHERE phone='251911123456'").first<{cnt:number}>()
      if (!userCheck || userCheck.cnt === 0) {
        await db.exec(`
          INSERT INTO users (name,phone,password,role) VALUES
            ('Demo Passenger','251911123456','demo123','passenger'),
            ('Abel Tesfaye','251922111001','pass123','driver'),
            ('Meron Dawit','251922111002','pass123','driver'),
            ('Dawit Kebede','251922111003','pass123','driver');
          INSERT OR IGNORE INTO driver_status (driver_id,location,availability) VALUES
            (2,'Meskel Square',1),(3,'Bole Road',1),(4,'Mexico Square',0);
        `)
      }

      migrated = true
    } catch (e) {
      // Tables likely already exist — safe to continue
      migrated = true
    }
  }
  await next()
}
