# Đặc tả Use Case chi tiết (13 chức năng)

---

## UC-01: Đăng nhập & Quên mật khẩu
- **Tác nhân (Actor):** Khách hàng, Nhân viên (Staff), Quản trị viên (Admin), Hệ thống Email.
- **Mô tả:** Cho phép người dùng đăng nhập vào hệ thống bằng Email/Mật khẩu hoặc khôi phục mật khẩu thông qua mã OTP gửi về Email.
- **Tiền điều kiện:** Người dùng đã có tài khoản trong hệ thống (đã xác thực Email đối với đăng nhập).
- **Hậu điều kiện:** Người dùng đăng nhập thành công và được cấp JWT Token để truy cập các chức năng theo đúng phân quyền (`User`, `Staff`, `Admin`), hoặc cập nhật thành công mật khẩu mới.
- **Luồng sự kiện chính (Đăng nhập):**
  1. Người dùng chọn chức năng **Đăng nhập**.
  2. Hệ thống hiển thị form đăng nhập (Email, Mật khẩu).
  3. Người dùng nhập Email, Mật khẩu và nhấn **Đăng nhập**.
  4. Hệ thống kiểm tra định dạng dữ liệu, tìm tài khoản theo Email, đối chiếu mật khẩu (`passwordHash`) và trạng thái `emailConfirmed`.
  5. Hệ thống cấp JWT Token và điều hướng theo vai trò (`User` → Trang chủ, `Staff` → `/admin/workspace`, `Admin` → `/admin/dashboard`).
- **Luồng thay thế / Ngoại lệ:**
  - *4a. Sai Email hoặc Mật khẩu / Chưa xác thực Email:* Hệ thống trả về thông báo lỗi và giữ người dùng ở form đăng nhập.
  - *1a. Quên mật khẩu:*
    1. Người dùng chọn **Quên mật khẩu** và nhập Email đã đăng ký.
    2. Hệ thống kiểm tra Email, sinh mã OTP (`otpCode`, `otpExpiresAt`) và gửi về Email người dùng.
    3. Người dùng nhập mã OTP và Mật khẩu mới.
    4. Hệ thống xác thực OTP còn hạn, cập nhật `passwordHash` mới và thông báo thành công.
    - *Ngoại lệ:* OTP sai hoặc hết hạn → Hệ thống báo lỗi, cho phép nhập lại hoặc gửi lại OTP.

---

## UC-02: Đăng ký & Xác thực OTP
- **Tác nhân (Actor):** Khách hàng, Hệ thống Email.
- **Mô tả:** Cho phép người dùng mới tạo tài khoản và xác thực địa chỉ Email bằng mã OTP để kích hoạt tài khoản.
- **Tiền điều kiện:** Người dùng chưa có tài khoản với Email đang đăng ký.
- **Hậu điều kiện:** Tài khoản mới được lưu vào CSDL với vai trò mặc định `User` và trạng thái `emailConfirmed = true`.
- **Luồng sự kiện chính:**
  1. Người dùng chọn chức năng **Đăng ký**.
  2. Hệ thống hiển thị form đăng ký (Họ tên, Email, Mật khẩu, Số điện thoại).
  3. Người dùng điền thông tin và nhấn **Đăng ký**.
  4. Hệ thống kiểm tra tính hợp lệ và kiểm tra Email chưa tồn tại trong CSDL.
  5. Hệ thống tạo tài khoản (`emailConfirmed = false`), sinh mã OTP và gửi về Email người dùng, sau đó chuyển sang màn hình nhập OTP.
  6. Người dùng nhập mã OTP và nhấn **Xác nhận**.
  7. Hệ thống kiểm tra OTP hợp lệ, cập nhật `emailConfirmed = true` và kích hoạt tài khoản.
- **Luồng thay thế / Ngoại lệ:**
  - *4a. Email đã tồn tại hoặc dữ liệu không hợp lệ:* Hệ thống thông báo lỗi tại form đăng ký.
  - *7a. OTP sai hoặc hết hạn:* Hệ thống thông báo lỗi; người dùng có thể chọn **Gửi lại OTP**.

---

