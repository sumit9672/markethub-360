const cron = require('node-cron');
const Workspace = require('../models/Workspace');
const ConnectedAccount = require('../models/ConnectedAccount');
const MetricDaily = require('../models/MetricDaily');
const { fetchChannelMetrics } = require('../adapters/channelAdapter');

const PLATFORMS = ['seo', 'google_ads', 'meta_ads'];

const startSyncCron = () => {
  // दर ६ तासांनी connected workspaces साठी metrics cache अपडेट करण्यासाठी
  cron.schedule('0 */6 * * *', async () => {
    try {
      const workspaces = await Workspace.find().select('_id');
      for (const ws of workspaces) {
        for (const platform of PLATFORMS) {
          const account = await ConnectedAccount.findOne({ workspaceId: ws._id, platform });
          if (!account || account.status === 'disconnected') continue;

          const fetched = await fetchChannelMetrics({
            workspaceId: ws._id,
            account,
            days: 7,
          });

          if (fetched.ok) {
            for (const row of fetched.data) {
              await MetricDaily.findOneAndUpdate(
                { workspaceId: ws._id, platform, date: row.date },
                { $set: row },
                { upsert: true }
              );
            }
            account.status = 'connected';
            account.lastSyncedAt = new Date();
            account.lastError = '';
            await account.save();
          }
        }
      }
      console.log('[Cron] MarketHub 360 metrics sync completed.');
    } catch (err) {
      console.error('[Cron] Sync error:', err.message);
    }
  });
};

module.exports = startSyncCron;