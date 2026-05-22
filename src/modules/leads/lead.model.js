const mongoose = require('mongoose');

const leadSchema = new mongoose.Schema(
  {
    // ── Meta Platform Identifiers ──
    leadgen_id: {
      type: String,
      required: true,
      unique: true,
      index: true,
    },
    form_id: {
      type: String,
      required: true,
      index: true,
    },
    ad_id: { type: String, default: null },
    adset_id: { type: String, default: null },
    campaign_id: { type: String, default: null },
    page_id: { type: String, default: null },

    // ── Ad/Campaign Names (enriched later) ──
    ad_name: { type: String, default: null },
    adset_name: { type: String, default: null },
    campaign_name: { type: String, default: null },
    form_name: { type: String, default: null },

    // ── Parsed Lead Contact Data ──
    lead_data: {
      full_name: { type: String, default: '' },
      email: { type: String, default: '' },
      phone_number: { type: String, default: '' },
      city: { type: String, default: '' },
      state: { type: String, default: '' },
      // Any additional custom form fields will go here
    },

    // ── Raw field_data from Graph API (preserves all fields including custom ones) ──
    raw_field_data: [
      {
        name: { type: String },
        values: [{ type: String }],
      },
    ],

    // ── CRM / Pipeline Fields ──
    status: {
      type: String,
      enum: ['new', 'contacted', 'qualified', 'converted', 'lost'],
      default: 'new',
      index: true,
    },

    tags: [{ type: String }],

    notes: [
      {
        text: { type: String, required: true },
        createdAt: { type: Date, default: Date.now },
      },
    ],

    // ── Source Tracking ──
    source: {
      type: String,
      enum: ['webhook', 'manual', 'csv_import', 'api_poll'],
      default: 'webhook',
    },

    // ── Timestamps ──
    platform_created_time: {
      type: Date,
      required: true,
    },
  },
  {
    timestamps: true, // adds createdAt and updatedAt automatically
  }
);

// ── Compound Indexes for fast dashboard queries ──
leadSchema.index({ status: 1, createdAt: -1 });
leadSchema.index({ campaign_id: 1, createdAt: -1 });
leadSchema.index({ form_id: 1, createdAt: -1 });
leadSchema.index({ 'lead_data.email': 1 });

// ── Virtual: display name fallback ──
leadSchema.virtual('displayName').get(function () {
  return this.lead_data?.full_name || this.lead_data?.email || `Lead #${this.leadgen_id}`;
});

// Ensure virtuals are included in JSON output
leadSchema.set('toJSON', { virtuals: true });
leadSchema.set('toObject', { virtuals: true });

const Lead = mongoose.model('Lead', leadSchema);

module.exports = Lead;
