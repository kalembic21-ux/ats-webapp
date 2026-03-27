import { Hono } from 'hono'

type Bindings = { DB: D1Database }

const admin = new Hono<{ Bindings: Bindings }>()

// GET /api/offline-queue  — view all queued offline data
admin.get('/offline-queue', async (c) => {
  try {
    const synced = c.req.query('synced')
    let query = 'SELECT * FROM offline_queue'
    const params: any[] = []

    if (synced !== undefined) {
      query += ' WHERE synced = ?'
      params.push(synced === 'true' || synced === '1' ? 1 : 0)
    }
    query += ' ORDER BY timestamp DESC LIMIT 100'

    const rows = await c.env.DB.prepare(query).bind(...params).all()

    return c.json({
      success: true,
      queue: rows.results.map((r: any) => ({
        ...r,
        json_data: JSON.parse(r.json_data)
      })),
      total: rows.results.length
    })
  } catch (e: any) {
    return c.json({ success: false, error: e.message ?? 'Failed to fetch queue' }, 500)
  }
})

// POST /api/force-sync  — trigger re-processing of unsynced queue items
admin.post('/force-sync', async (c) => {
  try {
    const unsynced = await c.env.DB
      .prepare('SELECT * FROM offline_queue WHERE synced = 0 ORDER BY timestamp ASC')
      .all()

    let processed = 0
    const errors: any[] = []

    for (const item of unsynced.results as any[]) {
      try {
        const data = JSON.parse(item.json_data)

        if (item.data_type === 'ride-request') {
          const { passenger_id, pickup_location, dropoff_location } = data
          if (passenger_id && pickup_location && dropoff_location) {
            await c.env.DB
              .prepare("INSERT INTO ride_requests (passenger_id,pickup_location,dropoff_location,status,fare_estimate) VALUES (?,?,?,'pending','-- ETB')")
              .bind(passenger_id, pickup_location, dropoff_location).run()
          }
        } else if (item.data_type === 'driver-update') {
          const { driver_id, location, availability } = data
          if (driver_id) {
            await c.env.DB.prepare(`
              INSERT INTO driver_status (driver_id,location,availability,last_updated) VALUES (?,?,?,CURRENT_TIMESTAMP)
              ON CONFLICT(driver_id) DO UPDATE SET location=excluded.location, availability=excluded.availability, last_updated=CURRENT_TIMESTAMP
            `).bind(driver_id, location ?? 'Unknown', availability ? 1 : 0).run()
          }
        } else if (item.data_type === 'registration') {
          const { name, phone, password, role } = data
          if (name && phone && password && role) {
            try {
              await c.env.DB
                .prepare('INSERT INTO users (name,phone,password,role) VALUES (?,?,?,?)')
                .bind(name, phone, password, role).run()
            } catch { /* duplicate — ignore */ }
          }
        }

        await c.env.DB
          .prepare('UPDATE offline_queue SET synced = 1 WHERE queue_id = ?')
          .bind(item.queue_id).run()
        processed++
      } catch (itemErr: any) {
        errors.push({ queue_id: item.queue_id, error: itemErr.message })
      }
    }

    return c.json({
      success: true,
      message: `Force sync complete: ${processed}/${unsynced.results.length} items processed`,
      total_unsynced: unsynced.results.length,
      processed,
      errors: errors.length ? errors : undefined
    })
  } catch (e: any) {
    return c.json({ success: false, error: e.message ?? 'Force sync failed' }, 500)
  }
})

// GET /api/admin/stats  — dashboard stats
admin.get('/stats', async (c) => {
  try {
    const [users, rides, drivers, pending, unsynced] = await Promise.all([
      c.env.DB.prepare("SELECT COUNT(*) as cnt FROM users").first<{cnt:number}>(),
      c.env.DB.prepare("SELECT COUNT(*) as cnt FROM ride_requests").first<{cnt:number}>(),
      c.env.DB.prepare("SELECT COUNT(*) as cnt FROM driver_status WHERE availability=1").first<{cnt:number}>(),
      c.env.DB.prepare("SELECT COUNT(*) as cnt FROM ride_requests WHERE status='pending'").first<{cnt:number}>(),
      c.env.DB.prepare("SELECT COUNT(*) as cnt FROM offline_queue WHERE synced=0").first<{cnt:number}>()
    ])

    const recentRides = await c.env.DB.prepare(`
      SELECT r.ride_id, r.status, r.pickup_location, r.dropoff_location,
             r.fare_estimate, r.created_at, p.name as passenger, d.name as driver
      FROM ride_requests r
      JOIN users p ON p.user_id=r.passenger_id
      LEFT JOIN users d ON d.user_id=r.driver_id
      ORDER BY r.created_at DESC LIMIT 10
    `).all()

    return c.json({
      success: true,
      stats: {
        total_users: users?.cnt ?? 0,
        total_rides: rides?.cnt ?? 0,
        available_drivers: drivers?.cnt ?? 0,
        pending_rides: pending?.cnt ?? 0,
        unsynced_queue: unsynced?.cnt ?? 0
      },
      recent_rides: recentRides.results
    })
  } catch (e: any) {
    return c.json({ success: false, error: e.message ?? 'Failed to fetch stats' }, 500)
  }
})

// GET /api/admin/users  — list all users
admin.get('/users', async (c) => {
  try {
    const rows = await c.env.DB
      .prepare('SELECT user_id, name, phone, role, created_at FROM users ORDER BY created_at DESC')
      .all()
    return c.json({ success: true, users: rows.results, total: rows.results.length })
  } catch (e: any) {
    return c.json({ success: false, error: e.message ?? 'Failed to fetch users' }, 500)
  }
})

export default admin
