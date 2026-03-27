import { Hono } from 'hono'

type Bindings = { DB: D1Database }

const drivers = new Hono<{ Bindings: Bindings }>()

// POST /api/driver-status  — driver updates their status/location
drivers.post('/status', async (c) => {
  try {
    const { driver_id, location, availability } = await c.req.json()

    if (!driver_id) {
      return c.json({ success: false, error: 'driver_id is required' }, 400)
    }

    // Verify driver exists
    const driver = await c.env.DB
      .prepare("SELECT user_id, name FROM users WHERE user_id = ? AND role = 'driver'")
      .bind(driver_id).first<{ user_id: number; name: string }>()
    if (!driver) {
      return c.json({ success: false, error: 'Driver not found' }, 404)
    }

    // Upsert driver status
    await c.env.DB.prepare(`
      INSERT INTO driver_status (driver_id, location, availability, last_updated)
      VALUES (?, ?, ?, CURRENT_TIMESTAMP)
      ON CONFLICT(driver_id) DO UPDATE SET
        location = COALESCE(excluded.location, location),
        availability = COALESCE(excluded.availability, availability),
        last_updated = CURRENT_TIMESTAMP
    `).bind(
      driver_id,
      location ?? 'Unknown',
      availability !== undefined ? (availability ? 1 : 0) : 1
    ).run()

    return c.json({
      success: true,
      message: `Status updated for driver ${driver.name}`,
      driver_id,
      location: location ?? 'Unknown',
      availability: availability !== undefined ? Boolean(availability) : true
    })
  } catch (e: any) {
    return c.json({ success: false, error: e.message ?? 'Failed to update driver status' }, 500)
  }
})

// GET /api/driver-nearby  — list all available drivers
drivers.get('/nearby', async (c) => {
  try {
    const rows = await c.env.DB.prepare(`
      SELECT u.user_id, u.name, u.phone, ds.location, ds.availability, ds.last_updated
      FROM driver_status ds
      JOIN users u ON u.user_id = ds.driver_id
      WHERE ds.availability = 1
      ORDER BY ds.last_updated DESC
    `).all()

    // Add mock ETA and rating for demo
    const enriched = rows.results.map((d: any, i: number) => ({
      ...d,
      eta: `${(i + 1) * 2 + 1} min`,
      rating: (4.6 + Math.random() * 0.4).toFixed(1),
      vehicle: ['Toyota Corolla', 'Hyundai Accent', 'Kia Rio', 'Suzuki Swift'][i % 4],
      distance: `${((i + 1) * 0.3 + 0.2).toFixed(1)} km`
    }))

    return c.json({
      success: true,
      available_drivers: enriched,
      total: enriched.length
    })
  } catch (e: any) {
    return c.json({ success: false, error: e.message ?? 'Failed to fetch drivers' }, 500)
  }
})

// GET /api/driver-status/:id  — get specific driver status
drivers.get('/status/:id', async (c) => {
  try {
    const driverId = Number(c.req.param('id'))
    const row = await c.env.DB.prepare(`
      SELECT u.user_id, u.name, u.phone, ds.location, ds.availability, ds.last_updated
      FROM driver_status ds
      JOIN users u ON u.user_id = ds.driver_id
      WHERE ds.driver_id = ?
    `).bind(driverId).first()

    if (!row) return c.json({ success: false, error: 'Driver not found' }, 404)
    return c.json({ success: true, driver: row })
  } catch (e: any) {
    return c.json({ success: false, error: e.message ?? 'Failed to fetch driver status' }, 500)
  }
})

export default drivers
