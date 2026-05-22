/**
 * Lead Controller — Handles HTTP requests for leads
 */

const leadService = require('./lead.service');
const { sendSuccess, sendError, sendPaginated } = require('../../utils/response');

/**
 * GET /api/leads
 * List leads with filters, search, pagination
 */
const getLeads = async (req, res, next) => {
  try {
    const { leads, total, page, limit } = await leadService.getLeads(req.query);
    return sendPaginated(res, leads, page, limit, total);
  } catch (error) {
    next(error);
  }
};

/**
 * GET /api/leads/stats
 * Dashboard statistics
 */
const getStats = async (req, res, next) => {
  try {
    const stats = await leadService.getDashboardStats();
    return sendSuccess(res, stats);
  } catch (error) {
    next(error);
  }
};

/**
 * GET /api/leads/chart
 * Lead count by date for charts
 */
const getChartData = async (req, res, next) => {
  try {
    const days = parseInt(req.query.days) || 30;
    const data = await leadService.getLeadsByDate(days);
    return sendSuccess(res, data);
  } catch (error) {
    next(error);
  }
};

/**
 * GET /api/leads/:id
 * Get single lead details
 */
const getLeadById = async (req, res, next) => {
  try {
    const lead = await leadService.getLeadById(req.params.id);
    return sendSuccess(res, lead);
  } catch (error) {
    next(error);
  }
};

/**
 * PATCH /api/leads/:id/status
 * Update lead status
 */
const updateStatus = async (req, res, next) => {
  try {
    const { status } = req.body;
    if (!status) return sendError(res, 'Status is required', 400);

    const lead = await leadService.updateLeadStatus(req.params.id, status);

    // Emit status change via Socket.io
    const io = req.app.get('io');
    if (io) {
      io.emit('lead-updated', { id: lead._id, status: lead.status });
    }

    return sendSuccess(res, lead);
  } catch (error) {
    next(error);
  }
};

/**
 * POST /api/leads/:id/notes
 * Add note to a lead
 */
const addNote = async (req, res, next) => {
  try {
    const { text } = req.body;
    if (!text) return sendError(res, 'Note text is required', 400);

    const lead = await leadService.addNote(req.params.id, text);
    return sendSuccess(res, lead);
  } catch (error) {
    next(error);
  }
};

/**
 * PATCH /api/leads/:id/tags
 * Update lead tags
 */
const updateTags = async (req, res, next) => {
  try {
    const { tags } = req.body;
    if (!Array.isArray(tags)) return sendError(res, 'Tags must be an array', 400);

    const lead = await leadService.updateTags(req.params.id, tags);
    return sendSuccess(res, lead);
  } catch (error) {
    next(error);
  }
};

module.exports = {
  getLeads,
  getStats,
  getChartData,
  getLeadById,
  updateStatus,
  addNote,
  updateTags,
};
