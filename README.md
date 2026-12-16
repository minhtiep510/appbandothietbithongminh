# Apple Store — Hệ Thống Bán Thiết Bị Di Động Thông Minh

Ứng dụng web thương mại điện tử bán thiết bị di động (iPhone, Mac, iPad, Apple Watch, phụ kiện...) xây dựng theo kiến trúc **Fullstack (React + Vite & Node.js + Express + MongoDB)**, tích hợp thanh toán **VietQR / SePay**, **Trợ lý AI**, **CSKH trực tuyến realtime bằng Socket.IO**, phân quyền **Admin / Staff**, và hỗ trợ **Responsive + PWA** trên điện thoại.

---

## Tính năng chính

### Khách hàng
- **Trang chủ & Danh mục**: Banner tự động trượt đồng bộ, lọc sản phẩm theo danh mục, tìm kiếm sản phẩm có gợi ý trực tiếp.
- **Chi tiết & So sánh sản phẩm**: Chọn biến thể (màu sắc, dung lượng), so sánh thông số kỹ thuật giữa nhiều sản phẩm.
- **Giỏ hàng & Đặt hàng**: Quản lý giỏ hàng, áp dụng mã giảm giá theo hạng thành viên, tích điểm và tự động nâng hạng thành viên.
- **Thanh toán VietQR (SePay)**: Sinh mã QR chuyển khoản chuẩn Napas 247, tự động đối soát giao dịch qua SePay API & Webhook, gửi email xác nhận đơn hàng.
- **Tài khoản & Bảo mật**: Đăng ký, đăng nhập JWT, xác thực OTP qua email, quên/đổi mật khẩu, quản lý hồ sơ và lịch sử đơn hàng.
- **Trợ lý AI & CSKH trực tuyến**: Hỏi đáp sản phẩm với AI Chatbox (Gemini) và chuyển trực tiếp sang nhân viên CSKH realtime qua **Socket.IO**.
- **Giao diện Mobile & PWA**: Bố cục kiểu app di động với Header tìm kiếm gọn, Drawer menu, thanh điều hướng đáy (Bottom Navigation Bar), hỗ trợ cài ra màn hình chính (Standalone PWA).

### Quản trị viên (Admin) & Nhân viên (Staff)
- **Phân quyền rõ ràng**:
  - **Admin**: Dashboard doanh thu & biểu đồ, quản lý sản phẩm & biến thể, danh mục, đơn hàng, mã giảm giá, người dùng, banner, CSKH trực tuyến.
  - **Staff**: Không gian làm việc ca trực (`Staff Workspace`), xử lý đơn hàng, quản lý kho/sản phẩm, banner, và chat CSKH trực tuyến realtime.
- **Sidebar linh hoạt**: Hỗ trợ thu gọn/mở rộng trên máy tính và dạng drawer trượt trên điện thoại.

---

## Công nghệ sử dụng

- **Frontend**: React 19, Vite, React Router DOM, Axios, Lucide React, Recharts, Socket.IO Client
- **Backend**: Node.js, Express.js, Mongoose (MongoDB / MongoDB Atlas), Socket.IO, JWT, Bcryptjs, Joi, Multer, Nodemailer
- **Tích hợp**: SePay (VietQR & Webhook), Google Gemini API

---

## Cấu trúc thư mục

```text
├── backend-node/
│   ├── config/          # Kết nối MongoDB (db.js)
│   ├── controllers/     # Logic API (auth, product, order, cart, sepay, chat, support...)
│   ├── middlewares/     # Xác thực JWT, phân quyền Policy, upload, validate, error handler
│   ├── models/          # Mongoose Schemas (User, Product, Order, Coupon, SupportConversation...)
│   ├── routes/          # Định tuyến API (/api/...)
│   ├── socket/          # Socket.IO realtime cho CSKH (supportSocket.js)
│   ├── uploads/         # Ảnh sản phẩm / banner
│   ├── utils/           # Email service & helpers
│   ├── validations/     # Joi validation schemas
│   ├── .env.example     # Mẫu biến môi trường
│   └── server.js        # Entry point backend (HTTP + Socket.IO)
│
├── frontend/
│   ├── public/          # PWA manifest (manifest.webmanifest), app icon
│   ├── src/
│   │   ├── components/  # BannerSlider, AIChatBox, CompareFloatingBar, Toast...
│   │   ├── context/     # CompareContext
│   │   ├── layouts/     # CustomerLayout, ProfileLayout, AdminLayout
│   │   ├── pages/       # customer/ và admin/
│   │   ├── services/    # api.js, supportSocket.js
│   │   └── styles/      # CSS & Responsive styles
│   ├── vercel.json      # SPA rewrite rules cho Vercel
│   └── package.json
│
├── .gitignore
└── README.md
```

---

## Hướng dẫn cài đặt & chạy Local

### 1. Backend (`backend-node`)

```bash
cd backend-node
npm install
```

Tạo file `backend-node/.env` dựa theo `backend-node/.env.example`:

```env
PORT=5136
MONGODB_URI=mongodb://127.0.0.1:27017/mobilestore
JWT_SECRET=your_jwt_secret
JWT_EXPIRES_IN=7d

# SMTP Gmail (OTP & Email đơn hàng)
SMTP_HOST=smtp.gmail.com
SMTP_PORT=465
SMTP_USER=your_email@gmail.com
SMTP_PASS=your_app_password
SMTP_SENDER_NAME=Apple Store
SMTP_SENDER_EMAIL=your_email@gmail.com

# SePay API Token (tùy chọn)
SEPAY_API_TOKEN=your_sepay_api_token

# Gemini API (tùy chọn cho AI Chatbox)
GEMINI_API_KEY=your_gemini_api_key
GEMINI_MODEL=gemini-2.5-flash
```

Khởi chạy server:

```bash
npm run dev
```

*API chạy tại: `http://localhost:5136`*

### 2. Frontend (`frontend`)

```bash
cd frontend
npm install
```

Tạo hoặc kiểm tra file `frontend/.env`:

```env
VITE_API_URL=http://localhost:5136
```

Khởi chạy frontend:

```bash
npm run dev
```

*Giao diện chạy tại: `http://localhost:5173`*

---

## Triển khai (Deploy)

1. **Database**: Tạo Cluster trên **MongoDB Atlas**, mở Network Access (`0.0.0.0/0`) và lấy `MONGODB_URI`.
2. **Backend (Render)**:
   - Root Directory: `backend-node`
   - Build Command: `npm install`
   - Start Command: `npm start`
   - Cấu hình đầy đủ Environment Variables từ `.env`.
   - *(Tùy chọn)* Cấu hình Webhook trên `my.sepay.vn` trỏ về: `https://<your-render-domain>/api/Sepay/webhook`.
3. **Frontend (Vercel)**:
   - Root Directory: `frontend`
   - Framework Preset: `Vite`
   - Environment Variable: `VITE_API_URL=https://<your-render-domain>`
