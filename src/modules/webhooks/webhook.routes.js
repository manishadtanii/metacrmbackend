const express = require('express');
const router = express.Router();
const { verifyWebhook, handleWebhookEvent } = require('./webhook.controller');

// GET  /api/webhook/meta → Facebook verification handshake
router.get('/meta', verifyWebhook);

// POST /api/webhook/meta → Receive lead notifications
router.post('/meta', handleWebhookEvent);

module.exports = router;
