import React, { useState } from 'react';
import { useAuth } from '../context/AuthContext';

export default function LoginPage() {
  const { login, register } = useAuth();
  const [mode, setMode] = useState('login'); // 'login' | 'register' | 'forgot' | 'reset'
  const [form, setForm] = useState({
    name: '',
    email: '',
    password: '',
    workspaceName: 'MarketHub Client 1',
    resetToken: '',
    newPassword: '',
  });
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setMessage('');
    setLoading(true);

    try {
      if (mode === 'register') {
        await register({
          name: form.name,
          email: form.email,
          password: form.password,
          workspaceName: form.workspaceName,
        });
      } else if (mode === 'login') {
        await login(form.email, form.password);
      } else if (mode === 'forgot') {
        const res = await fetch('/api/auth/forgot-password', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ email: form.email }),
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.message || 'Failed to generate reset token.');

        setForm((prev) => ({ ...prev, resetToken: data.resetToken || '' }));
        setMessage('Reset token generated! Please enter your new password below.');
        setMode('reset');
      } else if (mode === 'reset') {
        const res = await fetch(`/api/auth/reset-password/${form.resetToken.trim()}`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ password: form.newPassword }),
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.message || 'Password reset failed.');

        setMessage(data.message || 'Password reset successful! Please sign in.');
        setForm((prev) => ({ ...prev, password: '', newPassword: '', resetToken: '' }));
        setMode('login');
      }
    } catch (err) {
      setError(err.response?.data?.message || err.message || 'Authentication failed');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 flex items-center justify-center p-4">
      <div className="w-full max-w-md bg-slate-900 border border-slate-800 rounded-2xl p-6 shadow-xl">
        <h1 className="text-2xl font-bold text-white">MarketHub 360</h1>
        <p className="text-sm text-slate-400 mt-1">
          SEO, Google Ads &amp; Meta Ads Unified Command Center
        </p>

        {error && (
          <div className="mt-4 p-3 rounded-lg bg-rose-950/60 border border-rose-700 text-rose-200 text-sm">
            {error}
          </div>
        )}

        {message && (
          <div className="mt-4 p-3 rounded-lg bg-emerald-950/60 border border-emerald-700 text-emerald-200 text-sm">
            {message}
          </div>
        )}

        <form onSubmit={handleSubmit} className="mt-5 space-y-4">
          {mode === 'register' && (
            <>
              <div>
                <label className="text-xs text-slate-400">Full Name</label>
                <input
                  type="text"
                  required
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                  className="mt-1 w-full rounded-lg bg-slate-950 border border-slate-700 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="text-xs text-slate-400">Workspace Name</label>
                <input
                  type="text"
                  value={form.workspaceName}
                  onChange={(e) => setForm({ ...form, workspaceName: e.target.value })}
                  className="mt-1 w-full rounded-lg bg-slate-950 border border-slate-700 px-3 py-2 text-sm"
                />
              </div>
            </>
          )}

          {(mode === 'login' || mode === 'register' || mode === 'forgot') && (
            <div>
              <label className="text-xs text-slate-400">Email</label>
              <input
                type="email"
                required
                value={form.email}
                onChange={(e) => setForm({ ...form, email: e.target.value })}
                className="mt-1 w-full rounded-lg bg-slate-950 border border-slate-700 px-3 py-2 text-sm"
              />
            </div>
          )}

          {(mode === 'login' || mode === 'register') && (
            <div>
              <div className="flex items-center justify-between">
                <label className="text-xs text-slate-400">Password</label>
                {mode === 'login' && (
                  <button
                    type="button"
                    onClick={() => {
                      setError('');
                      setMessage('');
                      setMode('forgot');
                    }}
                    className="text-xs text-indigo-400 hover:underline"
                  >
                    Forgot Password?
                  </button>
                )}
              </div>
              <input
                type="password"
                required
                value={form.password}
                onChange={(e) => setForm({ ...form, password: e.target.value })}
                className="mt-1 w-full rounded-lg bg-slate-950 border border-slate-700 px-3 py-2 text-sm"
              />
            </div>
          )}

          {mode === 'reset' && (
            <>
              <div>
                <label className="text-xs text-slate-400">Reset Token</label>
                <input
                  type="text"
                  required
                  value={form.resetToken}
                  onChange={(e) => setForm({ ...form, resetToken: e.target.value })}
                  className="mt-1 w-full rounded-lg bg-slate-950 border border-slate-700 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="text-xs text-slate-400">New Password (min 6 chars)</label>
                <input
                  type="password"
                  required
                  minLength={6}
                  value={form.newPassword}
                  onChange={(e) => setForm({ ...form, newPassword: e.target.value })}
                  className="mt-1 w-full rounded-lg bg-slate-950 border border-slate-700 px-3 py-2 text-sm"
                />
              </div>
            </>
          )}

          <button
            type="submit"
            disabled={loading}
            className="w-full py-2.5 rounded-lg bg-indigo-600 hover:bg-indigo-500 font-medium text-sm disabled:opacity-60"
          >
            {loading
              ? 'Please wait...'
              : mode === 'register'
              ? 'Create Account'
              : mode === 'forgot'
              ? 'Generate Reset Token'
              : mode === 'reset'
              ? 'Update Password'
              : 'Sign In'}
          </button>
        </form>

        <div className="mt-4 flex flex-col gap-2 text-center">
          {(mode === 'forgot' || mode === 'reset') ? (
            <button
              type="button"
              onClick={() => {
                setError('');
                setMessage('');
                setMode('login');
              }}
              className="w-full text-xs text-indigo-400 hover:underline"
            >
              Back to Sign In
            </button>
          ) : (
            <button
              type="button"
              onClick={() => {
                setError('');
                setMessage('');
                setMode(mode === 'register' ? 'login' : 'register');
              }}
              className="w-full text-xs text-indigo-400 hover:underline"
            >
              {mode === 'register'
                ? 'Already have an account? Sign in'
                : 'New here? Create workspace account'}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}