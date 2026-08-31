import { AlertCircle, CheckCircle2, Play, Video } from 'lucide-react';

import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';

interface Props {
  cameraError: string;
  creditError?: string;
  onOpenPermissionGuide: () => void;
  onStart: () => void;
}

const CHECKS = [
  'Positioned in the center of the frame',
  'Good lighting on your face',
  'Microphone tested and working',
];

export function InterviewPreflight({ cameraError, creditError, onOpenPermissionGuide, onStart }: Props) {
  return (
    <Card className="mx-auto mt-12 flex max-w-xl flex-col items-center gap-6 border-white/10 bg-[#151b24] p-8 text-center shadow-xl shadow-black/40">
      <div className="flex h-20 w-20 items-center justify-center rounded-full border border-teal-400/20 bg-teal-400/10 text-teal-400 shadow-inner">
        <Video className="h-10 w-10" />
      </div>
      <div>
        <h2 className="mb-2 text-2xl font-bold text-white">Ready to start?</h2>
        <p className="text-white/50">Ensure you are in a quiet environment and your camera is positioned correctly.</p>
      </div>
      {creditError && (
        <div className="flex w-full gap-3 rounded-lg border border-amber-500/20 bg-amber-500/10 p-4">
          <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-amber-400" />
          <div className="flex-1 text-left">
            <p className="mb-1 text-sm font-semibold text-amber-300">Credits unavailable</p>
            <p className="text-sm text-amber-200/80">{creditError}</p>
          </div>
        </div>
      )}
      {cameraError && (
        <div className="flex w-full gap-3 rounded-lg border border-red-500/20 bg-red-500/10 p-4">
          <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-red-400" />
          <div className="flex-1 text-left">
            <p className="mb-1 text-sm font-semibold text-red-300">Camera Access Error</p>
            <p className="text-sm text-red-400/90">{cameraError}</p>
            <button type="button" onClick={onOpenPermissionGuide} className="mt-2 block text-xs font-bold text-teal-400 underline hover:text-teal-300">
              How to enable access &rarr;
            </button>
          </div>
        </div>
      )}
      <ul className="mb-4 w-full space-y-3 text-left">
        {CHECKS.map((check) => (
          <li key={check} className="flex gap-3 text-sm font-medium text-white/65">
            <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-400" />
            {check}
          </li>
        ))}
      </ul>
      <Button onClick={onStart} className="h-12 w-full gap-2 bg-teal-400 text-lg font-bold text-slate-950 shadow-lg shadow-teal-900/40 transition-all hover:scale-[1.02] hover:bg-teal-300">
        <Play className="h-5 w-5" />
        Enter Interview Room
      </Button>
    </Card>
  );
}
