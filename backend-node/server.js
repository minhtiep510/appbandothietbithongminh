const http = require('http');
const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '.env'), override: true });
const express = require('express');
const cors = require('cors');
const morgan = require('morgan');

const connectDB = require('./config/db');
const apiRoutes = require('./routes');
const errorHandler = require('./middlewares/errorMiddleware');
const { initSupportSocket } = require('./socket/supportSocket');
const { startOrderExpirationJob } = require('./utils/orderExpirationJob');

const app = express();
app.set('trust proxy', 1);

// Middlewares
app.use(cors());
app.use(morgan('dev'));
// strict: false cho phép parse cả JSON string primitive (VD: "processing") giống [FromBody] string trong ASP.NET Core
app.use(express.json({ strict: false, limit: '10mb' }));
app.use(express.urlencoded({ extended: true }));

// Static files (ảnh upload)
app.use('/uploads', express.static(path.join(__dirname, 'uploads')));

// Health check
app.get('/', (req, res) => {
  res.json({
    service: 'MobileStore Backend (Node.js + Express + MongoDB)',
    status: 'Running',
  });
});

// Chuẩn hóa URL ảnh /uploads/ cũ (localhost, IP cũ, Render...) về đúng host hiện tại
const LEGACY_UPLOAD_HOST_RE = /https?:\/\/(?:localhost(?::\d+)?|127\.0\.0\.1(?::\d+)?|(?:\d{1,3}\.){3}\d{1,3}(?::\d+)?|[^/"'\\]+\.onrender\.com)\/uploads\//g;
app.use('/api', (req, res, next) => {
  const originalJson = res.json.bind(res);
  res.json = (data) => {
    if (data !== undefined && data !== null) {
      const baseUrl = `${req.protocol}://${req.get('host')}`;
      const serialized = JSON.stringify(data).replace(
        LEGACY_UPLOAD_HOST_RE,
        `${baseUrl}/uploads/`
      );
      res.set('Content-Type', 'application/json; charset=utf-8');
      return res.send(serialized);
    }
    return originalJson(data);
  };
  next();
});

// Mount toàn bộ API dưới /api (Express mặc định không phân biệt hoa thường cho route)
app.use('/api', apiRoutes);

// Global Error Handler
app.use(errorHandler);

const PORT = process.env.PORT || 5136;
const server = http.createServer(app);
initSupportSocket(server);

connectDB().then(() => {
  startOrderExpirationJob();
  server.listen(PORT, () => {
    console.log(`[Server] MobileStore Node.js API đang chạy tại http://localhost:${PORT}`);
  });
});
