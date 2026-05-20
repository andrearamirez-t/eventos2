import express from 'express';
import { createServer as createViteServer } from 'vite';
import Database from 'better-sqlite3';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = 3000;
const JWT_SECRET = process.env.JWT_SECRET || 'super-secret-key-change-in-prod';

app.use(express.json({ limit: '50mb' }));
app.use(express.urlencoded({ limit: '50mb', extended: true }));

// Initialize SQLite Database
const db = new Database('database.sqlite');

// Create tables
db.exec(`
  CREATE TABLE IF NOT EXISTS companies (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    logo_url TEXT,
    primary_color TEXT DEFAULT '#2563eb',
    description TEXT,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
  );

  CREATE TABLE IF NOT EXISTS users (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    company_id INTEGER,
    email TEXT UNIQUE NOT NULL,
    password TEXT,
    name TEXT,
    role TEXT DEFAULT 'user', -- 'user', 'admin', 'super_admin'
    google_id TEXT UNIQUE,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY(company_id) REFERENCES companies(id)
  );

  CREATE TABLE IF NOT EXISTS events (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    company_id INTEGER NOT NULL,
    name TEXT NOT NULL,
    description TEXT,
    date TEXT,
    location TEXT,
    floor_plan_data TEXT, -- Base64 or SVG data
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY(company_id) REFERENCES companies(id)
  );

  CREATE TABLE IF NOT EXISTS stations (
    id TEXT PRIMARY KEY, -- QR Code content
    event_id INTEGER NOT NULL,
    name TEXT NOT NULL,
    description TEXT,
    focus TEXT,
    color TEXT,
    x REAL,
    y REAL,
    w REAL,
    h REAL,
    rotation REAL DEFAULT 0,
    shape_type TEXT DEFAULT 'rect',
    points TEXT,
    trivia_config TEXT, -- JSON for quiz: { questions: [{ q, options, correct }] }
    FOREIGN KEY(event_id) REFERENCES events(id)
  );

  CREATE TABLE IF NOT EXISTS registration_fields (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    event_id INTEGER NOT NULL,
    label TEXT NOT NULL,
    field_type TEXT NOT NULL, -- 'text', 'email', 'select', 'phone'
    options TEXT, -- JSON array of strings for 'select'
    correct_answer TEXT, -- The expected answer(s)
    is_required INTEGER DEFAULT 0,
    order_index INTEGER DEFAULT 0,
    FOREIGN KEY(event_id) REFERENCES events(id)
  );

  CREATE TABLE IF NOT EXISTS registration_settings (
    event_id INTEGER PRIMARY KEY,
    title TEXT,
    description TEXT,
    header_image_url TEXT,
    bg_color TEXT DEFAULT '#f8fafc',
    text_color TEXT DEFAULT '#1e293b',
    accent_color TEXT DEFAULT '#4f46e5',
    bg_image_url TEXT,
    bg_layout TEXT DEFAULT 'banner', -- 'banner' or 'full'
    font_family TEXT DEFAULT 'Inter',
    title_style TEXT, -- JSON: {bold: boolean, italic: boolean, underline: boolean}
    desc_style TEXT, -- JSON: {bold: boolean, italic: boolean, underline: boolean}
    is_graded INTEGER DEFAULT 0,
    FOREIGN KEY(event_id) REFERENCES events(id)
  );

  CREATE TABLE IF NOT EXISTS attendees (
    id TEXT PRIMARY KEY, -- Unique ID for QR code
    event_id INTEGER NOT NULL,
    name TEXT,
    email TEXT,
    data TEXT, -- JSON string of all field answers
    is_checked_in INTEGER DEFAULT 0,
    checked_in_at DATETIME,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY(event_id) REFERENCES events(id)
  );

  CREATE TABLE IF NOT EXISTS visits (
    user_id INTEGER,
    station_id TEXT,
    event_id INTEGER,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY(user_id, station_id, event_id),
    FOREIGN KEY(user_id) REFERENCES users(id),
    FOREIGN KEY(station_id) REFERENCES stations(id),
    FOREIGN KEY(event_id) REFERENCES events(id)
  );

  CREATE TABLE IF NOT EXISTS trivia_results (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER,
    station_id TEXT,
    event_id INTEGER,
    score INTEGER,
    total_questions INTEGER,
    time_taken REAL, -- Time in seconds
    details TEXT, -- JSON string of answers
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY(user_id) REFERENCES users(id),
    FOREIGN KEY(station_id) REFERENCES stations(id),
    FOREIGN KEY(event_id) REFERENCES events(id)
  );
`);

