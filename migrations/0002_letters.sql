-- id là bí mật nằm trong link, ai có id đều đọc được thư
CREATE TABLE letters (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id),
  sender_name TEXT NOT NULL,
  recipient_name TEXT NOT NULL,
  body TEXT NOT NULL,
  envelope_color TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'sent' CHECK (status IN ('sent', 'revoked')),
  created_at INTEGER NOT NULL,
  opened_at INTEGER
);
CREATE INDEX letters_user_created ON letters (user_id, created_at);
