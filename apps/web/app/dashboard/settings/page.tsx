'use client';

import React, { useEffect, useState } from 'react';
import { Settings, Key, Instagram, CheckCircle2, Loader2, AlertCircle } from 'lucide-react';
import { DashboardHeader } from '../../../components/DashboardHeader';
import { useAuthStore } from '../../../stores/useAuthStore';
import { apiFetch } from '../../../lib/api';

export default function SettingsPage() {
  const { user } = useAuthStore();
  const [igStatus, setIgStatus] = useState<{
    connected: boolean;
    accountId: string;
    username: string;
    publicUrl: string;
    autoPost: boolean;
    dailySafeLimit: number;
    spacingMinutes: number;
    queuedCount: number;
  }>({
    connected: false,
    accountId: '',
    username: '',
    publicUrl: '',
    autoPost: false,
    dailySafeLimit: 5,
    spacingMinutes: 90,
    queuedCount: 0,
  });
  const [accessTokenInput, setAccessTokenInput] = useState('');
  const [savingIg, setSavingIg] = useState(false);
  const [igMessage, setIgMessage] = useState<string | null>(null);
  const [igError, setIgError] = useState<string | null>(null);

  useEffect(() => {
    apiFetch('/api/instagram/status').then((res) => {
      if (res.success && res.data) {
        setIgStatus({
          connected: res.data.connected,
          accountId: res.data.accountId || '',
          username: res.data.username || '',
          publicUrl: res.data.publicUrl || '',
          autoPost: Boolean(res.data.autoPost),
          dailySafeLimit: res.data.safeDailyLimit || 5,
          spacingMinutes: res.data.spacingMinutes || 90,
          queuedCount: res.data.queuedCount || 0,
        });
      }
    });
  }, []);

  const handleSaveInstagram = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingIg(true);
    setIgMessage(null);
    setIgError(null);

    const payload: Record<string, any> = {
      accountId: igStatus.accountId,
      publicUrl: igStatus.publicUrl,
      autoPost: igStatus.autoPost,
      dailySafeLimit: igStatus.dailySafeLimit,
      spacingMinutes: igStatus.spacingMinutes,
    };
    if (accessTokenInput.trim()) {
      payload.accessToken = accessTokenInput.trim();
    }

    const res = await apiFetch('/api/instagram/config', {
      method: 'POST',
      body: JSON.stringify(payload),
    });

    setSavingIg(false);
    if (res.success && res.data) {
      setIgStatus({
        connected: res.data.connected,
        accountId: res.data.accountId || '',
        username: res.data.username || '',
        publicUrl: res.data.publicUrl || '',
        autoPost: Boolean(res.data.autoPost),
        dailySafeLimit: res.data.safeDailyLimit || 5,
        spacingMinutes: res.data.spacingMinutes || 90,
        queuedCount: res.data.queuedCount || 0,
      });
      setAccessTokenInput('');
      setIgMessage(`Saved! Connected to @${res.data.username || res.data.accountId}.`);
    } else {
      setIgError(res.error || 'Failed to update Instagram settings');
    }
  };

  return (
    <div className="space-y-8 max-w-4xl mx-auto">
      <DashboardHeader
        title="Settings & Integrations"
        subtitle="Manage your profile, API keys, and external service configuration."
      />

      {/* Account Settings */}
      <div className="rounded-2xl border border-border bg-card p-6 space-y-4">
        <h3 className="text-sm font-bold text-white flex items-center gap-2">
          <Settings className="h-4 w-4 text-primary" />
          Account Profile
        </h3>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
          <div>
            <label className="block text-muted font-semibold mb-1">Full Name</label>
            <input
              type="text"
              readOnly
              value={user?.name || ''}
              className="w-full rounded-xl border border-border bg-background-secondary p-2.5 text-white"
            />
          </div>
          <div>
            <label className="block text-muted font-semibold mb-1">Email Address</label>
            <input
              type="email"
              readOnly
              value={user?.email || ''}
              className="w-full rounded-xl border border-border bg-background-secondary p-2.5 text-white"
            />
          </div>
        </div>
      </div>

      {/* Instagram Reels Integration */}
      <form onSubmit={handleSaveInstagram} className="rounded-2xl border border-border bg-card p-6 space-y-4">
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-bold text-white flex items-center gap-2">
            <Instagram className="h-4 w-4 text-pink-400" />
            Instagram Reels Auto-Publishing
          </h3>
          {igStatus.connected && (
            <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-500/15 px-3 py-1 text-[11px] font-semibold text-emerald-400 border border-emerald-500/30">
              <CheckCircle2 className="h-3.5 w-3.5" />
              Connected: @{igStatus.username || igStatus.accountId}
            </span>
          )}
        </div>

        <div className="flex items-center justify-between rounded-xl border border-border bg-background-secondary p-3.5">
          <div>
            <p className="text-xs font-semibold text-white">Auto-Post Generated Shorts to Instagram Reels</p>
            <p className="text-[11px] text-muted">
              Automatically publish newly generated 45–50s shorts to @{igStatus.username || 'your account'} using Gemini&apos;s Reels caption.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setIgStatus((prev) => ({ ...prev, autoPost: !prev.autoPost }))}
            className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition ${
              igStatus.autoPost ? 'bg-pink-500' : 'bg-border'
            }`}
          >
            <span
              className={`inline-block h-4 w-4 transform rounded-full bg-white transition ${
                igStatus.autoPost ? 'translate-x-6' : 'translate-x-1'
              }`}
            />
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
          <div>
            <label className="block text-muted font-semibold mb-1">Instagram Account ID</label>
            <input
              type="text"
              value={igStatus.accountId}
              onChange={(e) => setIgStatus((prev) => ({ ...prev, accountId: e.target.value }))}
              placeholder="17841449503381151"
              className="w-full rounded-xl border border-border bg-background-secondary p-2.5 text-white"
            />
          </div>
          <div>
            <label className="block text-muted font-semibold mb-1">Public HTTPS API URL (Cloudflare Tunnel)</label>
            <input
              type="url"
              value={igStatus.publicUrl}
              onChange={(e) => setIgStatus((prev) => ({ ...prev, publicUrl: e.target.value }))}
              placeholder="https://your-tunnel.trycloudflare.com"
              className="w-full rounded-xl border border-border bg-background-secondary p-2.5 text-white"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
          <div>
            <label className="block text-muted font-semibold mb-1">Daily Auto-Post Limit (Safe Anti-Spam)</label>
            <select
              value={igStatus.dailySafeLimit}
              onChange={(e) => setIgStatus((prev) => ({ ...prev, dailySafeLimit: Number(e.target.value) }))}
              className="w-full rounded-xl border border-border bg-background-secondary p-2.5 text-white"
            >
              <option value={3}>3 Reels / day (Ultra Safe)</option>
              <option value={5}>5 Reels / day (Recommended Growth)</option>
              <option value={8}>8 Reels / day</option>
              <option value={10}>10 Reels / day (Max Spaced)</option>
            </select>
          </div>
          <div>
            <label className="block text-muted font-semibold mb-1">Spacing Between Auto-Posts</label>
            <select
              value={igStatus.spacingMinutes}
              onChange={(e) => setIgStatus((prev) => ({ ...prev, spacingMinutes: Number(e.target.value) }))}
              className="w-full rounded-xl border border-border bg-background-secondary p-2.5 text-white"
            >
              <option value={30}>Every 30 minutes</option>
              <option value={60}>Every 1 hour</option>
              <option value={90}>Every 1.5 hours (Recommended)</option>
              <option value={120}>Every 2 hours</option>
            </select>
          </div>
        </div>

        {igStatus.queuedCount > 0 && (
          <div className="rounded-xl border border-pink-500/25 bg-pink-500/5 px-3 py-2 text-[11px] text-pink-200">
            {igStatus.queuedCount} Reel(s) currently scheduled in your spaced-out auto-post queue.
          </div>
        )}

        <div className="text-xs">
          <label className="block text-muted font-semibold mb-1">
            System User Access Token {igStatus.connected ? '(leave blank to keep existing token)' : ''}
          </label>
          <input
            type="password"
            value={accessTokenInput}
            onChange={(e) => setAccessTokenInput(e.target.value)}
            placeholder={igStatus.connected ? '•••••••••••••••••••• (connected)' : 'Paste Meta System User Access Token'}
            className="w-full rounded-xl border border-border bg-background-secondary p-2.5 text-white"
          />
        </div>

        {igMessage && (
          <div className="flex items-center gap-2 rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-2.5 text-xs text-emerald-400">
            <CheckCircle2 className="h-4 w-4 shrink-0" />
            <span>{igMessage}</span>
          </div>
        )}
        {igError && (
          <div className="flex items-center gap-2 rounded-xl border border-rose-500/30 bg-rose-500/10 p-2.5 text-xs text-rose-400">
            <AlertCircle className="h-4 w-4 shrink-0" />
            <span>{igError}</span>
          </div>
        )}

        <div className="flex justify-end">
          <button
            type="submit"
            disabled={savingIg}
            className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-pink-600 to-purple-600 px-5 py-2 text-xs font-bold text-white hover:opacity-90 disabled:opacity-50 transition"
          >
            {savingIg && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
            Save Instagram Settings
          </button>
        </div>
      </form>

      {/* External API Integration Guide */}
      <div className="rounded-2xl border border-border bg-card p-6 space-y-4">
        <h3 className="text-sm font-bold text-white flex items-center gap-2">
          <Key className="h-4 w-4 text-primary" />
          AI & Cloud Storage Integration Guide
        </h3>
        <p className="text-xs text-muted leading-relaxed">
          ClipForge AI uses environment-based service architecture. Configure these variables in your <code className="text-primary font-mono bg-card-hover px-1 rounded">.env</code> file:
        </p>

        <div className="space-y-3 text-xs">
          <div className="rounded-xl border border-border bg-background-secondary p-4 space-y-1">
            <span className="font-bold text-white">1. OpenAI Whisper & LLM Highlights</span>
            <p className="text-muted text-[11px]">
              Set <code className="text-primary font-mono">OPENAI_API_KEY=sk-...</code> for high-precision Whisper transcription and GPT-4o-mini highlight scoring. A heuristic aligner operates automatically if unconfigured.
            </p>
          </div>

          <div className="rounded-xl border border-border bg-background-secondary p-4 space-y-1">
            <span className="font-bold text-white">2. S3 Object Storage</span>
            <p className="text-muted text-[11px]">
              Set <code className="text-primary font-mono">STORAGE_PROVIDER=s3</code> with <code className="text-primary font-mono">S3_BUCKET</code> and credentials to store media in AWS S3 or Cloudflare R2.
            </p>
          </div>

          <div className="rounded-xl border border-border bg-background-secondary p-4 space-y-1">
            <span className="font-bold text-white">3. Payment Gateways</span>
            <p className="text-muted text-[11px]">
              Set <code className="text-primary font-mono">RAZORPAY_KEY_ID</code> & <code className="text-primary font-mono">RAZORPAY_KEY_SECRET</code> for India payments, or <code className="text-primary font-mono">STRIPE_SECRET_KEY</code> for global checkout.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}