## UC-03: Xem & So sánh sản phẩm
- **Tác nhân (Actor):** Khách hàng (bao gồm khách vãng lai).
- **Mô tả:** Cho phép khách hàng duyệt trang chủ, tìm kiếm, lọc sản phẩm theo danh mục, xem chi tiết biến thể/thông số kỹ thuật và so sánh giữa các sản phẩm.
- **Tiền điều kiện:** Hệ thống có dữ liệu Danh mục, Sản phẩm và Banner đang hoạt động.
- **Hậu điều kiện:** Khách hàng xem được thông tin chi tiết sản phẩm hoặc bảng đối chiếu thông số kỹ thuật giữa các sản phẩm đã chọn.
- **Luồng sự kiện chính:**
  1. Khách hàng truy cập **Trang chủ**.
  2. Hệ thống tải Banner, Danh mục và danh sách Sản phẩm.
  3. Khách hàng tìm kiếm theo từ khóa hoặc lọc theo Danh mục.
  4. Hệ thống truy vấn và hiển thị danh sách sản phẩm phù hợp.
  5. Khách hàng chọn một sản phẩm để xem chi tiết.
  6. Hệ thống hiển thị thông tin sản phẩm, các biến thể (`color`, `size`, `condition`, `price`, `stockQuantity`), hình ảnh và thông số kỹ thuật (`specifications`).
  7. Khách hàng chọn thêm từ 2 sản phẩm trở lên vào danh sách **So sánh**.
  8. Hệ thống đối chiếu thông số và hiển thị bảng so sánh chi tiết.
- **Luồng thay thế / Ngoại lệ:**
  - *7a. Khách hàng không có nhu cầu so sánh:* Kết thúc quá trình xem chi tiết sản phẩm.
  - *7b. Chưa đủ 2 sản phẩm để so sánh:* Hệ thống nhắc chọn thêm sản phẩm.

---

## UC-04: Giỏ hàng & Thanh toán
- **Tác nhân (Actor):** Khách hàng.
- **Mô tả:** Cho phép khách hàng thêm sản phẩm (theo biến thể) vào giỏ hàng, cập nhật số lượng, áp dụng mã giảm giá (Coupon) và tiến hành đặt hàng (Checkout).
- **Tiền điều kiện:** Khách hàng đã đăng nhập; sản phẩm và biến thể còn tồn kho (`stockQuantity > 0`).
- **Hậu điều kiện:** Đơn hàng mới (`Order`) được tạo, tồn kho biến thể được trừ tương ứng, giỏ hàng (`Cart`) được làm trống.
- **Luồng sự kiện chính:**
  1. Tại trang chi tiết sản phẩm, khách hàng chọn biến thể, số lượng và nhấn **Thêm vào giỏ hàng**.
  2. Hệ thống lưu sản phẩm vào `Cart` của khách hàng.
  3. Khách hàng mở trang **Giỏ hàng**, kiểm tra hoặc chỉnh sửa số lượng / xóa sản phẩm.
  4. (Tùy chọn) Khách hàng nhập mã giảm giá (**Coupon**) và nhấn **Áp dụng**.
  5. Hệ thống kiểm tra điều kiện Coupon (`isActive`, `expirationDate`, `minimumOrderAmount`, `requiredRank`, `usageLimit`) và tính số tiền giảm.
  6. Khách hàng nhấn **Đặt hàng (Checkout)**, nhập địa chỉ nhận hàng, số điện thoại và chọn phương thức thanh toán.
  7. Hệ thống kiểm tra tồn kho, tạo `Order` mới (tính `totalAmount`, `discountAmount`, `rankDiscountAmount`, `shippingFee`), trừ `stockQuantity`, xóa `Cart` và thông báo đặt hàng thành công.
- **Luồng thay thế / Ngoại lệ:**
  - *5a. Mã giảm giá không hợp lệ / hết hạn / chưa đủ điều kiện:* Hệ thống thông báo lý do từ chối áp dụng mã.
  - *7a. Số lượng đặt vượt quá tồn kho:* Hệ thống báo lỗi hết hàng và yêu cầu điều chỉnh số lượng.

---

## UC-05: Quản lý Tài khoản & Đơn hàng
- **Tác nhân (Actor):** Khách hàng.
- **Mô tả:** Cho phép khách hàng xem/cập nhật thông tin cá nhân, đổi mật khẩu, theo dõi lịch sử đơn hàng và hủy đơn hàng khi trạng thái cho phép.
- **Tiền điều kiện:** Khách hàng đã đăng nhập.
- **Hậu điều kiện:** Thông tin hồ sơ hoặc mật khẩu mới được lưu; nếu hủy đơn hàng, trạng thái đơn chuyển sang `cancelled` và tồn kho được hoàn lại.
- **Luồng sự kiện chính:**
  1. Khách hàng truy cập khu vực **Tài khoản cá nhân**.
  2. Khách hàng chọn một trong các mục: **Hồ sơ**, **Đổi mật khẩu**, hoặc **Đơn hàng của tôi**.
  3. *Nếu chọn Hồ sơ:* Khách hàng chỉnh sửa Họ tên, Số điện thoại, Địa chỉ và nhấn **Lưu** → Hệ thống cập nhật CSDL.
  4. *Nếu chọn Đổi mật khẩu:* Khách hàng nhập mật khẩu cũ và mật khẩu mới → Hệ thống kiểm tra mật khẩu cũ đúng và lưu `passwordHash` mới.
  5. *Nếu chọn Đơn hàng của tôi:* Hệ thống hiển thị danh sách đơn hàng và chi tiết từng đơn.
  6. Khách hàng có thể nhấn **Hủy đơn hàng** đối với đơn đang chờ xử lý → Hệ thống cập nhật trạng thái đơn và hoàn lại tồn kho.
