const mongoose = require('mongoose');

const userSchema = new mongoose.Schema({
  email: {
    type: String,
    required: true,
    unique: true,
  },
  password: {
    type: String,
    required: true,
  },
  isPremium: {
    type: Boolean,
    default: false,
  },
  paymentHistory: [
    {
      paymentId: String,
      orderId: String,
      date: { type: Date, default: Date.now },
      amount: Number
    }
  ]
}, { timestamps: true });

module.exports = mongoose.model('User', userSchema);
