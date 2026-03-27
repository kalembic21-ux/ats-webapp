import { Hono } from 'hono'

type Bindings = { DB: D1Database }

const sync = new Hono<{ Bindings: Bindings }>()

// POST /api/sync-offline  — receive queued offline actions
sync.post('/', async (c) => {
  try {
    const body = await c.req.json()
    const items: Array<{ data_type: string; json_data: any; timestamp?: string }> = Array.isArray(body)
      ? body
      : body.items ?? [body]

    if (!items.length) {
      return c.json({ success: false, error: 'No items provided' }, 400)
    }

    const validTypes = ['ride-request', 'driver-update', 'registration']
    const results: any[] = []
    const errors: any[] = []

    for (const item of items) {
      const { data_type, json_data } = item
      if (!validTypes.includes(data_type)) {
        errors.push({ data_type, error: `Invalid data_type. Must be one of: ${validTypes.join(', ')}` })
        continue
      }

      try {
        // Store in offline_queue first
        const queueResult = await c.env.DB
          .prepare('INSERT INTO offline_queue (data_type, json_data, synced) VALUES (?, ?, 0)')
          .bind(data_type, JSON.stringify(json_data)).run()
        const queueId = queueResult.meta.last_row_id

        let processed = false
        let detail: any = {}

        // Process based on type
        if (data_type === 'ride-request') {
          const { passenger_id, pickup_location, dropoff_location } = json_data
          if (passenger_id && pickup_location && dropoff_location) {
            const rideResult = await c.env.DB
              .prepare("INSERT INTO ride_requests (passenger_id,pickup_location,dropoff_location,status,fare_estimate) VALUES (?,?,?,'pending','-- ETB')")
              .bind(passenger_id, pickup_location, dropoff_location).run()
            detail = { ride_id: rideResult.meta.last_row_id }
            processed = true
          }
        } else if (data_type === 'driver-update') {
          const { driver_id, location, availability } = json_data
          if (driver_id) {
            await c.env.DB.prepare(`
              INSERT INTO driver_status (driver_id,location,availability,last_updated) VALUES (?,?,?,CURRENT_TIMESTAMP)
              ON CONFLICT(driver_id) DO UPDATE SET location=excluded.location, availability=excluded.availability, last_updated=CURRENT_TIMESTAMP
            `).bind(driver_id, location ?? 'Unknown', availability ? 1 : 0).run()
            processed = true
          }
        } else if (data_type === 'registration') {
          const { name, phone, password, role } = json_data
          if (name && phone && password && role) {
            try {
              const regResult = await c.env.DB
                .prepare('INSERT INTO users (name,phone,password,role) VALUES (?,?,?,?)')
                .bind(name, phone, password, role).run()
              detail = { user_id: regResult.meta.last_row_id }
              processed = true
            } catch {
              detail = { note: 'User may already exist' }
            }
          }
        }

        // Mark as synced in queue
        if (processed) {
          await c.env.DB
            .prepare('UPDATE offline_queue SET synced = 1 WHERE queue_id = ?')
            .bind(queueId).run()
        }

        results.push({ queue_id: queueId, data_type, processed, ...detail })
      } catch (itemErr: any) {
        errors.push({ data_type, error: itemErr.message })
      }
    }

    return c.json({
      success: true,
      message: `Sync complete: ${results.filter(r => r.processed).length}/${items.length} items processed`,
      results,
      errors: errors.length ? errors : undefined
    })
  } catch (e: any) {
    return c.json({ success: false, error: e.message ?? 'Sync failed' }, 500)
  }
})

export default sync
