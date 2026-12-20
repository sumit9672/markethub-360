const toNumber = (value) => {
  const num = Number(value);
  return Number.isFinite(num) ? num : 0;
};

const normalizeMetric = ({ workspaceId, platform, date, raw }) => {
  const impressions = toNumber(raw.impressions);
  const clicks = toNumber(raw.clicks);
  const spend = platform === 'seo' ? 0 : toNumber(raw.spend);
  const conversions = toNumber(raw.conversions);
  const leadsCount = toNumber(raw.leadsCount);

  const ctr = impressions > 0 ? Number(((clicks / impressions) * 100).toFixed(2)) : 0;
  const cpc = clicks > 0 ? Number((spend / clicks).toFixed(2)) : 0;

  const normalizedDate = new Date(date);
  normalizedDate.setUTCHours(0, 0, 0, 0);

  return {
    workspaceId,
    platform,
    date: normalizedDate,
    impressions,
    clicks,
    spend,
    conversions,
    leadsCount,
    ctr,
    cpc,
  };
};

module.exports = { normalizeMetric };