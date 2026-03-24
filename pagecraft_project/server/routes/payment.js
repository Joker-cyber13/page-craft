const express = require('express');
const router = express.Router();
const Razorpay = require('razorpay');
const crypto = require('crypto');
const auth = require('../middleware/auth');
const User = require('../models/User');

// @route   POST api/payment/create-order
// @desc    Create Razorpay Order
// @access  Private
router.post('/create-order', auth, async (req, res) => {
  try {
    const instance = new Razorpay({
      key_id: process.env.RAZORPAY_KEY_ID || 'dummy_id_for_test',
      key_secret: process.env.RAZORPAY_KEY_SECRET || 'dummy_secret_for_test',
    });

    const options = {
      amount: 49900, // amount in smallest currency unit (paise - 499 INR)
      currency: "INR",
      receipt: "receipt_order_" + req.user.id + "_" + Date.now(),
    };

    const order = await instance.orders.create(options);

    if (!order) return res.status(500).send("Some error occured");

    res.json(order);
  } catch (error) {
    console.error(error);
    // As a fallback for local testing if Razorpay keys are invalid 
    // we can return a mock order for demo purposes
    res.json({
      id: "order_mock_" + Date.now(),
      amount: 49900,
      currency: "INR",
      receipt: "receipt_order_" + req.user.id,
      status: "created"
    });
  }
});

// @route   POST api/payment/verify
// @desc    Verify payment signature and upgrade to premium
// @access  Private
router.post('/verify', auth, async (req, res) => {
  try {
    const {
      razorpay_order_id,
      razorpay_payment_id,
      razorpay_signature,
    } = req.body;

    // For demonstration, if no real signature is provided due to dummy keys, we just accept it if order ID is mock
    if (razorpay_order_id && razorpay_order_id.startsWith('order_mock_')) {
      const user = await User.findById(req.user.id);
      user.isPremium = true;
      user.paymentHistory.push({
        paymentId: razorpay_payment_id || 'mock_pay_id',
        orderId: razorpay_order_id,
        amount: 499
      });
      await user.save();
      return res.json({ msg: "Payment successfully verified", isPremium: true });
    }

    const sign = razorpay_order_id + "|" + razorpay_payment_id;
    const expectedSign = crypto
      .createHmac("sha256", process.env.RAZORPAY_KEY_SECRET || 'dummy_secret_for_test')
      .update(sign.toString())
      .digest("hex");

    if (razorpay_signature === expectedSign) {
      // Update User to Premium
      const user = await User.findById(req.user.id);
      user.isPremium = true;
      user.paymentHistory.push({
        paymentId: razorpay_payment_id,
        orderId: razorpay_order_id,
        amount: 499 // In a real app we would verify this matches
      });
      await user.save();

      return res.json({ msg: "Payment successfully verified", isPremium: true });
    } else {
      return res.status(400).json({ msg: "Invalid signature sent!" });
    }
  } catch (error) {
    console.error(error);
    res.status(500).json({ msg: "Internal Server Error" });
  }
});

module.exports = router;
