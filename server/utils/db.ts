// The database. SQLite keeps everything in one file: .data/chat.db
// node:sqlite is built into Node.js, so there is nothing extra to install.
import { DatabaseSync } from 'node:sqlite'
import { mkdirSync } from 'node:fs'
import { join } from 'node:path'

export const dataDir = join(process.cwd(), '.data')
export const uploadsDir = join(dataDir, 'uploads')
// The admin's saved pictures (Materials). Kept apart from chat uploads, so the cleanup never erases them.
export const materialsDir = join(dataDir, 'materials')
// Profile photos: players' own, and Kylie's. Kept apart from chat uploads, so the cleanup never erases them.
export const photosDir = join(dataDir, 'photos')

let db: DatabaseSync | undefined

export function useDb() {
  if (db) return db

  mkdirSync(uploadsDir, { recursive: true })
  mkdirSync(materialsDir, { recursive: true })
  mkdirSync(photosDir, { recursive: true })
  db = new DatabaseSync(join(dataDir, 'chat.db'))

  // Two tables: people who chat, and their messages.
  // Every user has exactly one conversation: with the admin.
  db.exec(`
    PRAGMA journal_mode = WAL;

    CREATE TABLE IF NOT EXISTS users (
      id            INTEGER PRIMARY KEY AUTOINCREMENT,
      name          TEXT    NOT NULL,
      username      TEXT    UNIQUE,          -- empty for guests
      password_hash TEXT,                    -- empty for guests
      is_guest      INTEGER NOT NULL DEFAULT 0,
      created_at    INTEGER NOT NULL
    );

    CREATE TABLE IF NOT EXISTS messages (
      id         INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id    INTEGER NOT NULL REFERENCES users(id),
      sender     TEXT    NOT NULL CHECK (sender IN ('user', 'admin')),
      body       TEXT    NOT NULL DEFAULT '',
      image      TEXT,                       -- file name in .data/uploads
      seen       INTEGER NOT NULL DEFAULT 0, -- 1 once the other side has opened it
      keep       INTEGER NOT NULL DEFAULT 0, -- 1 if the admin wants it never erased
      created_at INTEGER NOT NULL
    );

    -- Phones and computers that get notifications (user 0 is the admin).
    -- One phone can belong to several people, e.g. the admin also testing as a visitor.
    CREATE TABLE IF NOT EXISTS push_devices (
      endpoint   TEXT    NOT NULL,
      user_id    INTEGER NOT NULL,
      p256dh     TEXT    NOT NULL,
      auth       TEXT    NOT NULL,
      created_at INTEGER NOT NULL,
      PRIMARY KEY (endpoint, user_id)
    );

    CREATE TABLE IF NOT EXISTS settings (
      name  TEXT PRIMARY KEY,
      value TEXT NOT NULL
    );

    CREATE INDEX IF NOT EXISTS messages_by_user ON messages (user_id, id);

    -- Friends who opened someone's invite link and asked for an account.
    -- Kept after the admin answers (status changes), so the history stays.
    CREATE TABLE IF NOT EXISTS account_requests (
      id         INTEGER PRIMARY KEY AUTOINCREMENT,
      name       TEXT    NOT NULL,
      contact    TEXT    NOT NULL,           -- phone or WhatsApp, to send the login to
      invited_by INTEGER REFERENCES users(id),
      status     TEXT    NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'made', 'ignored')),
      created_at INTEGER NOT NULL
    );

    -- The admin's saved pictures (Materials): important or often-sent ones, at most 10.
    CREATE TABLE IF NOT EXISTS materials (
      id         INTEGER PRIMARY KEY AUTOINCREMENT,
      file       TEXT    NOT NULL UNIQUE,    -- file name in .data/materials
      created_at INTEGER NOT NULL
    );
  `)

  // Columns added later: older databases don't have them yet.
  addColumn(db, 'messages', 'keep', 'INTEGER NOT NULL DEFAULT 0')
  addColumn(db, 'messages', 'delivered', 'INTEGER NOT NULL DEFAULT 0') // 1 once it reached the other side's phone
  addColumn(db, 'messages', 'audio', 'TEXT') // voice message file name in .data/uploads
  addColumn(db, 'messages', 'audio_ms', 'INTEGER') // how long the voice message is
  addColumn(db, 'messages', 'audio_wave', 'TEXT') // loudness bars for drawing it, one digit 0-9 each
  addColumn(db, 'messages', 'video', 'TEXT') // video file name in .data/uploads
  addColumn(db, 'messages', 'video_poster', 'TEXT') // a still of its first moment (JPG), shown before it plays
  addColumn(db, 'messages', 'video_ms', 'INTEGER') // how long the video is
  addColumn(db, 'messages', 'video_ratio', 'REAL') // width ÷ height, so the bubble has the right shape before it loads
  addColumn(db, 'messages', 'unsent', 'INTEGER NOT NULL DEFAULT 0') // 1 once the sender deleted it for everyone
  addColumn(db, 'messages', 'hidden_user', 'INTEGER NOT NULL DEFAULT 0') // 1 once the visitor deleted it for themselves
  addColumn(db, 'messages', 'hidden_admin', 'INTEGER NOT NULL DEFAULT 0') // 1 once the admin deleted it for themselves
  addColumn(db, 'messages', 'changed_at', 'INTEGER NOT NULL DEFAULT 0') // last unsend or delete, so open chats can catch up
  addColumn(db, 'messages', 'reply_to', 'INTEGER') // the message this one answers
  addColumn(db, 'messages', 'react_user', 'TEXT') // the visitor's emoji on this message
  addColumn(db, 'messages', 'react_admin', 'TEXT') // the admin's emoji on this message
  addColumn(db, 'messages', 'forwarded', 'INTEGER NOT NULL DEFAULT 0') // 1 if the admin forwarded it from another chat
  addColumn(db, 'users', 'reset_asked_at', 'INTEGER') // when they said they forgot their password
  addColumn(db, 'users', 'reset_code_hash', 'TEXT')
  addColumn(db, 'users', 'reset_expires_at', 'INTEGER')
  addColumn(db, 'users', 'invite_code', 'TEXT') // the code in their invite link, made the first time they open Invite
  addColumn(db, 'users', 'invited_by', 'INTEGER') // who invited them, if they joined through a link
  addColumn(db, 'users', 'nickname', 'TEXT') // the admin's own name for them; only the admin sees it
  addColumn(db, 'users', 'email', 'TEXT') // asked for when the account is made
  addColumn(db, 'users', 'phone', 'TEXT')
  addColumn(db, 'account_requests', 'email', 'TEXT') // contact holds their phone
  addColumn(db, 'users', 'login_version', 'INTEGER NOT NULL DEFAULT 0') // goes up with each new password, which logs out older logins
  addColumn(db, 'users', 'photo', 'TEXT') // their profile photo's file name in .data/photos
  addColumn(db, 'messages', 'edited_at', 'INTEGER') // when the sender last changed the words
  addColumn(db, 'messages', 'original_body', 'TEXT') // the words as first sent, kept when a message is edited
  addColumn(db, 'users', 'marked_unread', 'INTEGER NOT NULL DEFAULT 0') // staff marked this chat unread, to come back to it
  addColumn(db, 'push_devices', 'login_tag', 'TEXT') // which login saved this device; a stale one gets no more notifications
  db.exec('CREATE UNIQUE INDEX IF NOT EXISTS users_by_invite_code ON users (invite_code)')
  shareDevices(db)
  return db
}

