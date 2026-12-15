const common = require('./commonValidation');
const auth = require('./authValidation');
const user = require('./userValidation');
const profile = require('./profileValidation');
const category = require('./categoryValidation');
const product = require('./productValidation');
const cart = require('./cartValidation');
const order = require('./orderValidation');
const coupon = require('./couponValidation');
const banner = require('./bannerValidation');
const dashboard = require('./dashboardValidation');
const chat = require('./chatValidation');
const support = require('./supportValidation');

module.exports = {
  common,
  auth,
  user,
  profile,
  category,
  product,
  cart,
  order,
  coupon,
  banner,
  dashboard,
  chat,
  support,
};
