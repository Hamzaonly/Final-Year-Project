import { ReactNode } from 'react';
import {
  Brain, MessageCircle, BarChart3, UserCircle, Activity, TrendingUp,
  Zap, Scan, Eye, Mic2, Sparkles,
} from 'lucide-react';
import {
  ResponsiveContainer, RadarChart, PolarGrid, PolarAngleAxis, PolarRadiusAxis, Radar,
} from 'recharts';
import { Card } from '@/components/ui/card';
import { Progress } from '@/components/ui/progress';
import { Badge } from '@/components/ui/badge';
import type { CoachingMoment, FaceTimelineEntry } from '@/src/types';

interface Props {
  techPillar: number;
  verbalPillar: number;
  visualPillar: number;
  coverageScore: number;
  averageRelevance: number;
  skippedCount: number;
  mockRadarData: { subject: string; A: number; fullMark: number }[];
  dominantEmotion: string;
  emotionBreakdown: Record<string, number>;
  faceTimeline: FaceTimelineEntry[];
  clarity: number;
  eyeContact: number;
  faceConfidence: number;
  headStability: number;
  facePresence: number;
  fillerWords: number;
  speechFaceSync: number;
  prosodyScore: number;
  wpm: number;
  blinkCount: number;
  blinkRate: number;
  slouchingPercent: number;
  fidgetScore: number;
  listeningPresence: number;
  answeringPresence: number;
  coachingMoments: CoachingMoment[];
}

function StatStrip({
  label, value, suffix = '', accent, icon: Icon, iconColor,
}: {
  label: string;
  value: string | number;
  suffix?: string;
  accent: string;
  icon: typeof Brain;
  iconColor: string;
}) {
  return (
    <div className={`relative overflow-hidden rounded-2xl border border-white/10 bg-[#151b24] bg-gradient-to-br ${accent} px-4 py-3.5`}>
      <div className="flex items-center justify-between gap-2">
        <span className="text-[10px] font-bold uppercase tracking-wider text-white/45">{label}</span>
        <Icon className={`h-3.5 w-3.5 ${iconColor}`} />
      </div>
      <p className="mt-1.5 text-2xl font-black tracking-tight text-white">
        {value}{suffix}
      </p>
    </div>
  );
}

function MetricTile({ label, value, icon, suffix = '%' }: { label: string; value: number; icon: ReactNode; suffix?: string }) {
  return (
    <div className="rounded-xl border border-white/10 bg-white/[0.03] p-3">
      <div className="mb-2 flex items-center justify-between gap-2">
        <span className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wide text-white/45">
          {icon}
          {label}
        </span>
        <span className="text-sm font-black text-white">
          {value}{suffix}
        </span>
      </div>
      {suffix === '%' && <Progress value={Math.min(100, Math.max(0, value))} className="h-1 bg-white/10" />}
    </div>
  );
}

function MetricGroup({ title, icon, children }: { title: string; icon: ReactNode; children: ReactNode }) {
  return (
    <div className="space-y-3">
      <h3 className="flex items-center gap-2 text-[10px] font-bold uppercase tracking-widest text-white/40">
        {icon}
        {title}
      </h3>
      <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">{children}</div>
    </div>
  );
}

