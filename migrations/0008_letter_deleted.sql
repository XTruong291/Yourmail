-- Thư đã xóa hẳn chỉ còn dòng trống này, để giới hạn số thư mỗi ngày vẫn tính nó. status khi đó là 'revoked'.
ALTER TABLE letters ADD COLUMN deleted_at INTEGER;
