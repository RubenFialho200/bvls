PRAGMA foreign_keys = ON;

CREATE TABLE IF NOT EXISTS users (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  username TEXT UNIQUE NOT NULL,
  nome TEXT NOT NULL,
  cargo TEXT NOT NULL,
  funcao TEXT NOT NULL,
  password_hash TEXT NOT NULL,
  foto_url TEXT,
  data_entrada TEXT NOT NULL,
  ativo INTEGER DEFAULT 1
);

CREATE TABLE IF NOT EXISTS sounds (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  tipo TEXT UNIQUE NOT NULL,
  file_path TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS vehicles (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  designacao TEXT NOT NULL,
  categoria TEXT NOT NULL,
  codigo TEXT,
  estado TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS incidents (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  tipo TEXT NOT NULL,
  prioridade TEXT NOT NULL,
  local TEXT NOT NULL,
  cadu INTEGER,
  csrepc TEXT,
  chefe_username TEXT,
  viaturas TEXT,
  tripulacao TEXT,
  notas TEXT,
  estado TEXT DEFAULT 'aberta',
  created_at TEXT DEFAULT (datetime('now')),
  closed_at TEXT
);

CREATE TABLE IF NOT EXISTS reports (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  incident_id INTEGER UNIQUE NOT NULL,
  tipo TEXT NOT NULL,
  conteudo TEXT NOT NULL,
  finalizado INTEGER DEFAULT 0,
  chefe_username TEXT NOT NULL,
  created_at TEXT DEFAULT (datetime('now')),
  updated_at TEXT DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS events (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  tipo TEXT NOT NULL,
  titulo TEXT NOT NULL,
  data TEXT NOT NULL,
  hora TEXT NOT NULL,
  notas TEXT,
  estado TEXT DEFAULT 'pendente'
);

CREATE TABLE IF NOT EXISTS attendance (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  username TEXT NOT NULL,
  started_at TEXT,
  ended_at TEXT
);

CREATE TABLE IF NOT EXISTS promotions (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER NOT NULL,
  cargo TEXT NOT NULL,
  data_efetiva TEXT NOT NULL,
  motivo TEXT,
  created_at TEXT DEFAULT (datetime('now')),
  FOREIGN KEY(user_id) REFERENCES users(id) ON DELETE CASCADE
);
