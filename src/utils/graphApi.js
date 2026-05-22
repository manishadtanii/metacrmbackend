/**
 * Meta Graph API Helper
 * 
 * Ye module Facebook Graph API se baat karta hai.
 * Jab webhook pe lead ID aati hai, ye us ID se full lead data fetch karta hai.
 */

const axios = require('axios');
const logger = require('./logger');

const GRAPH_API_BASE = `https://graph.facebook.com/${process.env.META_GRAPH_API_VERSION || 'v20.0'}`;

/**
 * Fetch full lead data from Meta Graph API
 * 
 * Webhook mein sirf leadgen_id aata hai — actual data (name, email, phone)
 * yahan se fetch hota hai.
 * 
 * @param {string} leadgenId - The lead ID from webhook payload
 * @param {string} accessToken - Page Access Token
 * @returns {Object} Full lead data with field_data array
 */
const fetchLeadById = async (leadgenId, accessToken) => {
  try {
    const response = await axios.get(`${GRAPH_API_BASE}/${leadgenId}`, {
      params: {
        access_token: accessToken || process.env.META_PAGE_ACCESS_TOKEN,
        fields: 'id,created_time,field_data,ad_id,form_id,campaign_id,adset_id',
      },
    });

    logger.info(`Lead fetched from Graph API: ${leadgenId}`);
    return response.data;
  } catch (error) {
    const errMsg = error.response?.data?.error?.message || error.message;
    logger.error(`Failed to fetch lead ${leadgenId}: ${errMsg}`);
    throw new Error(`Graph API Error: ${errMsg}`);
  }
};

/**
 * Fetch lead form details (form name, questions list)
 * 
 * @param {string} formId - The form ID
 * @param {string} accessToken - Page Access Token
 * @returns {Object} Form metadata
 */
const fetchFormDetails = async (formId, accessToken) => {
  try {
    const response = await axios.get(`${GRAPH_API_BASE}/${formId}`, {
      params: {
        access_token: accessToken || process.env.META_PAGE_ACCESS_TOKEN,
        fields: 'id,name,status,questions,created_time',
      },
    });

    logger.info(`Form details fetched: ${formId} — "${response.data.name}"`);
    return response.data;
  } catch (error) {
    const errMsg = error.response?.data?.error?.message || error.message;
    logger.error(`Failed to fetch form ${formId}: ${errMsg}`);
    throw new Error(`Graph API Error: ${errMsg}`);
  }
};

/**
 * Fetch all leads for a specific form (polling approach — backup method)
 * 
 * @param {string} formId - The form ID
 * @param {string} accessToken - Page Access Token
 * @param {number} limit - Number of leads to fetch
 * @returns {Array} Array of leads
 */
const fetchLeadsByForm = async (formId, accessToken, limit = 50) => {
  try {
    const response = await axios.get(`${GRAPH_API_BASE}/${formId}/leads`, {
      params: {
        access_token: accessToken || process.env.META_PAGE_ACCESS_TOKEN,
        fields: 'id,created_time,field_data,ad_id,campaign_id',
        limit,
      },
    });

    logger.info(`Fetched ${response.data.data?.length || 0} leads from form ${formId}`);
    return response.data;
  } catch (error) {
    const errMsg = error.response?.data?.error?.message || error.message;
    logger.error(`Failed to fetch leads for form ${formId}: ${errMsg}`);
    throw new Error(`Graph API Error: ${errMsg}`);
  }
};

/**
 * Fetch all lead forms for a Page
 * 
 * @param {string} pageId - The Facebook Page ID
 * @param {string} accessToken - Page Access Token
 * @returns {Array} Array of lead forms
 */
const fetchPageForms = async (pageId, accessToken) => {
  try {
    const response = await axios.get(`${GRAPH_API_BASE}/${pageId}/leadgen_forms`, {
      params: {
        access_token: accessToken || process.env.META_PAGE_ACCESS_TOKEN,
        fields: 'id,name,status,created_time',
      },
    });

    return response.data.data || [];
  } catch (error) {
    const errMsg = error.response?.data?.error?.message || error.message;
    logger.error(`Failed to fetch forms for page ${pageId}: ${errMsg}`);
    throw new Error(`Graph API Error: ${errMsg}`);
  }
};

/**
 * Parse the field_data array from Graph API into a clean object
 * 
 * Graph API returns: [{ name: "full_name", values: ["Rahul"] }, ...]
 * This converts to:  { full_name: "Rahul", email: "rahul@email.com", ... }
 * 
 * @param {Array} fieldData - Raw field_data array from Graph API
 * @returns {Object} Parsed key-value pairs
 */
const parseFieldData = (fieldData) => {
  if (!Array.isArray(fieldData)) return {};

  const parsed = {};
  for (const field of fieldData) {
    // Take the first value (most fields have single value)
    parsed[field.name] = field.values?.[0] || '';
  }
  return parsed;
};

module.exports = {
  fetchLeadById,
  fetchFormDetails,
  fetchLeadsByForm,
  fetchPageForms,
  parseFieldData,
};
