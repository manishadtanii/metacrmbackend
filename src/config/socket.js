/**
 * Socket.io Configuration
 * 
 * Real-time communication setup:
 * - Jab webhook se naya lead aata hai → Socket.io dashboard ko notify karta hai
 * - Dashboard pe bina refresh kiye naya lead dikhai deta hai
 */

const { Server } = require('socket.io');
const logger = require('../utils/logger');

const initializeSocket = (httpServer) => {
  const io = new Server(httpServer, {
    cors: {
      origin: process.env.CLIENT_URL || 'http://localhost:5173',
      methods: ['GET', 'POST'],
      credentials: true,
    },
  });

  io.on('connection', (socket) => {
    logger.info(`⚡ Client connected: ${socket.id}`);

    // Client can join a specific room (for multi-org in future)
    socket.on('join-room', (room) => {
      socket.join(room);
      logger.info(`Client ${socket.id} joined room: ${room}`);
    });

    socket.on('disconnect', (reason) => {
      logger.info(`Client disconnected: ${socket.id} — ${reason}`);
    });
  });

  logger.info('Socket.io initialized');
  return io;
};

module.exports = initializeSocket;
