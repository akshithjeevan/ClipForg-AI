'use client';

import Link from 'next/link';
import {
  ArrowRight,
  Flame,
  Smartphone,
  CheckCircle2,
  Zap,
  Play,
  Volume2,
  ShieldCheck,
  Subtitles,
  Layers,
  Wand2,
} from 'lucide-react';
import { Navbar } from '../components/Navbar';
import { Footer } from '../components/Footer';

export default function LandingPage() {
  const features = [
    {
      title: 'AI Highlight & Hook Detection',
      description: 'Our proprietary speech-analysis engine detects curiosity gaps, contrarian statements, and high-retention storytelling moments.',
      icon: Flame,
    },
    {
      title: 'Smart 9:16 Vertical Reframing',
      description: 'Automatically track the active speaker across frames to generate center-focused 9:16 vertical videos for TikTok and Shorts.',
      icon: Smartphone,
    },
    {
      title: 'Viral Animated Captions',
      description: 'Dynamic word-level karaoke subtitles with customizable fonts, neon highlights, and auto-syncing that boosts retention by 80%.',
      icon: Subtitles,
    },
    {
      title: 'AI Virality Scoring',
      description: 'Every suggested clip receives an engagement score from 1-100 based on pacing, opening hook strength, and content density.',
      icon: Zap,
    },
    {
      title: 'Browser Timeline Editor',
      description: 'Fine-tune start and end timestamps, adjust crop alignment, and change caption styles in an intuitive browser-based timeline.',
      icon: Layers,
    },
    {
      title: 'One-Click Multi-Format Export',
      description: 'Export in 1080x1920 Full HD with server-side FFmpeg acceleration, burned-in subtitles, and downloadable MP4 files.',
      icon: Wand2,
    },
  ];

  const steps = [
    { step: '01', title: 'Upload Your Video', desc: 'Drag and drop any podcast, tutorial, or webinar recording up to 1GB.' },
    { step: '02', title: 'AI Analyzes Speech', desc: 'Whisper generates word-level timestamps while LLM identifies viral moments.' },
    { step: '03', title: 'Review & Edit Clips', desc: 'Choose suggested clips, tweak trim boundaries, and pick your caption style.' },
    { step: '04', title: 'Export & Go Viral', desc: 'Download high-definition MP4 videos ready for TikTok, Instagram Reels, and YouTube Shorts.' },
  ];

  const plans = [
    {
      name: 'Free Starter',
      price: '$0',
      period: 'forever',
      description: 'Perfect for exploring AI video clipping.',
      features: ['60 mins AI processing', 'Auto subtitles & captions', '9:16 vertical reframing', 'Standard 720p export', 'Watermarked exports'],
      cta: 'Start Creating Free',
      popular: false,
    },
    {
      name: 'Content Creator',
      price: '$19',
      period: '/month',
      description: 'For YouTubers, podcasters, and influencers.',
      features: ['200 mins AI processing', 'No watermark', '1080p Full HD exports', 'Viral karaoke caption presets', 'Priority FFmpeg rendering', 'Custom branding'],
      cta: 'Upgrade to Starter',
      popular: true,
    },
    {
      name: 'Agency & Studio',
      price: '$49',
      period: '/month',
      description: 'For digital agencies and production teams.',
      features: ['600 mins AI processing', 'No watermark', '4K Ultra HD exports', 'Dedicated GPU acceleration', 'Team project sharing', 'API access & webhooks'],
      cta: 'Get Pro Access',
      popular: false,
    },
  ];

  return (
    <div className="min-h-screen bg-background text-foreground flex flex-col">
      <Navbar />

      <main className="flex-1">
        {/* HERO SECTION */}
        <section className="relative overflow-hidden pt-20 pb-24 md:pt-32 md:pb-36 border-b border-border/40">
          {/* Subtle Glows */}
          <div className="absolute top-1/4 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[600px] h-[350px] bg-primary/15 blur-[140px] pointer-events-none rounded-full" />
          <div className="absolute top-1/3 left-1/3 w-[300px] h-[300px] bg-primary-accent/10 blur-[100px] pointer-events-none rounded-full" />

          <div className="relative mx-auto max-w-6xl px-6 text-center space-y-8">
            <div className="inline-flex items-center gap-2 rounded-full border border-primary/30 bg-primary/10 px-4 py-1.5 text-xs font-semibold text-primary shadow-sm backdrop-blur-sm">
              <Zap className="h-3.5 w-3.5" />
              ClipForge AI 2.0 Engine is Live
            </div>

            <h1 className="text-4xl sm:text-6xl md:text-7xl font-extrabold tracking-tight text-white leading-[1.1] max-w-4xl mx-auto">
              Turn Long Videos Into{' '}
              <span className="bg-gradient-to-r from-primary via-indigo-400 to-primary-accent bg-clip-text text-transparent">
                Viral Short Clips
              </span>{' '}
              With AI
            </h1>

            <p className="mx-auto max-w-2xl text-base sm:text-lg text-muted leading-relaxed">
              Transform podcasts, interviews, YouTube videos, and recordings into engaging short-form videos with animated captions and smart 9:16 reframing in minutes.
            </p>

            <div className="flex flex-col sm:flex-row items-center justify-center gap-4 pt-2">
              <Link
                href="/register"
                className="w-full sm:w-auto flex items-center justify-center gap-2 rounded-xl bg-primary px-8 py-3.5 text-base font-bold text-white shadow-xl shadow-primary/25 hover:bg-primary-hover transition duration-200"
              >
                <Zap className="h-5 w-5" />
                Start Creating Free
              </Link>
              <a
                href="#how-it-works"
                className="w-full sm:w-auto flex items-center justify-center gap-2 rounded-xl border border-border bg-card px-8 py-3.5 text-base font-semibold text-white hover:bg-card-hover transition duration-200"
              >
                See How It Works
                <ArrowRight className="h-4 w-4" />
              </a>
            </div>

            {/* Interactive Product Preview Mockup */}
            <div className="relative mx-auto mt-14 max-w-4xl rounded-2xl border border-border bg-card/80 p-3 shadow-2xl backdrop-blur-md">
              <div className="overflow-hidden rounded-xl bg-background-secondary border border-border/60">
                {/* Mock Browser Header */}
                <div className="flex items-center justify-between border-b border-border/40 px-4 py-2.5 bg-black/40">
                  <div className="flex items-center gap-2">
                    <div className="h-3 w-3 rounded-full bg-rose-500/80" />
                    <div className="h-3 w-3 rounded-full bg-amber-500/80" />
                    <div className="h-3 w-3 rounded-full bg-emerald-500/80" />
                  </div>
                  <span className="text-xs font-mono text-muted">clipforge.ai/dashboard/editor</span>
                  <div className="w-12" />
                </div>

                {/* Mock UI Demo Area */}
                <div className="p-6 grid grid-cols-1 md:grid-cols-12 gap-6 items-center">
                  <div className="md:col-span-7 space-y-4 text-left">
                    <div className="inline-flex items-center gap-1.5 rounded-full bg-primary/15 px-3 py-1 text-xs font-bold text-primary">
                      <Flame className="h-3.5 w-3.5 text-amber-400" />
                      Viral Highlight Detected (98 Virality Score)
                    </div>
                    <h3 className="text-xl font-bold text-white">
                      "Why 99% of creators fail on short-form video in 2026"
                    </h3>
                    <p className="text-xs text-muted leading-relaxed">
                      AI identified this high-energy segment starting at 02:14 with a contrarian curiosity hook and perfect retention pacing.
                    </p>
                    <div className="flex items-center gap-3 pt-2">
                      <span className="text-xs font-mono bg-card px-2.5 py-1 rounded border border-border text-white">
                        Format: 9:16 Vertical
                      </span>
                      <span className="text-xs font-mono bg-card px-2.5 py-1 rounded border border-border text-emerald-400">
                        Subtitles: Karaoke Active
                      </span>
                    </div>
                  </div>

                  {/* 9:16 Vertical Card */}
                  <div className="md:col-span-5 flex justify-center">
                    <div className="relative w-48 aspect-[9/16] rounded-xl border border-primary/40 bg-black overflow-hidden shadow-2xl flex flex-col items-center justify-between p-3">
                      <div className="w-full flex justify-between items-center text-[10px] text-white/80">
                        <span className="bg-primary px-1.5 py-0.5 rounded font-bold">9:16</span>
                        <span>00:32</span>
                      </div>
                      
                      {/* Animated Mock Caption */}
                      <div className="text-center space-y-1">
                        <div className="inline-block bg-black/80 px-2.5 py-1 rounded-md shadow">
                          <span className="text-sm font-black uppercase text-amber-300 tracking-wider">
                            THE BIGGEST SECRET
                          </span>
                        </div>
                        <p className="text-[10px] text-white/90 font-medium">to exponential channel growth</p>
                      </div>

                      <div className="w-full flex justify-center">
                        <div className="h-1 w-20 rounded-full bg-white/40" />
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* FEATURES GRID */}
        <section id="features" className="py-24 border-b border-border/40">
          <div className="mx-auto max-w-7xl px-6">
            <div className="text-center max-w-2xl mx-auto mb-16 space-y-3">
              <h2 className="text-xs font-bold uppercase tracking-wider text-primary">Engineered For Creators</h2>
              <p className="text-3xl sm:text-4xl font-extrabold text-white">
                Everything you need to turn 1 video into 10 viral clips
              </p>
              <p className="text-sm text-muted">
                Powerful AI speech-to-text, smart reframing, and professional server-side FFmpeg rendering.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {features.map((feat, idx) => {
                const Icon = feat.icon;
                return (
                  <div
                    key={idx}
                    className="rounded-2xl border border-border bg-card p-6 transition duration-200 hover:border-primary/50 hover:bg-card-hover"
                  >
                    <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary/10 text-primary mb-4">
                      <Icon className="h-5 w-5" />
                    </div>
                    <h3 className="text-base font-bold text-white mb-2">{feat.title}</h3>
                    <p className="text-xs text-muted leading-relaxed">{feat.description}</p>
                  </div>
                );
              })}
            </div>
          </div>
        </section>

        {/* HOW IT WORKS */}
        <section id="how-it-works" className="py-24 border-b border-border/40 bg-background-secondary/50">
          <div className="mx-auto max-w-7xl px-6">
            <div className="text-center max-w-2xl mx-auto mb-16 space-y-3">
              <h2 className="text-xs font-bold uppercase tracking-wider text-primary">Simple 4-Step Workflow</h2>
              <p className="text-3xl sm:text-4xl font-extrabold text-white">
                From Raw Recording to Viral Shorts in Minutes
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
              {steps.map((s, idx) => (
                <div key={idx} className="rounded-2xl border border-border bg-card p-6 relative">
                  <span className="text-3xl font-black text-primary/30">{s.step}</span>
                  <h3 className="text-base font-bold text-white mt-2 mb-1">{s.title}</h3>
                  <p className="text-xs text-muted leading-relaxed">{s.desc}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* PRICING PLANS */}
        <section id="pricing" className="py-24 border-b border-border/40">
          <div className="mx-auto max-w-7xl px-6">
            <div className="text-center max-w-2xl mx-auto mb-16 space-y-3">
              <h2 className="text-xs font-bold uppercase tracking-wider text-primary">Transparent Pricing</h2>
              <p className="text-3xl sm:text-4xl font-extrabold text-white">
                Choose the right plan for your growth
              </p>
              <p className="text-sm text-muted">
                Upgrade, downgrade, or cancel anytime. Processing minutes refresh monthly.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-8 max-w-5xl mx-auto">
              {plans.map((p, idx) => (
                <div
                  key={idx}
                  className={`rounded-2xl border p-8 flex flex-col justify-between transition ${
                    p.popular
                      ? 'border-primary bg-primary/5 shadow-xl shadow-primary/10 relative'
                      : 'border-border bg-card'
                  }`}
                >
                  {p.popular && (
                    <div className="absolute -top-3.5 left-1/2 -translate-x-1/2 rounded-full bg-primary px-3 py-1 text-[11px] font-bold text-white">
                      Most Popular
                    </div>
                  )}

                  <div>
                    <h3 className="text-lg font-bold text-white">{p.name}</h3>
                    <p className="mt-1 text-xs text-muted">{p.description}</p>
                    <div className="mt-6 flex items-baseline gap-1">
                      <span className="text-4xl font-black text-white">{p.price}</span>
                      <span className="text-xs text-muted">{p.period}</span>
                    </div>

                    <ul className="mt-8 space-y-3 text-xs">
                      {p.features.map((f, i) => (
                        <li key={i} className="flex items-center gap-2.5 text-muted">
                          <CheckCircle2 className="h-4 w-4 text-primary shrink-0" />
                          <span>{f}</span>
                        </li>
                      ))}
                    </ul>
                  </div>

                  <Link
                    href="/register"
                    className={`mt-8 w-full py-2.5 rounded-xl text-center text-xs font-bold transition ${
                      p.popular
                        ? 'bg-primary text-white hover:bg-primary-hover shadow-lg shadow-primary/25'
                        : 'border border-border bg-background-secondary text-white hover:bg-card-hover'
                    }`}
                  >
                    {p.cta}
                  </Link>
                </div>
              ))}
            </div>
          </div>
        </section>
      </main>

      <Footer />
    </div>
  );
}

