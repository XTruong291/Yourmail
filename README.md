# Yourmail

Viết thư, bỏ vào phong bì 3D và gửi cho người nhận bằng link.

- `public/`: giao diện và phong bì 3D (three.js), không cần bước build
- `public/letter.html`, `public/read.js`: trang người nhận mở thư, địa chỉ `/t/<id>`
- `src/index.js`, `src/letters.js`: API chạy trên Cloudflare Workers
- `public/auth.js`: đăng nhập Google qua Firebase; `src/token.js` kiểm tra mã đăng nhập ở máy chủ
- Database: Cloudflare D1, binding `DB`, bảng tạo từ `migrations/`
- Nhạc nền do `public/music.js` tự tạo, nguồn giai điệu ở `NHAC.md`
- Khi sửa giao diện, đổi số phiên bản ở `data-v` (hai tệp HTML), `--v` (style.css) và dòng đầu các tệp JS; test sẽ báo nếu lệch

## Chạy trên máy

```
npm install
npx wrangler d1 migrations apply yourmail --local
npm run dev
```

Mở http://localhost:8787. Kiểm tra API và database tại `/api/health`. Chạy test bằng `npm test`.

## Deploy

`npm run deploy`, hoặc nối repo với Cloudflare Workers Builds để mỗi lần đẩy lên `main` là tự deploy.