// Migrations for existing tables
try {
  db.prepare('ALTER TABLE trivia_results ADD COLUMN time_taken REAL').run();
} catch (e) {}
try {
  db.prepare('ALTER TABLE users ADD COLUMN company_id INTEGER REFERENCES companies(id)').run();
  console.log('Added company_id column to users table');
} catch (e) {}

try {
  db.prepare('ALTER TABLE attendees ADD COLUMN name TEXT').run();
} catch (e) {}

try {
  db.prepare('ALTER TABLE attendees ADD COLUMN email TEXT').run();
} catch (e) {}

try {
  db.prepare('ALTER TABLE stations ADD COLUMN rotation REAL DEFAULT 0').run();
  console.log('Added rotation column to stations table');
} catch (e) {}

try {
  db.prepare('ALTER TABLE stations ADD COLUMN points TEXT').run();
  console.log('Added points column to stations table');
} catch (e) {}

try {
  db.prepare('ALTER TABLE events ADD COLUMN date TEXT').run();
} catch (e) {}

try {
  db.prepare('ALTER TABLE events ADD COLUMN location TEXT').run();
} catch (e) {}

try {
  db.prepare('ALTER TABLE stations ADD COLUMN trivia_config TEXT').run();
} catch (e) {}

try {
  db.prepare('ALTER TABLE registration_fields ADD COLUMN correct_answer TEXT').run();
} catch (e) {}

try {
  db.prepare('ALTER TABLE registration_settings ADD COLUMN is_graded INTEGER DEFAULT 0').run();
} catch (e) {}

try {
  db.prepare('ALTER TABLE registration_settings ADD COLUMN bg_image_url TEXT').run();
} catch (e) {}

try {
  db.prepare('ALTER TABLE registration_settings ADD COLUMN bg_layout TEXT DEFAULT "banner"').run();
} catch (e) {}

try {
  db.prepare('ALTER TABLE attendees ADD COLUMN score REAL DEFAULT 0').run();
} catch (e) {}

// Create default super admin if not exists
const superAdmins = ['superadmin@eventos.com', 'arkantos94@gmail.com'];
superAdmins.forEach(email => {
  const adminExists = db.prepare('SELECT * FROM users WHERE email = ?').get(email);
  if (!adminExists) {
    const hash = bcrypt.hashSync('super123', 10);
    db.prepare('INSERT INTO users (email, password, name, role) VALUES (?, ?, ?, ?)').run(email, hash, 'Super Admin', 'super_admin');
  } else {
    // Force role to super_admin for these emails
    db.prepare('UPDATE users SET role = ? WHERE email = ?').run('super_admin', email);
  }
});

// Middleware to verify JWT
const authenticateToken = (req: any, res: any, next: any) => {
  const authHeader = req.headers['authorization'];
  const token = authHeader && authHeader.split(' ')[1];

  if (!token) return res.status(401).json({ error: 'No token provided' });

  jwt.verify(token, JWT_SECRET, (err: any, user: any) => {
    if (err) return res.status(403).json({ error: 'Invalid token' });
    req.user = user;
    next();
  });
};

const isAdmin = (req: any, res: any, next: any) => {
  if (req.user?.role !== 'admin' && req.user?.role !== 'super_admin') {
    return res.status(403).json({ error: 'Admin access required' });
  }
  next();
};

const isSuperAdmin = (req: any, res: any, next: any) => {
  if (req.user?.role !== 'super_admin') {
    return res.status(403).json({ error: 'Super Admin access required' });
  }
  next();
};

// --- API ROUTES ---

// Auth: Login
app.post('/api/auth/login', (req, res) => {
  const { email, password } = req.body;
  const user = db.prepare('SELECT * FROM users WHERE email = ?').get(email) as any;
  
  if (!user || !user.password) {
    return res.status(400).json({ error: 'Credenciales inválidas' });
  }

  const validPassword = bcrypt.compareSync(password, user.password);
  if (!validPassword) {
    return res.status(400).json({ error: 'Credenciales inválidas' });
  }

  const token = jwt.sign({ id: user.id, email: user.email, role: user.role, companyId: user.company_id }, JWT_SECRET, { expiresIn: '24h' });
  res.json({ token, user: { id: user.id, email: user.email, name: user.name, role: user.role, companyId: user.company_id } });
});

