/**
 * Webhook Signature Verification
 * 
 * Meta har webhook POST ke saath ek signature bhejta hai header mein:
 * x-hub-signature-256 = sha256=<hash>
 * 
 * Hum verify karte hain ki ye request sach mein Facebook se aayi hai,
 * koi faker nahi bhej raha.
 */

const crypto = require('crypto');
const logger = require('../../utils/logger');

/**
 * Verify the x-hub-signature-256 header from Meta webhook
 * 
 * @param {Buffer} rawBody - Raw request body (Buffer, NOT parsed JSON)
 * @param {string} signatureHeader - Value of x-hub-signature-256 header
 * @returns {boolean} true if signature is valid
 */
const verifyMetaSignature = (rawBody, signatureHeader) => {
  if (!signatureHeader) {
    logger.warn('Webhook request received without signature header');
    return false;
  }

  const APP_SECRET = process.env.META_APP_SECRET;
  if (!APP_SECRET) {
    logger.error('META_APP_SECRET is not configured!');
    return false;
  }

  try {
    // Calculate expected hash using HMAC-SHA256 with App Secret
    const expectedHash = crypto
      .createHmac('sha256', APP_SECRET)
      .update(rawBody) // MUST be raw Buffer — NOT JSON.stringify(req.body)
      .digest('hex');

    // Extract hash from header (format: "sha256=abc123...")
    const receivedHash = signatureHeader.replace('sha256=', '');

    // Use timingSafeEqual to prevent timing attacks
    const isValid = crypto.timingSafeEqual(
      Buffer.from(expectedHash, 'hex'),
      Buffer.from(receivedHash, 'hex')
    );

    if (!isValid) {
      logger.warn('Webhook signature verification FAILED — possible tampered request');
    }

    return isValid;
  } catch (error) {
    logger.error(`Signature verification error: ${error.message}`);
    return false;
  }
};

module.exports = { verifyMetaSignature };