- **Luồng thay thế / Ngoại lệ:**
  - *4a. Mật khẩu cũ không đúng:* Hệ thống báo lỗi và từ chối cập nhật.
  - *6a. Đơn hàng đã giao hoặc đang vận chuyển:* Hệ thống không cho phép hủy đơn.

---

## UC-06: Chat AI & Hỗ trợ trực tuyến
- **Tác nhân (Actor):** Khách hàng, Nhân viên hỗ trợ (Staff / Admin).
- **Mô tả:** Cho phép khách hàng hỏi đáp tư vấn sản phẩm với Trợ lý AI và chuyển tiếp sang trò chuyện trực tiếp (realtime) với nhân viên hỗ trợ khi cần.
- **Tiền điều kiện:** Hệ thống và dịch vụ Socket.IO đang hoạt động.
- **Hậu điều kiện:** Khách hàng nhận được câu trả lời từ AI hoặc được nhân viên hỗ trợ giải đáp và đóng phiên hỗ trợ (`resolved`).
- **Luồng sự kiện chính:**
  1. Khách hàng mở hộp thoại **Chat** và nhập câu hỏi.
  2. Hệ thống gửi câu hỏi tới **Trợ lý AI** và trả về câu trả lời cho khách hàng.
  3. Nếu cần hỗ trợ sâu hơn, khách hàng nhấn **Gặp nhân viên hỗ trợ**.
  4. Hệ thống tạo phiên `SupportConversation` (`mode = 'waiting_staff'`) và thông báo realtime qua Socket tới Nhân viên.
  5. Nhân viên tiếp nhận hội thoại (`mode = 'staff_active'`) và nhắn tin trao đổi trực tiếp với khách hàng.
  6. Sau khi giải quyết xong, Nhân viên đánh dấu **Hoàn tất** (`mode = 'resolved'`).
- **Luồng thay thế / Ngoại lệ:**
  - *3a. Khách hàng hài lòng với câu trả lời của AI:* Kết thúc hội thoại mà không cần chuyển nhân viên.
  - *5a. Khách hàng muốn quay lại chat với AI:* Khách hàng chọn **Quay lại AI**, hệ thống chuyển chế độ hội thoại về AI.

---

## UC-07: Quản lý Sản phẩm & Biến thể
- **Tác nhân (Actor):** Nhân viên (Staff), Quản trị viên (Admin).
- **Mô tả:** Cho phép Staff/Admin xem danh sách và thực hiện thêm, sửa, xóa sản phẩm, biến thể (SKU, màu, size, giá, tồn kho), thông số kỹ thuật và upload hình ảnh. *(Lưu ý: Tạo mới sản phẩm chính, xóa sản phẩm và xóa biến thể yêu cầu quyền `Admin`).*
- **Tiền điều kiện:** Người dùng đã đăng nhập với vai trò `Staff` hoặc `Admin`.
- **Hậu điều kiện:** Dữ liệu sản phẩm, biến thể và ảnh được cập nhật đồng bộ trong CSDL.
- **Luồng sự kiện chính:**
  1. Staff/Admin truy cập trang **Quản lý Sản phẩm & Biến thể**.
  2. Hệ thống tải danh sách sản phẩm và tổng tồn kho.
  3. Staff/Admin chọn **Thêm mới**, **Chỉnh sửa**, hoặc **Xóa** sản phẩm/biến thể.
  4. *Nếu Thêm/Sửa:* Nhập thông tin sản phẩm, thông số kỹ thuật, biến thể và upload hình ảnh.
  5. Hệ thống kiểm tra phân quyền và tính hợp lệ của dữ liệu, lưu ảnh lên server và cập nhật CSDL.
  6. *Nếu Xóa:* Admin xác nhận xóa → Hệ thống xóa bản ghi khỏi CSDL và làm mới danh sách.
