import { motion } from 'framer-motion';
import { CheckCircle2 } from 'lucide-react';

export function InterviewComplete() {
  return (
    <div className="fixed inset-0 flex min-h-[100dvh] w-full items-center justify-center overflow-y-auto bg-neutral-950 px-4 py-[max(2rem,env(safe-area-inset-top))]">
      <motion.div initial={{ opacity: 0, scale: 0.9 }} animate={{ opacity: 1, scale: 1 }} transition={{ duration: 0.6 }} className="mx-auto w-full max-w-md text-center">
        <motion.div animate={{ rotate: 360 }} transition={{ duration: 2, repeat: Infinity, ease: 'linear' }} className="mx-auto mb-6 flex h-20 w-20 items-center justify-center rounded-full bg-gradient-to-r from-teal-400 to-sky-500 shadow-lg shadow-teal-500/30">
          <CheckCircle2 className="h-10 w-10 text-slate-950" />
        </motion.div>
        <motion.h1 initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.2, duration: 0.5 }} className="mb-4 text-3xl font-bold text-white">
          Interview Complete!
        </motion.h1>
        <motion.p initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.4, duration: 0.5 }} className="mb-8 text-white/50">
          Analyzing your responses and generating your performance report...
        </motion.p>
        <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.6, duration: 0.5 }} className="flex justify-center gap-1">
          {[0, 150, 300].map((delay) => (
            <div key={delay} className="h-2 w-2 animate-bounce rounded-full bg-teal-400" style={{ animationDelay: `${delay}ms` }} />
          ))}
        </motion.div>
      </motion.div>
    </div>
  );
}
