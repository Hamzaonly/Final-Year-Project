import { motion } from 'framer-motion';
import { ArrowRight, Eye, EyeOff, Mic, MicOff, Phone, Settings, Video, VideoOff } from 'lucide-react';
import type { ReactNode } from 'react';

import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent,
  AlertDialogDescription, AlertDialogFooter, AlertDialogHeader,
  AlertDialogTitle, AlertDialogTrigger,
} from '@/components/ui/alert-dialog';

interface Props {
  status: 'asking' | 'listening' | 'thinking' | 'finished';
  muted: boolean;
  cameraOff: boolean;
  showLiveHud: boolean;
  onToggleMute: () => void;
  onToggleCamera: () => void;
  onToggleLiveHud: () => void;
  onOpenSettings: () => void;
  onPrimaryAction: () => void;
  onSkip: () => void;
  onFinish: () => void;
}

export function InterviewControlDock(props: Props) {
  const toggleClass = 'flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-white/30 bg-white/15 text-white transition-all hover:bg-white/25 active:scale-95 sm:h-12 sm:w-12';
  const isEvaluating = props.status === 'thinking';
  const primaryLabel =
    props.status === 'asking' ? 'Start Answer'
      : props.status === 'listening' ? 'Finish Answer'
        : isEvaluating ? 'Evaluating' : 'Continue';

  return (
    <motion.div
      initial={{ opacity: 0, y: 40 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.6, delay: 0.2 }}
      className="fixed inset-x-2 bottom-[max(0.75rem,env(safe-area-inset-bottom))] z-50 sm:inset-x-auto sm:bottom-6 sm:left-1/2 sm:-translate-x-1/2"
    >
      <div className="mx-auto flex w-full max-w-lg flex-col items-center gap-2 rounded-[22px] border border-white/20 bg-black/80 p-2 shadow-2xl shadow-black/80 backdrop-blur-2xl sm:max-w-none sm:flex-row sm:rounded-full sm:px-3 sm:py-3">
        <div className="flex w-full items-center justify-center gap-1.5 sm:w-auto sm:gap-2">
          <DockButton onClick={props.onToggleMute} active={props.muted} label="Toggle microphone">
            {props.muted ? <MicOff className="h-5 w-5" /> : <Mic className="h-5 w-5" />}
          </DockButton>
          <DockButton onClick={props.onToggleCamera} active={props.cameraOff} label="Toggle camera">
            {props.cameraOff ? <VideoOff className="h-5 w-5" /> : <Video className="h-5 w-5" />}
          </DockButton>
          <motion.button
            aria-label={props.showLiveHud ? 'Hide Live AI HUD' : 'Show Live AI HUD'}
            whileTap={{ scale: 0.95 }}
            onClick={props.onToggleLiveHud}
            className={`${toggleClass} ${props.showLiveHud ? 'border-teal-500/40 bg-teal-600/25 text-teal-300 hover:bg-teal-600/35' : ''}`}
            title={props.showLiveHud ? 'Hide Live AI HUD' : 'Show Live AI HUD'}
          >
            {props.showLiveHud ? <Eye className="h-5 w-5" /> : <EyeOff className="h-5 w-5" />}
          </motion.button>
          <Divider />
          <motion.button aria-label="Open settings" whileTap={{ scale: 0.95 }} onClick={props.onOpenSettings} className={toggleClass}>
            <Settings className="h-5 w-5" />
          </motion.button>
        </div>

        <Divider />

        <div className="flex w-full min-w-0 items-center gap-1.5 sm:w-auto sm:gap-2">
          <motion.button
            disabled={isEvaluating}
            whileTap={isEvaluating ? undefined : { scale: 0.96 }}
            onClick={props.onPrimaryAction}
            className="flex h-11 min-w-0 flex-1 items-center justify-center gap-1.5 rounded-full bg-gradient-to-r from-teal-500 to-teal-600 px-3 text-sm font-bold text-white shadow-lg shadow-teal-500/40 transition-all disabled:cursor-wait disabled:opacity-60 sm:h-12 sm:flex-none sm:gap-2 sm:px-8"
          >
            <span className="truncate">{primaryLabel}</span>
            <ArrowRight className="h-4 w-4 shrink-0" />
          </motion.button>
          <motion.button
            disabled={isEvaluating}
            whileTap={isEvaluating ? undefined : { scale: 0.95 }}
            onClick={props.onSkip}
            className="h-11 shrink-0 rounded-full border border-white/30 bg-white/10 px-3 text-sm font-semibold text-white transition-all hover:bg-white/20 disabled:cursor-wait disabled:opacity-50 sm:h-12 sm:px-5"
          >
            Skip
          </motion.button>
          <AlertDialog>
            <AlertDialogTrigger
              render={
                <motion.button
                  aria-label="End interview"
                  whileTap={{ scale: 0.95 }}
                  className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-red-500/40 bg-red-500/20 text-red-300 transition-all hover:bg-red-500/30 sm:h-12 sm:w-12"
                >
                  <Phone className="h-5 w-5 rotate-[135deg]" />
                </motion.button>
              }
            />
            <AlertDialogContent className="max-w-[calc(100vw-2rem)] rounded-[24px] border-neutral-700 bg-neutral-900 text-white sm:max-w-md">
              <AlertDialogHeader>
                <AlertDialogTitle>End Interview?</AlertDialogTitle>
                <AlertDialogDescription className="text-neutral-400">Your progress will be saved and you&apos;ll see your results.</AlertDialogDescription>
              </AlertDialogHeader>
              <AlertDialogFooter className="flex-col-reverse gap-2 sm:flex-row">
                <AlertDialogCancel className="border-neutral-700 text-neutral-300 hover:bg-neutral-800">Continue</AlertDialogCancel>
                <AlertDialogAction onClick={props.onFinish} className="bg-red-600 hover:bg-red-700">End Interview</AlertDialogAction>
              </AlertDialogFooter>
            </AlertDialogContent>
          </AlertDialog>
        </div>
      </div>
    </motion.div>
  );
}

function Divider() {
  return <div className="mx-1 hidden h-7 w-px bg-white/20 sm:block" />;
}

function DockButton({ active, label, onClick, children }: { active: boolean; label: string; onClick: () => void; children: ReactNode }) {
  return (
    <motion.button
      aria-label={label}
      whileTap={{ scale: 0.95 }}
      onClick={onClick}
      className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-sm font-bold transition-all sm:h-12 sm:w-12 ${
        active
          ? 'bg-red-600 text-white shadow-lg shadow-red-500/40 hover:bg-red-700'
          : 'border border-white/30 bg-white/15 text-white hover:bg-white/25'
      }`}
    >
      {children}
    </motion.button>
  );
}
