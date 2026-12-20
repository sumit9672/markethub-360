const mongoose = require('mongoose');

const integrationSchema = new mongoose.Schema(
  {
    workspaceId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Workspace',
      required: true,
    },
    provider: {
      type: String,
      enum: ['google_ads', 'meta_ads', 'gsc'],
      required: true,
    },
    accountName: { type: String, default: '' },
    accountId: { type: String, default: '' }, // Customer ID / act_... / Property URL
    developerToken: { type: String, default: '' }, // फक्त Google Ads साठी
    accessToken: { type: String, default: '' },
    refreshToken: { type: String, default: '' },
    expiresAt: { type: Date, default: null },
    status: {
      type: String,
      enum: ['connected', 'disconnected', 'expired', 'error'],
      default: 'disconnected',
    },
    lastError: { type: String, default: '' },
    lastSyncedAt: { type: Date, default: null },
  },
  { timestamps: true }
);

integrationSchema.index({ workspaceId: 1, provider: 1 }, { unique: true });

module.exports = mongoose.model('Integration', integrationSchema);