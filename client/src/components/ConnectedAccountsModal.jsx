import React, { useEffect, useState } from 'react';
import { X, Link2, CheckCircle2, Unlink, KeyRound } from 'lucide-react';
import api from '../services/api';

const PROVIDER_META = {
  google_ads: {
    label: 'Google Ads',
    placeholder: 'Customer ID (उदा. 123-456-7890)',
    needsDeveloperToken: true,
    needsRefreshToken: true,
  },
  meta_ads: {
    label: 'Meta Ads (FB/IG)',
    placeholder: 'Ad Account ID (उदा. act_987654321)',
    needsDeveloperToken: false,
    needsRefreshToken: false,
  },
  gsc: {
    label: 'Google Search Console (SEO)',
    placeholder: 'Property URL (उदा. https://example.com/)',
    needsDeveloperToken: false,
    needsRefreshToken: true,
  },
};

export default function ConnectedAccountsModal({ open, onClose }) {
  const [items, setItems] = useState([]);
  const [activeProvider, setActiveProvider] = useState(null);
  const [form, setForm] = useState({
    accountName: '',
    accountId: '',
    developerToken: '',
    accessToken: '',
    refreshToken: '',
  });
  const [loading, setLoading] = useState(false);
  const [msg, setMsg] = useState('');

  const loadIntegrations = async () => {
    try {
      const res = await api.get('/integrations');
      setItems(res.data.integrations || []);
    } catch (err) {
      setMsg(err.response?.data?.message || 'Integrations लोड करता आल्या नाहीत.');
    }
  };

  useEffect(() => {
    if (open) {
      setMsg('');
      setActiveProvider(null);
      loadIntegrations();
    }
  }, [open]);

  const openForm = (provider) => {
    setActiveProvider(provider);
    setForm({
      accountName: '',
      accountId: '',
      developerToken: '',
      accessToken: '',
      refreshToken: '',
    });
  };

  const handleConnect = async (e) => {
    e.preventDefault();
    setLoading(true);
    setMsg('');
    try {
      await api.post('/integrations/connect', {
        provider: activeProvider,
        ...form,
      });
      setActiveProvider(null);
      setMsg('अकाउंट आणि क्रेडेन्शियल्स यशस्वीरित्या सेव्ह झाले!');
      await loadIntegrations();
    } catch (err) {
      setMsg(err.response?.data?.message || 'Connect करताना एरर आला.');
    } finally {
      setLoading(false);
    }
  };

  const handleDisconnect = async (provider) => {
    try {
      await api.delete(`/integrations/${provider}`);
      setMsg('अकाउंट डिस्कनेक्ट केले.');
      await loadIntegrations();
    } catch (err) {
      setMsg(err.response?.data?.message || 'Disconnect करताना एरर आला.');
    }
  };

  if (!open) return null;

  const activeMeta = activeProvider ? PROVIDER_META[activeProvider] : null;

  return (
    <div className="fixed inset-0 z-50 bg-black/70 flex items-center justify-center p-4">
      <div className="w-full max-w-lg bg-slate-900 border border-slate-700 rounded-2xl p-6 text-slate-100 shadow-2xl max-h-[90vh] overflow-y-auto">
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-lg font-bold flex items-center gap-2">
            <Link2 className="w-5 h-5 text-indigo-400" />
            Connected Ad &amp; SEO Accounts
          </h2>
          <button onClick={onClose} className="text-slate-400 hover:text-white">
            <X className="w-5 h-5" />
          </button>
        </div>

        {msg && (
          <div className="mb-3 p-2.5 rounded-lg bg-emerald-950/60 border border-emerald-700 text-emerald-200 text-xs">
            {msg}
          </div>
        )}

        <div className="space-y-3">
          {items.map((item) => {
            const meta = PROVIDER_META[item.provider] || { label: item.provider };
            const isConnected = item.status === 'connected';
            return (
              <div
                key={item.provider}
                className="flex items-center justify-between p-3.5 rounded-xl bg-slate-950 border border-slate-800"
              >
                <div>
                  <div className="font-medium text-sm flex items-center gap-2">
                    {meta.label}
                    {isConnected && (
                      <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                    )}
                    {isConnected && (
                      <span
                        className={`text-[10px] px-1.5 py-0.5 rounded border ${
                          item.hasToken
                            ? 'bg-emerald-950 border-emerald-700 text-emerald-300'
                            : 'bg-amber-950 border-amber-700 text-amber-300'
                        }`}
                      >
                        {item.hasToken ? 'Live Token' : 'Sandbox'}
                      </span>
                    )}
                  </div>
                  <div className="text-xs text-slate-400 mt-0.5">
                    {isConnected
                      ? `${item.accountName} (${item.accountId})`
                      : 'Not connected'}
                  </div>
                </div>

                {isConnected ? (
                  <button
                    onClick={() => handleDisconnect(item.provider)}
                    className="px-3 py-1.5 rounded-lg bg-rose-950/60 hover:bg-rose-900 border border-rose-700 text-rose-200 text-xs flex items-center gap-1"
                  >
                    <Unlink className="w-3.5 h-3.5" /> Disconnect
                  </button>
                ) : (
                  <button
                    onClick={() => openForm(item.provider)}
                    className="px-3 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white text-xs"
                  >
                    Connect
                  </button>
                )}
              </div>
            );
          })}
        </div>

        {activeProvider && activeMeta && (
          <form onSubmit={handleConnect} className="mt-4 pt-4 border-t border-slate-800 space-y-3">
            <div className="text-xs font-medium text-indigo-300 flex items-center gap-1.5">
              <KeyRound className="w-3.5 h-3.5" />
              Connect {activeMeta.label}
            </div>

            <input
              type="text"
              required
              placeholder="Account Name (उदा. Client Main Ads)"
              value={form.accountName}
              onChange={(e) => setForm({ ...form, accountName: e.target.value })}
              className="w-full rounded-lg bg-slate-950 border border-slate-700 px-3 py-2 text-xs"
            />
            <input
              type="text"
              required
              placeholder={activeMeta.placeholder}
              value={form.accountId}
              onChange={(e) => setForm({ ...form, accountId: e.target.value })}
              className="w-full rounded-lg bg-slate-950 border border-slate-700 px-3 py-2 text-xs"
            />

            {activeMeta.needsDeveloperToken && (
              <input
                type="password"
                placeholder="Developer Token (Optional for Sandbox)"
                value={form.developerToken}
                onChange={(e) => setForm({ ...form, developerToken: e.target.value })}
                className="w-full rounded-lg bg-slate-950 border border-slate-700 px-3 py-2 text-xs"
              />
            )}

            <input
              type="password"
              placeholder="Access Token (Optional - रिकामे ठेवल्यास Sandbox)"
              value={form.accessToken}
              onChange={(e) => setForm({ ...form, accessToken: e.target.value })}
              className="w-full rounded-lg bg-slate-950 border border-slate-700 px-3 py-2 text-xs"
            />

            {activeMeta.needsRefreshToken && (
              <input
                type="password"
                placeholder="Refresh Token (Optional - Live auto-refresh साठी)"
                value={form.refreshToken}
                onChange={(e) => setForm({ ...form, refreshToken: e.target.value })}
                className="w-full rounded-lg bg-slate-950 border border-slate-700 px-3 py-2 text-xs"
              />
            )}

            <div className="flex gap-2 justify-end">
              <button
                type="button"
                onClick={() => setActiveProvider(null)}
                className="px-3 py-1.5 rounded-lg bg-slate-800 text-xs"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={loading}
                className="px-3 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-xs font-medium"
              >
                {loading ? 'Saving...' : 'Save & Connect'}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}