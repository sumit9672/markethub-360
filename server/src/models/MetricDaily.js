const mongoose = require('mongoose');

const metricDailySchema = new mongoose.Schema(
  {
    workspaceId: { type: mongoose.Schema.Types.ObjectId, ref: 'Workspace', required: true },
    adAccountId: { type: String, default: '' },
    platform: {
      type: String,
      enum: ['seo', 'google_ads', 'meta_ads'],
      required: true,
    },
    date: { type: Date, required: true },
    impressions: { type: Number, default: 0 },
    clicks: { type: Number, default: 0 },
    spend: { type: Number, default: 0 },
    conversions: { type: Number, default: 0 },
    leadsCount: { type: Number, default: 0 },
    ctr: { type: Number, default: 0 },
    cpc: { type: Number, default: 0 },
  },
  { timestamps: true }
);

metricDailySchema.index({ workspaceId: 1, adAccountId: 1, platform: 1, date: 1 }, { unique: true });

module.exports = mongoose.model('MetricDaily', metricDailySchema);