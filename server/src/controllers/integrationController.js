const Integration = require('../models/Integration');
const Workspace = require('../models/Workspace');

const getWorkspaceForUser = async (userId) => {
  return Workspace.findOne({ ownerId: userId });
};

// @desc    Get all integrations for current workspace
// @route   GET /api/integrations
const getIntegrations = async (req, res) => {
  try {
    const workspace = await getWorkspaceForUser(req.user._id);
    if (!workspace) {
      return res.status(404).json({ message: 'Workspace सापडले नाही.' });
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

// @desc    Connect or update an integration (Sandbox or Live BYOK credentials)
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
    } = req.body;

    const workspace = await getWorkspaceForUser(req.user._id);
    if (!workspace) {
      return res.status(404).json({ message: 'Workspace सापडले नाही.' });
    }

    if (!['google_ads', 'meta_ads', 'gsc'].includes(provider)) {
      return res.status(400).json({ message: 'अवैध provider निवडला आहे.' });
    }

    const updateData = {
      accountId: accountId?.trim() || `${provider}_demo_001`,
      accountName: accountName?.trim() || `${provider.toUpperCase()} Account`,
      status: 'connected',
      lastError: '',
      lastSyncedAt: new Date(),
    };

    if (developerToken?.trim()) updateData.developerToken = developerToken.trim();
    if (accessToken?.trim()) {
      updateData.accessToken = accessToken.trim();
      updateData.expiresAt = new Date(Date.now() + 60 * 60 * 1000); // default 1 hr
    } else {
      updateData.accessToken = 'sandbox_token';
    }
    if (refreshToken?.trim()) updateData.refreshToken = refreshToken.trim();

    const integration = await Integration.findOneAndUpdate(
      { workspaceId: workspace._id, provider },
      updateData,
      { new: true, upsert: true }
    );

    res.json({
      message: `${provider} यशस्वीरित्या कनेक्ट झाले.`,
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
      return res.status(404).json({ message: 'Workspace सापडले नाही.' });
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

    res.json({ message: `${provider} डिस्कनेक्ट केले.` });
  } catch (error) {
    console.error('[disconnectIntegration error]:', error);
    res.status(500).json({ message: error.message || 'Server error' });
  }
};

module.exports = { getIntegrations, connectIntegration, disconnectIntegration };