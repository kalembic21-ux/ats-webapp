import { Hono } from 'hono'

type Bindings = { DB: D1Database }

const auth = new Hono<{ Bindings: Bindings }>()

// POST /api/auth/register
auth.post('/register', async (c) => {
  try {
    const { name, phone, password, role } = await c.req.json()
    if (!name || !phone || !password || !role) {
      return c.json({ success: false, error: 'Missing required fields: name, phone, password, role' }, 400)
    }
    if (!['passenger', 'driver'].includes(role)) {
      return c.json({ success: false, error: 'Role must be passenger or driver' }, 400)
    }

    const existing = await c.env.DB
      .prepare('SELECT user_id FROM users WHERE phone = ?')
      .bind(phone).first()
    if (existing) {
      return c.json({ success: false, error: 'Phone number already registered' }, 409)
    }

    const result = await c.env.DB
      .prepare('INSERT INTO users (name, phone, password, role) VALUES (?, ?, ?, ?)')
      .bind(name, phone, password, role).run()

    const userId = result.meta.last_row_id

    // If driver, also create initial driver_status row
    if (role === 'driver') {
      await c.env.DB
        .prepare('INSERT OR IGNORE INTO driver_status (driver_id, location, availability) VALUES (?, ?, ?)')
        .bind(userId, 'Unknown', 1).run()
    }

    return c.json({
      success: true,
      message: `Registration successful! Welcome ${name}.`,
      user: { user_id: userId, name, phone, role }
    }, 201)
  } catch (e: any) {
    return c.json({ success: false, error: e.message ?? 'Registration failed' }, 500)
  }
})

// POST /api/auth/login
auth.post('/login', async (c) => {
  try {
    const { phone, password } = await c.req.json()
    if (!phone || !password) {
      return c.json({ success: false, error: 'Phone and password are required' }, 400)
    }

    const user = await c.env.DB
      .prepare('SELECT user_id, name, phone, role FROM users WHERE phone = ? AND password = ?')
      .bind(phone, password).first<{ user_id: number; name: string; phone: string; role: string }>()

    if (!user) {
      return c.json({ success: false, error: 'Invalid phone number or password' }, 401)
    }

    // Simple token: base64(userId:phone:role) — replace with JWT in production
    const token = btoa(`${user.user_id}:${user.phone}:${user.role}:${Date.now()}`)

    return c.json({
      success: true,
      message: `Welcome back, ${user.name}!`,
      token,
      user
    })
  } catch (e: any) {
    return c.json({ success: false, error: e.message ?? 'Login failed' }, 500)
  }
})

export default auth
