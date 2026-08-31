import { Activity, AudioLines, Brain, Eye, LockKeyhole } from 'lucide-react';

const PILLARS = [
  {
    icon: AudioLines,
    title: 'Verbal delivery',
    description: 'Clarity, pace, filler words, energy, and answer structure.',
    accent: 'text-teal-300 bg-teal-400/10 border-teal-300/15',
  },
  {
    icon: Eye,
    title: 'Visual presence',
    description: 'Attention, expression, posture, confidence, and fidgeting.',
    accent: 'text-sky-300 bg-sky-400/10 border-sky-300/15',
  },
  {
    icon: Brain,
    title: 'Answer quality',
    description: 'Relevance, technical depth, key concepts, and completeness.',
    accent: 'text-teal-300 bg-teal-400/10 border-teal-300/15',
  },
  {
    icon: Activity,
    title: 'Actionable report',
    description: 'Question-level scores, strengths, gaps, and next-step coaching.',
    accent: 'text-emerald-300 bg-emerald-400/10 border-emerald-300/15',
  },
];

export function EvaluationOverview() {
  return (
    <section id="evaluation" className="relative overflow-hidden rounded-[32px] border border-white/10 bg-[#0c1117] px-6 py-14 text-white md:px-12 md:py-16">
      <div className="absolute right-0 top-0 h-80 w-80 rounded-full bg-teal-500/15 blur-3xl" />
      <div className="absolute bottom-0 left-1/3 h-64 w-64 rounded-full bg-teal-400/10 blur-3xl" />
      <div className="relative grid gap-12 lg:grid-cols-[0.8fr_1.2fr] lg:items-center">
        <div>
          <span className="inline-flex rounded-full border border-teal-400/20 bg-teal-400/10 px-3 py-1 text-xs font-bold uppercase tracking-[0.16em] text-teal-400">
            Multimodal evaluation
          </span>
          <h2 className="mt-5 text-3xl font-extrabold tracking-tight sm:text-4xl">
            More than a transcript. A complete view of your performance.
          </h2>
          <p className="mt-4 max-w-xl leading-relaxed text-white/50">
            Aura brings speech, visual behavior, and answer relevance into one structured report, so every score has a clear purpose.
          </p>
          <div className="mt-7 flex items-start gap-3 rounded-2xl border border-white/10 bg-[#151b24] p-4">
            <LockKeyhole className="mt-0.5 h-5 w-5 flex-none text-teal-400" />
            <div>
              <p className="text-sm font-bold text-white">Designed for private practice</p>
              <p className="mt-1 text-xs leading-relaxed text-white/50">Camera and microphone access are requested only when an interview begins, with visible controls throughout the session.</p>
            </div>
          </div>
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          {PILLARS.map(({ icon: Icon, title, description, accent }) => (
            <article key={title} className="rounded-2xl border border-white/10 bg-[#151b24] p-5 transition-colors hover:border-teal-400/30 hover:bg-[#151b24]/90">
              <span className={`flex h-10 w-10 items-center justify-center rounded-xl border ${accent}`}><Icon className="h-5 w-5" /></span>
              <h3 className="mt-4 font-bold text-white">{title}</h3>
              <p className="mt-2 text-sm leading-relaxed text-white/50">{description}</p>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}
