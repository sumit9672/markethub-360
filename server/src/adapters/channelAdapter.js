const { normalizeMetric } = require('./metricNormalizer');

const formatDate = (d) => d.toISOString().slice(0, 10);

const getDateRange = (days = 7) => {
  const end = new Date();
  const start = new Date();
  start.setUTCDate(end.getUTCDate() - (days - 1));
  return { since: formatDate(start), until: formatDate(end) };
};

const refreshGoogleToken = async (account) => {
  const params = new URLSearchParams({
    client_id: account.clientId || process.env.GOOGLE_ADS_CLIENT_ID || process.env.GSC_CLIENT_ID || '',
    client_secret: account.clientSecret || process.env.GOOGLE_ADS_CLIENT_SECRET || process.env.GSC_CLIENT_SECRET || '',
    refresh_token: account.refreshToken,
    grant_type: 'refresh_token',
  });

  const res = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: params.toString(),
  });

  const data = await res.json();
  if (!res.ok || !data.access_token) {
    throw new Error(data.error_description || 'Google token refresh failed');
  }

  account.accessToken = data.access_token;
  account.expiresAt = new Date(Date.now() + (data.expires_in || 3600) * 1000);
  account.status = 'connected';
  account.lastError = '';
  if (typeof account.save === 'function') {
    await account.save();
  }
  return account;
};

const ensureFreshToken = async (account) => {
  if (!account || !account.adAccountId) {
    return { ok: false, status: 'disconnected', error: 'Ad Account ID is missing. Please connect your account.' };
  }

  if (!account.accessToken && !account.refreshToken) {
    return { ok: false, status: 'disconnected', error: 'Access Token is missing. Please connect your account.' };
  }

  const now = Date.now();
  const expiresAt = account.expiresAt ? new Date(account.expiresAt).getTime() : 0;

  if (account.platform === 'meta_ads' && account.accessToken) {
    return { ok: true, account };
  }

  if (account.accessToken && (!expiresAt || expiresAt > now + 60 * 1000)) {
    return { ok: true, account };
  }

  if (!account.refreshToken) {
    account.status = 'expired';
    account.lastError = 'Refresh token missing; please reconnect account.';
    if (typeof account.save === 'function') await account.save();
    return { ok: false, status: 'expired', error: account.lastError };
  }

  try {
    if (account.platform === 'google_ads' || account.platform === 'seo') {
      const updated = await refreshGoogleToken(account);
      return { ok: true, account: updated };
    }

    account.status = 'expired';
    account.lastError = 'Token expired; please reconnect account.';
    if (typeof account.save === 'function') await account.save();
    return { ok: false, status: 'expired', error: account.lastError };
  } catch (err) {
    account.status = 'expired';
    account.lastError = err.message;
    if (typeof account.save === 'function') await account.save();
    return { ok: false, status: 'expired', error: err.message };
  }
};

// 1. Meta Ads (Graph API)
const fetchMetaAdsMetrics = async (workspaceId, account, days) => {
  const version = process.env.META_GRAPH_VERSION || 'v21.0';
  const { since, until } = getDateRange(days);
  const timeRange = encodeURIComponent(JSON.stringify({ since, until }));
  const cleanAdId = String(account.adAccountId || '').startsWith('act_')
    ? account.adAccountId
    : `act_${account.adAccountId}`;

  const url = `https://graph.facebook.com/${version}/${cleanAdId}/insights?fields=impressions,clicks,spend,actions&time_increment=1&time_range=${timeRange}&access_token=${account.accessToken}`;

  const res = await fetch(url);
  const json = await res.json();
  if (!res.ok || json.error) {
    throw new Error(json.error?.message || 'Meta Ads API error');
  }

  return (json.data || []).map((row) => {
    const leadAction = (row.actions || []).find(
      (a) => a.action_type === 'lead' || a.action_type === 'onsite_conversion.lead_grouped'
    );
    const conversions = Number(leadAction?.value || 0);

    return normalizeMetric({
      workspaceId,
      platform: 'meta_ads',
      date: new Date(row.date_start),
      raw: {
        impressions: Number(row.impressions || 0),
        clicks: Number(row.clicks || 0),
        spend: Number(row.spend || 0),
        conversions,
        leadsCount: conversions,
      },
    });
  });
};