// Auth: Register
app.post('/api/auth/register', (req, res) => {
  const { email, password, name } = req.body;
  if (!email || !password || !name) {
    return res.status(400).json({ error: 'Nombre, correo y contraseña son requeridos' });
  }

  const existing = db.prepare('SELECT id FROM users WHERE email = ?').get(email);
  if (existing) return res.status(400).json({ error: 'Ya existe una cuenta con ese correo' });

  const hash = bcrypt.hashSync(password, 10);
  const result = db.prepare('INSERT INTO users (email, password, name, role) VALUES (?, ?, ?, ?)').run(email, hash, name, 'user');
  const user = { id: result.lastInsertRowid, email, name, role: 'user', companyId: null };

  const token = jwt.sign({ id: user.id, email, role: 'user', companyId: null }, JWT_SECRET, { expiresIn: '24h' });
  res.json({ token, user });
});

// Auth: Get Current User
app.get('/api/auth/me', authenticateToken, (req: any, res) => {
  const user = db.prepare('SELECT * FROM users WHERE id = ?').get(req.user.id) as any;
  if (!user) return res.status(404).json({ error: 'Usuario no encontrado' });
  res.json({ 
    user: { 
      id: user.id, 
      email: user.email, 
      name: user.name, 
      role: user.role, 
      companyId: user.company_id 
    } 
  });
});

// Super Admin: Companies
app.get('/api/super/companies', authenticateToken, isSuperAdmin, (req, res) => {
  const companies = db.prepare('SELECT * FROM companies ORDER BY created_at DESC').all();
  res.json(companies);
});

app.post('/api/super/companies', authenticateToken, isSuperAdmin, (req, res) => {
  const { name, description, logoUrl, primaryColor } = req.body;
  const result = db.prepare('INSERT INTO companies (name, description, logo_url, primary_color) VALUES (?, ?, ?, ?)').run(name, description, logoUrl, primaryColor);
  res.json({ id: result.lastInsertRowid, name, description, logoUrl, primaryColor });
});

app.post('/api/super/users', authenticateToken, isSuperAdmin, (req, res) => {
  const { email, password, name, role, companyId } = req.body;
  const hash = bcrypt.hashSync(password, 10);
  const result = db.prepare('INSERT INTO users (email, password, name, role, company_id) VALUES (?, ?, ?, ?, ?)').run(email, hash, name, role, companyId);
  res.json({ id: result.lastInsertRowid, email, name, role, companyId });
});

// Admin: Events & Stations
app.get('/api/proxy-image', async (req, res) => {
  const imageUrl = req.query.url as string;
  if (!imageUrl) return res.status(400).json({ error: 'URL is required' });
  
  try {
    const response = await fetch(imageUrl);
    if (!response.ok) throw new Error(`Failed to fetch image: ${response.statusText}`);
    
    const contentType = response.headers.get('content-type');
    const buffer = await response.arrayBuffer();
    
    if (contentType) res.setHeader('Content-Type', contentType);
    res.send(Buffer.from(buffer));
  } catch (error) {
    console.error('Error proxying image:', error);
    res.status(500).json({ error: 'Error fetching image' });
  }
});

app.get('/api/admin/events', authenticateToken, isAdmin, (req: any, res) => {
  const { companyId } = req.query;
  let query = 'SELECT * FROM events';
  let params = [];

  if (req.user.role === 'super_admin') {
    if (companyId) {
      query += ' WHERE company_id = ?';
      params.push(companyId);
    }
  } else {
    query += ' WHERE company_id = ?';
    params.push(req.user.companyId);
  }
  
  const events = db.prepare(query + ' ORDER BY created_at DESC').all(...params);
  res.json(events);
});

app.post('/api/admin/events', authenticateToken, isAdmin, (req: any, res) => {
  const { name, description, date, location, floorPlanData } = req.body;
  const companyId = req.user.companyId || req.body.companyId; // Super admin can pass companyId
  if (!companyId) return res.status(400).json({ error: 'companyId is required' });
  const result = db.prepare('INSERT INTO events (company_id, name, description, date, location, floor_plan_data) VALUES (?, ?, ?, ?, ?, ?)').run(companyId, name, description, date || null, location || null, floorPlanData);
  res.json({ id: result.lastInsertRowid, companyId, name, description, floorPlanData });
});

