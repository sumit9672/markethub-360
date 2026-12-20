const mongoose = require('mongoose');

const connectedAccountSchema = new mongoose.Schema(
  {
    workspaceId: { type: mongoose.Schema.Types.ObjectId, ref: 'Workspace', required: true },
    platform: {
      type: String,
      enum: ['seo', 'google_ads', 'meta_ads'],
      required: true,
    },
    accountName: { type: String, default: '' },
    accessToken: { type: String, default: '' },
    refreshToken: { type: String, default: '' },
    expiresAt: { type: Date },
    status: {
      type: String,
      enum: ['connected', 'expired', 'disconnected', 'error'],
      default: 'disconnected',
    },
    lastSyncedAt: { type: Date },
    lastError: { type: String, default: '' },
  },
  { timestamps: true }
);

// एका workspace मध्ये प्रत्येक प्लॅटफॉर्मचे एकच मुख्य कनेक्शन ठेवण्यासाठी
connectedAccountSchema.index({ workspaceId: 1, platform: 1 }, { unique: true });

module.exports = mongoose.model('ConnectedAccount', connectedAccountSchema);