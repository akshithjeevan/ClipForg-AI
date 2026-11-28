'use client';

import React, { useEffect, useState } from 'react';
import { CreditCard, CheckCircle2, Zap } from 'lucide-react';
import { DashboardHeader } from '../../../components/DashboardHeader';
import { apiFetch } from '../../../lib/api';
import { useAuthStore } from '../../../stores/useAuthStore';
import { SubscriptionPlan, IPlanDetails } from '@clipforge/shared-types';

export default function BillingPage() {
  const { user } = useAuthStore();
  const [billingData, setBillingData] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [selectedPlan, setSelectedPlan] = useState<SubscriptionPlan>('starter');
  const [upgrading, setUpgrading] = useState(false);
  const [checkoutNotice, setCheckoutNotice] = useState<string | null>(null);

  useEffect(() => {
    async function loadBilling() {
      setLoading(true);
      const res = await apiFetch('/api/billing/status');
      if (res.success && res.data) {
        setBillingData(res.data);
      }
      setLoading(false);
    }

    loadBilling();
  }, []);

  const handleUpgrade = async (plan: SubscriptionPlan) => {
    setUpgrading(true);
    setCheckoutNotice(null);

    const res = await apiFetch('/api/billing/checkout', {
      method: 'POST',
      body: JSON.stringify({ plan }),
    });

    setUpgrading(false);
    if (res.success) {
      setCheckoutNotice(`Payment order initiated for ${plan.toUpperCase()} plan. In production, this opens Razorpay or Stripe checkout seamlessly.`);
    }
  };

  const plans: { id: SubscriptionPlan; name: string; price: string; period: string; minutes: number; watermark: boolean; features: string[] }[] = [
    {
      id: 'free',
      name: 'Free Starter',
      price: '$0',
      period: 'forever',
      minutes: 60,
      watermark: true,
      features: ['60 mins AI processing', 'Auto subtitles & captions', '9:16 vertical reframing', 'Watermarked export'],
    },
    {
      id: 'starter',
      name: 'Content Creator',
      price: '$19',
      period: '/month',
      minutes: 200,
      watermark: false,
      features: ['200 mins AI processing', 'No watermark', '1080p Full HD', 'Viral karaoke presets', 'Priority rendering'],
    },
    {
      id: 'pro',
      name: 'Agency & Studio',
      price: '$49',
      period: '/month',
      minutes: 600,
      watermark: false,
      features: ['600 mins AI processing', 'No watermark', '4K Ultra HD', 'Team collaboration', 'Dedicated GPU acceleration'],
    },
  ];

  return (
    <div className="space-y-8 max-w-5xl mx-auto">
      <DashboardHeader
        title="Billing & Processing Credits"
        subtitle="Manage your subscription plan, available processing minutes, and payment methods."
      />

      {checkoutNotice && (
        <div className="rounded-xl border border-primary/30 bg-primary/10 p-4 text-xs text-primary flex items-center gap-2">
          <Zap className="h-4 w-4 shrink-0" />
          <span>{checkoutNotice}</span>
        </div>
      )}

      {/* Credit Overview Card */}
      <div className="rounded-2xl border border-border bg-card p-6 grid grid-cols-1 md:grid-cols-3 gap-6 items-center">
        <div>
          <span className="text-xs font-semibold text-muted">Remaining Credits</span>
          <p className="text-3xl font-black text-white mt-1">{user?.credits ?? 0} <span className="text-sm font-normal text-muted">minutes</span></p>
          <p className="text-[11px] text-muted mt-1">Sufficient for ~{(user?.credits ?? 0) * 2} short clips</p>
        </div>

        <div>
          <span className="text-xs font-semibold text-muted">Current Plan</span>
          <p className="text-xl font-bold text-primary capitalize mt-1">{user?.subscriptionPlan || 'Free'} Plan</p>
          <p className="text-[11px] text-muted mt-1">Refreshes on your monthly cycle</p>
        </div>

        <div className="flex justify-start md:justify-end">
          <button
            onClick={() => handleUpgrade('starter')}
            className="flex items-center gap-2 rounded-xl bg-primary px-5 py-2.5 text-xs font-bold text-white shadow-lg shadow-primary/25 hover:bg-primary-hover transition"
          >
            <Zap className="h-4 w-4" />
            Top Up Credits
          </button>
        </div>
      </div>

      {/* Subscription Plan Comparison */}
      <div className="space-y-4">
        <h2 className="text-lg font-bold text-white">Available Subscription Plans</h2>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {plans.map((p) => {
            const isCurrent = user?.subscriptionPlan === p.id;
            return (
              <div
                key={p.id}
                className={`rounded-2xl border p-6 flex flex-col justify-between transition ${
                  p.id === 'starter'
                    ? 'border-primary bg-primary/5 shadow-xl shadow-primary/10'
                    : 'border-border bg-card'
                }`}
              >
                <div>
                  <div className="flex justify-between items-center">
                    <h3 className="text-base font-bold text-white">{p.name}</h3>
                    {isCurrent && (
                      <span className="text-[10px] font-bold bg-primary/20 text-primary px-2 py-0.5 rounded-full">
                        Active
                      </span>
                    )}
                  </div>
                  <div className="mt-4 flex items-baseline gap-1">
                    <span className="text-3xl font-black text-white">{p.price}</span>
                    <span className="text-xs text-muted">{p.period}</span>
                  </div>

                  <ul className="mt-6 space-y-2.5 text-xs">
                    {p.features.map((f, i) => (
                      <li key={i} className="flex items-center gap-2 text-muted">
                        <CheckCircle2 className="h-3.5 w-3.5 text-primary shrink-0" />
                        <span>{f}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <button
                  type="button"
                  disabled={isCurrent || upgrading}
                  onClick={() => handleUpgrade(p.id)}
                  className={`mt-6 w-full py-2.5 rounded-xl text-xs font-bold transition ${
                    isCurrent
                      ? 'border border-border bg-card text-muted cursor-default'
                      : 'bg-primary text-white hover:bg-primary-hover shadow-lg shadow-primary/20'
                  }`}
                >
                  {isCurrent ? 'Current Plan' : `Upgrade to ${p.name}`}
                </button>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}

