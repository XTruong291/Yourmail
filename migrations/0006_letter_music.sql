-- Đoạn nhạc người viết tự chọn, mỗi thư nhiều nhất một đoạn. data là base64 như ở letter_images.
CREATE TABLE letter_music (
  letter_id TEXT PRIMARY KEY REFERENCES letters (id),
  type TEXT NOT NULL,
  size INTEGER NOT NULL,
  data TEXT NOT NULL
);
CREATE INDEX letter_music_size ON letter_music (size);
