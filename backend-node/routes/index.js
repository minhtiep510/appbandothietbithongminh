const express = require('express');
const router = express.Router();

const { verifyToken, authorizePolicy } = require('../middlewares/authMiddleware');
const {
  otpSendRateLimit,
  otpVerifyRateLimit,
  loginRateLimit,
  checkoutRateLimit,
  paymentCheckRateLimit,
} = require('../middlewares/rateLimitMiddleware');
const upload = require('../middlewares/uploadMiddleware');
const validate = require('../middlewares/validateMiddleware');
const v = require('../validations');

const authCtrl = require('../controllers/authController');
const userCtrl = require('../controllers/userController');
const profileCtrl = require('../controllers/profileController');
const categoryCtrl = require('../controllers/categoryController');
const productCtrl = require('../controllers/productController');
const cartCtrl = require('../controllers/cartController');
const orderCtrl = require('../controllers/orderController');
const couponCtrl = require('../controllers/couponController');
const bannerCtrl = require('../controllers/bannerController');
const dashboardCtrl = require('../controllers/dashboardController');
const sepayCtrl = require('../controllers/sepayController');
const uploadCtrl = require('../controllers/uploadController');
const chatCtrl = require('../controllers/chatController');
const supportCtrl = require('../controllers/supportController');

// 1. Auth
router.post('/Auth/login', loginRateLimit, validate(v.auth.loginSchema), authCtrl.login);
router.post('/Auth/register', otpSendRateLimit, validate(v.auth.registerSchema), authCtrl.register);
router.post('/Auth/verify-email', otpVerifyRateLimit, validate(v.auth.verifyEmailSchema), authCtrl.verifyEmail);
router.post('/Auth/resend-otp', otpSendRateLimit, validate(v.auth.emailOnlySchema), authCtrl.resendOtp);
router.post('/Auth/forgot-password', otpSendRateLimit, validate(v.auth.emailOnlySchema), authCtrl.forgotPassword);
router.post('/Auth/verify-reset-otp', otpVerifyRateLimit, validate(v.auth.verifyEmailSchema), authCtrl.verifyResetOtp);
router.post('/Auth/reset-password', otpVerifyRateLimit, validate(v.auth.resetPasswordSchema), authCtrl.resetPassword);

// 2. User (AdminOnly)
router.get('/User/total', authorizePolicy('AdminOnly'), userCtrl.getUserCount);
router.get('/User', authorizePolicy('AdminOnly'), validate({ query: v.common.paginationQuery }), userCtrl.getAll);
router.get('/User/:id', authorizePolicy('AdminOnly'), validate({ params: v.common.idParam }), userCtrl.getById);
router.post('/User', authorizePolicy('AdminOnly'), validate({ body: v.user.createUserSchema }), userCtrl.create);
router.put(
  '/User/:id',
  authorizePolicy('AdminOnly'),
  validate({ params: v.common.idParam, body: v.user.updateUserSchema }),
  userCtrl.update
);
router.delete('/User/:id', authorizePolicy('AdminOnly'), validate({ params: v.common.idParam }), userCtrl.remove);

// 3. Profile (UserOrAdmin)
router.get('/Profile', authorizePolicy('UserOrAdmin'), profileCtrl.getProfile);
router.put(
  '/Profile',
  authorizePolicy('UserOrAdmin'),
  validate({ body: v.profile.updateProfileSchema }),
  profileCtrl.updateProfile
);
router.post(
  '/Profile/change-password',
  authorizePolicy('UserOrAdmin'),
  validate({ body: v.profile.changePasswordSchema }),
  profileCtrl.changePassword
);

// 4. Category
router.get('/Category', validate({ query: v.common.paginationQuery }), categoryCtrl.getAll);
router.get('/Category/:id', validate({ params: v.common.idParam }), categoryCtrl.getById);
router.post(
  '/Category',
  authorizePolicy('AdminOnly'),
  validate({ body: v.category.createCategorySchema }),
  categoryCtrl.create
);
router.put(
  '/Category/:id',
  authorizePolicy('AdminOnly'),
  validate({ params: v.common.idParam, body: v.category.updateCategorySchema }),
  categoryCtrl.update
);
router.delete(
  '/Category/:id',
  authorizePolicy('AdminOnly'),
  validate({ params: v.common.idParam }),
  categoryCtrl.remove
);