app.patch('/api/admin/events/:eventId', authenticateToken, isAdmin, (req: any, res) => {
  const { name, description, date, location, floorPlanData } = req.body;
  const eventId = req.params.eventId;
  
  db.prepare(`
    UPDATE events SET 
      name = COALESCE(?, name),
      description = COALESCE(?, description),
      date = COALESCE(?, date),
      location = COALESCE(?, location),
      floor_plan_data = COALESCE(?, floor_plan_data)
    WHERE id = ?
  `).run(name, description, date, location, floorPlanData, eventId);
  
  res.json({ success: true });
});

app.get('/api/admin/events/:eventId/stations', authenticateToken, isAdmin, (req, res) => {
  const stations = db.prepare('SELECT * FROM stations WHERE event_id = ?').all(req.params.eventId) as any[];
  const parsedStations = stations.map(s => ({
    ...s,
    points: s.points ? JSON.parse(s.points) : undefined,
    trivia_config: s.trivia_config ? JSON.parse(s.trivia_config) : undefined
  }));
  res.json(parsedStations);
});

app.post('/api/admin/stations', authenticateToken, isAdmin, (req, res) => {
  const { id, eventId, name, description, focus, color, x, y, w, h, rotation, shape_type, points, trivia_config } = req.body;
  const pointsStr = points ? JSON.stringify(points) : null;
  const triviaConfigStr = trivia_config ? JSON.stringify(trivia_config) : null;
  db.prepare('REPLACE INTO stations (id, event_id, name, description, focus, color, x, y, w, h, rotation, shape_type, points, trivia_config) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)').run(
    id, eventId, name, description, focus, color, x, y, w, h, rotation || 0, shape_type || 'rect', pointsStr, triviaConfigStr
  );
  res.json({ id, eventId, name, description });
});

// Regular User: Current data
app.get('/api/events/active', authenticateToken, (req: any, res) => {
  if (!req.user.companyId) return res.json([]);
  const events = db.prepare('SELECT * FROM events WHERE company_id = ? ORDER BY created_at DESC LIMIT 1').all(req.user.companyId);
  res.json(events);
});

app.get('/api/events/:eventId/data', authenticateToken, (req: any, res) => {
  const event = db.prepare('SELECT * FROM events WHERE id = ?').get(req.params.eventId) as any;
  if (!event) return res.status(404).json({ error: 'Event not found' });
  
  const stations = db.prepare('SELECT * FROM stations WHERE event_id = ?').all(req.params.eventId) as any[];
  const parsedStations = stations.map(s => ({
    ...s,
    points: s.points ? JSON.parse(s.points) : undefined,
    trivia_config: s.trivia_config ? JSON.parse(s.trivia_config) : undefined
  }));
  const visits = db.prepare('SELECT station_id FROM visits WHERE user_id = ? AND event_id = ?').all(req.user.id, req.params.eventId);
  
  const company = db.prepare('SELECT * FROM companies WHERE id = ?').get(event.company_id);
  
  res.json({ event, stations: parsedStations, visits: visits.map((v: any) => v.station_id), company });
});

// Visits: Record visit
app.post('/api/visits', authenticateToken, (req: any, res) => {
  const { stationId, eventId } = req.body;
  if (!stationId || !eventId) return res.status(400).json({ error: 'stationId and eventId are required' });

  try {
    db.prepare('INSERT INTO visits (user_id, station_id, event_id) VALUES (?, ?, ?)').run(req.user.id, stationId, eventId);
    res.json({ success: true });
  } catch (error: any) {
    if (error.code === 'SQLITE_CONSTRAINT_UNIQUE') {
      res.status(400).json({ error: 'Ya visitaste esta estación' });
    } else {
      res.status(500).json({ error: 'Error al registrar visita' });
    }
  }
});

// Trivia: Submit results
app.post('/api/user/events/:eventId/stations/:stationId/trivia/submit', authenticateToken, (req: any, res) => {
  const { score, totalQuestions, details, timeTaken } = req.body;
  const { eventId, stationId } = req.params;

  try {
    db.prepare(`
      INSERT INTO trivia_results (user_id, station_id, event_id, score, total_questions, time_taken, details)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `).run(req.user.id, stationId, eventId, score, totalQuestions, timeTaken, JSON.stringify(details));
    res.json({ success: true });
  } catch (error) {
    console.error('Trivia submission error:', error);
    res.status(500).json({ error: 'Error al enviar resultados del trivia' });
  }
});

