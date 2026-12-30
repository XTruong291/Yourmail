# Yourmail

Viết thư, bỏ vào phong bì 3D và gửi cho người nhận bằng link.

- `public/`: giao diện và phong bì 3D (three.js), không cần bước build
- `src/index.js`: API chạy trên Cloudflare Workers
- Database: Cloudflare D1, binding `DB`

## Chạy trên máy

```
npm install
npm run dev
```

Mở http://localhost:8787. Kiểm tra API và database tại `/api/health`. Chạy test bằng `npm test`.

## Deploy

`npm run deploy`, hoặc nối repo với Cloudflare Workers Builds để mỗi lần đẩy lên `main` là tự deploy.
