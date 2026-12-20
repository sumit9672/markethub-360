import React, { useEffect, useMemo, useState } from 'react';
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from 'recharts';
import { RefreshCw, LogOut, Download } from 'lucide-react';
import api from '../services/api';
import { useAuth } from '../context/AuthContext';
import ConnectedAccountsModal from '../components/ConnectedAccountsModal';
import LeadsModal from '../components/LeadsModal';

export default function DashboardPage() {
  const { session, logout } = useAuth();
  const [platform, setPlatform] = useState('all');
  const [days, setDays] = useState(7);
  const [overview, setOverview] = useState(null);
  const [leads, setLeads] = useState([]);
  const [syncing, setSyncing] = useState(false);
  const [statusMsg, setStatusMsg] = useState('');
  const [showConnectModal, setShowConnectModal] = useState(false);
  const [showLeadsModal, setShowLeadsModal] = useState(false);

  const workspaceId = session?.workspaceId;

  const loadData = async () => {
    if (!workspaceId) return;
    const [ovRes, leadRes] = await Promise.all([
      api.get('/dashboard/overview', { params: { workspaceId, platform, days } }),
      api.get('/dashboard/leads', { params: { workspaceId } }),
    ]);
    setOverview(ovRes.data);
    setLeads(leadRes.data.leads || []);
  };

  useEffect(() => {
    loadData();
  }, [workspaceId, platform, days]);

  const handleSync = async () => {
    setSyncing(true);
    setStatusMsg('');
    try {
      await api.post('/dashboard/sync', { workspaceId, days });
      await loadData();
      setStatusMsg('Channels synced & cached in MongoDB.');
    } catch (err) {
      setStatusMsg(err.response?.data?.message || 'Sync failed');
    } finally {
      setSyncing(false);
    }
  };

  const chartSeries = useMemo(() => {
    const byDate = {};
    for (const row of overview?.series || []) {
      const key = new Date(row.date).toISOString().slice(0, 10);
      if (!byDate[key]) {
        byDate[key] = { date: key, clicks: 0, spend: 0, conversions: 0 };
      }
      byDate[key].clicks += row.clicks;
      byDate[key].spend += row.spend;
      byDate[key].conversions += row.conversions;
    }
    return Object.values(byDate);
  }, [overview]);

  const exportCsv = () => {
    const rows = [
      ['Date', 'Clicks', 'Spend (INR)', 'Conversions'],
      ...chartSeries.map((r) => [r.date, r.clicks, r.spend, r.conversions]),
    ];
    const csv = rows.map((r) => r.join(',')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `markethub-360-report-${days}d.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const summary = overview?.summary || {
    impressions: 0,
    clicks: 0,
    spend: 0,
    conversions: 0,
    leadsCount: 0,
    ctr: 0,
    cpc: 0,
  };

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 p-6">
      <div className="max-w-7xl mx-auto space-y-6">
        <header className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-800 pb-4">
          <div>
            <h1 className="text-2xl font-bold text-white">MarketHub 360</h1>
            <p className="text-xs text-slate-400">
              Workspace: {session?.workspaceName} • Mode:{' '}
              {overview?.mockMode ? 'Mock/Sandbox' : 'Live API'}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <select
              value={platform}
              onChange={(e) => setPlatform(e.target.value)}
              className="bg-slate-900 border border-slate-700 rounded-lg px-3 py-2 text-sm"
            >
              <option value="all">All Channels</option>
              <option value="seo">SEO</option>
              <option value="google_ads">Google Ads</option>
              <option value="meta_ads">Meta Ads</option>
            </select>

            <select
              value={days}
              onChange={(e) => setDays(Number(e.target.value))}
              className="bg-slate-900 border border-slate-700 rounded-lg px-3 py-2 text-sm"
            >
              <option value={7}>Last 7 Days</option>
              <option value={14}>Last 14 Days</option>
              <option value={30}>Last 30 Days</option>
            </select>

            <button
              onClick={handleSync}
              disabled={syncing}
              className="flex items-center gap-2 bg-indigo-600 hover:bg-indigo-500 px-3 py-2 rounded-lg text-sm font-medium"
            >
              <RefreshCw className={`w-4 h-4 ${syncing ? 'animate-spin' : ''}`} />
              Sync Data
            </button>

            <button
              onClick={() => setShowConnectModal(true)}
              className="px-3 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-xs font-medium"
            >
              Connect Ads
            </button>

            <button
              onClick={exportCsv}
              className="flex items-center gap-2 bg-slate-800 hover:bg-slate-700 px-3 py-2 rounded-lg text-sm"
            >
              <Download className="w-4 h-4" />
              CSV
            </button>

            <button
              onClick={() => setShowLeadsModal(true)}
              className="px-3 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-xs font-medium"
            >
              Leads
            </button>

            <button
              onClick={() => window.print()}
              className="px-3 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-xs font-medium"
            >
              PDF
            </button>

            <button
              onClick={logout}
              className="flex items-center gap-2 bg-rose-950/70 hover:bg-rose-900 border border-rose-800 px-3 py-2 rounded-lg text-sm"
            >
              <LogOut className="w-4 h-4" />
              Logout
            </button>
          </div>
        </header>

        {statusMsg && (
          <div className="text-xs text-emerald-300 bg-emerald-950/40 border border-emerald-800 rounded-lg px-4 py-2">
            {statusMsg}
          </div>
        )}

        <section className="grid grid-cols-2 md:grid-cols-4 gap-4">
          <div className="bg-slate-900 border border-slate-800 rounded-xl p-4">
            <div className="text-xs text-slate-400">Impressions</div>
            <div className="text-2xl font-bold mt-1">{summary.impressions.toLocaleString()}</div>
          </div>
          <div className="bg-slate-900 border border-slate-800 rounded-xl p-4">
            <div className="text-xs text-slate-400">Clicks (CTR {summary.ctr}%)</div>
            <div className="text-2xl font-bold mt-1">{summary.clicks.toLocaleString()}</div>
          </div>
          <div className="bg-slate-900 border border-slate-800 rounded-xl p-4">
            <div className="text-xs text-slate-400">Ad Spend (CPC ₹{summary.cpc})</div>
            <div className="text-2xl font-bold mt-1">₹{summary.spend.toLocaleString()}</div>
          </div>
          <div className="bg-slate-900 border border-slate-800 rounded-xl p-4">
            <div className="text-xs text-slate-400">Conversions</div>
            <div className="text-2xl font-bold mt-1">{summary.conversions.toLocaleString()}</div>
          </div>
        </section>

        <section className="bg-slate-900 border border-slate-800 rounded-xl p-5">
          <h2 className="text-sm font-semibold text-slate-200 mb-4">
            Unified Trend (Clicks & Conversions)
          </h2>
          <div className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={chartSeries}>
                <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                <XAxis dataKey="date" stroke="#94a3b8" fontSize={12} />
                <YAxis stroke="#94a3b8" fontSize={12} />
                <Tooltip contentStyle={{ backgroundColor: '#0f172a', borderColor: '#334155' }} />
                <Area type="monotone" dataKey="clicks" stroke="#6366f1" fill="#6366f133" />
                <Area type="monotone" dataKey="conversions" stroke="#10b981" fill="#10b98133" />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </section>

        <section className="bg-slate-900 border border-slate-800 rounded-xl p-5">
          <h2 className="text-sm font-semibold text-slate-200 mb-3">
            Leads Pipeline ({leads.length})
          </h2>
          {leads.length === 0 ? (
            <p className="text-xs text-slate-400">
              अजून लीड्स नाहीत — Sync Data दाबून metrics तपासा किंवा Leads मधून लीड्स जोडा.
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="text-xs text-slate-400 border-b border-slate-800">
                  <tr>
                    <th className="py-2">Name</th>
                    <th className="py-2">Source</th>
                    <th className="py-2">Campaign</th>
                    <th className="py-2">Status</th>
                  </tr>
                </thead>
                <tbody>
                  {leads.map((lead) => (
                    <tr key={lead._id} className="border-b border-slate-800/60">
                      <td className="py-2">{lead.name}</td>
                      <td className="py-2 uppercase text-xs">{lead.source}</td>
                      <td className="py-2">{lead.campaignName}</td>
                      <td className="py-2 capitalize">{lead.status}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>

        <ConnectedAccountsModal
          open={showConnectModal}
          onClose={() => setShowConnectModal(false)}
        />

        <LeadsModal
          open={showLeadsModal}
          onClose={() => {
            setShowLeadsModal(false);
            loadData();
          }}
        />
      </div>
    </div>
  );
}