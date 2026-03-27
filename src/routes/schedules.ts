import { Hono } from 'hono'

type Bindings = { DB: D1Database }

const schedules = new Hono<{ Bindings: Bindings }>()

// GET /api/bus-schedule
schedules.get('/bus-schedule', async (c) => {
  try {
    const rows = await c.env.DB
      .prepare("SELECT * FROM schedules WHERE transport_type = 'bus' AND is_active = 1 ORDER BY departure_time")
      .all()

    // Compute "next departure" mock
    const now = new Date()
    const hh = now.getHours()
    const mm = now.getMinutes()
    const currentMins = hh * 60 + mm

    const enriched = rows.results.map((s: any) => {
      const [h, m] = s.departure_time.split(':').map(Number)
      const depMins = h * 60 + m
      let diff = depMins - currentMins
      if (diff < 0) diff += 24 * 60
      const nextLabel = diff < 60
        ? `${diff} min`
        : `${Math.floor(diff / 60)}h ${diff % 60}m`
      return { ...s, next_departure: nextLabel }
    })

    return c.json({ success: true, schedules: enriched, total: enriched.length })
  } catch (e: any) {
    return c.json({ success: false, error: e.message ?? 'Failed to fetch bus schedules' }, 500)
  }
})

// GET /api/train-schedule
schedules.get('/train-schedule', async (c) => {
  try {
    const rows = await c.env.DB
      .prepare("SELECT * FROM schedules WHERE transport_type = 'train' AND is_active = 1 ORDER BY departure_time")
      .all()

    const now = new Date()
    const currentMins = now.getHours() * 60 + now.getMinutes()

    const enriched = rows.results.map((s: any) => {
      const [h, m] = s.departure_time.split(':').map(Number)
      const depMins = h * 60 + m
      let diff = depMins - currentMins
      if (diff < 0) diff += 24 * 60
      const nextLabel = diff < 60
        ? `${diff} min`
        : `${Math.floor(diff / 60)}h ${diff % 60}m`
      return { ...s, next_departure: nextLabel }
    })

    return c.json({ success: true, schedules: enriched, total: enriched.length })
  } catch (e: any) {
    return c.json({ success: false, error: e.message ?? 'Failed to fetch train schedules' }, 500)
  }
})

// GET /api/schedules  — all schedules
schedules.get('/', async (c) => {
  try {
    const type = c.req.query('type')
    let query = 'SELECT * FROM schedules WHERE is_active = 1'
    const params: any[] = []
    if (type) { query += ' AND transport_type = ?'; params.push(type) }
    query += ' ORDER BY transport_type, departure_time'

    const rows = await c.env.DB.prepare(query).bind(...params).all()
    return c.json({ success: true, schedules: rows.results, total: rows.results.length })
  } catch (e: any) {
    return c.json({ success: false, error: e.message ?? 'Failed to fetch schedules' }, 500)
  }
})

export default schedules
