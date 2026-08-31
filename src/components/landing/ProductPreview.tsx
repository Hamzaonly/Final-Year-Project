import { motion } from 'framer-motion';
import { AudioLines, Mic } from 'lucide-react';

const BARS = [18, 32, 22, 40, 26, 36, 20, 30, 24, 34, 18, 28];

export function ProductPreview() {
  return (
    <motion.div
      initial={{ opacity: 0, x: 24 }}
      animate={{ opacity: 1, x: 0 }}
      transition={{ duration: 0.85, delay: 0.15, ease: [0.22, 1, 0.36, 1] }}
      className="relative h-full min-h-[22rem] w-full overflow-hidden sm:min-h-[28rem] lg:min-h-full"
      aria-hidden="true"
    >
      <div className="pointer-events-none absolute inset-y-0 left-0 z-20 hidden w-24 bg-gradient-to-r from-[#0c1117] to-transparent lg:block" />

      <div className="absolute inset-0 bg-[#121820]">
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_35%_20%,rgba(45,212,191,0.18),transparent_45%),radial-gradient(ellipse_at_80%_70%,rgba(56,189,248,0.1),transparent_40%)]" />
        <div className="absolute inset-0 opacity-[0.12] [background-image:linear-gradient(rgba(255,255,255,0.06)_1px,transparent_1px),linear-gradient(90deg,rgba(255,255,255,0.06)_1px,transparent_1px)] [background-size:48px_48px]" />
      </div>

      <div className="relative z-10 flex h-full flex-col gap-4 p-5 sm:p-7 lg:p-10 lg:pl-12">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <span className="relative flex h-2 w-2">
              <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-teal-400 opacity-60" />
              <span className="relative inline-flex h-2 w-2 rounded-full bg-teal-400" />
            </span>
            <span className="text-[11px] font-semibold tracking-[0.16em] text-white/55 uppercase">Live room</span>
          </div>
          <span className="text-[11px] font-medium text-white/40">Q2 · 01:42</span>
        </div>

        <div className="relative flex min-h-0 flex-1 flex-col justify-between overflow-hidden rounded-[1.75rem] border border-white/10 bg-black/35 p-5 shadow-[0_30px_80px_-40px_rgba(0,0,0,0.85)] backdrop-blur-sm sm:p-6">
          <div className="flex items-start justify-between gap-4">
            <p className="max-w-[18rem] text-[clamp(1.05rem,2.2vw,1.35rem)] font-semibold leading-snug tracking-tight text-white">
              Tell me about a difficult technical decision you made and its outcome.
            </p>
            <span className="shrink-0 rounded-full border border-teal-400/25 bg-teal-400/10 px-2.5 py-1 text-[10px] font-semibold tracking-wide text-teal-200">
              Attentive
            </span>
          </div>

          <div className="my-8 flex flex-col items-center gap-5">
            <motion.div
              animate={{ scale: [1, 1.04, 1], opacity: [0.85, 1, 0.85] }}
              transition={{ duration: 3.2, repeat: Infinity, ease: 'easeInOut' }}
              className="relative flex h-28 w-28 items-center justify-center rounded-full border border-white/10 bg-white/[0.04] sm:h-32 sm:w-32"
            >
              <div className="absolute inset-0 rounded-full bg-teal-400/10 blur-xl" />
              <div className="relative flex h-16 w-16 items-center justify-center rounded-full bg-gradient-to-br from-teal-400 to-sky-500 text-slate-950 shadow-lg shadow-teal-900/40 sm:h-[4.5rem] sm:w-[4.5rem]">
                <AudioLines className="h-7 w-7 sm:h-8 sm:w-8" />
              </div>
            </motion.div>

            <div className="flex h-8 items-end gap-1">
              {BARS.map((height, index) => (
                <motion.span
                  key={index}
                  animate={{ height: [height * 0.45, height, height * 0.55] }}
                  transition={{ duration: 0.9 + (index % 4) * 0.12, repeat: Infinity, ease: 'easeInOut', delay: index * 0.04 }}
                  className="w-1 rounded-full bg-teal-300/80"
                  style={{ height }}
                />
              ))}
            </div>
          </div>

          <div className="grid grid-cols-3 gap-2 sm:gap-3">
            {[
              { label: 'Clarity', value: '88%' },
              { label: 'Confidence', value: '82%' },
              { label: 'Relevance', value: '91%' },
            ].map((metric) => (
              <div key={metric.label} className="rounded-2xl border border-white/[0.08] bg-white/[0.04] px-3 py-3">
                <p className="text-[10px] font-medium tracking-wide text-white/40 uppercase">{metric.label}</p>
                <p className="mt-1 text-lg font-semibold tracking-tight text-white">{metric.value}</p>
              </div>
            ))}
          </div>

          <div className="mt-4 flex items-center gap-2 text-white/45">
            <Mic className="h-3.5 w-3.5" />
            <span className="text-xs font-medium">Listening for your answer</span>
          </div>
        </div>
      </div>
    </motion.div>
  );
}