- **Luồng thay thế / Ngoại lệ:**
  - *5a. Dữ liệu thiếu/sai định dạng hoặc Staff thực hiện thao tác chỉ dành cho Admin:* Hệ thống báo lỗi và từ chối lưu.

---

## UC-08: Quản lý Danh mục
- **Tác nhân (Actor):** Quản trị viên (Admin).
- **Mô tả:** Cho phép Admin xem, thêm mới, chỉnh sửa và xóa các danh mục sản phẩm.
- **Tiền điều kiện:** Người dùng đã đăng nhập với vai trò `Admin`.
- **Hậu điều kiện:** Danh mục sản phẩm được thêm/cập nhật/xóa trong CSDL.
- **Luồng sự kiện chính:**
  1. Admin truy cập trang **Quản lý Danh mục**.
  2. Hệ thống tải danh sách danh mục hiện có.
  3. Admin chọn **Thêm**, **Sửa**, hoặc **Xóa** danh mục.
  4. *Nếu Thêm/Sửa:* Nhập tên danh mục (`name`), mô tả (`description`) và nhấn **Lưu**.
  5. Hệ thống kiểm tra quyền `AdminOnly` và tính hợp lệ của dữ liệu, sau đó lưu vào CSDL.
  6. *Nếu Xóa:* Admin xác nhận xóa → Hệ thống xóa danh mục và cập nhật lại danh sách.
- **Luồng thay thế / Ngoại lệ:**
  - *5a. Tên danh mục trống hoặc không đủ quyền Admin:* Hệ thống thông báo lỗi.

---

## UC-09: Quản lý Banner
- **Tác nhân (Actor):** Nhân viên (Staff), Quản trị viên (Admin).
- **Mô tả:** Cho phép Staff/Admin quản lý các banner quảng cáo hiển thị trên trang chủ (tiêu đề, hình ảnh, liên kết, thứ tự hiển thị, trạng thái bật/tắt). *(Xóa banner yêu cầu quyền `Admin`).*
- **Tiền điều kiện:** Người dùng đã đăng nhập với vai trò `Staff` hoặc `Admin`.
- **Hậu điều kiện:** Danh sách Banner được cập nhật và hiển thị đúng trên trang chủ.
- **Luồng sự kiện chính:**
  1. Staff/Admin truy cập trang **Quản lý Banner**.
  2. Hệ thống tải danh sách Banner.
  3. Staff/Admin chọn **Thêm**, **Sửa**, hoặc **Xóa** Banner.
  4. *Nếu Thêm/Sửa:* Nhập tiêu đề, link liên kết, thứ tự hiển thị, trạng thái `isActive` và upload ảnh Banner.
  5. Hệ thống kiểm tra dữ liệu hợp lệ, lưu ảnh và cập nhật CSDL.
  6. *Nếu Xóa:* Admin xác nhận xóa → Hệ thống xóa Banner khỏi CSDL.
- **Luồng thay thế / Ngoại lệ:**
  - *5a. Thiếu ảnh hoặc dữ liệu không hợp lệ:* Hệ thống báo lỗi và yêu cầu nhập lại.

---

## UC-10: Quản lý Đơn hàng
- **Tác nhân (Actor):** Nhân viên (Staff), Quản trị viên (Admin).
- **Mô tả:** Cho phép Staff/Admin xem danh sách toàn bộ đơn hàng, lọc đơn, xem chi tiết và cập nhật trạng thái giao hàng hoặc trạng thái thanh toán. *(Xóa đơn hàng yêu cầu quyền `Admin`).*
- **Tiền điều kiện:** Người dùng đã đăng nhập với vai trò `Staff` hoặc `Admin`.
- **Hậu điều kiện:** Trạng thái đơn hàng hoặc trạng thái thanh toán được cập nhật chính xác trong CSDL.
- **Luồng sự kiện chính:**
  1. Staff/Admin truy cập trang **Quản lý Đơn hàng**.
  2. Hệ thống tải danh sách đơn hàng (hỗ trợ lọc theo trạng thái, tìm kiếm).
  3. Staff/Admin chọn một đơn hàng để xem chi tiết.
  4. Staff/Admin chọn cập nhật **Trạng thái đơn hàng** (VD: `pending` → `processing` → `shipped` → `delivered`) hoặc cập nhật **Trạng thái thanh toán** (`Unpaid` / `Paid`).
  5. Hệ thống kiểm tra hợp lệ, lưu thay đổi vào CSDL và cập nhật danh sách.
- **Luồng thay thế / Ngoại lệ:**
  - *4a. Trạng thái chuyển đổi không hợp lệ:* Hệ thống báo lỗi và giữ nguyên trạng thái cũ.

