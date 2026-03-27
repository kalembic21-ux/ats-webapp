import { Hono } from 'hono'

type Bindings = { DB: D1Database }

const rides = new Hono<{ Bindings: Bindings }>()

// Helper to estimate fare (simple distance-based mock)
function estimateFare(pickup: string, dropoff: string): string {
  const base = 20
  const random = Math.floor(Math.random() * 40) + base
  return `${random} ETB`
}

// POST /api/ride-request  — create a new ride
rides.post('/', async (c) => {
  try {
    const body = await c.req.json()
    const { passenger_id, pickup_location, dropoff_location } = body

    if (!passenger_id || !pickup_location || !dropoff_location) {
      return c.json({ success: false, error: 'passenger_id, pickup_location, and dropoff_location are required' }, 400)
    }

    // Verify passenger exists
    const passenger = await c.env.DB
      .prepare("SELECT user_id, name FROM users WHERE user_id = ? AND role = 'passenger'")
      .bind(passenger_id).first<{ user_id: number; name: string }>()
    if (!passenger) {
      return c.json({ success: false, error: 'Passenger not found' }, 404)
    }

    const fare = estimateFare(pickup_location, dropoff_location)

    const result = await c.env.DB
      .prepare(`INSERT INTO ride_requests (passenger_id, pickup_location, dropoff_location, status, fare_estimate)
                VALUES (?, ?, ?, 'pending', ?)`)
      .bind(passenger_id, pickup_location, dropoff_location, fare).run()

    const rideId = result.meta.last_row_id

    // Auto-assign nearest available driver (mock AI matching)
    const driver = await c.env.DB
      .prepare(`SELECT u.user_id, u.name, ds.location
                FROM driver_status ds
                JOIN users u ON u.user_id = ds.driver_id
                WHERE ds.availability = 1
                ORDER BY RANDOM() LIMIT 1`)
      .first<{ user_id: number; name: string; location: string }>()

    if (driver) {
      await c.env.DB
        .prepare(`UPDATE ride_requests SET driver_id = ?, status = 'accepted', updated_at = CURRENT_TIMESTAMP WHERE ride_id = ?`)
        .bind(driver.user_id, rideId).run()
      // Mark driver as busy
      await c.env.DB
        .prepare(`UPDATE driver_status SET availability = 0, last_updated = CURRENT_TIMESTAMP WHERE driver_id = ?`)
        .bind(driver.user_id).run()
    }

    const ride = await c.env.DB
      .prepare('SELECT * FROM ride_requests WHERE ride_id = ?')
      .bind(rideId).first()

    return c.json({
      success: true,
      message: driver
        ? `Ride accepted! Driver ${driver.name} is on the way.`
        : 'Ride request created. Searching for available drivers...',
      ride,
      assigned_driver: driver ?? null
    }, 201)
  } catch (e: any) {
    return c.json({ success: false, error: e.message ?? 'Failed to create ride request' }, 500)
  }
})

// GET /api/ride-status/:id  — track a ride
rides.get('/:id', async (c) => {
  try {
    const rideId = Number(c.req.param('id'))
    if (isNaN(rideId)) return c.json({ success: false, error: 'Invalid ride ID' }, 400)

    const ride = await c.env.DB
      .prepare(`SELECT r.*, u.name as passenger_name, d.name as driver_name
                FROM ride_requests r
                JOIN users u ON u.user_id = r.passenger_id
                LEFT JOIN users d ON d.user_id = r.driver_id
                WHERE r.ride_id = ?`)
      .bind(rideId).first()

    if (!ride) return c.json({ success: false, error: 'Ride not found' }, 404)

    return c.json({ success: true, ride })
  } catch (e: any) {
    return c.json({ success: false, error: e.message ?? 'Failed to fetch ride' }, 500)
  }
})

// PATCH /api/ride-request/:id/status  — update ride status
rides.patch('/:id/status', async (c) => {
  try {
    const rideId = Number(c.req.param('id'))
    const { status } = await c.req.json()

    const validStatuses = ['pending', 'accepted', 'in_progress', 'completed', 'cancelled']
    if (!validStatuses.includes(status)) {
      return c.json({ success: false, error: `Status must be one of: ${validStatuses.join(', ')}` }, 400)
    }

    const existing = await c.env.DB
      .prepare('SELECT ride_id, driver_id FROM ride_requests WHERE ride_id = ?')
      .bind(rideId).first<{ ride_id: number; driver_id: number | null }>()
    if (!existing) return c.json({ success: false, error: 'Ride not found' }, 404)

    await c.env.DB
      .prepare("UPDATE ride_requests SET status = ?, updated_at = CURRENT_TIMESTAMP WHERE ride_id = ?")
      .bind(status, rideId).run()

    // Free up driver on completion or cancellation
    if ((status === 'completed' || status === 'cancelled') && existing.driver_id) {
      await c.env.DB
        .prepare("UPDATE driver_status SET availability = 1, last_updated = CURRENT_TIMESTAMP WHERE driver_id = ?")
        .bind(existing.driver_id).run()
    }

    return c.json({ success: true, message: `Ride status updated to '${status}'`, ride_id: rideId, status })
  } catch (e: any) {
    return c.json({ success: false, error: e.message ?? 'Failed to update ride status' }, 500)
  }
})

// GET /api/ride-request?passenger_id=xx — list rides for a passenger
rides.get('/', async (c) => {
  try {
    const passengerId = c.req.query('passenger_id')
    let rows
    if (passengerId) {
      rows = await c.env.DB
        .prepare(`SELECT r.*, u.name as driver_name FROM ride_requests r
                  LEFT JOIN users u ON u.user_id = r.driver_id
                  WHERE r.passenger_id = ? ORDER BY r.created_at DESC`)
        .bind(Number(passengerId)).all()
    } else {
      rows = await c.env.DB
        .prepare(`SELECT r.*, p.name as passenger_name, d.name as driver_name
                  FROM ride_requests r
                  JOIN users p ON p.user_id = r.passenger_id
                  LEFT JOIN users d ON d.user_id = r.driver_id
                  ORDER BY r.created_at DESC LIMIT 50`)
        .all()
    }
    return c.json({ success: true, rides: rows.results, total: rows.results.length })
  } catch (e: any) {
    return c.json({ success: false, error: e.message ?? 'Failed to fetch rides' }, 500)
  }
})

export default rides
