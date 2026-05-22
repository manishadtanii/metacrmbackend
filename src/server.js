/**
 * MetaCRM — Server Entry Point
 * 
 * Ye file sab kuch start karti hai:
 * 1. Environment variables load
 * 2. Express app create
 * 3. Middleware stack setup
 * 4. Routes register
 * 5. MongoDB connect
 * 6. Socket.io initialize
 * 7. Server start
 */

require('dotenv').config();

const express = require('express');
const http = require('http');
const cors = require('cors');
const helmet = require('helmet');
const morgan = require('morgan');

const connectDB = require('./config/db');
const initializeSocket = require('./config/socket');
const errorHandler = require('./middleware/errorHandler');
const logger = require('./utils/logger');

// Import Routes
const webhookRoutes = require('./modules/webhooks/webhook.routes');
const leadRoutes = require('./modules/leads/lead.routes');

// ── Create Express App ──
const app = express();
const server = http.createServer(app);

// ── Initialize Socket.io ──
const io = initializeSocket(server);
app.set('io', io); // Make io accessible in controllers via req.app.get('io')

// ── Middleware Stack ──

// Security headers
app.use(helmet());

// CORS — allow frontend to talk to backend
app.use(cors({
  origin: process.env.CLIENT_URL || 'http://localhost:5173',
  credentials: true,
}));

// Request logging
app.use(morgan('dev', {
  stream: { write: (message) => logger.info(message.trim()) },
}));

// Body parsing — WITH raw body capture for webhook signature verification
app.use(express.json({
  verify: (req, res, buf) => {
    // Save raw body for webhook signature verification
    req.rawBody = buf;
  },
}));
app.use(express.urlencoded({ extended: true }));

// ── Routes ──

// Health check
app.get('/api/health', (req, res) => {
  res.json({
    success: true,
    message: 'MetaCRM API is running 🚀',
    timestamp: new Date().toISOString(),
    environment: process.env.NODE_ENV,
  });
});

// Privacy Policy (required by Meta for Live mode)
app.get('/privacy', (req, res) => {
  res.send(`<html><head><title>Privacy Policy - MetaCRM</title></head><body style="font-family:sans-serif;max-width:600px;margin:40px auto;padding:20px">
    <h1>Privacy Policy</h1><p>Last updated: ${new Date().toLocaleDateString()}</p>
    <p>MetaCRM collects lead information (name, email, phone) from Facebook Lead Ads for CRM purposes. Data is stored securely and not shared with third parties.</p>
    <p>Contact: privacy@metacrm.app</p></body></html>`);
});

// Data Deletion (required by Meta)
app.get('/data-deletion', (req, res) => {
  res.send(`<html><head><title>Data Deletion - MetaCRM</title></head><body style="font-family:sans-serif;max-width:600px;margin:40px auto;padding:20px">
    <h1>Data Deletion</h1><p>To request data deletion, contact: privacy@metacrm.app</p></body></html>`);
});

// Webhook routes (Meta calls these)
app.use('/api/webhook', webhookRoutes);

// Lead routes (Dashboard calls these)
app.use('/api/leads', leadRoutes);

// ── Error Handler (must be last middleware) ──
app.use(errorHandler);

// ── Start Server ──
const PORT = process.env.PORT || 5000;

const startServer = async () => {
  try {
    // Connect to MongoDB
    await connectDB();

    // Start listening
    server.listen(PORT, () => {
      logger.info(`
╔══════════════════════════════════════════════╗
║          MetaCRM Server Started! 🚀          ║
╠══════════════════════════════════════════════╣
║  Port:        ${PORT}                            ║
║  Environment: ${(process.env.NODE_ENV || 'development').padEnd(30)}║
║  API:         http://localhost:${PORT}/api        ║
║  Health:      http://localhost:${PORT}/api/health  ║
║  Webhook:     http://localhost:${PORT}/api/webhook/meta ║
╚══════════════════════════════════════════════╝
      `);
    });
  } catch (error) {
    logger.error(`Failed to start server: ${error.message}`);
    process.exit(1);
  }
};

startServer();
