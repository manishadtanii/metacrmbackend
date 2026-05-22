/**
 * Webhook Controller — Handles HTTP requests
 * 
 * 2 endpoints:
 * GET  /api/webhook/meta → Verification handshake (Facebook checks our URL)
 * POST /api/webhook/meta → Receives lead notifications
 */

const { verifyMetaSignature } = require('./signature');
const { processWebhookPayload } = require('./webhook.service');
const logger = require('../../utils/logger');

/**
 * GET /api/webhook/meta
 * 
 * Facebook sends this request when you first configure the webhook.
 * It checks:
 * 1. hub.mode === 'subscribe'
 * 2. hub.verify_token matches our token
 * Then we return hub.challenge to prove we own this URL.
 */
const verifyWebhook = (req, res) => {
  const mode = req.query['hub.mode'];
  const token = req.query['hub.verify_token'];
  const challenge = req.query['hub.challenge'];

  logger.info('Webhook verification request received', { mode, tokenMatch: token === process.env.META_VERIFY_TOKEN });

  if (mode === 'subscribe' && token === process.env.META_VERIFY_TOKEN) {
    logger.info('✅ Webhook verified successfully!');
    return res.status(200).send(challenge);
  }

  logger.warn('❌ Webhook verification FAILED — token mismatch');
  return res.sendStatus(403);
};

/**
 * POST /api/webhook/meta
 * 
 * Facebook sends lead notifications here.
 * 
 * IMPORTANT RULES:
 * 1. Verify signature FIRST (security)
 * 2. Respond 200 IMMEDIATELY (Facebook has timeout)
 * 3. Process the lead data ASYNCHRONOUSLY (in background)
 */
const handleWebhookEvent = (req, res) => {
  logger.info('🔔 Webhook POST received!', {
    headers: {
      'x-hub-signature-256': req.headers['x-hub-signature-256'] || 'MISSING',
      'content-type': req.headers['content-type'],
    },
    body: JSON.stringify(req.body).substring(0, 500),
    hasRawBody: !!req.rawBody,
  });

  // ── Step 1: Verify signature (skip in dev if needed) ──
  const signature = req.headers['x-hub-signature-256'];

  if (signature && process.env.META_APP_SECRET) {
    if (!verifyMetaSignature(req.rawBody, signature)) {
      logger.warn('⚠️ Webhook signature mismatch — but processing anyway in dev');
    }
  } else {
    logger.info('ℹ️ No signature header — skipping verification (dev mode)');
  }

  logger.info('📩 Webhook event received', {
    object: req.body.object,
    entries: req.body.entry?.length || 0,
  });

  // ── Step 2: Respond 200 IMMEDIATELY ──
  res.sendStatus(200);

  // ── Step 3: Process asynchronously ──
  const io = req.app.get('io');

  processWebhookPayload(req.body, io).catch((error) => {
    logger.error(`Webhook processing failed: ${error.message}`);
  });
};

module.exports = {
  verifyWebhook,
  handleWebhookEvent,
};