---

## UC-11: Quản lý Mã giảm giá (Coupon)
- **Tác nhân (Actor):** Quản trị viên (Admin).
- **Mô tả:** Cho phép Admin tạo mới, chỉnh sửa, kích hoạt/tắt hoặc xóa các mã giảm giá.
- **Tiền điều kiện:** Người dùng đã đăng nhập với vai trò `Admin`.
- **Hậu điều kiện:** Mã giảm giá được lưu/cập nhật/xóa trong CSDL.
- **Luồng sự kiện chính:**
  1. Admin truy cập trang **Quản lý Mã giảm giá**.
  2. Hệ thống tải danh sách Coupon hiện có.
  3. Admin chọn **Thêm**, **Sửa**, hoặc **Xóa** Coupon.
  4. *Nếu Thêm/Sửa:* Nhập mã (`code`), mức giảm (`discountAmount`), đơn tối thiểu (`minimumOrderAmount`), hạng thành viên yêu cầu (`requiredRank`), giới hạn lượt dùng (`usageLimit`), ngày hết hạn (`expirationDate`) và nhấn **Lưu**.
  5. Hệ thống kiểm tra quyền `AdminOnly`, kiểm tra mã không trùng và dữ liệu hợp lệ, sau đó lưu vào CSDL.
  6. *Nếu Xóa:* Admin xác nhận xóa → Hệ thống xóa Coupon và cập nhật danh sách.
- **Luồng thay thế / Ngoại lệ:**
  - *5a. Mã Coupon bị trùng hoặc ngày hết hạn không hợp lệ:* Hệ thống thông báo lỗi tại form.

---

## UC-12: Quản lý Người dùng (User)
- **Tác nhân (Actor):** Quản trị viên (Admin).
- **Mô tả:** Cho phép Admin xem danh sách tài khoản người dùng, tạo tài khoản mới, chỉnh sửa thông tin, phân quyền (`Admin`, `Staff`, `User`) hoặc xóa tài khoản.
- **Tiền điều kiện:** Người dùng đã đăng nhập với vai trò `Admin`.
- **Hậu điều kiện:** Danh sách và thông tin phân quyền người dùng được cập nhật trong CSDL.
- **Luồng sự kiện chính:**
  1. Admin truy cập trang **Quản lý Người dùng**.
  2. Hệ thống tải danh sách người dùng và tổng số lượng tài khoản.
  3. Admin chọn **Thêm**, **Sửa/Phân quyền**, hoặc **Xóa** người dùng.
  4. *Nếu Thêm/Sửa:* Nhập/chỉnh sửa thông tin tài khoản, vai trò (`role`), hạng thành viên (`rank`) và nhấn **Lưu**.
  5. Hệ thống kiểm tra quyền `AdminOnly` và tính hợp lệ (Email không trùng), sau đó lưu vào CSDL.
  6. *Nếu Xóa:* Admin xác nhận xóa → Hệ thống xóa tài khoản khỏi CSDL.
- **Luồng thay thế / Ngoại lệ:**
  - *5a. Email đã tồn tại hoặc dữ liệu sai định dạng:* Hệ thống thông báo lỗi và không lưu.

---

## UC-13: Xem Dashboard Thống kê
- **Tác nhân (Actor):** Quản trị viên (Admin).
- **Mô tả:** Cho phép Admin theo dõi các chỉ số kinh doanh tổng quan dưới dạng biểu đồ: doanh thu theo tháng, top sản phẩm bán chạy và doanh thu theo danh mục.
- **Tiền điều kiện:** Người dùng đã đăng nhập với vai trò `Admin`.
- **Hậu điều kiện:** Các biểu đồ và số liệu thống kê được hiển thị chính xác theo bộ lọc thời gian.
- **Luồng sự kiện chính:**
  1. Admin truy cập trang **Dashboard Thống kê**.
  2. Hệ thống kiểm tra quyền `AdminOnly`.
  3. Admin chọn năm/khoảng thời gian hoặc bộ lọc thống kê.
  4. Hệ thống tổng hợp dữ liệu từ `Order`, `Product`, `Category` qua các API thống kê (`monthly-revenue`, `best-sellers`, `category-revenue`).
  5. Hệ thống hiển thị biểu đồ doanh thu theo tháng, danh sách sản phẩm bán chạy nhất và tỷ trọng doanh thu theo danh mục.
- **Luồng thay thế / Ngoại lệ:**
  - *2a. Tài khoản không phải Admin:* Hệ thống từ chối truy cập và chuyển hướng về trang làm việc của Staff.
