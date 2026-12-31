-- Voice dưới ảnh kỷ niệm, mỗi ảnh nhiều nhất một đoạn. bars là 32 chữ số vẽ vạch sóng âm, data là base64 như ở letter_images.
CREATE TABLE letter_voices (
  letter_id TEXT NOT NULL REFERENCES letters (id),
  slot INTEGER NOT NULL CHECK (slot BETWEEN 0 AND 2),
  seconds INTEGER NOT NULL,
  bars TEXT NOT NULL,
  type TEXT NOT NULL,
  size INTEGER NOT NULL,
  data TEXT NOT NULL,
  PRIMARY KEY (letter_id, slot)
);
CREATE INDEX letter_voices_size ON letter_voices (size);
