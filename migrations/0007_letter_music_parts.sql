-- Nhạc dài tới cả bài. D1 giới hạn mỗi dòng 2 MB nên nhạc được chia thành nhiều phần, nối lại theo part.
-- Bảng letter_music vẫn giữ các đoạn nhạc của thư gửi từ bản 2.10.
CREATE TABLE letter_music_parts (
  letter_id TEXT NOT NULL REFERENCES letters (id),
  part INTEGER NOT NULL,
  type TEXT NOT NULL,
  size INTEGER NOT NULL,
  data TEXT NOT NULL,
  PRIMARY KEY (letter_id, part)
);
CREATE INDEX letter_music_parts_size ON letter_music_parts (size);
