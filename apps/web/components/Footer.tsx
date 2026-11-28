import Link from 'next/link';
import { Video } from 'lucide-react';

export function Footer() {
  return (
    <footer className="border-t border-border/40 bg-background-secondary py-12 text-sm text-muted">
      <div className="mx-auto max-w-7xl px-6 grid grid-cols-1 md:grid-cols-4 gap-8">
        <div className="space-y-4">
          <div className="flex items-center gap-2">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary text-white">
              <Video className="h-4 w-4" />
            </div>
            <span className="text-lg font-bold text-white">ClipForge AI</span>
          </div>
          <p className="text-xs text-muted leading-relaxed">
            Production-grade AI video clipping SaaS platform. Automatically turn long-form recordings into viral short clips with animated captions and smart reframing.
          </p>
        </div>

        <div>
          <h4 className="font-semibold text-white mb-3">Product</h4>
          <ul className="space-y-2 text-xs">
            <li><a href="#features" className="hover:text-white">AI Highlight Detection</a></li>
            <li><a href="#features" className="hover:text-white">Auto Subtitle Generator</a></li>
            <li><a href="#features" className="hover:text-white">Smart 9:16 Reframing</a></li>
            <li><a href="#pricing" className="hover:text-white">Pricing Plans</a></li>
          </ul>
        </div>

        <div>
          <h4 className="font-semibold text-white mb-3">Resources</h4>
          <ul className="space-y-2 text-xs">
            <li><Link href="/dashboard" className="hover:text-white">Creator Dashboard</Link></li>
            <li><a href="#" className="hover:text-white">Documentation</a></li>
            <li><a href="#" className="hover:text-white">API Reference</a></li>
            <li><a href="#" className="hover:text-white">Status</a></li>
          </ul>
        </div>

        <div>
          <h4 className="font-semibold text-white mb-3">Legal & Safety</h4>
          <ul className="space-y-2 text-xs">
            <li><a href="#" className="hover:text-white">Terms of Service</a></li>
            <li><a href="#" className="hover:text-white">Privacy Policy</a></li>
            <li><a href="#" className="hover:text-white">Security Architecture</a></li>
            <li><a href="#" className="hover:text-white">Contact Support</a></li>
          </ul>
        </div>
      </div>

      <div className="mx-auto max-w-7xl px-6 mt-8 pt-8 border-t border-border/20 flex flex-col md:flex-row justify-between items-center text-xs text-muted">
        <p>© 2026 ClipForge AI. All rights reserved.</p>
        <p className="mt-2 md:mt-0">Engineered with Next.js, Node.js, FFmpeg & AI speech intelligence.</p>
      </div>
    </footer>
  );
}