function addColumn(db: DatabaseSync, table: string, name: string, type: string) {
  const columns = db.prepare(`PRAGMA table_info(${table})`).all() as unknown as { name: string }[]
  if (!columns.some(c => c.name === name)) db.exec(`ALTER TABLE ${table} ADD COLUMN ${name} ${type}`)
}

// Older databases let a phone belong to only one person, so logging in as someone else on it
// silently stopped the first person's notifications. Rebuild that table once, keeping every device.
function shareDevices(db: DatabaseSync) {
  const table = db.prepare(`SELECT sql FROM sqlite_master WHERE type = 'table' AND name = 'push_devices'`).get() as { sql: string } | undefined
  if (!table || table.sql.includes('PRIMARY KEY (endpoint, user_id)')) return
  db.exec(`
    BEGIN;
    CREATE TABLE push_devices_new (
      endpoint   TEXT    NOT NULL,
      user_id    INTEGER NOT NULL,
      p256dh     TEXT    NOT NULL,
      auth       TEXT    NOT NULL,
      created_at INTEGER NOT NULL,
      PRIMARY KEY (endpoint, user_id)
    );
    INSERT INTO push_devices_new SELECT endpoint, user_id, p256dh, auth, created_at FROM push_devices;
    DROP TABLE push_devices;
    ALTER TABLE push_devices_new RENAME TO push_devices;
    COMMIT;
  `)
}
