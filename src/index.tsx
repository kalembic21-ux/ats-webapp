import { Hono } from 'hono'
import { cors } from 'hono/cors'
import { logger } from 'hono/logger'
import { serveStatic } from 'hono/cloudflare-workers'

import { dbInit } from './middleware/db-init'
import auth from './routes/auth'
import rides from './routes/rides'
import drivers from './routes/drivers'
import schedules from './routes/schedules'
import sync from './routes/sync'
import admin from './routes/admin'

type Bindings = { DB: D1Database }

const app = new Hono<{ Bindings: Bindings }>()

// ── Middleware ─────────────────────────────────────────────
app.use('*', logger())
app.use('/api/*', cors({ origin: '*', allowMethods: ['GET','POST','PATCH','DELETE','OPTIONS'] }))
app.use('*', dbInit)

// ── Static files ───────────────────────────────────────────
app.use('/static/*', serveStatic({ root: './' }))

// ── API Routes ─────────────────────────────────────────────
app.route('/api/auth',          auth)
app.route('/api/ride-request',  rides)
app.route('/api/driver-status', drivers)
app.route('/api/driver-nearby', drivers)
app.route('/api',               schedules)   // /api/bus-schedule, /api/train-schedule, /api/schedules
app.route('/api/sync-offline',  sync)
app.route('/api/offline-queue', admin)
app.route('/api/force-sync',    admin)
app.route('/api/admin',         admin)

// ── Health check ───────────────────────────────────────────
app.get('/api/health', (c) => c.json({
  status: 'ok',
  service: 'ATS Backend — Addis Transport System',
  version: '1.0.0',
  timestamp: new Date().toISOString(),
  endpoints: {
    auth:       ['POST /api/auth/register', 'POST /api/auth/login'],
    rides:      ['POST /api/ride-request', 'GET /api/ride-request/:id', 'PATCH /api/ride-request/:id/status', 'GET /api/ride-request'],
    drivers:    ['POST /api/driver-status', 'GET /api/driver-nearby', 'GET /api/driver-status/:id'],
    schedules:  ['GET /api/bus-schedule', 'GET /api/train-schedule', 'GET /api/schedules'],
    sync:       ['POST /api/sync-offline'],
    admin:      ['GET /api/offline-queue', 'POST /api/force-sync', 'GET /api/admin/stats', 'GET /api/admin/users']
  }
}))

// ── Serve the ATS frontend for all non-API routes ──────────
app.get('*', (c) => {
  return c.html(getHTML())
})

