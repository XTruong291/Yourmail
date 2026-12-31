-- Mỗi lần dọn thư ở màn quản trị ghi một dòng: lúc nào và bao nhiêu thư. Không ghi thư nào hay của ai.
CREATE TABLE admin_log (
  at INTEGER NOT NULL,
  count INTEGER NOT NULL
);