// 5. Product & Variants
router.get('/Product/total-stock', authorizePolicy('StaffOrAdmin'), productCtrl.getTotalStock);
router.get('/Product/compare', validate({ query: v.product.compareQuerySchema }), productCtrl.compareProducts);
router.get('/Product', validate({ query: v.product.productQuerySchema }), productCtrl.getAll);
router.get('/Product/:id', validate({ params: v.common.idParam }), productCtrl.getDetail);
router.post(
  '/Product',
  authorizePolicy('AdminOnly'),
  validate({ body: v.product.createProductSchema }),
  productCtrl.create
);
router.put(
  '/Product/:id',
  authorizePolicy('StaffOrAdmin'),
  validate({ params: v.common.idParam, body: v.product.updateProductSchema }),
  productCtrl.update
);
router.delete('/Product/:id', authorizePolicy('AdminOnly'), validate({ params: v.common.idParam }), productCtrl.remove);
router.post(
  '/Product/:productId/variants',
  authorizePolicy('StaffOrAdmin'),
  validate({ params: v.common.productIdParam, body: v.product.createVariantSchema }),
  productCtrl.createVariant
);
router.put(
  '/Product/variant/:id',
  authorizePolicy('StaffOrAdmin'),
  validate({ params: v.common.idParam, body: v.product.updateVariantSchema }),
  productCtrl.updateVariant
);
router.delete(
  '/Product/variant/:id',
  authorizePolicy('AdminOnly'),
  validate({ params: v.common.idParam }),
  productCtrl.deleteVariant
);

// 6. Cart (UserOrAdmin)
router.get('/Cart', authorizePolicy('UserOrAdmin'), cartCtrl.getCart);
router.post(
  '/Cart/items',
  authorizePolicy('UserOrAdmin'),
  validate({ body: v.cart.addToCartSchema }),
  cartCtrl.addToCart
);
router.put(
  '/Cart/items/:id',
  authorizePolicy('UserOrAdmin'),
  validate({ params: v.common.idParam, body: v.cart.updateCartItemSchema }),
  cartCtrl.updateCartItem
);
router.delete(
  '/Cart/items/:id',
  authorizePolicy('UserOrAdmin'),
  validate({ params: v.common.idParam }),
  cartCtrl.removeFromCart
);
router.delete('/Cart', authorizePolicy('UserOrAdmin'), cartCtrl.clearCart);

// 7. Order
router.get('/Order', authorizePolicy('StaffOrAdmin'), validate({ query: v.order.orderQuerySchema }), orderCtrl.getAll);
router.get(
  '/Order/my-orders',
  authorizePolicy('UserOrAdmin'),
  validate({ query: v.common.paginationQuery }),
  orderCtrl.getMyOrders
);
router.post(
  '/Order/checkout',
  authorizePolicy('UserOrAdmin'),
  checkoutRateLimit,
  validate({ body: v.order.checkoutSchema }),
  orderCtrl.checkout
);
router.get(
  '/Order/:id',
  authorizePolicy('UserOrAdmin'),
  validate({ params: v.common.orderIdOrNumberParam }),
  orderCtrl.getDetail
);
router.put(
  '/Order/:id/status',
  authorizePolicy('StaffOrAdmin'),
  validate({ params: v.common.idParam, body: v.order.updateOrderStatusSchema }),
  orderCtrl.updateStatus
);
router.put(
  '/Order/:id/payment-status',
  authorizePolicy('StaffOrAdmin'),
  validate({ params: v.common.idParam, body: v.order.updatePaymentStatusSchema }),
  orderCtrl.updatePaymentStatus
);
router.put(
  '/Order/:id/cancel',
  authorizePolicy('UserOrAdmin'),
  validate({ params: v.common.orderIdOrNumberParam }),
  orderCtrl.cancelOrder
);
router.delete('/Order/:id', authorizePolicy('AdminOnly'), validate({ params: v.common.idParam }), orderCtrl.remove);

