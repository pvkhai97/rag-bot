# RAG Bot (Node.js + Express + Qdrant)

Trợ lý hỏi đáp dựa trên tài liệu nội bộ, dùng RAG (Retrieve-Then-Generate). Backend Node.js/Express, OpenAI API, lưu vector trên Qdrant. UI đơn giản (inline HTML/CSS) chạy tại `http://localhost:3000`.

## 1) Yêu cầu hệ thống
- Docker & Docker Compose
- Node.js 18 (nếu chạy ngoài Docker)
- OpenAI API key

## 2) Cấu trúc repo (rút gọn)
```
.
├─ docker-compose.yml
├─ app/
│  ├─ Dockerfile
│  ├─ package.json
│  ├─ server.cjs              # Web server + UI
│  ├─ ingest.cjs              # Script ingest tài liệu vào Qdrant
│  ├─ utils/
│  │   ├─ qdrantClient.cjs
│  │   ├─ pdfLoader.cjs
│  │   └─ chatHistory.cjs
│  └─ docs/                   # Đặt tài liệu (.pdf, .docx, .md)
└─ qdrant/                    # Data Qdrant (được mount)
```

## 3) Thiết lập biến môi trường
Tạo file `app/.env` (không commit lên Git):
```
OPENAI_API_KEY=sk-xxx
PORT=3000
QDRANT_URL=http://qdrant:6333
```
Lưu ý: `OPENAI_API_KEY` bắt buộc. `QDRANT_URL` khi chạy docker compose trỏ đến service `qdrant`.

## 4) Chạy bằng Docker Compose (khuyến nghị)
1. Build và khởi chạy:
```powershell
# Windows PowerShell
docker compose up -d --build
```
2. Truy cập UI: http://localhost:3000
3. Ingest tài liệu: chạy script bên trong container `app` hoặc chạy cục bộ:
```powershell
# Chạy trong container
docker compose exec app node ingest.cjs

# Hoặc chạy ngoài Docker (yêu cầu Node và .env đúng)
cd app; node ingest.cjs
```

## 5) Chạy cục bộ (không Docker)
1. Cài dependencies:
```powershell
cd app
npm install
```
2. Tạo `app/.env` như trên và đảm bảo Qdrant đang chạy local `http://localhost:6333`.
3. Khởi động server:
```powershell
npm start
```
4. Mở http://localhost:3000

## 6) Quy trình cập nhật tài liệu
- Thêm/đổi file trong `app/docs/` (hỗ trợ `.pdf`, `.docx`, `.md`).
- Chạy lại ingest để cập nhật vector:
```powershell
docker compose exec app node ingest.cjs
```

## 7) Chính sách trả lời và trích dẫn
- Bot chỉ trả lời từ context tài liệu, nếu thiếu thì trả: "Không có trong tài liệu."
- Chỉ đưa vào prompt context từ top-3 đoạn có điểm cao nhất.
- Chỉ trích dẫn tối đa 2 nguồn trong câu trả lời (nếu có context).
- Không hiển thị nguồn nếu trả lời ngoài phạm vi.

## 8) Ghi chú triển khai
- Dữ liệu Qdrant được mount về `./qdrant` để không mất khi restart.
- App đã thiết lập UTF-8 và UI hỗ trợ tiếng Việt.
- Nếu thay đổi code, chạy lại:
```powershell
docker compose restart app
```

## 9) Quy trình push code an toàn
Repo bật Secret Scanning. Không commit `app/.env`.
- Đã thêm `.gitignore` để ignore `app/.env`.
- Nếu lỡ commit secret, cần rewrite lịch sử rồi force push (đã xử lý sẵn trong repo này).

## 10) Khắc phục sự cố thường gặp
- Không gõ được tiếng Việt: đã bật UTF-8 (meta charset + header). Hãy hard refresh (Ctrl+F5).
- Không thấy kết quả tìm kiếm: kiểm tra đã ingest tài liệu và Qdrant đang chạy.
- Push bị chặn vì secret: đảm bảo không commit `app/.env`.

