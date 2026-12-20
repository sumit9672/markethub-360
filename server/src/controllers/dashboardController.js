const ConnectedAccount = require('../models/ConnectedAccount');
const MetricDaily = require('../models/MetricDaily');
const Lead = require('../models/Lead');
const { fetchChannelMetrics } = require('../adapters/channelAdapter');

const activeSyncLocks = new Set();
const PLATFORMS = ['seo', 'google_ads', 'meta_ads'];

const getOverview = async (req, res) => {
  try {
    const { workspaceId, platform = 'all', days = 7 } = req.query;
    if (!workspaceId) {
      return res.status(400).json({ message: 'workspaceId आवश्यक आहे.' });
    }

    const since = new Date();
    since.setUTCDate(since.getUTCDate() - Number(days));
    since.setUTCHours(0, 0, 0, 0);

    const query = { workspaceId, date: { $gte: since } };
    if (platform !== 'all') query.platform = platform;

    const metrics = await MetricDaily.find(query).sort({ date: 1 });
    const accounts = await ConnectedAccount.find({ workspaceId }).select(
      '-accessToken -refreshToken'
    );

    const summary = metrics.reduce(
      (acc, row) => {
        acc.impressions += row.impressions;
        acc.clicks += row.clicks;
        acc.spend += row.spend;
        acc.conversions += row.conversions;
        acc.leadsCount += row.leadsCount;
        return acc;
      },
      { impressions: 0, clicks: 0, spend: 0, conversions: 0, leadsCount: 0 }
    );

    summary.ctr =
      summary.impressions > 0
        ? Number(((summary.clicks / summary.impressions) * 100).toFixed(2))
        : 0;
    summary.cpc =
      summary.clicks > 0 ? Number((summary.spend / summary.clicks).toFixed(2)) : 0;

    res.json({
      mockMode: process.env.USE_MOCK_DATA === 'true',
      summary,
      accounts,
      series: metrics,
    });
  } catch (error) {
    res.status(500).json({ message: 'Dashboard fetch error', error: error.message });
  }
};

const syncChannels = async (req, res) => {
  const { workspaceId, days = 7 } = req.body;
  if (!workspaceId) {
    return res.status(400).json({ message: 'workspaceId आवश्यक आहे.' });
  }

  const lockKey = String(workspaceId);
  if (activeSyncLocks.has(lockKey)) {
    return res.status(429).json({ message: 'Sync आधीच सुरू आहे; थोड्या वेळाने प्रयत्न करा.' });
  }

  activeSyncLocks.add(lockKey);

  try {
    const results = [];

    for (const platform of PLATFORMS) {
      let account = await ConnectedAccount.findOne({ workspaceId, platform });
      if (!account) {
        account = await ConnectedAccount.create({
          workspaceId,
          platform,
          accountName: `${platform.toUpperCase()} Demo Account`,
          status: process.env.USE_MOCK_DATA === 'true' ? 'connected' : 'disconnected',
        });
      }

      const fetched = await fetchChannelMetrics({ workspaceId, account, days });

      if (fetched.ok) {
        for (const row of fetched.data) {
          await MetricDaily.findOneAndUpdate(
            { workspaceId, platform, date: row.date },
            { $set: row },
            { upsert: true, new: true }
          );
        }
        account.status = 'connected';
        account.lastSyncedAt = new Date();
        account.lastError = '';
        await account.save();
        results.push({ platform, status: 'synced', count: fetched.data.length });
      } else {
        account.status = fetched.status;
        account.lastError = fetched.error;
        await account.save();
        results.push({ platform, status: fetched.status, error: fetched.error });
      }
    }

    res.json({ message: 'Channel sync पूर्ण झाले.', results });
  } catch (error) {
    res.status(500).json({ message: 'Sync failed', error: error.message });
  } finally {
    activeSyncLocks.delete(lockKey);
  }
};

const listLeads = async (req, res) => {
  try {
    const { workspaceId, source, status } = req.query;
    const query = { workspaceId };
    if (source && source !== 'all') query.source = source;
    if (status && status !== 'all') query.status = status;

    const leads = await Lead.find(query).sort({ createdAt: -1 });
    res.json({ leads });
  } catch (error) {
    res.status(500).json({ message: 'Leads fetch failed', error: error.message });
  }
};

const createLead = async (req, res) => {
  try {
    const lead = await Lead.create(req.body);
    res.status(201).json({ lead });
  } catch (error) {
    res.status(400).json({ message: 'Lead create failed', error: error.message });
  }
};

const updateLeadStatus = async (req, res) => {
  try {
    const lead = await Lead.findByIdAndUpdate(
      req.params.id,
      { status: req.body.status, notes: req.body.notes },
      { new: true }
    );
    if (!lead) return res.status(404).json({ message: 'Lead सापडली नाही.' });
    res.json({ lead });
  } catch (error) {
    res.status(400).json({ message: 'Lead update failed', error: error.message });
  }
};

module.exports = { getOverview, syncChannels, listLeads, createLead, updateLeadStatus };