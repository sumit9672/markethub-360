import React, { useEffect, useState } from 'react';
import { X, UserPlus, Users } from 'lucide-react';
import api from '../services/api';

const STATUS_OPTIONS = ['New', 'Contacted', 'Qualified', 'Won', 'Lost'];

export default function LeadsModal({ open, onClose }) {
  const [leads, setLeads] = useState([]);
  const [form, setForm] = useState({
    name: '',
    email: '',
    phone: '',
    source: 'meta_ads',
    budget: '',
    status: 'New',
    notes: '',
  });
  const [loading, setLoading] = useState(false);
  const [msg, setMsg] = useState('');

  const fetchLeads = async () => {
    try {
      const res = await api.get('/leads');
      setLeads(res.data.leads || []);
    } catch (err) {
      setMsg(err.response?.data?.message || 'Leads लोड करता आल्या नाहीत.');
    }
  };

  useEffect(() => {
    if (open) {
      setMsg('');
      fetchLeads();
    }
  }, [open]);

  const handleAddLead = async (e) => {
    e.preventDefault();
    setLoading(true);
    setMsg('');
    try {
      await api.post('/leads', form);
      setForm({
        name: '',
        email: '',
        phone: '',
        source: 'meta_ads',
        budget: '',
        status: 'New',
        notes: '',
      });
      setMsg('नवीन लीड सेव्ह झाली!');
      await fetchLeads();
    } catch (err) {
      setMsg(err.response?.data?.message || 'Lead सेव्ह करताना एरर आला.');
    } finally {
      setLoading(false);
    }
  };

  const handleStatusChange = async (id, status) => {
    try {
      await api.patch(`/leads/${id}`, { status });
      setLeads((prev) => prev.map((l) => (l._id === id ? { ...l, status } : l)));
    } catch (err) {
      setMsg(err.response?.data?.message || 'स्टेटस अपडेट करता आला नाही.');
    }
  };

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 bg-black/70 flex items-center justify-center p-4">
      <div className="w-full max-w-3xl bg-slate-900 border border-slate-700 rounded-2xl p-6 text-slate-100 shadow-2xl max-h-[90vh] overflow-y-auto">
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-lg font-bold flex items-center gap-2">
            <Users className="w-5 h-5 text-indigo-400" />
            Leads Pipeline ({leads.length})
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

        <form onSubmit={handleAddLead} className="grid grid-cols-1 md:grid-cols-3 gap-2.5 mb-5">
          <input
            type="text"
            required
            placeholder="Lead Name *"
            value={form.name}
            onChange={(e) => setForm({ ...form, name: e.target.value })}
            className="rounded-lg bg-slate-950 border border-slate-700 px-3 py-2 text-xs"
          />
          <input
            type="email"
            placeholder="Email"
            value={form.email}
            onChange={(e) => setForm({ ...form, email: e.target.value })}
            className="rounded-lg bg-slate-950 border border-slate-700 px-3 py-2 text-xs"
          />
          <input
            type="text"
            placeholder="Phone"
            value={form.phone}
            onChange={(e) => setForm({ ...form, phone: e.target.value })}
            className="rounded-lg bg-slate-950 border border-slate-700 px-3 py-2 text-xs"
          />
          <select
            value={form.source}
            onChange={(e) => setForm({ ...form, source: e.target.value })}
            className="rounded-lg bg-slate-950 border border-slate-700 px-3 py-2 text-xs"
          >
            <option value="meta_ads">Meta Ads</option>
            <option value="google_ads">Google Ads</option>
            <option value="seo">SEO / GSC</option>
            <option value="referral">Referral</option>
          </select>
          <input
            type="number"
            placeholder="Budget (₹)"
            value={form.budget}
            onChange={(e) => setForm({ ...form, budget: e.target.value })}
            className="rounded-lg bg-slate-950 border border-slate-700 px-3 py-2 text-xs"
          />
          <button
            type="submit"
            disabled={loading}
            className="rounded-lg bg-indigo-600 hover:bg-indigo-500 px-3 py-2 text-xs font-medium flex items-center justify-center gap-1.5"
          >
            <UserPlus className="w-4 h-4" />
            {loading ? 'Adding...' : 'Add Lead'}
          </button>
        </form>

        <div className="space-y-2">
          {leads.length === 0 ? (
            <div className="text-center py-8 text-xs text-slate-400 border border-dashed border-slate-800 rounded-xl">
              अजून कोणतीही लीड जोडलेली नाही. वरून पहिली लीड जोडा.
            </div>
          ) : (
            leads.map((lead) => (
              <div
                key={lead._id}
                className="flex flex-wrap items-center justify-between gap-3 p-3 rounded-xl bg-slate-950 border border-slate-800 text-xs"
              >
                <div>
                  <div className="font-semibold text-white">{lead.name}</div>
                  <div className="text-slate-400">
                    {lead.source.toUpperCase()} • ₹{Number(lead.budget || 0).toLocaleString('en-IN')}
                    {lead.phone ? ` • ${lead.phone}` : ''}
                  </div>
                </div>

                <select
                  value={lead.status}
                  onChange={(e) => handleStatusChange(lead._id, e.target.value)}
                  className="rounded-lg bg-slate-900 border border-slate-700 px-2.5 py-1.5 text-xs"
                >
                  {STATUS_OPTIONS.map((st) => (
                    <option key={st} value={st}>
                      {st}
                    </option>
                  ))}
                </select>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}