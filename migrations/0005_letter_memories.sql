-- Ảnh kỷ niệm kèm theo thư, tối đa ba tấm, mỗi tấm có khung và lời ghi. data là base64 như ở letter_images.
CREATE TABLE letter_memories (
  letter_id TEXT NOT NULL REFERENCES letters (id),
  slot INTEGER NOT NULL CHECK (slot BETWEEN 0 AND 2),
  frame TEXT NOT NULL,
  caption TEXT NOT NULL,
  type TEXT NOT NULL,
  size INTEGER NOT NULL,
  data TEXT NOT NULL,
  PRIMARY KEY (letter_id, slot)
);
CREATE INDEX letter_memories_size ON letter_memories (size);