export function DeepDiveSection({
  techPillar,
  verbalPillar,
  visualPillar,
  coverageScore,
  averageRelevance,
  skippedCount,
  mockRadarData,
  dominantEmotion,
  emotionBreakdown,
  faceTimeline,
  clarity,
  eyeContact,
  faceConfidence,
  headStability,
  facePresence,
  fillerWords,
  speechFaceSync,
  prosodyScore,
  wpm,
  blinkCount,
  blinkRate,
  slouchingPercent,
  fidgetScore,
  listeningPresence,
  answeringPresence,
  coachingMoments,
}: Props) {
  const timelineSamples = faceTimeline.length > 0
    ? faceTimeline.filter((_, index) => index % Math.max(1, Math.floor(faceTimeline.length / 12)) === 0).slice(0, 12)
    : [];

  return (
    <div className="flex flex-col gap-5">
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <StatStrip label="Content" value={techPillar} suffix="%" accent="from-teal-500/20 to-transparent" icon={Sparkles} iconColor="text-teal-400" />
        <StatStrip label="Verbal" value={verbalPillar} suffix="%" accent="from-sky-500/20 to-transparent" icon={Mic2} iconColor="text-sky-400" />
        <StatStrip label="Visual" value={visualPillar} suffix="%" accent="from-violet-500/20 to-transparent" icon={Eye} iconColor="text-violet-400" />
        <StatStrip label="Coverage" value={coverageScore} suffix="%" accent="from-emerald-500/20 to-transparent" icon={BarChart3} iconColor="text-emerald-400" />
      </div>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12 lg:items-start">
        <div className="flex flex-col gap-5 lg:col-span-5">
          <div className="relative overflow-hidden rounded-3xl border border-white/10 bg-[#151b24] p-5">
            <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_top_left,rgba(45,212,191,0.1),transparent_60%)]" />
            <div className="relative mb-3">
              <h3 className="text-[10px] font-bold uppercase tracking-widest text-white/40">Skill profile</h3>
              <p className="mt-0.5 text-sm font-semibold text-white/80">Your performance across key dimensions</p>
            </div>
            <div className="relative h-56 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <RadarChart cx="50%" cy="50%" outerRadius="72%" data={mockRadarData}>
                  <PolarGrid stroke="#334155" />
                  <PolarAngleAxis dataKey="subject" tick={{ fill: '#94a3b8', fontSize: 10, fontWeight: 600 }} />
                  <PolarRadiusAxis angle={30} domain={[0, 100]} tick={false} axisLine={false} />
                  <Radar name="Candidate" dataKey="A" stroke="#2dd4bf" fill="#2dd4bf" fillOpacity={0.25} strokeWidth={2} />
                </RadarChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div className="relative overflow-hidden rounded-3xl border border-white/10 bg-[#151b24] p-5">
            <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_bottom_right,rgba(139,92,246,0.08),transparent_55%)]" />
            <div className="relative mb-4 flex items-center gap-2">
              <Brain className="h-4 w-4 text-violet-400" />
              <div>
                <h3 className="text-[10px] font-bold uppercase tracking-widest text-white/40">Visual telemetry</h3>
                <p className="text-xs text-white/55">
                  Dominant emotion: <span className="font-semibold capitalize text-teal-400">{dominantEmotion}</span>
                </p>
              </div>
            </div>

            <div className="relative mb-4 flex flex-wrap gap-1.5">
              {Object.entries(emotionBreakdown || {}).filter(([, pct]) => pct > 0).slice(0, 5).map(([emotion, pct]) => (
                <Badge key={emotion} variant="outline" className="rounded-lg border-white/10 bg-white/[0.04] px-2 py-0.5 text-[9px] font-bold capitalize">
                  {emotion} {pct}%
                </Badge>
              ))}
            </div>

            <div>
              <p className="mb-2 text-[9px] font-bold uppercase tracking-wider text-white/40">Confidence over time</p>
              <div className="flex h-28 items-end gap-1">
                {timelineSamples.length > 0 ? (
                  timelineSamples.map((entry, index) => (
                    <div key={index} className="group relative flex h-full flex-1 flex-col items-center justify-end">
                      <div
                        className="w-full rounded-t-md bg-gradient-to-t from-teal-600 to-teal-400 transition-all group-hover:from-teal-500 group-hover:to-teal-300"
                        style={{ height: `${Math.max(10, entry.confidence)}%` }}
                      />
                      <span className="mt-1 text-[7px] text-white/35">{entry.timestamp}s</span>
                      <span className="pointer-events-none absolute -top-7 left-1/2 z-10 hidden -translate-x-1/2 whitespace-nowrap rounded bg-black/90 px-1.5 py-0.5 text-[8px] font-bold text-white group-hover:block">
                        {entry.confidence}% · {entry.emotion}
                      </span>
                    </div>
                  ))
                ) : (
                  <p className="w-full py-6 text-center text-xs italic text-white/35">No timeline data captured</p>
                )}
              </div>
            </div>
          </div>
        </div>

        <div className="flex flex-col gap-5 lg:col-span-7">
          <Card className="rounded-3xl border-white/10 bg-[#151b24] p-5 shadow-sm">
            <div className="mb-4">
              <h3 className="text-sm font-bold text-white">Delivery & presence</h3>
              <p className="text-xs text-white/45">{averageRelevance}% avg relevance · {skippedCount} skipped</p>
            </div>

            <div className="space-y-5">
              <MetricGroup title="Verbal delivery" icon={<MessageCircle className="h-3.5 w-3.5 text-sky-400" />}>
                <MetricTile label="Speaking clarity" value={clarity} icon={<MessageCircle className="h-3 w-3 text-sky-400" />} />
                <MetricTile label="Filler control" value={Math.max(0, 100 - fillerWords * 10)} icon={<TrendingUp className="h-3 w-3 text-emerald-400" />} />
                {prosodyScore > 0 && (
                  <MetricTile label="Delivery prosody" value={prosodyScore} icon={<Zap className="h-3 w-3 text-amber-400" />} />
                )}
                <MetricTile label="Speech rate" value={wpm} suffix=" WPM" icon={<Mic2 className="h-3 w-3 text-teal-400" />} />
              </MetricGroup>

              <MetricGroup title="Visual presence" icon={<Eye className="h-3.5 w-3.5 text-violet-400" />}>
                <MetricTile label="Eye contact" value={eyeContact} icon={<BarChart3 className="h-3 w-3 text-sky-400" />} />
                <MetricTile label="Visual confidence" value={faceConfidence} icon={<Brain className="h-3 w-3 text-teal-400" />} />
                <MetricTile label="Head alignment" value={headStability} icon={<UserCircle className="h-3 w-3 text-teal-400" />} />
                <MetricTile label="Face presence" value={facePresence} icon={<Activity className="h-3 w-3 text-cyan-400" />} />
                {speechFaceSync > 0 && (
                  <MetricTile label="Speech–face sync" value={speechFaceSync} icon={<Activity className="h-3 w-3 text-teal-400" />} />
                )}
              </MetricGroup>

              <MetricGroup title="Body language" icon={<UserCircle className="h-3.5 w-3.5 text-emerald-400" />}>
                <MetricTile label="Posture stability" value={100 - slouchingPercent} icon={<UserCircle className="h-3 w-3 text-emerald-400" />} />
                <MetricTile label="Fidget control" value={100 - fidgetScore} icon={<Activity className="h-3 w-3 text-red-400" />} />
                <MetricTile label="Natural blinks" value={blinkCount} suffix={` (${blinkRate}/min)`} icon={<Activity className="h-3 w-3 text-sky-400" />} />
                {(listeningPresence > 0 || answeringPresence > 0) && (
                  <div className="rounded-xl border border-white/10 bg-white/[0.03] p-3 sm:col-span-2">
                    <div className="flex items-center justify-between gap-2">
                      <span className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wide text-white/45">
                        <Scan className="h-3 w-3 text-sky-400" />
                        Phase presence
                      </span>
                      <span className="text-sm font-black text-white">
                        {listeningPresence || '—'}% listen · {answeringPresence || '—'}% answer
                      </span>
                    </div>
                  </div>
                )}
              </MetricGroup>
            </div>
          </Card>

          {coachingMoments.length > 0 && (
            <Card className="rounded-3xl border-white/10 bg-[#151b24] p-5 shadow-sm">
              <div className="mb-4 flex items-center gap-2">
                <Zap className="h-4 w-4 text-amber-400" />
                <div>
                  <h3 className="text-sm font-bold text-white">Coaching moments</h3>
                  <p className="text-xs text-white/45">Live tips captured during your session</p>
                </div>
              </div>
              <div className="max-h-72 space-y-2.5 overflow-y-auto pr-1 aura-scroll">
                {coachingMoments.slice(0, 8).map((moment, index) => (
                  <div
                    key={`${moment.category}-${moment.timestamp}-${index}`}
                    className="rounded-xl border border-white/10 bg-white/[0.03] p-3.5 transition-colors hover:border-white/15"
                  >
                    <div className="mb-1 flex items-start justify-between gap-3">
                      <p className="text-sm font-semibold text-white">{moment.title}</p>
                      <span className="shrink-0 rounded-lg border border-teal-400/20 bg-teal-400/10 px-2 py-0.5 text-[9px] font-bold uppercase tracking-wide text-teal-300">
                        {moment.timestamp}s{moment.durationSec > 0 ? ` · ${moment.durationSec}s` : ''}
                      </span>
                    </div>
                    <p className="text-xs leading-relaxed text-white/60">{moment.tip}</p>
                  </div>
                ))}
              </div>
            </Card>
          )}
        </div>
      </div>
    </div>
  );
}