app.get('/api/admin/events/:eventId/stations/:stationId/trivia/ranking', authenticateToken, isAdmin, (req, res) => {
  const ranking = db.prepare(`
    SELECT t.*, u.name as user_name, u.email as user_email
    FROM trivia_results t
    JOIN users u ON t.user_id = u.id
    WHERE t.event_id = ? AND t.station_id = ?
    ORDER BY t.score DESC, t.time_taken ASC
  `).all(req.params.eventId, req.params.stationId);
  res.json(ranking);
});

app.get('/api/user/trivia-scores', authenticateToken, (req: any, res) => {
  const scores = db.prepare(`
    SELECT t.*, s.name as station_name 
    FROM trivia_results t 
    JOIN stations s ON t.station_id = s.id 
    WHERE t.user_id = ?
  `).all(req.user.id);
  res.json(scores);
});

// Registration & Attendance
app.get('/api/public/events/:eventId/registration-config', (req, res) => {
  const event = db.prepare('SELECT id, name, description FROM events WHERE id = ?').get(req.params.eventId) as any;
  if (!event) return res.status(404).json({ error: 'Evento no encontrado' });
  
  const fields = db.prepare('SELECT * FROM registration_fields WHERE event_id = ? ORDER BY order_index ASC').all(req.params.eventId);
  const settings = db.prepare('SELECT * FROM registration_settings WHERE event_id = ?').get(req.params.eventId) as any;
  const defaultSettings = {
    title: event.name,
    description: event.description,
    bg_color: '#f8fafc',
    text_color: '#1e293b',
    accent_color: '#4f46e5',
    font_family: 'Inter',
    header_image_url: '',
    bg_image_url: '',
    bg_layout: 'banner',
    title_style: JSON.stringify({ bold: true, italic: false, underline: false }),
    desc_style: JSON.stringify({ bold: false, italic: false, underline: false }),
    is_graded: 0
  };

  const finalSettings = settings ? {
    ...settings,
    title_style: JSON.parse(settings.title_style || '{}'),
    desc_style: JSON.parse(settings.desc_style || '{}'),
    is_graded: !!settings.is_graded
  } : {
    ...defaultSettings,
    title_style: JSON.parse(defaultSettings.title_style),
    desc_style: JSON.parse(defaultSettings.desc_style),
    is_graded: !!defaultSettings.is_graded
  };
  
  res.json({ event, fields, settings: finalSettings });
});

app.post('/api/admin/events/:eventId/registration-settings', authenticateToken, isAdmin, (req, res) => {
  const { title, description, header_image_url, bg_color, text_color, accent_color, bg_image_url, bg_layout, font_family, title_style, desc_style, is_graded } = req.body;
  const eventId = req.params.eventId;
  
  db.prepare(`
    INSERT INTO registration_settings (
      event_id, title, description, header_image_url, bg_color, text_color, accent_color, bg_image_url, bg_layout, font_family, title_style, desc_style, is_graded
    )
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    ON CONFLICT(event_id) DO UPDATE SET
      title = excluded.title,
      description = excluded.description,
      header_image_url = excluded.header_image_url,
      bg_color = excluded.bg_color,
      text_color = excluded.text_color,
      accent_color = excluded.accent_color,
      bg_image_url = excluded.bg_image_url,
      bg_layout = excluded.bg_layout,
      font_family = excluded.font_family,
      title_style = excluded.title_style,
      desc_style = excluded.desc_style,
      is_graded = excluded.is_graded
  `).run(
    eventId, title, description, header_image_url, bg_color, text_color, accent_color, bg_image_url, bg_layout, font_family, 
    JSON.stringify(title_style || {}), JSON.stringify(desc_style || {}), is_graded ? 1 : 0
  );
  
  res.json({ success: true });
});

app.post('/api/public/events/:eventId/register', (req, res) => {
  const { name, email, data, score } = req.body;
  const eventId = req.params.eventId;
  const attendeeId = Math.random().toString(36).substring(2, 10).toUpperCase() + '-' + Date.now().toString(36).toUpperCase();
  
  try {
    db.prepare('INSERT INTO attendees (id, event_id, name, email, data, score) VALUES (?, ?, ?, ?, ?, ?)').run(
      attendeeId, eventId, name, email, JSON.stringify(data), score || 0
    );
    res.json({ success: true, attendeeId });
  } catch (error) {
    console.error('Registration error:', error);
    res.status(500).json({ error: 'Error al procesar el registro' });
  }
});

