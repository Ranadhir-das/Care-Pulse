const crypto = require('crypto');
const env = require('../config/env');

const isRazorpayConfigured = () => Boolean(env.RAZORPAY_KEY_ID && env.RAZORPAY_KEY_SECRET);

const createPaymentOrder = async ({ amount, currency = 'INR', receipt }) => {
  const numericAmount = Math.max(0, Number(amount) || 0);

  if (isRazorpayConfigured() && numericAmount > 0) {
    const auth = Buffer.from(`${env.RAZORPAY_KEY_ID}:${env.RAZORPAY_KEY_SECRET}`).toString('base64');
    const response = await fetch('https://api.razorpay.com/v1/orders', {
      method: 'POST',
      headers: {
        Authorization: `Basic ${auth}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        amount: Math.round(numericAmount * 100), // paise
        currency,
        receipt,
      }),
    });

    if (!response.ok) {
      throw new Error('Failed to create Razorpay payment order');
    }

    const order = await response.json();
    return {
      gateway: 'razorpay',
      orderId: order.id,
      amount: numericAmount,
      currency,
      keyId: env.RAZORPAY_KEY_ID,
    };
  }

  // Built-in Demo / Test Checkout for localhost (zero external keys required)
  const orderId = `order_demo_${Date.now()}_${crypto.randomBytes(4).toString('hex')}`;
  return {
    gateway: 'demo',
    orderId,
    amount: numericAmount,
    currency,
    keyId: null,
  };
};

const verifyPaymentCapture = ({ gateway, orderId, paymentId, signature }) => {
  if (gateway === 'razorpay' && isRazorpayConfigured()) {
    if (!orderId || !paymentId || !signature) {
      return { verified: false, error: 'Missing Razorpay verification parameters' };
    }
    const expected = crypto
      .createHmac('sha256', env.RAZORPAY_KEY_SECRET)
      .update(`${orderId}|${paymentId}`)
      .digest('hex');

    const verified = crypto.timingSafeEqual(
      Buffer.from(expected),
      Buffer.from(String(signature))
    );
    return verified
      ? { verified: true, gatewayPaymentId: paymentId }
      : { verified: false, error: 'Payment signature verification failed' };
  }

  // Demo checkout verification
  return {
    verified: true,
    gatewayPaymentId: paymentId || `pay_demo_${crypto.randomBytes(5).toString('hex')}`,
  };
};

module.exports = {
  isRazorpayConfigured,
  createPaymentOrder,
  verifyPaymentCapture,
};
