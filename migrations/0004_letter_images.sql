-- Ảnh kèm theo thư: photo (ảnh lá thư viết tay), ink (nét mực đã tách), paper (ảnh nền giấy).
-- data là base64, vì D1 trả BLOB thành mảng số, rất tốn thời gian xử lý của Worker.
CREATE TABLE letter_images (
  letter_id TEXT NOT NULL REFERENCES letters (id),
  kind TEXT NOT NULL CHECK (kind IN ('photo', 'ink', 'paper')),
  type TEXT NOT NULL,
  size INTEGER NOT NULL,
  data TEXT NOT NULL,
  PRIMARY KEY (letter_id, kind)
);
-- Để cộng tổng dung lượng mà không phải đọc cả ảnh
CREATE INDEX letter_images_size ON letter_images (size);
