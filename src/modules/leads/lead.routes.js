const express = require('express');
const router = express.Router();
const leadController = require('./lead.controller');

// GET /api/leads          → List all leads (with filters, search, pagination)
router.get('/', leadController.getLeads);

// GET /api/leads/stats    → Dashboard stats (counts by status, today's count)
router.get('/stats', leadController.getStats);

// GET /api/leads/chart    → Chart data (leads per day for last N days)
router.get('/chart', leadController.getChartData);

// GET /api/leads/:id      → Single lead details
router.get('/:id', leadController.getLeadById);

// PATCH /api/leads/:id/status → Update lead status
router.patch('/:id/status', leadController.updateStatus);

// POST /api/leads/:id/notes   → Add a note to lead
router.post('/:id/notes', leadController.addNote);

// PATCH /api/leads/:id/tags   → Update lead tags
router.patch('/:id/tags', leadController.updateTags);

module.exports = router;
