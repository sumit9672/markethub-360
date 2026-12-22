const Integration = require('../models/Integration');
const ConnectedAccount = require('../models/ConnectedAccount');
const Workspace = require('../models/Workspace');
const { verifyChannelConnection } = require('../adapters/channelAdapter');

const getWorkspaceForUser = async (userId) => {
  return Workspace.findOne({ ownerId: userId });
};

const mapProviderToPlatform = (provider) => {
  if (provider === 'gsc') return 'seo';
  return provider;
};

const validateAccountIdFormat = (provider, accountId) => {
  if (provider === 'google_ads') {
    const digitsOnly = accountId.replace(/-/g, '');
    if (!/^\d{10}$/.test(digitsOnly)) {
      return 'Invalid Google Ads Customer ID format. Expected 10 digits (e.g., 123-456-7890).';
    }
  } else if (provider === 'meta_ads') {
    const clean = accountId.startsWith('act_') ? accountId.slice(4) : accountId;
    if (!/^\d+$/.test(clean)) {
      return 'Invalid Meta Ad Account ID format. Expected numeric ID or act_1234567890.';
    }
  } else if (provider === 'gsc') {
    if (!/^https?:\/\/.+/.test(accountId) && !/^sc-domain:.+/.test(accountId)) {
      return 'Invalid Search Console Site URL. Use https://example.com or sc-domain:example.com.';
    }
  }
  return null;
};

// @desc    Get all integrations for current workspace
// @route   GET /api/integrations
const getIntegrations = async (req, res) => {
  try {
    const workspace = await getWorkspaceForUser(req.user._id);
    if (!workspace) {
      return res.status(404).json({ message: 'Workspace not found.' });
    }

    const existing = await Integration.find({ workspaceId: workspace._id });

    const providers = ['google_ads', 'meta_ads', 'gsc'];
    const result = providers.map((provider) => {
      const found = existing.find((item) => item.provider === provider);
      if (!found) {
        return {
          provider,
          accountName: '',
          accountId: '',
          hasToken: false,
          status: 'disconnected',
          lastSyncedAt: null,
        };
      }
      return {
        provider: found.provider,
        accountName: found.accountName,
        accountId: found.accountId,
        hasToken: Boolean(found.accessToken && found.accessToken !== 'sandbox_token'),
        status: found.status,
        lastError: found.lastError || '',
        lastSyncedAt: found.lastSyncedAt,
      };
    });

    res.json({ integrations: result });
  } catch (error) {
    console.error('[getIntegrations error]:', error);
    res.status(500).json({ message: error.message || 'Server error' });
  }
};