// 8. Coupon
router.get('/Coupon', couponCtrl.listCoupons);
router.get('/Coupon/:id', validate({ params: v.common.idParam }), couponCtrl.getCouponById);
router.post('/Coupon/apply', verifyToken, validate({ body: v.coupon.applyCouponSchema }), couponCtrl.applyCoupon);
router.post(
  '/Coupon',
  authorizePolicy('AdminOnly'),
  validate({ body: v.coupon.createCouponSchema }),
  couponCtrl.createCoupon
);
router.put(
  '/Coupon/:id',
  authorizePolicy('AdminOnly'),
  validate({ params: v.common.idParam, body: v.coupon.updateCouponSchema }),
  couponCtrl.updateCoupon
);
router.delete(
  '/Coupon/:id',
  authorizePolicy('AdminOnly'),
  validate({ params: v.common.idParam }),
  couponCtrl.deleteCoupon
);

// 9. Banner
router.get('/Banner', validate({ query: v.banner.bannerQuerySchema }), bannerCtrl.getAll);
router.get('/Banner/:id', validate({ params: v.common.idParam }), bannerCtrl.getById);
router.post(
  '/Banner',
  authorizePolicy('StaffOrAdmin'),
  validate({ body: v.banner.createBannerSchema }),
  bannerCtrl.create
);
router.put(
  '/Banner/:id',
  authorizePolicy('StaffOrAdmin'),
  validate({ params: v.common.idParam, body: v.banner.updateBannerSchema }),
  bannerCtrl.update
);
router.delete('/Banner/:id', authorizePolicy('AdminOnly'), validate({ params: v.common.idParam }), bannerCtrl.remove);

// 10. Dashboard (AdminOnly)
router.get(
  '/Dashboard/monthly-revenue',
  authorizePolicy('AdminOnly'),
  validate({ query: v.dashboard.monthlyRevenueQuerySchema }),
  dashboardCtrl.getMonthlyRevenue
);
router.get(
  '/Dashboard/best-sellers',
  authorizePolicy('AdminOnly'),
  validate({ query: v.dashboard.bestSellersQuerySchema }),
  dashboardCtrl.getBestSellingProducts
);
router.get('/Dashboard/category-revenue', authorizePolicy('AdminOnly'), dashboardCtrl.getCategoryRevenue);

// 11. SePay Webhook
router.post('/Sepay/webhook', validate({ body: v.dashboard.sepayWebhookSchema }), sepayCtrl.handleWebhook);
router.get(
  '/Sepay/check-status/:orderId',
  paymentCheckRateLimit,
  validate({ params: v.common.sepayOrderIdParam }),
  sepayCtrl.checkPaymentStatus
);

// 12. Upload (StaffOrAdmin)
router.post('/Upload', authorizePolicy('StaffOrAdmin'), upload.single('file'), uploadCtrl.uploadImage);
router.post('/Upload/multiple', authorizePolicy('StaffOrAdmin'), upload.array('files', 10), uploadCtrl.uploadMultipleImages);

// 13. AI Shopping Assistant Chat (Guest + Logged-in Users)
router.post('/Chat/ask', validate({ body: v.chat.askChatSchema }), chatCtrl.askAssistant);

// 14. Live Customer Support Chat (AI -> Human Staff Handover)
router.post('/Support/request-human', validate({ body: v.support.requestHumanSchema }), supportCtrl.requestHumanSupport);
router.get('/Support/my-session', validate({ query: v.support.mySessionQuerySchema }), supportCtrl.getMySession);
router.post('/Support/customer-message', validate({ body: v.support.customerMessageSchema }), supportCtrl.sendCustomerMessage);
router.post('/Support/back-to-ai', validate({ body: v.support.backToAiSchema }), supportCtrl.switchBackToAi);

router.get('/Support/staff-overview', authorizePolicy('StaffOrAdmin'), supportCtrl.getStaffOverview);
router.get(
  '/Support/conversations',
  authorizePolicy('StaffOrAdmin'),
  validate({ query: v.support.listConversationsQuerySchema }),
  supportCtrl.listConversations
);
router.get(
  '/Support/conversations/:id',
  authorizePolicy('StaffOrAdmin'),
  validate({ params: v.common.idParam }),
  supportCtrl.getConversationDetail
);
router.post(
  '/Support/conversations/:id/reply',
  authorizePolicy('StaffOrAdmin'),
  validate({ params: v.common.idParam, body: v.support.staffReplySchema }),
  supportCtrl.staffReply
);
router.put(
  '/Support/conversations/:id/resolve',
  authorizePolicy('StaffOrAdmin'),
  validate({ params: v.common.idParam }),
  supportCtrl.resolveConversation
);

module.exports = router;