app.get('/api/admin/events/:eventId/attendees', authenticateToken, isAdmin, (req, res) => {
  const attendees = db.prepare('SELECT * FROM attendees WHERE event_id = ? ORDER BY created_at DESC').all(req.params.eventId);
  res.json(attendees);
});

app.post('/api/admin/events/:eventId/registration-fields', authenticateToken, isAdmin, (req, res) => {
  const fields = req.body.fields; // Array of field objects
  const eventId = req.params.eventId;
  
  db.transaction(() => {
    db.prepare('DELETE FROM registration_fields WHERE event_id = ?').run(eventId);
    const insert = db.prepare('INSERT INTO registration_fields (event_id, label, field_type, options, correct_answer, is_required, order_index) VALUES (?, ?, ?, ?, ?, ?, ?)');
    fields.forEach((f: any, i: number) => {
      insert.run(eventId, f.label, f.field_type, JSON.stringify(f.options || []), f.correct_answer || null, f.is_required ? 1 : 0, i);
    });
  })();
  
  res.json({ success: true });
});

app.post('/api/admin/check-in', authenticateToken, isAdmin, (req, res) => {
  const { attendeeId, eventId } = req.body;
  const attendee = db.prepare('SELECT * FROM attendees WHERE id = ? AND event_id = ?').get(attendeeId, eventId) as any;
  
  if (!attendee) return res.status(404).json({ error: 'Invitado no encontrado o código inválido' });
  if (attendee.is_checked_in) return res.status(400).json({ error: 'Este invitado ya ingresó anteriormente', attendee });
  
  db.prepare('UPDATE attendees SET is_checked_in = 1, checked_in_at = CURRENT_TIMESTAMP WHERE id = ?').run(attendeeId);
  res.json({ success: true, attendee: { ...attendee, is_checked_in: 1 } });
});

// Admin: Manage users for a company (Super Admin only can list all, Admin can list their own company's)
app.get('/api/admin/companies/:companyId/users', authenticateToken, isAdmin, (req: any, res) => {
  const companyId = req.params.companyId;
  // If not super_admin, can only see their own company
  if (req.user.role !== 'super_admin' && req.user.companyId != companyId) {
    return res.status(403).json({ error: 'Access denied' });
  }

  const users = db.prepare('SELECT id, name, email, role FROM users WHERE company_id = ?').all(companyId);
  res.json(users);
});

app.post('/api/admin/companies/:companyId/users', authenticateToken, (req: any, res) => {
  // Only superadmins or admins of the same company can create users/admins
  const targetCompanyId = req.params.companyId;
  const { name, email, password, role } = req.body;

  if (req.user.role !== 'super_admin' && (req.user.role !== 'admin' || req.user.companyId != targetCompanyId)) {
    return res.status(403).json({ error: 'No tienes permiso para realizar esta acción' });
  }

  const existingRes = db.prepare('SELECT id FROM users WHERE email = ?').get(email);
  if (existingRes) return res.status(400).json({ error: 'User already exists' });

  const hash = bcrypt.hashSync(password, 10);
  const result = db.prepare('INSERT INTO users (company_id, name, email, password, role) VALUES (?, ?, ?, ?, ?)')
    .run(targetCompanyId, name, email, hash, role || 'user');

  res.json({ id: result.lastInsertRowid, name, email, role: role || 'user' });
});

app.delete('/api/admin/users/:userId', authenticateToken, isAdmin, (req: any, res) => {
  const userToDelete = db.prepare('SELECT company_id, role FROM users WHERE id = ?').get(req.params.userId) as any;
  if (!userToDelete) return res.status(404).json({ error: 'User not found' });
  
  if (req.user.role !== 'super_admin' && req.user.companyId !== userToDelete.company_id) {
    return res.status(403).json({ error: 'Access denied' });
  }

  db.prepare('DELETE FROM users WHERE id = ?').run(req.params.userId);
  res.json({ success: true });
});

async function startServer() {
  // Vite middleware for development
  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    app.use(express.static(path.join(__dirname, 'dist')));
    app.get('*', (req, res) => {
      res.sendFile(path.join(__dirname, 'dist', 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });
}

startServer();
