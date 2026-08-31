import { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import type { LucideIcon } from 'lucide-react';
import {
  ArrowRight,
  Award,
  BarChart3,
  Brain,
  BriefcaseBusiness,
  Clock,
  Eye,
  FileCheck2,
  GraduationCap,
  Mic,
  Play,
  RefreshCw,
  Settings2,
  Target,
} from 'lucide-react';

import { Button } from '@/components/ui/button';
import { EvaluationOverview } from '@/src/components/landing/EvaluationOverview';
import { ProductPreview } from '@/src/components/landing/ProductPreview';

const HERO_HEADLINES = [
  'Practice until the room feels familiar.',
  'Walk in prepared — not surprised.',
  'Turn nerves into practiced confidence.',
  'Every answer gets clearer with coaching.',
  'Rehearse hard so the real day feels easy.',
  'Build the presence interviewers remember.',
  'Small practice sessions. Big interview gains.',
];

const containerVariants = {
  hidden: { opacity: 0 },
  visible: { opacity: 1, transition: { staggerChildren: 0.09 } },
};

const itemVariants = {
  hidden: { y: 22, opacity: 0 },
  visible: { y: 0, opacity: 1, transition: { duration: 0.45, ease: 'easeOut' as const } },
};

const CAPABILITIES = [
  { value: '4', label: 'Interview modes', detail: 'Technical, behavioral, coding, and system design' },
  { value: 'Live', label: 'Behavior signals', detail: 'Voice, attention, expression, and posture' },
  { value: 'Per answer', label: 'AI feedback', detail: 'Specific coaching after every response' },
  { value: 'Resume', label: 'Guided setup', detail: 'Tailored roles and skills from your profile' },
];

const FEATURES = [
  {
    icon: Mic,
    title: 'Live speech intelligence',
    description: 'Capture spoken answers and measure pace, clarity, energy, and filler-word usage while you practice.',
    color: 'from-teal-500 to-sky-500',
  },
  {
    icon: Eye,
    title: 'Visual presence analysis',
    description: 'Review attention, facial expression, posture, and fidgeting signals that influence interview presence.',
    color: 'from-sky-500 to-cyan-600',
  },
  {
    icon: Target,
    title: 'Role-specific questions',
    description: 'Generate focused questions from the selected role, industry, skills, difficulty, and interview format.',
    color: 'from-slate-700 to-slate-900',
  },
  {
    icon: FileCheck2,
    title: 'Resume-aware preparation',
    description: 'Use a PDF or text resume to prefill your target role and skill set for a more relevant practice session.',
    color: 'from-emerald-500 to-teal-600',
  },
  {
    icon: BarChart3,
    title: 'Structured performance report',
    description: 'See overall and question-level scores, performance pillars, strengths, and improvement opportunities.',
    color: 'from-cyan-500 to-teal-500',
  },
  {
    icon: Clock,
    title: 'Progress history',
    description: 'Keep previous sessions together, revisit detailed reports, and compare how your delivery develops.',
    color: 'from-slate-600 to-slate-800',
  },
];

const STEPS = [
  {
    number: '01',
    icon: Settings2,
    title: 'Shape the interview',
    description: 'Choose the role, skills, difficulty, format, and interviewer personality, or begin from your resume.',
  },
  {
    number: '02',
    icon: Play,
    title: 'Respond naturally',
    description: 'Practice on camera in a focused interview room with live transcription and clear media controls.',
  },
  {
    number: '03',
    icon: Award,
    title: 'Turn feedback into progress',
    description: 'Review evidence-based scores and specific coaching before starting your next practice session.',
  },
];

const AUDIENCES = [
  {
    icon: GraduationCap,
    title: 'Students and graduates',
    description: 'Build confidence before internships, placements, viva-style discussions, and first-job interviews.',
  },
  {
    icon: BriefcaseBusiness,
    title: 'Active job seekers',
    description: 'Rehearse for a specific role and improve the consistency of both technical and behavioral answers.',
  },
  {
    icon: RefreshCw,
    title: 'Career switchers',
    description: 'Practice explaining transferable experience and become comfortable with a new industry vocabulary.',
  },
];

export default function Landing() {
  const location = useLocation();
  const navigate = useNavigate();
  const [headlineIndex, setHeadlineIndex] = useState(0);

  useEffect(() => {
    const scrollTo = (location.state as { scrollTo?: string } | null)?.scrollTo;
    if (!scrollTo) return;

    const timer = window.setTimeout(() => {
      const el = document.querySelector(scrollTo);
      if (el) el.scrollIntoView({ behavior: 'smooth' });
      navigate('.', { replace: true, state: null });
    }, 80);

    return () => window.clearTimeout(timer);
  }, [location.state, navigate]);

  useEffect(() => {
    const timer = window.setInterval(() => {
      setHeadlineIndex((current) => (current + 1) % HERO_HEADLINES.length);
    }, 5000);
    return () => window.clearInterval(timer);
  }, []);

  return (
    <div className="flex flex-col">
      <section className="landing-hero relative isolate min-h-[calc(100svh-4rem)] overflow-hidden bg-[#0c1117] text-white">
        <div className="pointer-events-none absolute inset-0">
          <div className="absolute -left-24 top-[-10%] h-[28rem] w-[28rem] rounded-full bg-teal-400/15 blur-[100px]" />
          <div className="absolute bottom-[-20%] right-[10%] h-[24rem] w-[24rem] rounded-full bg-sky-500/10 blur-[110px]" />
          <div className="absolute inset-0 opacity-[0.18] [background-image:radial-gradient(rgba(255,255,255,0.11)_1px,transparent_1px)] [background-size:22px_22px] [mask-image:radial-gradient(ellipse_at_center,black_35%,transparent_78%)]" />
        </div>

        <div className="relative mx-auto grid min-h-[calc(100svh-4rem)] w-full max-w-[90rem] lg:grid-cols-[minmax(0,1fr)_minmax(0,1.05fr)]">
          <motion.div
            initial={{ opacity: 0, y: 18 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.7, ease: [0.22, 1, 0.36, 1] }}
            className="relative z-10 flex flex-col justify-center px-5 py-12 sm:px-8 sm:py-16 lg:max-w-xl lg:px-12 xl:px-16"
          >
            <p className="font-[family-name:var(--font-display)] text-[clamp(3.5rem,12vw,5.75rem)] leading-[0.88] font-bold tracking-[-0.06em] text-white">
              Aura
            </p>

            <h1 className="relative mt-5 max-w-md min-h-[4.5rem] text-[clamp(1.65rem,4.5vw,2.35rem)] leading-[1.12] font-semibold tracking-[-0.035em] text-white/95 sm:min-h-[5.25rem]">
              <AnimatePresence mode="wait">
                <motion.span
                  key={headlineIndex}
                  initial={{ opacity: 0, y: 12 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -10 }}
                  transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
                  className="block"
                >
                  {HERO_HEADLINES[headlineIndex]}
                </motion.span>
              </AnimatePresence>
            </h1>

            <p className="mt-4 max-w-sm text-[0.95rem] leading-7 text-white/55 sm:text-base">
              Live AI questions with voice and presence feedback — so your next interview feels like a second attempt, not a first.
            </p>

            <div className="mt-8 flex flex-col gap-3 sm:flex-row sm:items-center">
              <Link to="/signup" className="w-full sm:w-auto">
                <Button
                  size="lg"
                  className="h-12 w-full border-0 bg-teal-400 px-7 font-bold text-slate-950 shadow-[0_16px_40px_-18px_rgba(45,212,191,0.75)] transition-all hover:-translate-y-0.5 hover:bg-teal-300 sm:w-auto"
                >
                  Start practicing
                  <ArrowRight className="ml-2 h-4 w-4" />
                </Button>
              </Link>
              <a
                href="#how-it-works"
                className="inline-flex h-12 items-center justify-center px-2 text-sm font-semibold text-white/65 transition-colors hover:text-white"
              >
                How it works
              </a>
            </div>
          </motion.div>

          <div className="relative min-h-[20rem] sm:min-h-[28rem] lg:min-h-full">
            <ProductPreview />
          </div>
        </div>
      </section>

      <section aria-label="Platform capabilities" className="relative z-10 mx-auto mt-4 w-full max-w-6xl px-3 sm:mt-6 sm:px-4">
        <div className="grid overflow-hidden rounded-2xl border border-white/10 bg-[#151b24] shadow-xl shadow-black/40 sm:grid-cols-2 lg:grid-cols-4">
          {CAPABILITIES.map((capability, index) => (
            <div key={capability.label} className={`p-5 ${index > 0 ? 'border-t border-white/10 sm:border-l sm:border-t-0' : ''} ${index === 2 ? 'sm:border-l-0 lg:border-l' : ''}`}>
              <p className="text-xl font-black tracking-tight text-teal-400">{capability.value}</p>
              <p className="mt-0.5 text-sm font-bold text-white">{capability.label}</p>
              <p className="mt-1 text-xs leading-relaxed text-white/50">{capability.detail}</p>
            </div>
          ))}
        </div>
      </section>

      <section id="how-it-works" className="py-24">
        <SectionHeading eyebrow="A focused workflow" title="From setup to measurable improvement" description="A simple practice loop designed to keep the technology useful and the interview experience natural." />
        <motion.div className="mx-auto mt-14 grid max-w-6xl gap-5 md:grid-cols-3" variants={containerVariants} initial="hidden" whileInView="visible" viewport={{ once: true, amount: 0.2 }}>
          {STEPS.map(({ number, icon: Icon, title, description }) => (
            <motion.article key={number} variants={itemVariants} className="group relative rounded-3xl border border-white/10 bg-[#151b24] p-7 shadow-sm shadow-black/40 transition-all hover:-translate-y-1 hover:border-teal-400/40 hover:shadow-xl hover:shadow-teal-500/10">
              <div className="flex items-center justify-between">
                <span className="text-4xl font-black tracking-tighter text-white/10 transition-colors group-hover:text-teal-400/25">{number}</span>
                <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-teal-400/10 text-teal-400">
                  <Icon className="h-5 w-5" />
                </span>
              </div>
              <h3 className="mt-8 text-lg font-bold text-white">{title}</h3>
              <p className="mt-2 text-sm leading-6 text-white/50">{description}</p>
            </motion.article>
          ))}
        </motion.div>
      </section>

      <EvaluationOverview />

      <section id="features" className="py-24">
        <SectionHeading eyebrow="Platform capabilities" title="Professional feedback without the pressure" description="Every feature supports one goal: helping you understand what happened and what to improve next." />
        <motion.div className="mt-14 grid gap-5 md:grid-cols-2 lg:grid-cols-3" variants={containerVariants} initial="hidden" whileInView="visible" viewport={{ once: true, amount: 0.15 }}>
          {FEATURES.map((feature) => <FeatureCard key={feature.title} {...feature} />)}
        </motion.div>
      </section>

      <section className="rounded-[32px] border border-white/10 bg-[#151b24] px-6 py-16 md:px-10">
        <SectionHeading eyebrow="Made for real preparation" title="Useful at every early-career stage" description="Adapt the same practice workflow to the interview challenge in front of you." />
        <div className="mt-12 grid gap-4 md:grid-cols-3">
          {AUDIENCES.map(({ icon: Icon, title, description }) => (
            <article key={title} className="rounded-2xl border border-white/10 bg-[#0c1117]/60 p-6 transition-colors hover:border-teal-400/40">
              <Icon className="h-6 w-6 text-teal-400" />
              <h3 className="mt-5 font-bold text-white">{title}</h3>
              <p className="mt-2 text-sm leading-6 text-white/50">{description}</p>
            </article>
          ))}
        </div>
      </section>

      <section className="py-20">
        <motion.div initial={{ opacity: 0, y: 20 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true }} className="relative overflow-hidden rounded-[32px] bg-[#0c1117] px-7 py-14 text-center text-white shadow-2xl shadow-neutral-900/20 md:px-16 md:py-16">
          <div className="absolute -right-24 -top-24 h-72 w-72 rounded-full bg-teal-400/20 blur-3xl" />
          <div className="absolute -bottom-28 -left-20 h-72 w-72 rounded-full bg-sky-400/15 blur-3xl" />
          <div className="relative mx-auto max-w-2xl">
            <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-white/10">
              <Brain className="h-6 w-6 text-teal-300" />
            </span>
            <h2 className="mt-6 font-[family-name:var(--font-display)] text-3xl font-bold tracking-tight md:text-4xl">Your next interview can feel familiar.</h2>
            <p className="mx-auto mt-4 max-w-xl leading-7 text-white/55">Create a focused session, answer honestly, and leave with feedback you can use in the very next attempt.</p>
            <Link to="/signup">
              <Button size="lg" className="mt-7 h-12 border-0 bg-teal-400 px-8 font-bold text-slate-950 shadow-lg hover:bg-teal-300">
                Start practicing free <ArrowRight className="ml-2 h-4 w-4" />
              </Button>
            </Link>
          </div>
        </motion.div>
      </section>
    </div>
  );
}

function SectionHeading({ eyebrow, title, description }: { eyebrow: string; title: string; description: string }) {
  return (
    <motion.div initial={{ opacity: 0, y: 16 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true }} className="mx-auto max-w-2xl text-center">
      <p className="text-xs font-bold uppercase tracking-[0.18em] text-teal-400">{eyebrow}</p>
      <h2 className="mt-3 text-3xl font-extrabold tracking-tight text-white md:text-4xl">{title}</h2>
      <p className="mt-4 leading-7 text-white/50">{description}</p>
    </motion.div>
  );
}

interface FeatureCardProps {
  key?: string;
  icon: LucideIcon;
  title: string;
  description: string;
  color: string;
}

function FeatureCard({ icon: Icon, title, description, color }: FeatureCardProps) {
  return (
    <motion.article variants={itemVariants} className="group rounded-2xl border border-white/10 bg-[#151b24] p-6 transition-all hover:-translate-y-1 hover:border-teal-400/40 hover:shadow-xl hover:shadow-teal-500/10">
      <span className={`flex h-11 w-11 items-center justify-center rounded-xl bg-gradient-to-br text-white shadow-md ${color}`}>
        <Icon className="h-5 w-5" />
      </span>
      <h3 className="mt-5 font-bold text-white">{title}</h3>
      <p className="mt-2 text-sm leading-6 text-white/50">{description}</p>
    </motion.article>
  );
}