// 2. Google Ads (REST API + GAQL)
const fetchGoogleAdsMetrics = async (workspaceId, account, days) => {
  const customerId = String(account.adAccountId || '').replace(/-/g, '');
  const { since, until } = getDateRange(days);
  const version = process.env.GOOGLE_ADS_API_VERSION || 'v17';
  const url = `https://googleads.googleapis.com/${version}/customers/${customerId}/googleAds:search`;

  const query = `
    SELECT segments.date, metrics.impressions, metrics.clicks, metrics.cost_micros, metrics.conversions
    FROM customer
    WHERE segments.date BETWEEN '${since}' AND '${until}'
  `;

  const headers = {
    Authorization: `Bearer ${account.accessToken}`,
    'developer-token': account.developerToken || process.env.GOOGLE_ADS_DEVELOPER_TOKEN || '',
    'Content-Type': 'application/json',
  };

  const loginCustomerId = account.loginCustomerId || process.env.GOOGLE_ADS_LOGIN_CUSTOMER_ID;
  if (loginCustomerId) {
    headers['login-customer-id'] = String(loginCustomerId).replace(/-/g, '');
  }

  const res = await fetch(url, {
    method: 'POST',
    headers,
    body: JSON.stringify({ query }),
  });
  const json = await res.json();
  if (!res.ok || json.error) {
    throw new Error(json.error?.message || 'Google Ads API error');
  }

  return (json.results || []).map((row) =>
    normalizeMetric({
      workspaceId,
      platform: 'google_ads',
      date: new Date(row.segments.date),
      raw: {
        impressions: Number(row.metrics?.impressions || 0),
        clicks: Number(row.metrics?.clicks || 0),
        spend: Math.round(Number(row.metrics?.costMicros || 0) / 1_000_000),
        conversions: Math.round(Number(row.metrics?.conversions || 0)),
        leadsCount: Math.round(Number(row.metrics?.conversions || 0)),
      },
    })
  );
};

// 3. Google Search Console (SEO)
const fetchGscMetrics = async (workspaceId, account, days) => {
  const { since, until } = getDateRange(days);
  const siteUrl = encodeURIComponent(account.adAccountId);
  const url = `https://www.googleapis.com/webmasters/v3/sites/${siteUrl}/searchAnalytics/query`;

  const res = await fetch(url, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${account.accessToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      startDate: since,
      endDate: until,
      dimensions: ['date'],
    }),
  });

  const json = await res.json();
  if (!res.ok || json.error) {
    throw new Error(json.error?.message || 'Google Search Console API error');
  }

  return (json.rows || []).map((row) =>
    normalizeMetric({
      workspaceId,
      platform: 'seo',
      date: new Date(row.keys[0]),
      raw: {
        impressions: Number(row.impressions || 0),
        clicks: Number(row.clicks || 0),
        spend: 0,
        conversions: 0,
        leadsCount: 0,
      },
    })
  );
};

const fetchChannelMetrics = async ({ workspaceId, account, days = 7 }) => {
  const tokenCheck = await ensureFreshToken(account);
  if (!tokenCheck.ok) {
    return { ok: false, status: tokenCheck.status, error: tokenCheck.error, data: [] };
  }

  try {
    let data = [];
    if (account.platform === 'meta_ads') {
      data = await fetchMetaAdsMetrics(workspaceId, tokenCheck.account, days);
    } else if (account.platform === 'google_ads') {
      data = await fetchGoogleAdsMetrics(workspaceId, tokenCheck.account, days);
    } else if (account.platform === 'seo') {
      data = await fetchGscMetrics(workspaceId, tokenCheck.account, days);
    } else {
      return {
        ok: false,
        status: 'error',
        error: `Unsupported platform: ${account.platform}`,
        data: [],
      };
    }

    return { ok: true, status: 'connected', data };
  } catch (err) {
    console.error(`[fetchChannelMetrics:${account.platform}]`, err.message);
    return { ok: false, status: 'error', error: err.message, data: [] };
  }
};

// Verify credentials before saving in MongoDB
const verifyChannelConnection = async (account) => {
  const result = await fetchChannelMetrics({
    workspaceId: account.workspaceId || 'verify',
    account,
    days: 1,
  });

  return {
    ok: result.ok,
    status: result.status,
    error: result.error || null,
  };
};

module.exports = { fetchChannelMetrics, ensureFreshToken, verifyChannelConnection };