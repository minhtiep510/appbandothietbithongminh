const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '.env'), override: true });
const bcrypt = require('bcryptjs');
const connectDB = require('./config/db');
const User = require('./models/User');
const Category = require('./models/Category');
const Product = require('./models/Product');
const Coupon = require('./models/Coupon');
const Banner = require('./models/Banner');
const Order = require('./models/Order');
const { syncUserLoyalty } = require('./utils/helpers');

const seed = async () => {
  try {
    await connectDB();
    const defaultPasswordHash = await bcrypt.hash('123456', 10);

    // =========================================================================
    // 1. TÀI KHOẢN ADMIN & KHÁCH HÀNG MẪU (UPSERT AN TOÀN, KHÔNG XÓA USER THẬT)
    // =========================================================================
    const sampleUsers = [
      {
        fullName: 'Administrator',
        email: 'admin@example.com',
        phoneNumber: '0912345678',
        address: 'Số 1 Đại Cồ Việt, Hai Bà Trưng, Hà Nội',
        role: 'Admin',
      },
      {
        fullName: 'Nguyễn Minh Hoàng',
        email: 'hoang.nguyen@gmail.com',
        phoneNumber: '0901234567',
        address: '125 Lê Lợi, Phường Bến Thành, Quận 1, TP. Hồ Chí Minh',
        role: 'User',
      },
      {
        fullName: 'Trần Thu Hà',
        email: 'thuha.tran@gmail.com',
        phoneNumber: '0918765432',
        address: '48 Cầu Giấy, Quận Cầu Giấy, Hà Nội',
        role: 'User',
      },
      {
        fullName: 'Lê Quốc Bảo',
        email: 'quocbao.le@gmail.com',
        phoneNumber: '0933456789',
        address: '72 Nguyễn Văn Linh, Quận Hải Châu, Đà Nẵng',
        role: 'User',
      },
      {
        fullName: 'Phạm Ngọc Ánh',
        email: 'ngocanh.pham@gmail.com',
        phoneNumber: '0977654321',
        address: '19 Lạch Tray, Quận Ngô Quyền, Hải Phòng',
        role: 'User',
      },
      {
        fullName: 'Vũ Đức Thịnh',
        email: 'ducthinh.vu@gmail.com',
        phoneNumber: '0988112233',
        address: '302 Đường 30/4, Quận Ninh Kiều, Cần Thơ',
        role: 'User',
      },
      {
        fullName: 'Đặng Khánh Linh',
        email: 'khanhlinh.dang@gmail.com',
        phoneNumber: '0966554433',
        address: '88 Nguyễn Huệ, Quận 1, TP. Hồ Chí Minh',
        role: 'User',
      },
    ];

    const seededUsers = [];
    for (const u of sampleUsers) {
      let user = await User.findOne({ email: u.email });
      if (!user) {
        user = await User.create({
          ...u,
          passwordHash: defaultPasswordHash,
          emailConfirmed: true,
        });
      }
      seededUsers.push(user);
    }
    console.log(`[Seed] Đã đảm bảo ${seededUsers.length} tài khoản mẫu (Mật khẩu: 123456).`);

    // =========================================================================
    // 2. DANH MỤC SẢN PHẨM (7 DANH MỤC KHỚP ICON TRANG CHỦ)
    // =========================================================================
    const categoriesData = [
      {
        name: 'iPhone',
        description: 'Điện thoại Apple iPhone chính hãng VN/A mới nhất, bảo hành 12 tháng toàn quốc.',
      },
      {
        name: 'Samsung',
        description: 'Điện thoại Samsung Galaxy S, Galaxy Z Fold/Flip tích hợp Galaxy AI chính hãng.',
      },
      {
        name: 'MacBook & Laptop',
        description: 'MacBook Air, MacBook Pro chip Apple Silicon và Laptop đồ họa - gaming cao cấp.',
      },
      {
        name: 'iPad & Tablet',
        description: 'Máy tính bảng Apple iPad Pro, iPad Air và Samsung Galaxy Tab phục vụ học tập & sáng tạo.',
      },
      {
        name: 'Apple Watch',
        description: 'Đồng hồ thông minh Apple Watch theo dõi sức khỏe, thể thao chuyên nghiệp.',
      },
      {
        name: 'AirPods & Tai nghe',
        description: 'Tai nghe không dây chống ồn chủ động AirPods, Sony, Marshall âm thanh Hi-Res.',
      },
      {
        name: 'Màn hình & Phụ kiện',
        description: 'Màn hình đồ họa 4K/5K, củ sạc nhanh GaN, pin dự phòng & phụ kiện MagSafe chính hãng.',
      },
    ];

    const catMap = {};
    for (const c of categoriesData) {
      let cat = await Category.findOne({ name: c.name });
      if (!cat) {
        cat = await Category.create(c);
      } else {
        cat.description = c.description;
        await cat.save();
      }
      catMap[c.name] = cat;
    }
    console.log(`[Seed] Đã đồng bộ ${Object.keys(catMap).length} danh mục sản phẩm.`);

    // =========================================================================
    // 3. SẢN PHẨM, BIẾN THỂ & THÔNG SỐ KỸ THUẬT (18 SẢN PHẨM ĐẦY ĐỦ ẢNH THẬT)
    // =========================================================================
    const productsData = [
      // --- iPhone ---
      {
        name: 'iPhone 17 Pro Max',
        category: 'iPhone',
        description:
          'Siêu phẩm đầu bảng Apple với khung Titan siêu nhẹ, chip A19 Pro tiến trình 2nm, màn hình Super Retina XDR ProMotion 120Hz và hệ thống 3 camera 48MP zoom quang 5x.',
        variants: [
          {
            sku: 'IP17PM-256-ORG',
            color: 'Titan Cam Vũ Trụ',
            size: '256GB',
            condition: 'Mới 100%',
            price: 34990000,
            stockQuantity: 25,
            images: [
              { imageUrl: 'https://images.unsplash.com/photo-1696446701796-da61225697cc?auto=format&fit=crop&w=800&q=80', isMain: true },
              { imageUrl: 'https://images.unsplash.com/photo-1678685888221-cda773a3dcdb?auto=format&fit=crop&w=800&q=80', isMain: false },
            ],
          },
          {
            sku: 'IP17PM-512-NAT',
            color: 'Titan Tự Nhiên',
            size: '512GB',
            condition: 'Mới 100%',
            price: 40990000,
            stockQuantity: 18,
            images: [
              { imageUrl: 'https://images.unsplash.com/photo-1696446701796-da61225697cc?auto=format&fit=crop&w=800&q=80', isMain: true },
            ],
          },
          {
            sku: 'IP17PM-1TB-BLK',
            color: 'Titan Đen',
            size: '1TB',
            condition: 'Mới 100%',
            price: 46990000,
            stockQuantity: 10,
            images: [
              { imageUrl: 'https://images.unsplash.com/photo-1678685888221-cda773a3dcdb?auto=format&fit=crop&w=800&q=80', isMain: true },
            ],
          },
        ],
        specifications: [
          { specName: 'Màn hình', specValue: '6.9 inch LTPO Super Retina XDR OLED, 120Hz, 2000 nits' },
          { specName: 'Chip xử lý', specValue: 'Apple A19 Pro 6 nhân + Neural Engine 16 nhân' },
          { specName: 'RAM', specValue: '12GB LPDDR5X' },
          { specName: 'Camera sau', specValue: '48MP Chính + 48MP Góc siêu rộng + 48MP Telephoto 5x' },
          { specName: 'Pin & Sạc', specValue: '4685 mAh, Sạc nhanh USB-C 35W, MagSafe 25W' },
        ],
      },
      {
        name: 'iPhone 16 Pro Max VN/A',
        category: 'iPhone',
        description:
          'Thiết kế Titan Sa Mạc sang trọng, nút Điều khiển Camera thông minh, quay video 4K 120fps Dolby Vision chuẩn điện ảnh và thời lượng pin dài nhất từng có trên iPhone.',
        variants: [
          {
            sku: 'IP16PM-256-DES',
            color: 'Titan Sa Mạc',
            size: '256GB',
            condition: 'Mới 100%',
            price: 32490000,
            stockQuantity: 35,
            images: [
              { imageUrl: 'https://images.unsplash.com/photo-1678685888221-cda773a3dcdb?auto=format&fit=crop&w=800&q=80', isMain: true },
            ],
          },
          {
            sku: 'IP16PM-512-WHT',
            color: 'Titan Trắng',
            size: '512GB',
            condition: 'Mới 100%',
            price: 38490000,
            stockQuantity: 20,
            images: [
              { imageUrl: 'https://images.unsplash.com/photo-1591337676887-a217a6970a8a?auto=format&fit=crop&w=800&q=80', isMain: true },
            ],
          },
        ],
        specifications: [
          { specName: 'Màn hình', specValue: '6.9 inch Super Retina XDR OLED 120Hz' },
          { specName: 'Chip xử lý', specValue: 'Apple A18 Pro (3nm)' },
          { specName: 'RAM', specValue: '8GB' },
          { specName: 'Camera', specValue: '48MP Fusion + 48MP Ultra Wide + 12MP Tele 5x' },
          { specName: 'Kết nối', specValue: '5G, Wi-Fi 7, USB-C 3.2 Gen 2 (10Gb/s)' },
        ],
      },
      {
        name: 'iPhone 16 Plus Chính Hãng',
        category: 'iPhone',
        description:
          'Màn hình lớn 6.7 inch rực rỡ, bộ màu sắc trẻ trung cá tính, chip A18 hỗ trợ Apple Intelligence mượt mà cùng thời lượng pin bền bỉ suốt 2 ngày.',
        variants: [
          {
            sku: 'IP16PL-128-ULT',
            color: 'Xanh Lưu Ly',
            size: '128GB',
            condition: 'Mới 100%',
            price: 24490000,
            stockQuantity: 30,
            images: [
              { imageUrl: 'https://images.unsplash.com/photo-1616348436168-de43ad0db179?auto=format&fit=crop&w=800&q=80', isMain: true },
            ],
          },
          {
            sku: 'IP16PL-256-PNK',
            color: 'Hồng Phấn',
            size: '256GB',
            condition: 'Mới 100%',
            price: 27490000,
            stockQuantity: 22,
            images: [
              { imageUrl: 'https://images.unsplash.com/photo-1591337676887-a217a6970a8a?auto=format&fit=crop&w=800&q=80', isMain: true },
            ],
          },
        ],
        specifications: [
          { specName: 'Màn hình', specValue: '6.7 inch Super Retina XDR OLED' },
          { specName: 'Chip xử lý', specValue: 'Apple A18 6 nhân' },
          { specName: 'Camera sau', specValue: '48MP Fusion (Zoom 2x quang học) + 12MP Ultra Wide' },
          { specName: 'Kháng nước', specValue: 'IP68 (sâu 6m trong 30 phút)' },
        ],
      },
      {
        name: 'iPhone 15 Pro Max 256GB',
        category: 'iPhone',
        description:
          'Lựa chọn flagship tối ưu chi phí với khung viền Titanium chuẩn hàng không vũ trụ, nút Action Button đa năng và hiệu năng A17 Pro chiến mượt mọi tựa game AAA.',
        variants: [
          {
            sku: 'IP15PM-256-NAT',
            color: 'Titan Tự Nhiên',
            size: '256GB',
            condition: 'Mới 100%',
            price: 28490000,
            stockQuantity: 28,
            images: [
              { imageUrl: 'https://images.unsplash.com/photo-1510557880182-3d4d3cba35a5?auto=format&fit=crop&w=800&q=80', isMain: true },
            ],
          },
          {
            sku: 'IP15PM-256-BLU',
            color: 'Titan Xanh',
            size: '256GB',
            condition: 'Like New 99%',
            price: 24990000,
            stockQuantity: 14,
            images: [
              { imageUrl: 'https://images.unsplash.com/photo-1510557880182-3d4d3cba35a5?auto=format&fit=crop&w=800&q=80', isMain: true },
            ],
          },
        ],
        specifications: [
          { specName: 'Màn hình', specValue: '6.7 inch Super Retina XDR 120Hz Always-On' },
          { specName: 'Chip xử lý', specValue: 'Apple A17 Pro (3nm)' },
          { specName: 'RAM', specValue: '8GB' },
          { specName: 'Cổng sạc', specValue: 'USB Type-C 3.0' },
        ],
      },

      // --- Samsung ---
      {
        name: 'Samsung Galaxy S25 Ultra 5G',
        category: 'Samsung',
        description:
          'Đỉnh cao Android với khung Titan bo cong công thái học, bút S-Pen quyền năng, camera mắt thần 200MP và trợ lý Galaxy AI tiếng Việt toàn diện.',
        variants: [
          {
            sku: 'S25U-256-BLU',
            color: 'Xanh Titan',
            size: '12GB / 256GB',
            condition: 'Mới 100%',
            price: 30990000,
            stockQuantity: 32,
            images: [
              { imageUrl: 'https://images.unsplash.com/photo-1610945415295-d9bbf067e59c?auto=format&fit=crop&w=800&q=80', isMain: true },
            ],
          },
          {
            sku: 'S25U-512-GRY',
            color: 'Xám Titan',
            size: '12GB / 512GB',
            condition: 'Mới 100%',
            price: 34490000,
            stockQuantity: 19,
            images: [
              { imageUrl: 'https://images.unsplash.com/photo-1598327105666-5b89351aff97?auto=format&fit=crop&w=800&q=80', isMain: true },
            ],
          },
        ],
        specifications: [
          { specName: 'Màn hình', specValue: '6.9 inch Dynamic AMOLED 2X, QHD+, 120Hz, 2600 nits' },
          { specName: 'Vi xử lý', specValue: 'Snapdragon 8 Elite for Galaxy (3nm)' },
          { specName: 'Camera sau', specValue: '200MP + 50MP Ultra Wide + 50MP Tele 5x + 10MP Tele 3x' },
          { specName: 'Pin & Sạc', specValue: '5000 mAh, Sạc siêu nhanh 45W' },
        ],
      },
      {
        name: 'Samsung Galaxy Z Fold6 5G',
        category: 'Samsung',
        description:
          'Tuyệt tác điện thoại gập mỏng nhẹ nhất của Samsung với bản lề FlexHinge siêu bền, màn hình lớn 7.6 inch đa nhiệm như PC kết hợp Khoanh tròn để tìm kiếm & Phiên dịch viên AI.',
        variants: [
          {
            sku: 'ZF6-256-SLV',
            color: 'Xám Metal',
            size: '12GB / 256GB',
            condition: 'Mới 100%',
            price: 38990000,
            stockQuantity: 15,
            images: [
              { imageUrl: 'https://images.unsplash.com/photo-1628258334105-2a0b3d6efee1?auto=format&fit=crop&w=800&q=80', isMain: true },
            ],
          },
          {
            sku: 'ZF6-512-NVY',
            color: 'Xanh Navy',
            size: '12GB / 512GB',
            condition: 'Mới 100%',
            price: 42990000,
            stockQuantity: 10,
            images: [
              { imageUrl: 'https://images.unsplash.com/photo-1598327105666-5b89351aff97?auto=format&fit=crop&w=800&q=80', isMain: true },
            ],
          },
        ],
        specifications: [
          { specName: 'Màn hình chính', specValue: '7.6 inch QXGA+ Dynamic AMOLED 2X 120Hz' },
          { specName: 'Màn hình phụ', specValue: '6.3 inch HD+ Dynamic AMOLED 2X 120Hz' },
          { specName: 'Chip xử lý', specValue: 'Snapdragon 8 Gen 3 for Galaxy' },
          { specName: 'Kháng nước / bụi', specValue: 'IP48' },
        ],
      },
      {
        name: 'Samsung Galaxy S24 FE 5G',
        category: 'Samsung',
        description:
          'Trải nghiệm trọn vẹn tính năng Galaxy AI cao cấp, camera Nightography chụp đêm ấn tượng cùng màn hình 120Hz mượt mà với mức giá dễ tiếp cận.',
        variants: [
          {
            sku: 'S24FE-128-MNT',
            color: 'Xanh Mint',
            size: '8GB / 128GB',
            condition: 'Mới 100%',
            price: 14990000,
            stockQuantity: 40,
            images: [
              { imageUrl: 'https://images.unsplash.com/photo-1585060544812-6b45742d762f?auto=format&fit=crop&w=800&q=80', isMain: true },
            ],
          },
          {
            sku: 'S24FE-256-BLK',
            color: 'Đen Graphite',
            size: '8GB / 256GB',
            condition: 'Mới 100%',
            price: 16490000,
            stockQuantity: 26,
            images: [
              { imageUrl: 'https://images.unsplash.com/photo-1565849904461-04a58ad377e0?auto=format&fit=crop&w=800&q=80', isMain: true },
            ],
          },
        ],
        specifications: [
          { specName: 'Màn hình', specValue: '6.7 inch Dynamic AMOLED 2X FHD+ 120Hz' },
          { specName: 'Vi xử lý', specValue: 'Exynos 2400e 10 nhân' },
          { specName: 'Pin', specValue: '4700 mAh, Sạc nhanh 25W & Sạc không dây' },
        ],
      },

      // --- MacBook & Laptop ---
      {
        name: 'MacBook Air 13 inch M3 2024',
        category: 'MacBook & Laptop',
        description:
          'Chiếc laptop mỏng nhẹ quốc dân nay mạnh mẽ vượt trội với chip Apple M3, RAM mặc định 16GB, thời lượng pin lên đến 18 giờ và hỗ trợ xuất 2 màn hình rời.',
        variants: [
          {
            sku: 'MBA13-M3-16-256-MID',
            color: 'Midnight (Xanh Đen)',
            size: '16GB / 256GB',
            condition: 'Mới 100%',
            price: 26990000,
            stockQuantity: 25,
            images: [
              { imageUrl: 'https://images.unsplash.com/photo-1517336714731-489689fd1ca8?auto=format&fit=crop&w=800&q=80', isMain: true },
            ],
          },
          {
            sku: 'MBA13-M3-16-512-STR',
            color: 'Starlight (Vàng Ánh Sao)',
            size: '16GB / 512GB',
            condition: 'Mới 100%',
            price: 31490000,
            stockQuantity: 16,
            images: [
              { imageUrl: 'https://images.unsplash.com/photo-1611186871348-b1ce696e52c9?auto=format&fit=crop&w=800&q=80', isMain: true },
            ],
          },
        ],
        specifications: [
          { specName: 'Chip xử lý', specValue: 'Apple M3 (8-core CPU, 8/10-core GPU)' },
          { specName: 'RAM', specValue: '16GB Unified Memory' },
          { specName: 'Màn hình', specValue: '13.6 inch Liquid Retina IPS, 500 nits, True Tone' },
          { specName: 'Trọng lượng', specValue: '1.24 kg' },
        ],
      },
      {
        name: 'MacBook Pro 14 inch M4 Pro',
        category: 'MacBook & Laptop',
        description:
          'Cỗ máy trạm di động dành cho kỹ sư phần mềm, AI và dựng phim 8K với chip M4 Pro siêu tốc, màn hình Liquid Retina XDR Mini-LED 120Hz và cổng Thunderbolt 5.',
        variants: [
          {
            sku: 'MBP14-M4P-24-512-SBK',
            color: 'Space Black (Đen Không Gian)',
            size: '24GB / 512GB',
            condition: 'Mới 100%',
            price: 49990000,
            stockQuantity: 14,
            images: [
              { imageUrl: 'https://images.unsplash.com/photo-1531297484001-80022131f5a1?auto=format&fit=crop&w=800&q=80', isMain: true },
            ],
          },
          {
            sku: 'MBP14-M4P-48-1TB-SLV',
            color: 'Silver (Bạc)',
            size: '48GB / 1TB',
            condition: 'Mới 100%',
            price: 62990000,
            stockQuantity: 8,
            images: [
              { imageUrl: 'https://images.unsplash.com/photo-1496181133206-80ce9b88a853?auto=format&fit=crop&w=800&q=80', isMain: true },
            ],
          },
        ],
        specifications: [
          { specName: 'Chip xử lý', specValue: 'Apple M4 Pro (12-core CPU, 16-core GPU)' },
          { specName: 'Màn hình', specValue: '14.2 inch Liquid Retina XDR Mini-LED 120Hz ProMotion' },
          { specName: 'Cổng kết nối', specValue: '3x Thunderbolt 5, HDMI 2.1, SDXC, MagSafe 3' },
          { specName: 'Thời lượng pin', specValue: 'Lên đến 22 giờ xem video' },
        ],
      },
      {
        name: 'Laptop ASUS ROG Zephyrus G16 OLED',
        category: 'MacBook & Laptop',
        description:
          'Laptop Gaming & Creator vỏ nhôm CNC nguyên khối siêu mỏng 1.49cm, màn hình Nebula OLED 240Hz chuẩn màu Delta E < 1 và card đồ họa RTX 4070 mạnh mẽ.',
        variants: [
          {
            sku: 'ROG-G16-U9-32-1TB',
            color: 'Eclipse Gray',
            size: '32GB / 1TB SSD / RTX 4070',
            condition: 'Mới 100%',
            price: 54990000,
            stockQuantity: 9,
            images: [
              { imageUrl: 'https://images.unsplash.com/photo-1603302576837-37561b2e2302?auto=format&fit=crop&w=800&q=80', isMain: true },
            ],
          },
        ],
        specifications: [
          { specName: 'CPU', specValue: 'Intel Core Ultra 9 185H 16 nhân 22 luồng' },
          { specName: 'GPU', specValue: 'NVIDIA GeForce RTX 4070 8GB GDDR6' },
          { specName: 'Màn hình', specValue: '16 inch 2.5K ROG Nebula OLED 240Hz, 100% DCI-P3' },
          { specName: 'Trọng lượng', specValue: '1.85 kg' },
        ],
      },

      // --- iPad & Tablet ---
      {
        name: 'iPad Pro 11 inch M4 OLED Wi-Fi',
        category: 'iPad & Tablet',
        description:
          'Thiết bị mỏng nhất lịch sử Apple (chỉ 5.3mm) trang bị màn hình Ultra Retina XDR Tandem OLED hai lớp tuyệt đẹp và sức mạnh chip Apple M4 vượt trước thời đại.',
        variants: [
          {
            sku: 'IPADP11-M4-256-SBK',
            color: 'Đen Không Gian',
            size: '256GB Wi-Fi',
            condition: 'Mới 100%',
            price: 27490000,
            stockQuantity: 22,
            images: [
              { imageUrl: 'https://images.unsplash.com/photo-1544244015-0df4b3ffc6b0?auto=format&fit=crop&w=800&q=80', isMain: true },
            ],
          },
          {
            sku: 'IPADP11-M4-512-SLV',
            color: 'Bạc',
            size: '512GB Wi-Fi',
            condition: 'Mới 100%',
            price: 32990000,
            stockQuantity: 12,
            images: [
              { imageUrl: 'https://images.unsplash.com/photo-1585790050230-5dd28404ccb9?auto=format&fit=crop&w=800&q=80', isMain: true },
            ],
          },
        ],
        specifications: [
          { specName: 'Màn hình', specValue: '11 inch Ultra Retina XDR Tandem OLED 120Hz' },
          { specName: 'Chip xử lý', specValue: 'Apple M4 9 nhân CPU, 10 nhân GPU' },
          { specName: 'Tương thích bút', specValue: 'Apple Pencil Pro & Magic Keyboard mới' },
          { specName: 'Độ mỏng', specValue: '5.3 mm — Nặng 444g' },
        ],
      },
      {
        name: 'iPad Air 6 M2 11 inch Wi-Fi',
        category: 'iPad & Tablet',
        description:
          'Sự cân bằng hoàn hảo cho sinh viên và nhân viên văn phòng: chip M2 cực khỏe, camera trước đặt ngang tiện lợi cho họp trực tuyến và hỗ trợ Apple Pencil Pro.',
        variants: [
          {
            sku: 'IPADA6-128-BLU',
            color: 'Xanh Dương',
            size: '128GB Wi-Fi',
            condition: 'Mới 100%',
            price: 16490000,
            stockQuantity: 30,
            images: [
              { imageUrl: 'https://images.unsplash.com/photo-1561154464-82e9adf32764?auto=format&fit=crop&w=800&q=80', isMain: true },
            ],
          },
          {
            sku: 'IPADA6-256-PUR',
            color: 'Tím',
            size: '256GB Wi-Fi',
            condition: 'Mới 100%',
            price: 18990000,
            stockQuantity: 18,
            images: [
              { imageUrl: 'https://images.unsplash.com/photo-1542751110-97427bbecf20?auto=format&fit=crop&w=800&q=80', isMain: true },
            ],
          },
        ],
        specifications: [
          { specName: 'Màn hình', specValue: '11 inch Liquid Retina IPS, P3 Wide Color' },
          { specName: 'Chip xử lý', specValue: 'Apple M2 8 nhân' },
          { specName: 'Bảo mật', specValue: 'Touch ID tích hợp nút nguồn' },
        ],
      },

      // --- Apple Watch ---
      {
        name: 'Apple Watch Ultra 2 GPS + Cellular 49mm',
        category: 'Apple Watch',
        description:
          'Đồng hồ thể thao mạo hiểm đỉnh cao với vỏ Titan 49mm siêu bền, màn hình sáng 3000 nits, GPS băng tần kép chính xác và pin lên tới 72 giờ ở chế độ tiết kiệm.',
        variants: [
          {
            sku: 'AWU2-49-NAT-ORG',
            color: 'Titan Tự Nhiên - Dây Ocean Cam',
            size: '49mm',
            condition: 'Mới 100%',
            price: 20990000,
            stockQuantity: 16,
            images: [
              { imageUrl: 'https://images.unsplash.com/photo-1434493789847-2f02dc6ca35d?auto=format&fit=crop&w=800&q=80', isMain: true },
            ],
          },
          {
            sku: 'AWU2-49-BLK-TRL',
            color: 'Titan Đen Satin - Dây Trail Đen',
            size: '49mm',
            condition: 'Mới 100%',
            price: 21990000,
            stockQuantity: 14,
            images: [
              { imageUrl: 'https://images.unsplash.com/photo-1579586337278-3befd40fd17a?auto=format&fit=crop&w=800&q=80', isMain: true },
            ],
          },
        ],
        specifications: [
          { specName: 'Chất liệu vỏ', specValue: 'Titanium chuẩn hàng không + Kính Sapphire phẳng' },
          { specName: 'Chip', specValue: 'Apple S9 SiP (Thao tác chạm hai lần Double Tap)' },
          { specName: 'Chống nước', specValue: '100m (EN13319 chuẩn lặn biển sâu 40m)' },
        ],
      },
      {
        name: 'Apple Watch Series 10 GPS 42mm',
        category: 'Apple Watch',
        description:
          'Thiết kế mỏng nhẹ nhất từ trước đến nay với màn hình OLED góc rộng lớn hơn, sạc nhanh 80% chỉ trong 30 phút cùng cảm biến đo nhịp tim, ECG và giấc ngủ toàn diện.',
        variants: [
          {
            sku: 'AWS10-42-JBK',
            color: 'Đen Bóng (Jet Black)',
            size: '42mm GPS',
            condition: 'Mới 100%',
            price: 10490000,
            stockQuantity: 35,
            images: [
              { imageUrl: 'https://images.unsplash.com/photo-1546868871-7041f2a55e12?auto=format&fit=crop&w=800&q=80', isMain: true },
            ],
          },
          {
            sku: 'AWS10-42-RGD',
            color: 'Vàng Hồng (Rose Gold)',
            size: '42mm GPS',
            condition: 'Mới 100%',
            price: 10490000,
            stockQuantity: 28,
            images: [
              { imageUrl: 'https://images.unsplash.com/photo-1508685096489-7aacd43bd3b1?auto=format&fit=crop&w=800&q=80', isMain: true },
            ],
          },
        ],
        specifications: [
          { specName: 'Màn hình', specValue: 'Wide-angle Always-On Retina LTPO3 OLED, 2000 nits' },
          { specName: 'Vi xử lý', specValue: 'Apple S10 SiP 64-bit' },
          { specName: 'Kháng nước', specValue: '50m (WR50), đo nhiệt độ nước & độ sâu' },
        ],
      },

      // --- AirPods & Tai nghe ---
      {
        name: 'Tai nghe Apple AirPods Pro 2 (USB-C)',
        category: 'AirPods & Tai nghe',
        description:
          'Khử tiếng ồn chủ động ANC gấp 2 lần nhờ chip H2, Âm thanh Thích ứng thông minh, Âm thanh Không gian cá nhân hóa và hộp sạc MagSafe USB-C kháng bụi nước IP54.',
        variants: [
          {
            sku: 'APP2-USBC-WHT',
            color: 'Trắng',
            size: 'Bản sạc MagSafe USB-C',
            condition: 'Mới 100%',
            price: 5790000,
            stockQuantity: 50,
            images: [
              { imageUrl: 'https://images.unsplash.com/photo-1600294037681-c80b4cb5b434?auto=format&fit=crop&w=800&q=80', isMain: true },
            ],
          },
        ],
        specifications: [
          { specName: 'Chip âm thanh', specValue: 'Apple H2 + Chip U1 tìm kiếm chính xác trong hộp sạc' },
          { specName: 'Thời lượng pin', specValue: '6 giờ nghe liên tục (30 giờ kèm hộp sạc)' },
          { specName: 'Kháng bụi & nước', specValue: 'Chuẩn IP54 cho cả tai nghe và hộp sạc' },
        ],
      },
      {
        name: 'Tai nghe Chụp Tai Chống Ồn Sony WH-1000XM5',
        category: 'AirPods & Tai nghe',
        description:
          'Ông vua chống ồn chụp tai với 8 micro và bộ xử lý kép V1 + QN1, chuẩn âm thanh Hi-Res Audio LDAC chi tiết cùng đệm tai da mềm đeo êm ái cả ngày.',
        variants: [
          {
            sku: 'SONY-XM5-BLK',
            color: 'Đen Nhám',
            size: 'Tiêu chuẩn',
            condition: 'Mới 100%',
            price: 6990000,
            stockQuantity: 24,
            images: [
              { imageUrl: 'https://images.unsplash.com/photo-1505740420928-5e560c06d30e?auto=format&fit=crop&w=800&q=80', isMain: true },
            ],
          },
          {
            sku: 'SONY-XM5-SLV',
            color: 'Bạc Platinum',
            size: 'Tiêu chuẩn',
            condition: 'Mới 100%',
            price: 6990000,
            stockQuantity: 18,
            images: [
              { imageUrl: 'https://images.unsplash.com/photo-1546435770-a3e426bf472b?auto=format&fit=crop&w=800&q=80', isMain: true },
            ],
          },
        ],
        specifications: [
          { specName: 'Màng loa', specValue: '30mm sợi carbon độ nhạy cao, hỗ trợ LDAC / DSEE Extreme' },
          { specName: 'Thời lượng pin', specValue: '30 giờ bật ANC (Sạc nhanh 3 phút nghe 3 giờ)' },
          { specName: 'Kết nối', specValue: 'Bluetooth 5.2 Multipoint kết nối 2 thiết bị cùng lúc' },
        ],
      },

      // --- Màn hình & Phụ kiện ---
      {
        name: 'Màn hình Đồ họa LG UltraFine 27 inch 4K USB-C',
        category: 'Màn hình & Phụ kiện',
        description:
          'Màn hình 4K IPS chuẩn màu 99% sRGB / DCI-P3 tối ưu cho MacBook & PC, kết nối chỉ bằng 1 sợi cáp USB-C vừa xuất hình 4K vừa sạc ngược Power Delivery 90W.',
        variants: [
          {
            sku: 'LG-27UP850N-4K',
            color: 'Trắng Bạc',
            size: '27 inch 4K UHD',
            condition: 'Mới 100%',
            price: 9490000,
            stockQuantity: 15,
            images: [
              { imageUrl: 'https://images.unsplash.com/photo-1527443224154-c4a3942d3acf?auto=format&fit=crop&w=800&q=80', isMain: true },
            ],
          },
        ],
        specifications: [
          { specName: 'Tấm nền', specValue: '27 inch IPS 4K UHD (3840 x 2160), DisplayHDR 400' },
          { specName: 'Độ phủ màu', specValue: '95% DCI-P3, cân màu sẵn từ nhà máy' },
          { specName: 'Cổng kết nối', specValue: 'USB-C (PD 90W), 2x HDMI, DisplayPort 1.4, 2x USB-A 3.0' },
        ],
      },
      {
        name: 'Pin Dự Phòng Anker MagGo Qi2 10.000mAh 15W',
        category: 'Màn hình & Phụ kiện',
        description:
          'Sạc không dây từ tính chuẩn Qi2 công suất 15W nhanh gấp đôi chuẩn thường cho iPhone, tích hợp màn hình LCD thông minh báo % pin và chân đế gập tiện lợi.',
        variants: [
          {
            sku: 'ANK-MAGGO-10K-BLK',
            color: 'Đen',
            size: '10.000mAh',
            condition: 'Mới 100%',
            price: 1690000,
            stockQuantity: 60,
            images: [
              { imageUrl: 'https://images.unsplash.com/photo-1609091839311-d5365f9ff1c5?auto=format&fit=crop&w=800&q=80', isMain: true },
            ],
          },
          {
            sku: 'ANK-MAGGO-10K-WHT',
            color: 'Trắng',
            size: '10.000mAh',
            condition: 'Mới 100%',
            price: 1690000,
            stockQuantity: 45,
            images: [
              { imageUrl: 'https://images.unsplash.com/photo-1583863788434-e58a36330cf0?auto=format&fit=crop&w=800&q=80', isMain: true },
            ],
          },
        ],
        specifications: [
          { specName: 'Dung lượng', specValue: '10.000 mAh' },
          { specName: 'Công suất sạc', specValue: 'Sạc không dây từ tính Qi2 15W / Sạc có dây USB-C PD 27W' },
          { specName: 'Tính năng', specValue: 'Chân đế Kickstand gập mở + Màn hình Smart Display' },
        ],
      },
    ];

    const seededProducts = [];
    for (const p of productsData) {
      const cat = catMap[p.category];
      let existingProd = await Product.findOne({ name: p.name });
      if (!existingProd) {
        existingProd = await Product.create({
          name: p.name,
          description: p.description,
          categoryId: cat._id,
          variants: p.variants,
          specifications: p.specifications,
        });
      } else {
        // Cập nhật lại ảnh đẹp & biến thể nếu trước đó dùng ảnh placeholder cũ
        const hasPlaceholder = existingProd.variants?.some((v) =>
          v.images?.some((img) => (img.imageUrl || '').includes('via.placeholder.com'))
        );
        if (hasPlaceholder) {
          existingProd.description = p.description;
          existingProd.variants = p.variants;
          existingProd.specifications = p.specifications;
          await existingProd.save();
        }
      }
      seededProducts.push(existingProd);
    }
    console.log(`[Seed] Đã đồng bộ ${seededProducts.length} sản phẩm kèm đầy đủ biến thể & thông số.`);

    // =========================================================================
    // 4. BANNER TRANG CHỦ (5 BANNER GRID & SLIDER)
    // =========================================================================
    const bannersData = [
      {
        title: 'iPhone 16 & 17 Pro Max VN/A — Thu Cũ Đổi Mới Trợ Giá Tới 3 Triệu',
        imageUrl: 'https://images.unsplash.com/photo-1696446701796-da61225697cc?auto=format&fit=crop&w=1400&q=85',
        linkUrl: `/category/${catMap['iPhone']._id}`,
        isActive: true,
        displayOrder: 1,
      },
      {
        title: 'MacBook Air M3 & MacBook Pro M4 — Đặc Quyền Sinh Viên Giảm Tới 2.5 Triệu',
        imageUrl: 'https://images.unsplash.com/photo-1517336714731-489689fd1ca8?auto=format&fit=crop&w=1200&q=85',
        linkUrl: `/category/${catMap['MacBook & Laptop']._id}`,
        isActive: true,
        displayOrder: 2,
      },
      {
        title: 'Samsung Galaxy S25 Ultra Galaxy AI — Đặt Trước Tặng Gói Bảo Hành Rơi Vỡ',
        imageUrl: 'https://images.unsplash.com/photo-1610945415295-d9bbf067e59c?auto=format&fit=crop&w=1200&q=85',
        linkUrl: `/category/${catMap['Samsung']._id}`,
        isActive: true,
        displayOrder: 3,
      },
      {
        title: 'iPad Pro M4 OLED Siêu Mỏng — Đỉnh Cao Sáng Tạo Cùng Apple Pencil Pro',
        imageUrl: 'https://images.unsplash.com/photo-1544244015-0df4b3ffc6b0?auto=format&fit=crop&w=1200&q=85',
        linkUrl: `/category/${catMap['iPad & Tablet']._id}`,
        isActive: true,
        displayOrder: 4,
      },
      {
        title: 'Tuần Lễ Âm Thanh & Đồng Hồ Thông Minh — Ưu Đãi Lên Đến 25%',
        imageUrl: 'https://images.unsplash.com/photo-1505740420928-5e560c06d30e?auto=format&fit=crop&w=1200&q=85',
        linkUrl: `/category/${catMap['AirPods & Tai nghe']._id}`,
        isActive: true,
        displayOrder: 5,
      },
    ];

    for (const b of bannersData) {
      const exists = await Banner.findOne({ title: b.title });
      if (!exists) {
        await Banner.create(b);
      }
    }
    console.log(`[Seed] Đã đồng bộ ${bannersData.length} banner trang chủ.`);

    // =========================================================================
    // 5. MÃ GIẢM GIÁ (6 COUPONS THEO CÁC HẠNG THÀNH VIÊN)
    // =========================================================================
    const futureDate = (days) => new Date(Date.now() + days * 24 * 60 * 60 * 1000);
    const couponsData = [
      {
        code: 'WELCOME100K',
        discountAmount: 100000,
        minimumOrderAmount: 1000000,
        requiredRank: 'All',
        usageLimit: 200,
        expirationDate: futureDate(120),
        isActive: true,
      },
      {
        code: 'FREESHIP50K',
        discountAmount: 50000,
        minimumOrderAmount: 500000,
        requiredRank: 'All',
        usageLimit: 500,
        expirationDate: futureDate(90),
        isActive: true,
      },
      {
        code: 'TECH300K',
        discountAmount: 300000,
        minimumOrderAmount: 10000000,
        requiredRank: 'Bronze',
        usageLimit: 150,
        expirationDate: futureDate(120),
        isActive: true,
      },
      {
        code: 'SILVER500K',
        discountAmount: 500000,
        minimumOrderAmount: 15000000,
        requiredRank: 'Silver',
        usageLimit: 100,
        expirationDate: futureDate(150),
        isActive: true,
      },
      {
        code: 'GOLD1TR',
        discountAmount: 1000000,
        minimumOrderAmount: 25000000,
        requiredRank: 'Gold',
        usageLimit: 80,
        expirationDate: futureDate(180),
        isActive: true,
      },
      {
        code: 'DIAMOND2TR',
        discountAmount: 2000000,
        minimumOrderAmount: 35000000,
        requiredRank: 'Diamond',
        usageLimit: 50,
        expirationDate: futureDate(180),
        isActive: true,
      },
    ];

    for (const cp of couponsData) {
      const exists = await Coupon.findOne({ code: cp.code });
      if (!exists) {
        await Coupon.create({ ...cp, timesUsed: 0 });
      }
    }
    console.log(`[Seed] Đã đồng bộ ${couponsData.length} mã giảm giá theo hạng thành viên.`);

    // =========================================================================
    // 6. ĐƠN HÀNG MẪU TRẢI ĐỀU CÁC THÁNG (CHO BIỂU ĐỒ ADMIN DASHBOARD SỐNG ĐỘNG)
    // =========================================================================
    const currentOrderCount = await Order.countDocuments();
    if (currentOrderCount < 10) {
      const year = new Date().getFullYear();
      const customerUsers = seededUsers.filter((u) => u.role === 'User');

      const buildOrderItem = (prodIndex, varIndex = 0, quantity = 1) => {
        const prod = seededProducts[prodIndex % seededProducts.length];
        const variant = prod.variants[varIndex % prod.variants.length] || prod.variants[0];
        return {
          productId: prod._id,
          productVariantId: variant._id,
          productName: prod.name,
          color: variant.color,
          size: variant.size,
          sku: variant.sku,
          productImage: variant.images?.[0]?.imageUrl || '',
          quantity,
          unitPrice: variant.price,
        };
      };

      const sampleOrdersPlan = [
        { month: 0, day: 15, userIdx: 0, items: [buildOrderItem(1, 0, 1)], status: 'delivered', paymentMethod: 'VietQR', paymentStatus: 'Paid' },
        { month: 1, day: 10, userIdx: 1, items: [buildOrderItem(7, 0, 1), buildOrderItem(14, 0, 1)], status: 'delivered', paymentMethod: 'COD', paymentStatus: 'Paid' },
        { month: 2, day: 22, userIdx: 2, items: [buildOrderItem(4, 0, 1)], status: 'delivered', paymentMethod: 'VietQR', paymentStatus: 'Paid' },
        { month: 3, day: 18, userIdx: 3, items: [buildOrderItem(10, 0, 1), buildOrderItem(17, 0, 2)], status: 'delivered', paymentMethod: 'BankTransfer', paymentStatus: 'Paid' },
        { month: 4, day: 9, userIdx: 4, items: [buildOrderItem(8, 0, 1)], status: 'delivered', paymentMethod: 'VietQR', paymentStatus: 'Paid' },
        { month: 5, day: 25, userIdx: 5, items: [buildOrderItem(0, 0, 1), buildOrderItem(14, 0, 1)], status: 'delivered', paymentMethod: 'VietQR', paymentStatus: 'Paid' },
        { month: 6, day: 14, userIdx: 0, items: [buildOrderItem(12, 0, 1)], status: 'delivered', paymentMethod: 'COD', paymentStatus: 'Paid' },
        { month: 7, day: 20, userIdx: 1, items: [buildOrderItem(5, 0, 1)], status: 'delivered', paymentMethod: 'VietQR', paymentStatus: 'Paid' },
        { month: 8, day: 12, userIdx: 2, items: [buildOrderItem(2, 0, 1), buildOrderItem(13, 0, 1)], status: 'delivered', paymentMethod: 'COD', paymentStatus: 'Paid' },
        { month: 9, day: 27, userIdx: 3, items: [buildOrderItem(9, 0, 1)], status: 'delivered', paymentMethod: 'BankTransfer', paymentStatus: 'Paid' },
        { month: 10, day: 16, userIdx: 4, items: [buildOrderItem(0, 1, 1), buildOrderItem(15, 0, 1)], status: 'delivered', paymentMethod: 'VietQR', paymentStatus: 'Paid' },
        { month: 11, day: 5, userIdx: 5, items: [buildOrderItem(1, 1, 1), buildOrderItem(16, 0, 1)], status: 'delivered', paymentMethod: 'VietQR', paymentStatus: 'Paid' },
        { month: 11, day: 12, userIdx: 0, items: [buildOrderItem(6, 0, 1)], status: 'shipped', paymentMethod: 'COD', paymentStatus: 'Unpaid' },
        { month: 11, day: 14, userIdx: 1, items: [buildOrderItem(11, 0, 1), buildOrderItem(17, 1, 1)], status: 'processing', paymentMethod: 'VietQR', paymentStatus: 'Paid' },
        { month: 11, day: 15, userIdx: 2, items: [buildOrderItem(3, 0, 1)], status: 'pending', paymentMethod: 'COD', paymentStatus: 'Unpaid' },
      ];

      for (const plan of sampleOrdersPlan) {
        const customer = customerUsers[plan.userIdx % customerUsers.length];
        const subTotal = plan.items.reduce((sum, it) => sum + it.unitPrice * it.quantity, 0);
        const discount = subTotal >= 20000000 ? 300000 : 0;
        const order = new Order({
          userId: customer._id,
          orderDate: new Date(year, plan.month, plan.day, 10, 30, 0),
          totalAmount: subTotal - discount,
          couponCode: discount > 0 ? 'TECH300K' : null,
          discountAmount: discount,
          shippingFee: 0,
          status: plan.status,
          shippingAddress: customer.address,
          phone: customer.phoneNumber,
          paymentMethod: plan.paymentMethod,
          paymentStatus: plan.paymentStatus,
          items: plan.items,
        });
        await order.save();
      }
      console.log(`[Seed] Đã tạo thêm ${sampleOrdersPlan.length} đơn hàng mẫu trải đều 12 tháng cho biểu đồ thống kê.`);
    }

    // 7. Đồng bộ tổng tiền tích lũy & hạng thành viên cho toàn bộ User
    const allUsers = await User.find().select('_id fullName email');
    for (const u of allUsers) {
      await syncUserLoyalty(u._id);
    }
    console.log(`[Seed] Đã đồng bộ tổng tiền tích lũy & hạng thành viên cho ${allUsers.length} tài khoản.`);

    const summary = {
      users: await User.countDocuments(),
      categories: await Category.countDocuments(),
      products: await Product.countDocuments(),
      banners: await Banner.countDocuments(),
      coupons: await Coupon.countDocuments(),
      orders: await Order.countDocuments(),
    };
    console.log('\n[Seed] HOÀN TẤT! Tổng số dữ liệu hiện tại trong MongoDB:', summary);
    process.exit(0);
  } catch (err) {
    console.error('[Seed] Lỗi:', err);
    process.exit(1);
  }
};

seed();
