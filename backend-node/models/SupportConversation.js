const mongoose = require('mongoose');

const supportMessageSchema = new mongoose.Schema({
  senderRole: {
    type: String,
    enum: ['customer', 'staff', 'ai', 'system'],
    required: true,
  },
  senderName: { type: String, default: '', trim: true },
  content: { type: String, required: true, trim: true },
  createdAt: { type: Date, default: Date.now },
});

const supportConversationSchema = new mongoose.Schema(
  {
    sessionToken: { type: String, required: true, index: true, trim: true },
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null, index: true },
    customerName: { type: String, default: 'Khách hàng', trim: true },
    customerEmail: { type: String, default: '', trim: true },
    customerPhone: { type: String, default: '', trim: true },
    mode: {
      type: String,
      enum: ['waiting_staff', 'staff_active', 'resolved'],
      default: 'waiting_staff',
      index: true,
    },
    assignedStaffId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    assignedStaffName: { type: String, default: '', trim: true },
    unreadByStaff: { type: Number, default: 0, min: 0 },
    unreadByCustomer: { type: Number, default: 0, min: 0 },
    lastMessageText: { type: String, default: '', trim: true },
    lastMessageAt: { type: Date, default: Date.now, index: true },
    messages: [supportMessageSchema],
  },
  {
    timestamps: { createdAt: 'createdDate', updatedAt: 'updatedDate' },
  }
);

supportConversationSchema.set('toJSON', {
  virtuals: true,
  transform: (_, ret) => {
    ret.id = ret._id.toString();
    delete ret._id;
    delete ret.__v;
    return ret;
  },
});

module.exports = mongoose.model('SupportConversation', supportConversationSchema);