// @desc    Connect or update an integration with live credentials
// @route   POST /api/integrations/connect
const connectIntegration = async (req, res) => {
  try {
    const {
      provider,
      accountId,
      accountName,
      developerToken,
      accessToken,
      refreshToken,
      loginCustomerId,
    } = req.body;

    const workspace = await getWorkspaceForUser(req.user._id);
    if (!workspace) {
      return res.status(404).json({ message: 'Workspace not found.' });
    }

    if (!['google_ads', 'meta_ads', 'gsc'].includes(provider)) {
      return res.status(400).json({ message: 'Invalid provider selected.' });
    }

    const cleanAdAccountId = accountId?.trim() || '';
    const cleanAccessToken = accessToken?.trim() || '';
    const cleanRefreshToken = refreshToken?.trim() || '';
    const cleanDeveloperToken = developerToken?.trim() || '';
    const cleanLoginCustomerId = loginCustomerId?.trim() || '';
    const cleanAccountName = accountName?.trim() || `${provider.toUpperCase()} Account`;

    if (!cleanAdAccountId || !cleanAccessToken) {
      return res.status(400).json({
        message: 'Valid Ad Account ID and Access Token are required for live data.',
      });
    }

    if (cleanAccessToken === 'sandbox_token' || cleanAccessToken.length < 20) {
      return res.status(400).json({
        message: 'Please provide a valid live Access Token (sandbox/short tokens are not allowed).',
      });
    }

    const formatError = validateAccountIdFormat(provider, cleanAdAccountId);
    if (formatError) {
      return res.status(400).json({ message: formatError });
    }

    const platform = mapProviderToPlatform(provider);

    // 1. Live API verification BEFORE saving to MongoDB
    const verification = await verifyChannelConnection({
      workspaceId: workspace._id,
      platform,
      adAccountId: cleanAdAccountId,
      accessToken: cleanAccessToken,
      refreshToken: cleanRefreshToken,
      developerToken: cleanDeveloperToken,
      loginCustomerId: cleanLoginCustomerId,
    });

    if (!verification.ok) {
      return res.status(400).json({
        message: `Live verification failed: ${verification.error || 'Invalid credentials or Account ID.'}`,
      });
    }

    // 2. Save only after verification succeeds
    const updateData = {
      accountId: cleanAdAccountId,
      accountName: cleanAccountName,
      accessToken: cleanAccessToken,
      expiresAt: new Date(Date.now() + 60 * 60 * 1000),
      status: 'connected',
      lastError: '',
      lastSyncedAt: new Date(),
    };

    if (cleanDeveloperToken) updateData.developerToken = cleanDeveloperToken;
    if (cleanRefreshToken) updateData.refreshToken = cleanRefreshToken;

    const integration = await Integration.findOneAndUpdate(
      { workspaceId: workspace._id, provider },
      updateData,
      { new: true, upsert: true }
    );

    // Sync to ConnectedAccount so Dashboard & Sync use the exact same verified live credentials
    await ConnectedAccount.findOneAndUpdate(
      { workspaceId: workspace._id, platform, adAccountId: cleanAdAccountId },
      {
        $set: {
          workspaceId: workspace._id,
          platform,
          adAccountId: cleanAdAccountId,
          accountName: cleanAccountName,
          accessToken: cleanAccessToken,
          refreshToken: cleanRefreshToken,
          developerToken: cleanDeveloperToken,
          expiresAt: updateData.expiresAt,
          status: 'connected',
          lastError: '',
          lastSyncedAt: new Date(),
        },
      },
      { new: true, upsert: true }
    );

    res.json({
      message: `${provider} verified and connected successfully.`,
      integration: {
        provider: integration.provider,
        accountName: integration.accountName,
        accountId: integration.accountId,
        hasToken: Boolean(
          integration.accessToken && integration.accessToken !== 'sandbox_token'
        ),
        status: integration.status,
        lastSyncedAt: integration.lastSyncedAt,
      },
    });
  } catch (error) {
    console.error('[connectIntegration error]:', error);
    res.status(500).json({ message: error.message || 'Server error' });
  }
};

// @desc    Disconnect an integration
// @route   DELETE /api/integrations/:provider
const disconnectIntegration = async (req, res) => {
  try {
    const { provider } = req.params;
    const workspace = await getWorkspaceForUser(req.user._id);
    if (!workspace) {
      return res.status(404).json({ message: 'Workspace not found.' });
    }

    await Integration.findOneAndUpdate(
      { workspaceId: workspace._id, provider },
      {
        status: 'disconnected',
        developerToken: '',
        accessToken: '',
        refreshToken: '',
        lastError: '',
      }
    );

    const platform = mapProviderToPlatform(provider);
    await ConnectedAccount.updateMany(
      { workspaceId: workspace._id, platform },
      {
        $set: {
          status: 'disconnected',
          accessToken: '',
          refreshToken: '',
          lastError: '',
        },
      }
    );

    res.json({ message: `${provider} disconnected successfully.` });
  } catch (error) {
    console.error('[disconnectIntegration error]:', error);
    res.status(500).json({ message: error.message || 'Server error' });
  }
};

module.exports = { getIntegrations, connectIntegration, disconnectIntegration };