// ── Frontend HTML ──────────────────────────────────────────
function getHTML(): string {
  return /* html */`<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0, viewport-fit=cover">
  <title>Addis Transport System (ATS) | Smart Mobility for Ethiopia</title>
  <script src="https://cdn.tailwindcss.com"></script>
  <link rel="stylesheet" href="https://cdnjs.cloudflare.com/ajax/libs/font-awesome/6.4.0/css/all.min.css">
  <style>
    :root {
      --primary: #006ad4; --primary-dark: #0052a3; --primary-light: #e6f0ff;
      --primary-soft: #3a86ff; --secondary: #F4A261; --secondary-dark: #E76F51;
      --accent: #2A9D8F; --success: #2A9D8F; --warning: #E9C46A; --error: #E76F51;
    }
    * { -webkit-tap-highlight-color: transparent; }
    body { font-family: 'Inter', system-ui, sans-serif; background: linear-gradient(135deg, #F8F9FA 0%, #E9ECEF 100%); overflow-x: hidden; }
    @keyframes fadeInUp { from { opacity:0; transform:translateY(30px); } to { opacity:1; transform:translateY(0); } }
    @keyframes slideInLeft { from { opacity:0; transform:translateX(-30px); } to { opacity:1; transform:translateX(0); } }
    @keyframes pulse { 0%,100% { transform:scale(1); opacity:1; } 50% { transform:scale(1.05); opacity:0.9; } }
    @keyframes modalFadeIn { from { opacity:0; transform:scale(0.95); } to { opacity:1; transform:scale(1); } }
    .animate-fadeInUp { animation: fadeInUp 0.6s ease-out; }
    .animate-slideInLeft { animation: slideInLeft 0.5s ease-out; }
    .page-transition { animation: fadeInUp 0.5s ease-out; }
    .btn-press { transition: all 0.2s cubic-bezier(0.4,0,0.2,1); }
    .btn-press:active { transform: scale(0.96); }
    .hover-card { transition: all 0.3s cubic-bezier(0.4,0,0.2,1); }
    .hover-card:hover { transform: translateY(-6px); box-shadow: 0 20px 25px -12px rgba(0,106,212,0.2); }
    ::-webkit-scrollbar { width: 8px; }
    ::-webkit-scrollbar-track { background: #E9ECEF; border-radius: 10px; }
    ::-webkit-scrollbar-thumb { background: #006ad4; border-radius: 10px; }
    .glass { background: rgba(255,255,255,0.95); backdrop-filter: blur(10px); }
    .ai-pulse { animation: pulse 2s ease-in-out infinite; }
    .offline-badge { animation: fadeInUp 0.3s ease-out; }
    .quick-link { transition: all 0.2s ease; }
    .quick-link:hover { transform: translateX(5px); color: #006ad4; }
    .gradient-text { background: linear-gradient(135deg,#006ad4 0%,#F4A261 100%); -webkit-background-clip: text; background-clip: text; color: transparent; }
    .faq-question { cursor: pointer; transition: all 0.3s ease; }
    .faq-answer { max-height: 0; overflow: hidden; transition: max-height 0.4s cubic-bezier(0.4,0,0.2,1); }
    .faq-answer.active { max-height: 500px; }
    .demand-card { position:relative; border-radius:1rem; overflow:hidden; cursor:pointer; transition: all 0.3s ease; }
    .demand-card:hover { transform:translateY(-6px); box-shadow:0 20px 25px -12px rgba(0,106,212,0.3); }
    .demand-card-image { width:100%; height:280px; object-fit:cover; transition: transform 0.5s ease; background: linear-gradient(135deg,#006ad4,#3a86ff); }
    .demand-card:hover .demand-card-image { transform: scale(1.08); }
    .demand-card-overlay { position:absolute; bottom:0; left:0; right:0; background:linear-gradient(to top,rgba(0,0,0,0.85),rgba(0,0,0,0.5),transparent); padding:1.5rem; color:white; }
    .demand-card-badge { position:absolute; top:1rem; right:1rem; background:rgba(0,106,212,0.9); backdrop-filter:blur(4px); padding:0.25rem 0.75rem; border-radius:2rem; font-size:0.75rem; font-weight:600; z-index:10; color:white; }
    .demand-card-title { font-size:1.5rem; font-weight:bold; margin-bottom:0.5rem; text-shadow:2px 2px 4px rgba(0,0,0,0.3); }
    .demand-card-stats { display:flex; gap:1rem; font-size:0.875rem; margin-top:0.5rem; opacity:0.9; }
    .demand-card-progress { margin-top:0.75rem; height:0.5rem; background:rgba(255,255,255,0.3); border-radius:1rem; overflow:hidden; }
    .demand-card-progress-bar { height:100%; background:#006ad4; border-radius:1rem; }
    .nav-active { color:#006ad4 !important; font-weight:600; position:relative; }
    .nav-active::after { content:''; position:absolute; bottom:-4px; left:0; right:0; height:2px; background:#006ad4; border-radius:2px; }
    .btn-primary { background-color:#006ad4; transition: all 0.3s ease; }
    .btn-primary:hover { background-color:#0052a3; transform:translateY(-2px); box-shadow:0 10px 20px -5px rgba(0,106,212,0.4); }
    .card-shine { position:relative; overflow:hidden; }
    .card-shine::after { content:''; position:absolute; top:-50%; left:-60%; width:200%; height:200%; background:linear-gradient(115deg,rgba(255,255,255,0) 10%,rgba(255,255,255,0.3) 50%,rgba(255,255,255,0) 90%); transform:rotate(25deg); transition: transform 0.6s; }
    .card-shine:hover::after { transform:rotate(25deg) translate(100%,-100%); }
    .input-focus:focus { border-color:#006ad4; box-shadow:0 0 0 3px rgba(0,106,212,0.1); }
    .reg-tab { transition: all 0.3s ease; }
    .reg-tab.active { background-color:#006ad4; color:white; }
    .modal-overlay { position:fixed; top:0; left:0; right:0; bottom:0; background:rgba(0,0,0,0.5); backdrop-filter:blur(4px); z-index:1000; display:flex; align-items:center; justify-content:center; animation:fadeInUp 0.2s ease-out; }
    .modal-content { background:white; border-radius:1.5rem; max-width:90%; width:400px; animation:modalFadeIn 0.3s ease-out; }
    .api-badge { display:inline-block; padding:2px 8px; border-radius:4px; font-size:0.7rem; font-weight:700; margin-right:6px; }
    .method-get { background:#22c55e22; color:#16a34a; }
    .method-post { background:#3b82f622; color:#1d4ed8; }
    .method-patch { background:#f59e0b22; color:#b45309; }
  </style>
  <link href="https://fonts.googleapis.com/css2?family=Inter:opsz,wght@14..32,300;14..32,400;14..32,500;14..32,600;14..32,700;14..32,800&display=swap" rel="stylesheet">
</head>
<body>

<!-- Navigation Bar -->
<nav class="glass shadow-lg sticky top-0 z-40 border-b border-gray-200">
  <div class="container mx-auto px-4 sm:px-6 lg:px-8">
    <div class="flex justify-between items-center h-16">
      <div class="flex items-center space-x-3 cursor-pointer group" onclick="showPage('home')">
        <i class="fas fa-bus text-2xl group-hover:scale-110 transition-transform" style="color:#006ad4;"></i>
        <span class="font-bold text-xl gradient-text">ATS</span>
        <span class="hidden sm:inline text-sm text-gray-600">Addis Transport System</span>
      </div>
      <div class="hidden md:flex space-x-6" id="desktop-nav">
        <a href="#" onclick="showPage('home');return false;" class="nav-link text-gray-700 hover:text-[#006ad4] font-medium transition" data-page="home">Home</a>
        <a href="#" onclick="showPage('about');return false;" class="nav-link text-gray-700 hover:text-[#006ad4] font-medium transition" data-page="about">About</a>
        <a href="#" onclick="showPage('ride');return false;" class="nav-link text-gray-700 hover:text-[#006ad4] font-medium transition" data-page="ride">Book Ride</a>
        <a href="#" onclick="showPage('schedule');return false;" class="nav-link text-gray-700 hover:text-[#006ad4] font-medium transition" data-page="schedule">Schedule</a>
        <a href="#" onclick="showPage('drivers');return false;" class="nav-link text-gray-700 hover:text-[#006ad4] font-medium transition" data-page="drivers">Drivers</a>
        <a href="#" onclick="showPage('register');return false;" class="nav-link text-gray-700 hover:text-[#006ad4] font-medium transition" data-page="register">Register</a>
        <a href="#" onclick="showPage('admin');return false;" class="nav-link text-gray-700 hover:text-[#006ad4] font-medium transition" data-page="admin"><i class="fas fa-cog mr-1"></i>Admin</a>
      </div>
      <button id="mobile-menu-btn" class="md:hidden text-gray-600 focus:outline-none"><i class="fas fa-bars text-2xl"></i></button>
      <div id="offline-indicator" class="hidden items-center space-x-2 text-white px-3 py-1 rounded-full text-sm offline-badge" style="background-color:#006ad4;">
        <i class="fas fa-wifi-slash"></i><span>Offline</span>
      </div>
    </div>
  </div>
  <div id="mobile-menu" class="hidden md:hidden bg-white border-t border-gray-200 py-4 px-4 space-y-3">
    <a href="#" onclick="showPage('home');closeMobile();return false;" class="block text-gray-700 hover:text-[#006ad4] py-2">Home</a>
    <a href="#" onclick="showPage('about');closeMobile();return false;" class="block text-gray-700 hover:text-[#006ad4] py-2">About</a>
    <a href="#" onclick="showPage('ride');closeMobile();return false;" class="block text-gray-700 hover:text-[#006ad4] py-2">Book Ride</a>
    <a href="#" onclick="showPage('schedule');closeMobile();return false;" class="block text-gray-700 hover:text-[#006ad4] py-2">Schedule</a>
    <a href="#" onclick="showPage('drivers');closeMobile();return false;" class="block text-gray-700 hover:text-[#006ad4] py-2">Drivers</a>
    <a href="#" onclick="showPage('register');closeMobile();return false;" class="block text-gray-700 hover:text-[#006ad4] py-2">Register</a>
    <a href="#" onclick="showPage('admin');closeMobile();return false;" class="block text-gray-700 hover:text-[#006ad4] py-2">Admin</a>
  </div>
</nav>

<div id="page-container" class="container mx-auto px-4 sm:px-6 lg:px-8 py-8 min-h-screen"></div>

<!-- Footer -->
<footer class="rounded-2xl text-white p-8 mt-12 mx-4 sm:mx-6 lg:mx-8 mb-4" style="background-color:#1a2c3e;">
  <div class="grid md:grid-cols-4 gap-8">
    <div><h4 class="font-bold text-lg mb-4 flex items-center gap-2"><i class="fas fa-bus text-2xl" style="color:#006ad4;"></i>Addis Transport System</h4><p class="text-gray-300 text-sm">Smart, reliable, offline-capable mobility for Ethiopia. Powered by AI + REST APIs.</p></div>
    <div><h5 class="font-semibold mb-3" style="color:#006ad4;">Quick Links</h5><ul class="space-y-2 text-sm text-gray-300">
      <li><a href="#" onclick="showPage('home');return false;" class="quick-link hover:text-[#006ad4]"><i class="fas fa-chevron-right text-xs mr-2"></i>Home</a></li>
      <li><a href="#" onclick="showPage('ride');return false;" class="quick-link hover:text-[#006ad4]"><i class="fas fa-chevron-right text-xs mr-2"></i>Request Ride</a></li>
      <li><a href="#" onclick="showPage('schedule');return false;" class="quick-link hover:text-[#006ad4]"><i class="fas fa-chevron-right text-xs mr-2"></i>Schedule</a></li>
      <li><a href="#" onclick="showPage('admin');return false;" class="quick-link hover:text-[#006ad4]"><i class="fas fa-chevron-right text-xs mr-2"></i>Admin Panel</a></li>
    </ul></div>
    <div><h5 class="font-semibold mb-3" style="color:#006ad4;">API Endpoints</h5><ul class="space-y-1 text-xs text-gray-300 font-mono">
      <li>POST /api/auth/register</li><li>POST /api/auth/login</li>
      <li>POST /api/ride-request</li><li>GET /api/ride-status/:id</li>
      <li>GET /api/driver-nearby</li><li>GET /api/bus-schedule</li>
      <li>POST /api/sync-offline</li><li>GET /api/admin/stats</li>
    </ul></div>
    <div><h5 class="font-semibold mb-3" style="color:#006ad4;">Contact</h5><ul class="space-y-3 text-sm text-gray-300">
      <li class="flex items-center gap-3"><i class="fas fa-phone-alt w-5" style="color:#006ad4;"></i>+251-911-123456</li>
      <li class="flex items-center gap-3"><i class="fas fa-envelope w-5" style="color:#006ad4;"></i>support@addistransport.com</li>
      <li class="flex items-center gap-3"><i class="fas fa-map-marker-alt w-5" style="color:#006ad4;"></i>Addis Ababa, Ethiopia</li>
    </ul></div>
  </div>
  <div class="border-t border-gray-700 mt-8 pt-6 text-center text-sm text-gray-400">
    <p>© 2024 Addis Transport System | Smart Mobility for a Connected Ethiopia 🚀</p>
    <p class="text-xs mt-2">AI-Powered • Offline-First • Node.js + Hono Backend • D1 Database</p>
  </div>
</footer>

<script>
// ════════════════════════════════════════════════════════
//  ATS FRONTEND — API-Connected Version
// ════════════════════════════════════════════════════════

const API = ''  // same origin; change to full URL if deploying separately

// ── State ────────────────────────────────────────────────
let currentPage = 'home'
let isOffline = false
let isLoggedIn = false
let currentUser = null
let offlineQueue = JSON.parse(localStorage.getItem('ats_offline_queue') || '[]')

// ── Toast ─────────────────────────────────────────────────
function showToast(msg, type = 'info') {
  let c = document.getElementById('toast-container')
  if (!c) {
    c = document.createElement('div')
    c.id = 'toast-container'
    c.className = 'fixed top-20 right-4 left-4 md:left-auto md:right-8 z-50 space-y-2 pointer-events-none'
    document.body.appendChild(c)
  }
  const colors = { success:'#2A9D8F', error:'#E76F51', warning:'#E9C46A', info:'#006ad4' }
  const icons  = { success:'fa-check-circle', error:'fa-exclamation-circle', warning:'fa-exclamation-triangle', info:'fa-info-circle' }
  const t = document.createElement('div')
  t.className = 'text-white px-4 py-3 rounded-lg shadow-lg flex items-center gap-3 transform transition-all duration-300 translate-x-full pointer-events-auto'
  t.style.backgroundColor = colors[type] || colors.info
  t.innerHTML = \`<i class="fas \${icons[type]||icons.info}"></i><span class="flex-1 text-sm">\${msg}</span>\`
  c.appendChild(t)
  setTimeout(() => t.classList.replace('translate-x-full','translate-x-0'), 10)
  setTimeout(() => { t.classList.replace('translate-x-0','translate-x-full'); setTimeout(() => t.remove(), 300) }, 3500)
}

// ── API helper ────────────────────────────────────────────
async function apiCall(method, path, body = null) {
  const opts = { method, headers: { 'Content-Type': 'application/json' } }
  if (body) opts.body = JSON.stringify(body)
  const r = await fetch(API + path, opts)
  return r.json()
}

// ── Offline Queue ─────────────────────────────────────────
function queueOffline(data_type, json_data) {
  const item = { data_type, json_data, timestamp: new Date().toISOString() }
  offlineQueue.push(item)
  localStorage.setItem('ats_offline_queue', JSON.stringify(offlineQueue))
  showToast(\`Queued offline: \${data_type} (will sync when online)\`, 'warning')
}

async function syncOfflineQueue() {
  if (!offlineQueue.length) return
  try {
    const res = await apiCall('POST', '/api/sync-offline', { items: offlineQueue })
    if (res.success) {
      offlineQueue = []
      localStorage.setItem('ats_offline_queue', '[]')
      showToast(\`✅ Synced \${res.results?.length || 0} offline items!\`, 'success')
    }
  } catch {}
}

// ── Auth ───────────────────────────────────────────────────
function showLoginModal() {
  document.getElementById('login-modal')?.remove()
  const html = \`
  <div id="login-modal" class="modal-overlay" onclick="if(event.target===this)closeLoginModal()">
    <div class="modal-content p-6">
      <div class="text-center mb-6">
        <div class="w-16 h-16 bg-blue-50 rounded-full flex items-center justify-center mx-auto mb-3">
          <i class="fas fa-user-circle text-3xl" style="color:#006ad4;"></i>
        </div>
        <h2 class="text-2xl font-bold">Welcome Back</h2>
        <p class="text-gray-500 text-sm">Login to your ATS account</p>
      </div>
      <div class="space-y-4">
        <div><label class="block text-sm font-medium text-gray-700 mb-1">Phone Number</label>
          <div class="relative"><i class="fas fa-phone absolute left-3 top-3 text-gray-400"></i>
          <input id="l-phone" type="tel" class="w-full pl-10 pr-4 py-3 border rounded-xl focus:outline-none input-focus" placeholder="+251 91 123 4567"></div>
        </div>
        <div><label class="block text-sm font-medium text-gray-700 mb-1">Password</label>
          <div class="relative"><i class="fas fa-lock absolute left-3 top-3 text-gray-400"></i>
          <input id="l-pass" type="password" class="w-full pl-10 pr-4 py-3 border rounded-xl focus:outline-none input-focus" placeholder="Enter password"></div>
        </div>
        <button id="l-btn" onclick="handleLogin()" class="w-full py-3 text-white rounded-xl font-semibold btn-press btn-primary mt-2">
          <i class="fas fa-sign-in-alt mr-2"></i>Login
        </button>
        <p class="text-center text-sm text-gray-500">
          No account? <a href="#" onclick="closeLoginModal();showPage('register');return false;" class="font-semibold" style="color:#006ad4;">Register here</a>
        </p>
        <p class="text-center text-xs text-gray-400">Demo: 251911123456 / demo123</p>
      </div>
    </div>
  </div>\`
  document.body.insertAdjacentHTML('beforeend', html)
  document.body.style.overflow = 'hidden'
}

function closeLoginModal() {
  document.getElementById('login-modal')?.remove()
  document.body.style.overflow = ''
}

async function handleLogin() {
  const phone = document.getElementById('l-phone')?.value?.trim()
  const password = document.getElementById('l-pass')?.value?.trim()
  if (!phone || !password) { showToast('Enter phone and password', 'error'); return }
  const btn = document.getElementById('l-btn')
  btn.disabled = true; btn.textContent = 'Logging in...'
  try {
    const res = await apiCall('POST', '/api/auth/login', { phone, password })
    if (res.success) {
      isLoggedIn = true
      currentUser = res.user
      localStorage.setItem('ats_user', JSON.stringify(res.user))
      localStorage.setItem('ats_token', res.token)
      showToast(res.message, 'success')
      closeLoginModal()
      updateNavForLogin()
    } else {
      showToast(res.error || 'Login failed', 'error')
      btn.disabled = false; btn.innerHTML = '<i class="fas fa-sign-in-alt mr-2"></i>Login'
    }
  } catch {
    showToast('Network error. Please try again.', 'error')
    btn.disabled = false; btn.innerHTML = '<i class="fas fa-sign-in-alt mr-2"></i>Login'
  }
}

function logout() {
  isLoggedIn = false; currentUser = null
  localStorage.removeItem('ats_user'); localStorage.removeItem('ats_token')
  showToast('Logged out successfully', 'success')
  updateNavForLogin(); showPage('home')
}

function updateNavForLogin() {
  const nav = document.getElementById('desktop-nav')
  document.querySelectorAll('.user-menu-item,.login-btn-item').forEach(e => e.remove())
  if (!nav) return
  if (isLoggedIn && currentUser) {
    const d = document.createElement('div')
    d.className = 'user-menu-item relative group'
    d.innerHTML = \`<button class="flex items-center gap-2 text-gray-700 hover:text-[#006ad4] font-medium">
      <i class="fas fa-user-circle text-xl"></i><span>\${currentUser.name.split(' ')[0]}</span><i class="fas fa-chevron-down text-xs"></i>
    </button>
    <div class="absolute right-0 mt-2 w-40 bg-white rounded-lg shadow-lg py-2 hidden group-hover:block z-50">
      <a href="#" onclick="showPage('ride');return false;" class="block px-4 py-2 text-sm text-gray-700 hover:bg-gray-100">My Rides</a>
      <hr class="my-1">
      <a href="#" onclick="logout();return false;" class="block px-4 py-2 text-sm text-red-600 hover:bg-gray-100">Logout</a>
    </div>\`
    nav.appendChild(d)
  } else {
    const b = document.createElement('button')
    b.className = 'login-btn-item text-gray-700 hover:text-[#006ad4] font-medium flex items-center gap-2'
    b.innerHTML = '<i class="fas fa-sign-in-alt"></i>Login'
    b.onclick = showLoginModal
    nav.appendChild(b)
  }
}

// ── Toggle offline mode ────────────────────────────────────
function toggleOfflineMode() {
  isOffline = !isOffline
  const ind = document.getElementById('offline-indicator')
  if (isOffline) { ind?.classList.replace('hidden','flex'); showToast('Offline Mode: actions saved locally', 'warning') }
  else { ind?.classList.replace('flex','hidden'); showToast('Online! Syncing queued data...', 'success'); syncOfflineQueue() }
}

// ═══════════════ HIGH DEMAND DATA ════════════════════════
const highDemandAreas = [
  { area:"Meskel Square", demand:"Very High", eta:"2-3 min", timeSlot:"8:00-10:00 AM", icon:"fa-flag-checkered", vehicles:24, bg:"from-blue-600 to-blue-800", shortDesc:"Addis Ababa's most vibrant transport hub" },
  { area:"Bole International Airport", demand:"High", eta:"3-5 min", timeSlot:"All Day", icon:"fa-plane", vehicles:18, bg:"from-teal-500 to-teal-700", shortDesc:"24/7 service with premium transport" },
  { area:"Mexico Square", demand:"High", eta:"3-4 min", timeSlot:"5:00-7:00 PM", icon:"fa-city", vehicles:15, bg:"from-indigo-500 to-indigo-700", shortDesc:"Central business district hub" },
  { area:"Piassa", demand:"Medium-High", eta:"4-6 min", timeSlot:"9:00-11:00 AM", icon:"fa-landmark", vehicles:12, bg:"from-purple-500 to-purple-700", shortDesc:"Historic heart of Addis Ababa" },
  { area:"4 Kilo", demand:"Medium", eta:"5-7 min", timeSlot:"4:00-6:00 PM", icon:"fa-university", vehicles:8, bg:"from-orange-500 to-orange-700", shortDesc:"University & residential zone" }
]

// ═══════════════ PAGE RENDERERS ═══════════════════════════

function renderHomePage() {
  return \`<div class="page-transition">
    <!-- Hero -->
    <div class="bg-white rounded-3xl shadow-xl overflow-hidden border border-gray-100 mb-16 animate-fadeInUp card-shine">
      <div class="grid md:grid-cols-2 gap-8 p-8 md:p-12">
        <div class="space-y-6">
          <div class="inline-flex items-center px-3 py-1 rounded-full text-sm font-semibold" style="background-color:#e6f0ff;color:#006ad4;">
            <i class="fas fa-robot text-xs mr-2"></i>AI-Powered Smart Transport
          </div>
          <h1 class="text-4xl md:text-5xl font-bold text-gray-900 leading-tight">
            Smart Mobility for<br><span class="gradient-text">Addis Ababa</span>
          </h1>
          <p class="text-lg text-gray-600 leading-relaxed">
            <strong style="color:#006ad4;">ATS</strong> — Ethiopia's first AI-powered, offline-capable transport platform.
            Full REST API backend with D1 database, JWT-ready auth, offline sync, and admin dashboard.
          </p>
          <div class="flex flex-wrap gap-4 pt-2">
            <button onclick="showPage('ride')" class="px-6 py-3 text-white rounded-xl font-semibold btn-press shadow-lg flex items-center gap-2 btn-primary"><i class="fas fa-taxi"></i>Request Ride</button>
            <button onclick="showPage('register')" class="px-6 py-3 border-2 rounded-xl font-semibold btn-press flex items-center gap-2" style="border-color:#006ad4;color:#006ad4;"><i class="fas fa-user-plus"></i>Join ATS</button>
            <button onclick="toggleOfflineMode()" class="px-6 py-3 border-2 rounded-xl font-semibold btn-press flex items-center gap-2" style="border-color:#F4A261;color:#F4A261;"><i class="fas fa-wifi"></i>\${isOffline?'Go Online':'Offline Mode'}</button>
          </div>
          <div class="flex flex-wrap gap-6 pt-2">
            <span class="flex items-center gap-2 text-sm text-gray-600"><i class="fas fa-brain" style="color:#006ad4;"></i>AI Demand Prediction</span>
            <span class="flex items-center gap-2 text-sm text-gray-600"><i class="fas fa-database" style="color:#006ad4;"></i>D1 Database</span>
            <span class="flex items-center gap-2 text-sm text-gray-600"><i class="fas fa-shield-alt" style="color:#006ad4;"></i>REST API</span>
          </div>
        </div>
        <div class="hidden md:flex items-center justify-center">
          <div class="relative text-center">
            <div class="absolute inset-0 rounded-full blur-3xl opacity-20 animate-pulse" style="background:linear-gradient(135deg,#006ad4,#F4A261);"></div>
            <i class="fas fa-bus text-8xl relative z-10" style="color:#006ad4;"></i>
            <div class="absolute -top-4 -right-4 rounded-full p-2 shadow-lg animate-pulse" style="background-color:#F4A261;"><i class="fas fa-code text-white text-sm"></i></div>
          </div>
        </div>
      </div>
    </div>

    <!-- Backend API Overview -->
    <div class="bg-white rounded-2xl shadow-xl p-8 mb-16 animate-fadeInUp">
      <div class="flex items-center gap-3 mb-6">
        <div class="w-10 h-10 rounded-full flex items-center justify-center" style="background:#006ad4;"><i class="fas fa-server text-white"></i></div>
        <h2 class="text-2xl font-bold text-gray-800">Backend API Reference</h2>
        <span class="px-3 py-1 rounded-full text-xs font-semibold" style="background:#e6f0ff;color:#006ad4;">Hono + D1</span>
      </div>
      <div class="grid md:grid-cols-2 lg:grid-cols-3 gap-4">
        \${[
          { group:'Authentication', color:'#3b82f6', icon:'fa-key', routes:[
            {m:'POST',p:'/api/auth/register'},{m:'POST',p:'/api/auth/login'}]},
          { group:'Ride Requests', color:'#22c55e', icon:'fa-taxi', routes:[
            {m:'POST',p:'/api/ride-request'},{m:'GET',p:'/api/ride-request/:id'},
            {m:'PATCH',p:'/api/ride-request/:id/status'},{m:'GET',p:'/api/ride-request?passenger_id='}]},
          { group:'Driver APIs', color:'#f59e0b', icon:'fa-car', routes:[
            {m:'POST',p:'/api/driver-status'},{m:'GET',p:'/api/driver-nearby'},
            {m:'GET',p:'/api/driver-status/:id'}]},
          { group:'Schedules', color:'#8b5cf6', icon:'fa-calendar', routes:[
            {m:'GET',p:'/api/bus-schedule'},{m:'GET',p:'/api/train-schedule'},{m:'GET',p:'/api/schedules'}]},
          { group:'Offline Sync', color:'#ef4444', icon:'fa-sync', routes:[
            {m:'POST',p:'/api/sync-offline'}]},
          { group:'Admin & Dev', color:'#6b7280', icon:'fa-cog', routes:[
            {m:'GET',p:'/api/offline-queue'},{m:'POST',p:'/api/force-sync'},
            {m:'GET',p:'/api/admin/stats'},{m:'GET',p:'/api/admin/users'}]}
        ].map(g => \`<div class="border border-gray-100 rounded-xl p-4 hover-card">
          <div class="flex items-center gap-2 mb-3">
            <div class="w-8 h-8 rounded-lg flex items-center justify-center" style="background:\${g.color}22;">
              <i class="fas \${g.icon} text-sm" style="color:\${g.color};"></i>
            </div>
            <h4 class="font-semibold text-gray-800">\${g.group}</h4>
          </div>
          \${g.routes.map(r => \`<div class="flex items-center gap-2 py-1">
            <span class="api-badge method-\${r.m.toLowerCase()}">\${r.m}</span>
            <code class="text-xs text-gray-600 truncate">\${r.p}</code>
          </div>\`).join('')}
        </div>\`).join('')}
      </div>
      <div class="mt-4 text-center">
        <a href="/api/health" target="_blank" class="inline-flex items-center gap-2 px-6 py-2 text-white rounded-lg btn-press btn-primary text-sm">
          <i class="fas fa-heartbeat"></i>View Live API Health
        </a>
      </div>
    </div>

    <!-- AI Demand Areas -->
    <div class="mb-16 animate-slideInLeft">
      <div class="flex items-center gap-3 mb-6">
        <div class="w-10 h-10 rounded-full flex items-center justify-center ai-pulse" style="background:#006ad4;">
          <i class="fas fa-brain text-white"></i>
        </div>
        <h2 class="text-2xl font-bold text-gray-800">AI Demand Prediction</h2>
        <span class="px-3 py-1 rounded-full text-xs font-semibold" style="background:#e6f0ff;color:#006ad4;">Live</span>
      </div>
      <div class="grid md:grid-cols-2 lg:grid-cols-3 gap-6">
        \${highDemandAreas.map(a => \`
        <div class="demand-card" onclick="showToast('High demand: \${a.area} — \${a.demand}. \${a.vehicles} drivers dispatched!','success')">
          <div class="demand-card-image bg-gradient-to-br \${a.bg} flex items-center justify-center">
            <i class="fas \${a.icon} text-6xl text-white opacity-40"></i>
          </div>
          <div class="demand-card-badge">\${a.demand}</div>
          <div class="demand-card-overlay">
            <div class="demand-card-title">\${a.area}</div>
            <p class="text-sm text-white/90">\${a.shortDesc}</p>
            <div class="demand-card-stats">
              <span><i class="fas fa-clock mr-1"></i>\${a.eta}</span>
              <span><i class="fas fa-car mr-1"></i>\${a.vehicles} drivers</span>
            </div>
            <p class="text-xs text-white/80 mt-1">Peak: \${a.timeSlot}</p>
            <div class="demand-card-progress"><div class="demand-card-progress-bar" style="width:\${a.demand==='Very High'?'95':a.demand==='High'?'80':a.demand==='Medium-High'?'65':'50'}%"></div></div>
          </div>
        </div>\`).join('')}
      </div>
    </div>

    <!-- Stats -->
    <div class="grid grid-cols-2 md:grid-cols-4 gap-6 mb-16" id="home-stats">
      <div class="bg-white rounded-xl p-6 text-center shadow-md hover-card"><i class="fas fa-users text-3xl mb-3" style="color:#006ad4;"></i><p class="text-2xl font-bold" id="stat-users">...</p><p class="text-sm text-gray-500">Total Users</p></div>
      <div class="bg-white rounded-xl p-6 text-center shadow-md hover-card"><i class="fas fa-taxi text-3xl mb-3" style="color:#006ad4;"></i><p class="text-2xl font-bold" id="stat-rides">...</p><p class="text-sm text-gray-500">Total Rides</p></div>
      <div class="bg-white rounded-xl p-6 text-center shadow-md hover-card"><i class="fas fa-car text-3xl mb-3" style="color:#006ad4;"></i><p class="text-2xl font-bold" id="stat-drivers">...</p><p class="text-sm text-gray-500">Available Drivers</p></div>
      <div class="bg-white rounded-xl p-6 text-center shadow-md hover-card"><i class="fas fa-clock text-3xl mb-3" style="color:#006ad4;"></i><p class="text-2xl font-bold" id="stat-pending">...</p><p class="text-sm text-gray-500">Pending Rides</p></div>
    </div>
  </div>\`
}

async function loadHomeStats() {
  try {
    const res = await apiCall('GET', '/api/admin/stats')
    if (res.success) {
      const s = res.stats
      const set = (id, v) => { const el = document.getElementById(id); if(el) el.textContent = v }
      set('stat-users', s.total_users)
      set('stat-rides', s.total_rides)
      set('stat-drivers', s.available_drivers)
      set('stat-pending', s.pending_rides)
    }
  } catch {}
}

// ── RIDE PAGE ─────────────────────────────────────────────
function renderRidePage() {
  return \`<div class="page-transition max-w-2xl mx-auto">
    <div class="text-center mb-8">
      <h1 class="text-3xl md:text-4xl font-bold text-gray-900 mb-2">Book Your <span class="gradient-text">Ride</span></h1>
      <p class="text-gray-600">AI-powered matching with nearby drivers via REST API</p>
    </div>
    <div class="bg-white rounded-2xl shadow-xl p-6 md:p-8 hover-card mb-6">
      <div class="space-y-4">
        <div class="grid md:grid-cols-2 gap-4">
          <div><label class="text-sm font-medium text-gray-700 mb-1 block">Pickup Location</label>
            <div class="relative"><i class="fas fa-map-marker-alt absolute left-3 top-3" style="color:#006ad4;"></i>
            <input id="pickup-input" type="text" value="Bole Medhanialem" class="w-full pl-10 pr-4 py-3 border rounded-xl focus:outline-none input-focus"></div></div>
          <div><label class="text-sm font-medium text-gray-700 mb-1 block">Destination</label>
            <div class="relative"><i class="fas fa-flag-checkered absolute left-3 top-3" style="color:#006ad4;"></i>
            <input id="dest-input" type="text" value="Piassa" class="w-full pl-10 pr-4 py-3 border rounded-xl focus:outline-none input-focus"></div></div>
        </div>
        \${!isLoggedIn ? '<p class="text-sm text-amber-600 bg-amber-50 p-3 rounded-lg"><i class="fas fa-info-circle mr-2"></i>Login to book a real ride. Demo mode: requests sent as passenger ID 1.</p>' : ''}
        <button id="request-ride-btn" onclick="submitRideRequest()" class="w-full text-white py-4 rounded-xl font-semibold btn-press shadow-md flex items-center justify-center gap-2 btn-primary">
          <i class="fas fa-robot"></i>Request Ride with AI
        </button>
        \${isOffline ? '<div class="mt-2 p-3 bg-yellow-100 text-yellow-800 rounded-lg text-sm text-center"><i class="fas fa-wifi mr-2"></i>Offline: ride will be queued and synced later.</div>' : ''}
      </div>
    </div>
    <div class="bg-white rounded-2xl shadow-xl p-6">
      <h3 class="font-semibold text-gray-800 mb-4 flex items-center gap-2"><i class="fas fa-car" style="color:#006ad4;"></i>Nearby Available Drivers</h3>
      <div id="nearby-drivers"><div class="text-center py-4 text-gray-400"><i class="fas fa-spinner fa-spin mr-2"></i>Loading drivers...</div></div>
    </div>
    <div id="ride-result" class="mt-6"></div>
  </div>\`
}

async function loadNearbyDrivers() {
  try {
    const res = await apiCall('GET', '/api/driver-nearby')
    const container = document.getElementById('nearby-drivers')
    if (!container) return
    if (res.success && res.available_drivers.length) {
      container.innerHTML = res.available_drivers.map(d => \`
        <div class="flex items-center justify-between p-3 bg-gray-50 rounded-lg mb-2">
          <div class="flex items-center gap-3">
            <div class="w-10 h-10 rounded-full flex items-center justify-center" style="background:rgba(0,106,212,0.1);">
              <i class="fas fa-user" style="color:#006ad4;"></i>
            </div>
            <div><p class="font-semibold text-sm">\${d.name}</p><p class="text-xs text-gray-500">\${d.vehicle || 'Vehicle'} • \${d.distance}</p></div>
          </div>
          <div class="text-right"><p class="text-sm font-bold" style="color:#006ad4;">\${d.eta}</p><p class="text-xs text-gray-400">⭐ \${d.rating}</p></div>
        </div>\`).join('')
    } else {
      container.innerHTML = '<p class="text-gray-500 text-sm py-4 text-center">No drivers available right now. Try again soon.</p>'
    }
  } catch {
    const c = document.getElementById('nearby-drivers')
    if (c) c.innerHTML = '<p class="text-red-500 text-sm py-2">Error loading drivers.</p>'
  }
}

async function submitRideRequest() {
  const pickup = document.getElementById('pickup-input')?.value?.trim()
  const dest   = document.getElementById('dest-input')?.value?.trim()
  if (!pickup || !dest) { showToast('Enter pickup and destination', 'error'); return }
  const passengerId = currentUser?.user_id ?? 1

  const btn = document.getElementById('request-ride-btn')
  btn.disabled = true; btn.innerHTML = '<i class="fas fa-spinner fa-spin mr-2"></i>Requesting...'

  if (isOffline) {
    queueOffline('ride-request', { passenger_id: passengerId, pickup_location: pickup, dropoff_location: dest })
    btn.disabled = false; btn.innerHTML = '<i class="fas fa-robot mr-2"></i>Request Ride with AI'
    return
  }

  try {
    const res = await apiCall('POST', '/api/ride-request', {
      passenger_id: passengerId, pickup_location: pickup, dropoff_location: dest
    })
    const container = document.getElementById('ride-result')
    if (res.success) {
      showToast(res.message, 'success')
      container.innerHTML = \`<div class="p-4 rounded-xl text-white" style="background:linear-gradient(135deg,#006ad4,#3a86ff);">
        <div class="flex justify-between mb-2"><span class="font-semibold">Ride #\${res.ride.ride_id}</span><span class="text-xs uppercase tracking-wide">\${res.ride.status}</span></div>
        <p class="text-sm"><i class="fas fa-map-marker-alt mr-2"></i>\${pickup} → \${dest}</p>
        <p class="text-sm mt-1"><i class="fas fa-money-bill mr-2"></i>Fare: \${res.ride.fare_estimate}</p>
        \${res.assigned_driver ? \`<p class="text-sm mt-1"><i class="fas fa-car mr-2"></i>Driver: \${res.assigned_driver.name} • arriving ~3 min</p>\` : ''}
      </div>\`
    } else {
      showToast(res.error || 'Failed to request ride', 'error')
    }
  } catch {
    showToast('Network error. Try again.', 'error')
  }
  btn.disabled = false; btn.innerHTML = '<i class="fas fa-robot mr-2"></i>Request Ride with AI'
}

// ── SCHEDULE PAGE ──────────────────────────────────────────
function renderSchedulePage() {
  return \`<div class="page-transition">
    <div class="text-center mb-12">
      <h1 class="text-4xl font-bold text-gray-900 mb-4">Transport <span class="gradient-text">Schedule</span></h1>
      <p class="text-gray-600">Live schedules pulled from the D1 database</p>
    </div>
    <div class="grid md:grid-cols-2 gap-8">
      <div class="bg-white rounded-2xl shadow-xl p-6 hover-card">
        <div class="flex items-center gap-3 mb-6"><i class="fas fa-bus text-3xl" style="color:#006ad4;"></i><h2 class="text-2xl font-bold">Bus Schedule</h2></div>
        <div id="bus-schedule-list"><div class="text-center py-8 text-gray-400"><i class="fas fa-spinner fa-spin mr-2"></i>Loading...</div></div>
      </div>
      <div class="bg-white rounded-2xl shadow-xl p-6 hover-card">
        <div class="flex items-center gap-3 mb-6"><i class="fas fa-train text-3xl" style="color:#006ad4;"></i><h2 class="text-2xl font-bold">Train Schedule</h2></div>
        <div id="train-schedule-list"><div class="text-center py-8 text-gray-400"><i class="fas fa-spinner fa-spin mr-2"></i>Loading...</div></div>
      </div>
    </div>
  </div>\`
}

async function loadSchedules() {
  const renderList = (items, containerId) => {
    const c = document.getElementById(containerId)
    if (!c) return
    if (!items.length) { c.innerHTML = '<p class="text-gray-400 text-sm">No schedules available.</p>'; return }
    c.innerHTML = items.map(s => \`
      <div class="flex justify-between p-4 bg-gray-50 rounded-xl mb-3">
        <div><p class="font-semibold">\${s.source} → \${s.destination}</p>
          <p class="text-xs text-gray-500">Departs: \${s.departure_time} • Arrives: \${s.arrival_time}</p>
          <p class="text-xs text-gray-400">Every \${s.frequency_mins} min</p>
        </div>
        <div class="text-right">
          <p class="text-sm font-bold" style="color:#006ad4;">\${s.next_departure || 'Scheduled'}</p>
          <p class="text-xs text-gray-500">\${s.fare}</p>
        </div>
      </div>\`).join('')
  }
  try {
    const [bus, train] = await Promise.all([
      apiCall('GET', '/api/bus-schedule'),
      apiCall('GET', '/api/train-schedule')
    ])
    if (bus.success) renderList(bus.schedules, 'bus-schedule-list')
    if (train.success) renderList(train.schedules, 'train-schedule-list')
  } catch {
    ['bus-schedule-list','train-schedule-list'].forEach(id => {
      const c = document.getElementById(id); if(c) c.innerHTML = '<p class="text-red-500 text-sm">Error loading schedule.</p>'
    })
  }
}

// ── DRIVERS PAGE ───────────────────────────────────────────
function renderDriversPage() {
  return \`<div class="page-transition">
    <div class="text-center mb-12">
      <h1 class="text-4xl font-bold text-gray-900 mb-4">Driver <span class="gradient-text">Dashboard</span></h1>
      <p class="text-gray-600">Update your status and view nearby requests</p>
    </div>
    <div class="grid md:grid-cols-2 gap-8">
      <div class="bg-white rounded-2xl shadow-xl p-6 hover-card">
        <h3 class="font-bold text-lg mb-4 flex items-center gap-2"><i class="fas fa-broadcast-tower" style="color:#006ad4;"></i>Update My Status</h3>
        <div class="space-y-4">
          <div><label class="block text-sm font-medium text-gray-700 mb-1">Driver ID</label>
            <input id="drv-id" type="number" value="\${currentUser?.user_id ?? 2}" class="w-full px-4 py-3 border rounded-xl focus:outline-none input-focus" placeholder="Your driver ID"></div>
          <div><label class="block text-sm font-medium text-gray-700 mb-1">Current Location</label>
            <input id="drv-loc" type="text" class="w-full px-4 py-3 border rounded-xl focus:outline-none input-focus" placeholder="e.g. Meskel Square"></div>
          <div class="flex items-center gap-3">
            <label class="text-sm font-medium text-gray-700">Available:</label>
            <label class="flex items-center gap-2 cursor-pointer">
              <input id="drv-avail" type="checkbox" checked class="w-4 h-4" style="accent-color:#006ad4;">
              <span class="text-sm text-gray-600">Yes, I'm available</span>
            </label>
          </div>
          <button onclick="updateDriverStatus()" class="w-full py-3 text-white rounded-xl font-semibold btn-press btn-primary">
            <i class="fas fa-save mr-2"></i>Update Status
          </button>
        </div>
      </div>
      <div class="bg-white rounded-2xl shadow-xl p-6 hover-card">
        <h3 class="font-bold text-lg mb-4 flex items-center gap-2"><i class="fas fa-users" style="color:#006ad4;"></i>All Available Drivers</h3>
        <div id="all-drivers-list"><div class="text-center py-8 text-gray-400"><i class="fas fa-spinner fa-spin mr-2"></i>Loading...</div></div>
      </div>
    </div>
  </div>\`
}

async function updateDriverStatus() {
  const driverId   = Number(document.getElementById('drv-id')?.value)
  const location   = document.getElementById('drv-loc')?.value?.trim()
  const avail      = document.getElementById('drv-avail')?.checked
  if (!driverId) { showToast('Driver ID required', 'error'); return }

  if (isOffline) {
    queueOffline('driver-update', { driver_id: driverId, location: location || 'Unknown', availability: avail ? 1 : 0 })
    return
  }

  const res = await apiCall('POST', '/api/driver-status', { driver_id: driverId, location, availability: avail ? 1 : 0 })
  if (res.success) showToast(res.message, 'success')
  else showToast(res.error || 'Update failed', 'error')
  loadAllDrivers()
}

async function loadAllDrivers() {
  try {
    const res = await apiCall('GET', '/api/driver-nearby')
    const c = document.getElementById('all-drivers-list')
    if (!c) return
    if (res.success && res.available_drivers.length) {
      c.innerHTML = res.available_drivers.map(d => \`
        <div class="flex items-center justify-between p-3 bg-gray-50 rounded-lg mb-2">
          <div class="flex items-center gap-3">
            <div class="w-9 h-9 rounded-full flex items-center justify-center" style="background:rgba(0,106,212,0.1);">
              <i class="fas fa-car text-sm" style="color:#006ad4;"></i>
            </div>
            <div><p class="font-semibold text-sm">\${d.name}</p><p class="text-xs text-gray-400">\${d.location}</p></div>
          </div>
          <span class="text-xs px-2 py-1 rounded-full text-white" style="background:#2A9D8F;">Available</span>
        </div>\`).join('')
    } else {
      c.innerHTML = '<p class="text-gray-400 text-sm text-center py-4">No drivers available.</p>'
    }
  } catch {}
}

// ── REGISTER PAGE ──────────────────────────────────────────
function renderRegistrationPage() {
  return \`<div class="page-transition">
    <div class="text-center mb-12">
      <h1 class="text-4xl font-bold text-gray-900 mb-4">Join <span class="gradient-text">ATS</span></h1>
      <p class="text-gray-600">Register via the REST API — data saved to D1 database</p>
    </div>
    <div class="max-w-2xl mx-auto">
      <div class="flex gap-2 mb-8 bg-gray-100 p-1 rounded-xl">
        <button id="ptab" class="reg-tab active flex-1 py-3 rounded-lg font-semibold" onclick="switchRegTab('passenger')">
          <i class="fas fa-user mr-2"></i>Passenger
        </button>
        <button id="dtab" class="reg-tab flex-1 py-3 rounded-lg font-semibold text-gray-700" onclick="switchRegTab('driver')">
          <i class="fas fa-car mr-2"></i>Driver
        </button>
      </div>

      <div id="passenger-form" class="bg-white rounded-2xl shadow-xl p-8">
        <div class="text-center mb-6">
          <div class="w-16 h-16 bg-blue-50 rounded-full flex items-center justify-center mx-auto mb-3">
            <i class="fas fa-user-plus text-2xl" style="color:#006ad4;"></i>
          </div>
          <h2 class="text-2xl font-bold">Passenger Registration</h2>
          <p class="text-gray-500 text-sm">API: POST /api/auth/register</p>
        </div>
        <div class="space-y-4">
          <div><label class="block text-sm font-medium text-gray-700 mb-1">Full Name</label>
            <div class="relative"><i class="fas fa-user absolute left-3 top-3 text-gray-400"></i>
            <input id="p-name" type="text" class="w-full pl-10 pr-4 py-3 border rounded-xl focus:outline-none input-focus" placeholder="Your full name"></div></div>
          <div><label class="block text-sm font-medium text-gray-700 mb-1">Phone Number</label>
            <div class="relative"><i class="fas fa-phone absolute left-3 top-3 text-gray-400"></i>
            <input id="p-phone" type="tel" class="w-full pl-10 pr-4 py-3 border rounded-xl focus:outline-none input-focus" placeholder="+251 91 123 4567"></div></div>
          <div><label class="block text-sm font-medium text-gray-700 mb-1">Password</label>
            <div class="relative"><i class="fas fa-lock absolute left-3 top-3 text-gray-400"></i>
            <input id="p-pass" type="password" class="w-full pl-10 pr-4 py-3 border rounded-xl focus:outline-none input-focus" placeholder="Create a password"></div></div>
          <button id="p-reg-btn" onclick="registerUser('passenger')" class="w-full py-3 text-white rounded-xl font-semibold btn-press btn-primary">
            <i class="fas fa-check-circle mr-2"></i>Register as Passenger
          </button>
        </div>
      </div>

      <div id="driver-form" class="bg-white rounded-2xl shadow-xl p-8 hidden">
        <div class="text-center mb-6">
          <div class="w-16 h-16 bg-orange-50 rounded-full flex items-center justify-center mx-auto mb-3">
            <i class="fas fa-id-card text-2xl" style="color:#F4A261;"></i>
          </div>
          <h2 class="text-2xl font-bold">Driver Registration</h2>
          <p class="text-gray-500 text-sm">API: POST /api/auth/register (role=driver)</p>
        </div>
        <div class="space-y-4">
          <div><label class="block text-sm font-medium text-gray-700 mb-1">Full Name</label>
            <div class="relative"><i class="fas fa-user absolute left-3 top-3 text-gray-400"></i>
            <input id="d-name" type="text" class="w-full pl-10 pr-4 py-3 border rounded-xl focus:outline-none input-focus" placeholder="Your full name"></div></div>
          <div><label class="block text-sm font-medium text-gray-700 mb-1">Phone Number</label>
            <div class="relative"><i class="fas fa-phone absolute left-3 top-3 text-gray-400"></i>
            <input id="d-phone" type="tel" class="w-full pl-10 pr-4 py-3 border rounded-xl focus:outline-none input-focus" placeholder="+251 91 123 4567"></div></div>
          <div><label class="block text-sm font-medium text-gray-700 mb-1">Password</label>
            <div class="relative"><i class="fas fa-lock absolute left-3 top-3 text-gray-400"></i>
            <input id="d-pass" type="password" class="w-full pl-10 pr-4 py-3 border rounded-xl focus:outline-none input-focus" placeholder="Create a password"></div></div>
          <button id="d-reg-btn" onclick="registerUser('driver')" class="w-full py-3 text-white rounded-xl font-semibold btn-press" style="background:#F4A261;">
            <i class="fas fa-paper-plane mr-2"></i>Submit Driver Application
          </button>
        </div>
      </div>

      <div class="mt-8 text-center">
        <button onclick="showLoginModal()" class="w-full py-3 border-2 rounded-xl font-semibold btn-press flex items-center justify-center gap-2" style="border-color:#006ad4;color:#006ad4;">
          <i class="fas fa-sign-in-alt"></i>Already have an account? Login
        </button>
        <p class="text-xs text-gray-400 mt-3">Demo login: 251911123456 / demo123</p>
      </div>
    </div>
  </div>\`
}

async function registerUser(role) {
  const prefix = role === 'passenger' ? 'p' : 'd'
  const name  = document.getElementById(\`\${prefix}-name\`)?.value?.trim()
  const phone = document.getElementById(\`\${prefix}-phone\`)?.value?.trim()
  const pass  = document.getElementById(\`\${prefix}-pass\`)?.value?.trim()
  if (!name || !phone || !pass) { showToast('All fields are required', 'error'); return }

  const btn = document.getElementById(\`\${prefix}-reg-btn\`)
  btn.disabled = true; btn.textContent = 'Registering...'

  if (isOffline) {
    queueOffline('registration', { name, phone, password: pass, role })
    btn.disabled = false
    btn.innerHTML = \`<i class="fas fa-check-circle mr-2"></i>Register as \${role === 'passenger' ? 'Passenger' : 'Driver'}\`
    return
  }

  try {
    const res = await apiCall('POST', '/api/auth/register', { name, phone, password: pass, role })
    if (res.success) {
      showToast(res.message, 'success')
      setTimeout(() => showLoginModal(), 1200)
    } else {
      showToast(res.error || 'Registration failed', 'error')
    }
  } catch { showToast('Network error', 'error') }
  btn.disabled = false
  btn.innerHTML = \`<i class="fas fa-check-circle mr-2"></i>Register as \${role === 'passenger' ? 'Passenger' : 'Driver'}\`
}

function switchRegTab(tab) {
  const pf = document.getElementById('passenger-form')
  const df = document.getElementById('driver-form')
  const pt = document.getElementById('ptab')
  const dt = document.getElementById('dtab')
  if (tab === 'passenger') {
    pf?.classList.remove('hidden'); df?.classList.add('hidden')
    pt?.classList.add('active'); dt?.classList.remove('active')
    pt?.classList.add('bg-[#006ad4]','text-white'); dt?.classList.remove('bg-[#006ad4]','text-white')
  } else {
    df?.classList.remove('hidden'); pf?.classList.add('hidden')
    dt?.classList.add('active'); pt?.classList.remove('active')
    dt?.classList.add('bg-[#F4A261]','text-white'); pt?.classList.remove('bg-[#006ad4]','text-white')
    pt?.classList.add('text-gray-700')
  }
}

// ── ADMIN PAGE ─────────────────────────────────────────────
function renderAdminPage() {
  return \`<div class="page-transition">
    <div class="text-center mb-12">
      <h1 class="text-4xl font-bold text-gray-900 mb-4"><i class="fas fa-cog gradient-text mr-2"></i>Admin <span class="gradient-text">Dashboard</span></h1>
      <p class="text-gray-600">Developer / Admin view — offline queue, stats, API test panel</p>
    </div>

    <!-- Stats Row -->
    <div class="grid grid-cols-2 md:grid-cols-5 gap-4 mb-8" id="admin-stats">
      \${['total_users','total_rides','available_drivers','pending_rides','unsynced_queue'].map((k,i) => \`
        <div class="bg-white rounded-xl p-4 text-center shadow hover-card">
          <p class="text-2xl font-bold text-gray-800" id="adm-\${k}">...</p>
          <p class="text-xs text-gray-500 mt-1">\${['Total Users','Total Rides','Avail. Drivers','Pending Rides','Unsynced Queue'][i]}</p>
        </div>\`).join('')}
    </div>

    <!-- Offline Queue + Force Sync -->
    <div class="grid md:grid-cols-2 gap-8 mb-8">
      <div class="bg-white rounded-2xl shadow-xl p-6">
        <div class="flex items-center justify-between mb-4">
          <h3 class="font-bold text-lg"><i class="fas fa-database mr-2" style="color:#006ad4;"></i>Offline Queue</h3>
          <button onclick="loadAdminData()" class="text-xs px-3 py-1 border rounded-lg hover:bg-gray-50" style="border-color:#006ad4;color:#006ad4;">Refresh</button>
        </div>
        <div id="queue-list" class="space-y-2 max-h-64 overflow-y-auto">
          <div class="text-center py-4 text-gray-400"><i class="fas fa-spinner fa-spin mr-2"></i>Loading...</div>
        </div>
      </div>
      <div class="bg-white rounded-2xl shadow-xl p-6">
        <h3 class="font-bold text-lg mb-4"><i class="fas fa-sync mr-2" style="color:#006ad4;"></i>Actions</h3>
        <div class="space-y-3">
          <button onclick="forceSync()" class="w-full py-3 text-white rounded-xl font-semibold btn-press btn-primary">
            <i class="fas fa-cloud-upload-alt mr-2"></i>Force Sync All Unsynced
          </button>
          <button onclick="syncOfflineQueue()" class="w-full py-3 border-2 rounded-xl font-semibold btn-press" style="border-color:#2A9D8F;color:#2A9D8F;">
            <i class="fas fa-mobile-alt mr-2"></i>Sync Local Browser Queue (\${offlineQueue.length} items)
          </button>
          <a href="/api/health" target="_blank" class="block w-full py-3 border-2 rounded-xl font-semibold text-center" style="border-color:#6b7280;color:#6b7280;">
            <i class="fas fa-heartbeat mr-2"></i>API Health Check
          </a>
          <a href="/api/admin/stats" target="_blank" class="block w-full py-3 border-2 rounded-xl font-semibold text-center" style="border-color:#6b7280;color:#6b7280;">
            <i class="fas fa-chart-bar mr-2"></i>Raw Stats JSON
          </a>
        </div>
      </div>
    </div>

    <!-- Recent Rides -->
    <div class="bg-white rounded-2xl shadow-xl p-6 mb-8">
      <h3 class="font-bold text-lg mb-4"><i class="fas fa-list mr-2" style="color:#006ad4;"></i>Recent Rides</h3>
      <div id="recent-rides" class="overflow-x-auto">
        <div class="text-center py-4 text-gray-400"><i class="fas fa-spinner fa-spin mr-2"></i>Loading...</div>
      </div>
    </div>

    <!-- API Test Panel -->
    <div class="bg-white rounded-2xl shadow-xl p-6">
      <h3 class="font-bold text-lg mb-4"><i class="fas fa-terminal mr-2" style="color:#006ad4;"></i>Quick API Test</h3>
      <div class="grid md:grid-cols-2 gap-4">
        \${[
          {label:'GET /api/bus-schedule', method:'GET', path:'/api/bus-schedule'},
          {label:'GET /api/train-schedule', method:'GET', path:'/api/train-schedule'},
          {label:'GET /api/driver-nearby', method:'GET', path:'/api/driver-nearby'},
          {label:'GET /api/admin/users', method:'GET', path:'/api/admin/users'},
        ].map(e => \`<button onclick='testApi("\${e.method}","\${e.path}")' class="py-2 px-4 border rounded-lg text-sm text-left hover:bg-gray-50 flex items-center gap-2">
          <span class="api-badge method-\${e.method.toLowerCase()}">\${e.method}</span>\${e.label}
        </button>\`).join('')}
      </div>
      <div id="api-test-result" class="mt-4 bg-gray-900 rounded-xl p-4 text-green-400 text-xs font-mono max-h-48 overflow-y-auto hidden"></div>
    </div>
  </div>\`
}

async function testApi(method, path) {
  const box = document.getElementById('api-test-result')
  box.classList.remove('hidden')
  box.textContent = 'Fetching...'
  try {
    const res = await apiCall(method, path)
    box.textContent = JSON.stringify(res, null, 2)
  } catch (e) {
    box.textContent = 'Error: ' + e.message
  }
}

async function forceSync() {
  const res = await apiCall('POST', '/api/force-sync')
  if (res.success) { showToast(res.message, 'success'); loadAdminData() }
  else showToast(res.error || 'Force sync failed', 'error')
}

async function loadAdminData() {
  try {
    const [stats, queue] = await Promise.all([
      apiCall('GET', '/api/admin/stats'),
      apiCall('GET', '/api/offline-queue')
    ])

    if (stats.success) {
      const s = stats.stats
      Object.entries(s).forEach(([k, v]) => {
        const el = document.getElementById('adm-' + k); if(el) el.textContent = v
      })
      // recent rides
      const rr = document.getElementById('recent-rides')
      if (rr && stats.recent_rides?.length) {
        rr.innerHTML = \`<table class="w-full text-sm">
          <thead><tr class="text-left text-gray-500 border-b">
            <th class="pb-2">ID</th><th class="pb-2">Passenger</th><th class="pb-2">Route</th><th class="pb-2">Driver</th><th class="pb-2">Status</th><th class="pb-2">Fare</th>
          </tr></thead>
          <tbody>\${stats.recent_rides.map(r => \`<tr class="border-b border-gray-50 hover:bg-gray-50">
            <td class="py-2">#\${r.ride_id}</td>
            <td class="py-2">\${r.passenger||'—'}</td>
            <td class="py-2 text-xs">\${r.pickup_location} → \${r.dropoff_location}</td>
            <td class="py-2">\${r.driver||'—'}</td>
            <td class="py-2"><span class="px-2 py-0.5 rounded-full text-xs \${r.status==='completed'?'bg-green-100 text-green-700':r.status==='pending'?'bg-yellow-100 text-yellow-700':'bg-blue-100 text-blue-700'}">\${r.status}</span></td>
            <td class="py-2">\${r.fare_estimate}</td>
          </tr>\`).join('')}</tbody>
        </table>\`
      } else if (rr) rr.innerHTML = '<p class="text-gray-400 text-sm">No rides yet.</p>'
    }

    if (queue.success) {
      const ql = document.getElementById('queue-list')
      if (!ql) return
      if (!queue.queue.length) { ql.innerHTML = '<p class="text-gray-400 text-sm text-center py-4">Queue is empty</p>'; return }
      ql.innerHTML = queue.queue.map(q => \`
        <div class="flex items-center justify-between p-2 bg-gray-50 rounded-lg text-sm">
          <div>
            <span class="font-medium">#\${q.queue_id}</span>
            <span class="ml-2 text-xs text-gray-500">\${q.data_type}</span>
          </div>
          <span class="text-xs px-2 py-0.5 rounded-full \${q.synced ? 'bg-green-100 text-green-700' : 'bg-yellow-100 text-yellow-700'}">\${q.synced ? 'Synced' : 'Pending'}</span>
        </div>\`).join('')
    }
  } catch {}
}

// ── ABOUT PAGE ─────────────────────────────────────────────
function renderAboutPage() {
  return \`<div class="page-transition">
    <div class="text-center mb-12">
      <h1 class="text-4xl font-bold text-gray-900 mb-4">About <span class="gradient-text">ATS</span></h1>
      <p class="text-lg text-gray-600 max-w-2xl mx-auto">Ethiopia's first AI-powered, offline-capable transport platform with a full REST API backend.</p>
    </div>
    <div class="grid md:grid-cols-2 gap-8 mb-12">
      <div class="space-y-6">
        <div class="bg-white rounded-2xl p-6 shadow-lg hover-card">
          <div class="flex items-center gap-3 mb-3"><div class="w-10 h-10 rounded-full flex items-center justify-center" style="background:rgba(0,106,212,0.1);"><i class="fas fa-server" style="color:#006ad4;"></i></div><h3 class="font-bold text-lg">Backend Stack</h3></div>
          <ul class="text-gray-600 space-y-1 text-sm">
            <li><i class="fas fa-check text-green-500 mr-2"></i><strong>Hono</strong> — Ultra-fast edge framework</li>
            <li><i class="fas fa-check text-green-500 mr-2"></i><strong>Cloudflare Workers</strong> — Serverless runtime</li>
            <li><i class="fas fa-check text-green-500 mr-2"></i><strong>D1 Database</strong> — SQLite at the edge</li>
            <li><i class="fas fa-check text-green-500 mr-2"></i><strong>REST APIs</strong> — Full CRUD endpoints</li>
            <li><i class="fas fa-check text-green-500 mr-2"></i><strong>JWT-ready Auth</strong> — Token-based login</li>
          </ul>
        </div>
        <div class="bg-white rounded-2xl p-6 shadow-lg hover-card">
          <div class="flex items-center gap-3 mb-3"><div class="w-10 h-10 rounded-full flex items-center justify-center" style="background:rgba(0,106,212,0.1);"><i class="fas fa-database" style="color:#006ad4;"></i></div><h3 class="font-bold text-lg">Database Schema</h3></div>
          <div class="font-mono text-xs text-gray-600 space-y-1">
            <p>📋 <strong>users</strong> — passengers & drivers</p>
            <p>🚖 <strong>ride_requests</strong> — all rides</p>
            <p>🚗 <strong>driver_status</strong> — real-time locations</p>
            <p>🕐 <strong>schedules</strong> — bus & train routes</p>
            <p>📦 <strong>offline_queue</strong> — unsynced actions</p>
          </div>
        </div>
      </div>
      <div class="rounded-2xl p-8 shadow-xl text-white" style="background:linear-gradient(135deg,#006ad4,#3a86ff);">
        <div class="text-center mb-6"><i class="fas fa-robot text-5xl mb-4"></i><h3 class="text-2xl font-bold">Full API Coverage</h3></div>
        <div class="space-y-3">
          \${[
            ['fa-key','Auth APIs','Register, login, token generation'],
            ['fa-taxi','Ride APIs','Request, track, update status'],
            ['fa-car','Driver APIs','Status updates, nearby search'],
            ['fa-calendar','Schedule APIs','Bus & train timetables'],
            ['fa-sync','Offline Sync','Queue & force-sync endpoints'],
            ['fa-cog','Admin APIs','Stats, user list, queue viewer']
          ].map(([icon,title,desc]) => \`
            <div class="flex gap-3"><i class="fas \${icon} text-yellow-300 mt-1 w-5"></i>
            <div><p class="font-semibold text-sm">\${title}</p><p class="text-xs text-blue-100">\${desc}</p></div></div>
          \`).join('')}
        </div>
      </div>
    </div>
  </div>\`
}

// ═══════════════ ROUTER ═══════════════════════════════════
function renderCurrentPage() {
  const c = document.getElementById('page-container')
  switch (currentPage) {
    case 'home':     c.innerHTML = renderHomePage();         setTimeout(loadHomeStats, 100); break
    case 'about':    c.innerHTML = renderAboutPage();        break
    case 'ride':     c.innerHTML = renderRidePage();         setTimeout(loadNearbyDrivers, 100); break
    case 'schedule': c.innerHTML = renderSchedulePage();     setTimeout(loadSchedules, 100); break
    case 'drivers':  c.innerHTML = renderDriversPage();      setTimeout(loadAllDrivers, 100); break
    case 'register': c.innerHTML = renderRegistrationPage(); break
    case 'admin':    c.innerHTML = renderAdminPage();        setTimeout(loadAdminData, 100); break
    default:         c.innerHTML = renderHomePage();         setTimeout(loadHomeStats, 100)
  }
}

function showPage(page) {
  currentPage = page
  document.querySelectorAll('.nav-link').forEach(l =>
    l.getAttribute('data-page') === page
      ? l.classList.add('nav-active')
      : l.classList.remove('nav-active')
  )
  renderCurrentPage()
  window.scrollTo({ top: 0, behavior: 'smooth' })
}

function closeMobile() { document.getElementById('mobile-menu')?.classList.add('hidden') }

// Mobile menu
document.getElementById('mobile-menu-btn')?.addEventListener('click', () =>
  document.getElementById('mobile-menu')?.classList.toggle('hidden')
)

// Network detection
window.addEventListener('online',  () => { if (isOffline) toggleOfflineMode() })
window.addEventListener('offline', () => { if (!isOffline) toggleOfflineMode() })

// Restore session
const saved = localStorage.getItem('ats_user')
if (saved) { try { currentUser = JSON.parse(saved); isLoggedIn = true } catch {} }

// Boot
renderCurrentPage()
updateNavForLogin()

// Expose globals
Object.assign(window, {
  showPage, showLoginModal, closeLoginModal, handleLogin, logout,
  toggleOfflineMode, updateDriverStatus, submitRideRequest,
  registerUser, switchRegTab, forceSync, testApi, loadAdminData, syncOfflineQueue
})
</script>
</body>
</html>`
}

export default app
