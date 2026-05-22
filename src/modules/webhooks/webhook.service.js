/**
 * Webhook Service — Core Business Logic
 * 
 * Ye service webhook se aaye data ko process karti hai:
 * 1. leadgen_id receive karo (webhook se)
 * 2. Graph API se full lead data fetch karo
 * 3. Data parse karo
 * 4. MongoDB mein save karo (upsert — duplicate nahi banega)
 * 5. Socket.io se dashboard ko notify karo
 */

const Lead = require('../leads/lead.model');
const { fetchLeadById, fetchFormDetails, parseFieldData } = require('../../utils/graphApi');
const logger = require('../../utils/logger');

/**
 * Process a single lead from webhook notification
 * 
 * @param {Object} leadgenEvent - The webhook event value
 * @param {Object} io - Socket.io server instance
 */
const processLeadFromWebhook = async (leadgenEvent, io) => {
  const { leadgen_id, form_id, page_id, ad_id, created_time } = leadgenEvent;

  logger.info(`Processing lead: ${leadgen_id} from form: ${form_id}`);

  try {
    // ── Step 1: Check if lead already exists (idempotency) ──
    const existingLead = await Lead.findOne({ leadgen_id });
    if (existingLead) {
      logger.info(`Lead ${leadgen_id} already exists, skipping`);
      return existingLead;
    }

    // ── Step 2: Fetch full lead data from Graph API ──
    const graphData = await fetchLeadById(leadgen_id);

    // ── Step 3: Parse the field_data array into clean object ──
    const parsedData = parseFieldData(graphData.field_data);

    // ── Step 4: Try to fetch form name (optional, don't fail if it errors) ──
    let formName = null;
    try {
      const formDetails = await fetchFormDetails(form_id);
      formName = formDetails.name;
    } catch (err) {
      logger.warn(`Could not fetch form name for ${form_id}: ${err.message}`);
    }

    // ── Step 5: Create lead document ──
    const lead = await Lead.create({
      leadgen_id,
      form_id,
      ad_id: graphData.ad_id || ad_id || null,
      campaign_id: graphData.campaign_id || null,
      adset_id: graphData.adset_id || null,
      page_id,
      form_name: formName,

      lead_data: {
        full_name: parsedData.full_name || parsedData.name || '',
        email: parsedData.email || '',
        phone_number: parsedData.phone_number || parsedData.phone || '',
        city: parsedData.city || '',
        state: parsedData.state || '',
      },

      raw_field_data: graphData.field_data || [],

      status: 'new',
      source: 'webhook',
      platform_created_time: new Date(created_time * 1000),
    });

    logger.info(`Lead saved: ${lead.leadgen_id} — ${lead.lead_data.full_name || 'No Name'}`);

    // ── Step 6: Emit real-time event via Socket.io ──
    if (io) {
      io.emit('new-lead', {
        id: lead._id,
        leadgen_id: lead.leadgen_id,
        name: lead.lead_data.full_name,
        email: lead.lead_data.email,
        phone: lead.lead_data.phone_number,
        status: lead.status,
        form_name: lead.form_name,
        campaign_id: lead.campaign_id,
        created: lead.platform_created_time,
      });
      logger.info(`Socket.io: new-lead event emitted for ${lead.leadgen_id}`);
    }

    return lead;
  } catch (error) {
    logger.error(`Failed to process lead ${leadgen_id}: ${error.message}`);
    throw error;
  }
};

/**
 * Process the full webhook payload from Meta
 * One payload can contain multiple entries and multiple changes
 * 
 * @param {Object} body - Full webhook POST body
 * @param {Object} io - Socket.io server instance
 */
const processWebhookPayload = async (body, io) => {
  if (body.object !== 'page') {
    logger.warn(`Webhook received for non-page object: ${body.object}`);
    return;
  }

  const results = [];

  for (const entry of body.entry || []) {
    for (const change of entry.changes || []) {
      if (change.field === 'leadgen') {
        try {
          const lead = await processLeadFromWebhook(change.value, io);
          results.push({ leadgen_id: change.value.leadgen_id, success: true });
        } catch (error) {
          results.push({
            leadgen_id: change.value.leadgen_id,
            success: false,
            error: error.message,
          });
        }
      }
    }
  }

  logger.info(`Webhook processing complete. Results: ${JSON.stringify(results)}`);
  return results;
};

module.exports = {
  processLeadFromWebhook,
  processWebhookPayload,
};
