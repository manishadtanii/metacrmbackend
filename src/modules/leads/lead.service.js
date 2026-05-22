/**
 * Lead Service — Business Logic for Lead CRUD
 * 
 * Dashboard ke liye: list, filter, search, update status, add notes
 */

const Lead = require('./lead.model');
const logger = require('../../utils/logger');

/**
 * Get all leads with filters, search, sorting, pagination
 */
const getLeads = async (query = {}) => {
  const {
    page = 1,
    limit = 20,
    status,
    campaign_id,
    form_id,
    search,
    sortBy = 'createdAt',
    sortOrder = 'desc',
    startDate,
    endDate,
  } = query;

  // Build filter object
  const filter = {};

  if (status) filter.status = status;
  if (campaign_id) filter.campaign_id = campaign_id;
  if (form_id) filter.form_id = form_id;

  // Date range filter
  if (startDate || endDate) {
    filter.platform_created_time = {};
    if (startDate) filter.platform_created_time.$gte = new Date(startDate);
    if (endDate) filter.platform_created_time.$lte = new Date(endDate);
  }

  // Text search across name, email, phone
  if (search) {
    filter.$or = [
      { 'lead_data.full_name': { $regex: search, $options: 'i' } },
      { 'lead_data.email': { $regex: search, $options: 'i' } },
      { 'lead_data.phone_number': { $regex: search, $options: 'i' } },
    ];
  }

  const skip = (parseInt(page) - 1) * parseInt(limit);

  const [leads, total] = await Promise.all([
    Lead.find(filter)
      .sort({ [sortBy]: sortOrder === 'desc' ? -1 : 1 })
      .skip(skip)
      .limit(parseInt(limit))
      .lean(),
    Lead.countDocuments(filter),
  ]);

  return { leads, total, page: parseInt(page), limit: parseInt(limit) };
};

/**
 * Get single lead by ID
 */
const getLeadById = async (id) => {
  const lead = await Lead.findById(id).lean();
  if (!lead) throw Object.assign(new Error('Lead not found'), { statusCode: 404 });
  return lead;
};

/**
 * Update lead status (new → contacted → qualified → converted / lost)
 */
const updateLeadStatus = async (id, status) => {
  const validStatuses = ['new', 'contacted', 'qualified', 'converted', 'lost'];
  if (!validStatuses.includes(status)) {
    throw Object.assign(new Error(`Invalid status. Must be: ${validStatuses.join(', ')}`), { statusCode: 400 });
  }

  const lead = await Lead.findByIdAndUpdate(
    id,
    { status },
    { new: true, runValidators: true }
  );

  if (!lead) throw Object.assign(new Error('Lead not found'), { statusCode: 404 });

  logger.info(`Lead ${lead.leadgen_id} status updated to "${status}"`);
  return lead;
};

/**
 * Add a note to a lead
 */
const addNote = async (id, text) => {
  const lead = await Lead.findByIdAndUpdate(
    id,
    { $push: { notes: { text, createdAt: new Date() } } },
    { new: true }
  );

  if (!lead) throw Object.assign(new Error('Lead not found'), { statusCode: 404 });

  logger.info(`Note added to lead ${lead.leadgen_id}`);
  return lead;
};

/**
 * Add/remove tags on a lead
 */
const updateTags = async (id, tags) => {
  const lead = await Lead.findByIdAndUpdate(id, { tags }, { new: true });
  if (!lead) throw Object.assign(new Error('Lead not found'), { statusCode: 404 });
  return lead;
};

/**
 * Get dashboard stats (counts by status, today's leads, total)
 */
const getDashboardStats = async () => {
  const today = new Date();
  today.setHours(0, 0, 0, 0);

  const [statusCounts, todayCount, totalCount, recentLeads] = await Promise.all([
    // Count by status
    Lead.aggregate([
      { $group: { _id: '$status', count: { $sum: 1 } } },
    ]),
    // Today's leads
    Lead.countDocuments({ createdAt: { $gte: today } }),
    // Total leads
    Lead.countDocuments(),
    // Last 10 leads
    Lead.find()
      .sort({ createdAt: -1 })
      .limit(10)
      .lean(),
  ]);

  // Convert status counts array to object
  const statusMap = {};
  for (const item of statusCounts) {
    statusMap[item._id] = item.count;
  }

  return {
    total: totalCount,
    today: todayCount,
    byStatus: {
      new: statusMap.new || 0,
      contacted: statusMap.contacted || 0,
      qualified: statusMap.qualified || 0,
      converted: statusMap.converted || 0,
      lost: statusMap.lost || 0,
    },
    recentLeads,
  };
};

/**
 * Get leads count grouped by date (for charts)
 */
const getLeadsByDate = async (days = 30) => {
  const startDate = new Date();
  startDate.setDate(startDate.getDate() - days);

  const data = await Lead.aggregate([
    { $match: { createdAt: { $gte: startDate } } },
    {
      $group: {
        _id: {
          $dateToString: { format: '%Y-%m-%d', date: '$createdAt' },
        },
        count: { $sum: 1 },
      },
    },
    { $sort: { _id: 1 } },
  ]);

  return data.map((item) => ({ date: item._id, count: item.count }));
};

module.exports = {
  getLeads,
  getLeadById,
  updateLeadStatus,
  addNote,
  updateTags,
  getDashboardStats,
  getLeadsByDate,
};
