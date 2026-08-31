import { AnimatePresence, motion } from 'framer-motion';
import { AlertCircle, Scan, X } from 'lucide-react';
import type { ReactNode } from 'react';

import { Button } from '@/components/ui/button';

interface Props {
  open: boolean;
  activeTab: string;
  onTabChange: (tab: string) => void;
  onClose: () => void;
  onRetry: () => void;
}

const TABS = [
  { id: 'ios-safari', label: 'iOS Safari' },
  { id: 'android-chrome', label: 'Android Chrome' },
  { id: 'desktop-browsers', label: 'Desktop' },
  { id: 'local-dev', label: 'HTTP / Local Dev' },
];

export function MediaPermissionGuide({ open, activeTab, onTabChange, onClose, onRetry }: Props) {
  return (
    <AnimatePresence>
      {open && (
        <div className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-black/70 p-4 backdrop-blur-sm">
          <motion.div initial={{ opacity: 0, scale: 0.95, y: 20 }} animate={{ opacity: 1, scale: 1, y: 0 }} exit={{ opacity: 0, scale: 0.95, y: 20 }} className="relative flex max-h-[calc(100dvh-2rem)] w-full max-w-lg flex-col gap-4 overflow-y-auto rounded-2xl border border-white/10 bg-[#151b24] p-5 shadow-2xl shadow-black/60 sm:gap-6 sm:p-6 md:p-8">
            <button onClick={onClose} aria-label="Close permission guide" className="absolute right-4 top-4 rounded-xl p-2 text-white/40 transition-colors hover:bg-white/10 hover:text-white">
              <X className="h-5 w-5" />
            </button>

            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-teal-400/10 text-teal-400 border border-teal-400/20">
                <Scan className="h-5 w-5 animate-pulse" />
              </div>
              <div>
                <h3 className="text-lg font-bold leading-tight text-white">Camera & Mic Access</h3>
                <p className="text-xs font-medium text-white/50">Follow these instructions to enable camera & microphone</p>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-1 rounded-xl border border-white/10 bg-white/5 p-1 min-[420px]:grid-cols-4">
              {TABS.map((tab) => (
                <button key={tab.id} onClick={() => onTabChange(tab.id)} className={`rounded-lg py-2 text-center text-[10px] font-bold leading-tight transition-all sm:text-xs ${activeTab === tab.id ? 'bg-teal-400 text-slate-950 shadow-sm' : 'text-white/50 hover:text-white'}`}>
                  {tab.label}
                </button>
              ))}
            </div>

            <div className="min-h-[200px] space-y-4 text-sm leading-relaxed text-white/65">
              {activeTab === 'ios-safari' && (
                <div className="space-y-3">
                  <p className="font-semibold text-white">For iPhone & iPad Safari:</p>
                  <ol className="list-inside list-decimal space-y-2 text-xs">
                    <li>Tap the <strong>aA</strong> icon in Safari&apos;s address bar.</li>
                    <li>Select <strong>Website Settings</strong>.</li>
                    <li>Set Camera and Microphone to <strong className="text-emerald-400">Allow</strong>.</li>
                    <li>Reload the page and try again.</li>
                  </ol>
                  <Tip>For global access, open iOS Settings &rarr; Safari &rarr; Camera/Microphone and choose Allow.</Tip>
                </div>
              )}

              {activeTab === 'android-chrome' && (
                <div className="space-y-3">
                  <p className="font-semibold text-white">For Android Google Chrome:</p>
                  <ol className="list-inside list-decimal space-y-2 text-xs">
                    <li>Tap the lock/settings icon in Chrome&apos;s address bar.</li>
                    <li>Open Permissions or Site settings.</li>
                    <li>Set Camera and Microphone to <strong className="text-emerald-400">Allowed</strong>.</li>
                    <li>Reload the page and try again.</li>
                  </ol>
                  <Tip>For global access, open Chrome Settings &rarr; Site settings &rarr; Camera/Microphone.</Tip>
                </div>
              )}

              {activeTab === 'desktop-browsers' && (
                <div className="space-y-3">
                  <p className="font-semibold text-white">For desktop browsers:</p>
                  <ul className="list-inside list-disc space-y-2 text-xs">
                    <li><strong>Chrome/Edge:</strong> Use the lock icon beside the URL and allow Camera and Microphone.</li>
                    <li><strong>Safari:</strong> Open Settings for This Website and allow Camera and Microphone.</li>
                    <li><strong>Firefox:</strong> Open the permissions icon and clear the blocked status.</li>
                  </ul>
                  <p className="text-xs text-white/50">Reload the page after changing permissions.</p>
                </div>
              )}

              {activeTab === 'local-dev' && (
                <div className="space-y-3">
                  <p className="flex items-center gap-1.5 font-semibold text-amber-300"><AlertCircle className="h-4 w-4 text-amber-400" />Insecure Connection (HTTP Blocked)</p>
                  <p className="text-xs">Browsers permit media access only on HTTPS or localhost. A local network IP over HTTP will be blocked.</p>
                  <div className="space-y-2 rounded-xl border border-amber-500/20 bg-amber-500/10 p-3 text-xs text-amber-200">
                    <p className="font-bold">How to fix:</p>
                    <ul className="list-inside list-disc space-y-1">
                      <li>Use an HTTPS tunnel such as <code>npx localtunnel --port 5173</code>.</li>
                      <li>Or configure a trusted local SSL certificate for Vite.</li>
                    </ul>
                  </div>
                </div>
              )}
            </div>

            <div className="flex flex-col gap-3 border-t border-white/10 pt-4 min-[380px]:flex-row">
              <Button variant="outline" onClick={onClose} className="flex-1 border-white/15 text-white/70 hover:bg-white/10">Close Guide</Button>
              <Button onClick={onRetry} className="flex-1 bg-teal-400 font-bold text-slate-950 hover:bg-teal-300">Retry Access</Button>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}

function Tip({ children }: { children: ReactNode }) {
  return <div className="mt-3 rounded-xl border border-teal-400/15 bg-teal-400/10 p-3 text-xs text-teal-300">{children}</div>;
}
