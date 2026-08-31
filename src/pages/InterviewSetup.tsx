import React, { useEffect, useState, type KeyboardEvent } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { useNavigate } from 'react-router-dom';
import {
  Rocket,
  Briefcase,
  Globe,
  Zap,
  Settings2,
  Mic as MicIcon,
  CheckCircle2,
  ArrowRight,
  ArrowLeft,
  Code,
  UploadCloud,
  FileText,
  Loader2,
  Award,
} from 'lucide-react';

import { INTERVIEWER_PERSONAS } from '@/src/constants/personas';
import { authorizedFetch } from '@/src/services/apiClient';
import { fetchMyCredits, type CreditBalance } from '@/src/services/creditsApi';
import { extractResumeText, parseResumeProfileLocally } from '@/src/services/resumeParseService';
import { geminiService } from '@/src/services/geminiService';

const STEPS = [
  { id: 1, label: 'Role' },
  { id: 2, label: 'Session' },
  { id: 3, label: 'Interviewer' },
] as const;

export default function InterviewSetup() {
  const navigate = useNavigate();
  const [step, setStep] = useState(1);
  const [jobRole, setJobRole] = useState('');
  const [industry, setIndustry] = useState('');
  const [keySkills, setKeySkills] = useState('');
  const [correctingText, setCorrectingText] = useState(false);
  const [difficulty, setDifficulty] = useState('medium');
  const [numQuestions, setNumQuestions] = useState('4');
  const [persona, setPersona] = useState(INTERVIEWER_PERSONAS[0].name);
  const [voiceTone, setVoiceTone] = useState(INTERVIEWER_PERSONAS[0].tone);
  const [category, setCategory] = useState('technical');
  const [credits, setCredits] = useState<CreditBalance | null>(null);
  const [creditsError, setCreditsError] = useState('');

  const [isParsingResume, setIsParsingResume] = useState(false);
  const [resumeError, setResumeError] = useState('');
  const [resumeSuccess, setResumeSuccess] = useState('');
  const [isDraggingResume, setIsDraggingResume] = useState(false);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const balance = await fetchMyCredits();
        if (!cancelled) setCredits(balance);
      } catch (err) {
        if (!cancelled) setCreditsError(err instanceof Error ? err.message : 'Could not load credits');
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const handleResumeUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    await processResumeFile(file);
    e.target.value = '';
  };

  const processResumeFile = async (file: File) => {
    if (file.size > 8 * 1024 * 1024) {
      setResumeError('File is too large. Please upload a file smaller than 8MB.');
      setResumeSuccess('');
      return;
    }

    const fileExtension = file.name.split('.').pop()?.toLowerCase();
    const isPdf = file.type === 'application/pdf' || fileExtension === 'pdf';
    const isTxt = file.type === 'text/plain' || fileExtension === 'txt';

    if (!isPdf && !isTxt) {
      setResumeError('Unsupported format. Please upload a PDF or TXT file.');
      setResumeSuccess('');
      return;
    }

    const mimeType = isPdf ? 'application/pdf' : 'text/plain';

    setIsParsingResume(true);
    setResumeError('');
    setResumeSuccess('');

    try {
      let extractedText = '';
      try {
        extractedText = await extractResumeText(file);
      } catch (extractErr) {
        console.warn('Local resume text extraction failed:', extractErr);
      }

      const localProfile = parseResumeProfileLocally(extractedText, file.name);
      let profile = localProfile;

      const base64String = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => {
          const result = reader.result as string;
          const encoded = result.split(',')[1];
          if (!encoded) reject(new Error('Could not read file data'));
          else resolve(encoded);
        };
        reader.onerror = () => reject(new Error('Error reading file.'));
        reader.readAsDataURL(file);
      });

      try {
        const response = await authorizedFetch('/api/ai/parse-resume', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            fileData: base64String,
            mimeType,
            fileName: file.name,
            extractedText: extractedText.slice(0, 60_000),
          }),
        });

        if (response.ok) {
          const data = await response.json();
          profile = {
            jobRole: String(data.jobRole || localProfile.jobRole).trim() || localProfile.jobRole,
            industry: String(data.industry || localProfile.industry).trim() || localProfile.industry,
            keySkills: String(data.keySkills || localProfile.keySkills).trim() || localProfile.keySkills,
          };
        }
      } catch (fetchErr) {
        console.warn('Server resume parse unavailable; using local extraction.', fetchErr);
      }

      setJobRole(profile.jobRole);
      setIndustry(profile.industry);
      setKeySkills(profile.keySkills);
      setResumeSuccess(
        extractedText.trim()
          ? `Filled from "${file.name}": ${profile.jobRole} · ${profile.industry}`
          : `Filled defaults from "${file.name}". For richer autofill, use a text-based PDF or TXT.`,
      );
    } catch (err: unknown) {
      console.error(err);
      setResumeError(err instanceof Error ? err.message : 'An error occurred while parsing the resume.');
    } finally {
      setIsParsingResume(false);
    }
  };

  const selectPersona = (name: string, tone: string) => {
    setPersona(name);
    setVoiceTone(tone);
  };

  const handlePersonaKeyDown = (e: KeyboardEvent, name: string, tone: string) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      selectPersona(name, tone);
    }
  };

  const canContinueStep1 = jobRole.trim().length > 0;

  const handleStart = async (e: React.FormEvent) => {
    e.preventDefault();
    if (correctingText) return;

    if (step < 3) {
      if (step === 1) {
        if (!canContinueStep1) return;
        setCorrectingText(true);
        try {
          const corrected = await geminiService.correctSetupFields({
            jobRole: jobRole.trim(),
            industry: industry.trim(),
            keySkills: keySkills.trim(),
          });
          setJobRole(corrected.jobRole);
          setIndustry(corrected.industry);
          setKeySkills(corrected.keySkills);
        } catch (error) {
          console.warn('Could not auto-correct setup text:', error);
        } finally {
          setCorrectingText(false);
        }
        setStep(2);
        return;
      }

      setStep((current) => current + 1);
      return;
    }

    if (credits && credits.credits <= 0) {
      setCreditsError('No credits remaining. Ask an admin to add practice credits.');
      return;
    }

    setCorrectingText(true);
    let finalRole = jobRole.trim();
    let finalIndustry = industry.trim();
    let finalSkills = keySkills.trim();
    try {
      const corrected = await geminiService.correctSetupFields({
        jobRole: finalRole,
        industry: finalIndustry,
        keySkills: finalSkills,
      });
      finalRole = corrected.jobRole;
      finalIndustry = corrected.industry;
      finalSkills = corrected.keySkills;
      setJobRole(finalRole);
      setIndustry(finalIndustry);
      setKeySkills(finalSkills);
    } catch (error) {
      console.warn('Could not auto-correct setup text before start:', error);
    } finally {
      setCorrectingText(false);
    }

    const interviewId = crypto.randomUUID();
    const selectedPersona = INTERVIEWER_PERSONAS.find((p) => p.name === persona) || INTERVIEWER_PERSONAS[0];

    sessionStorage.setItem(
      `interview_settings_${interviewId}`,
      JSON.stringify({
        jobRole: finalRole,
        industry: finalIndustry,
        keySkills: finalSkills,
        difficulty,
        numQuestions,
        persona: selectedPersona.name,
        voiceTone,
        category,
      }),
    );

    navigate(`/interview/live/${interviewId}`);
  };

  return (
    <div className="mx-auto max-w-4xl py-2 sm:py-4">
      <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.5 }}>
        <div className="mb-6 flex flex-col items-center gap-2 text-center sm:mb-8">
          <h1 className="mb-2 text-2xl font-bold tracking-tight text-white sm:text-3xl md:text-4xl">Configure Your Interview</h1>
          <p className="mx-auto max-w-md text-sm font-medium text-white/50 sm:text-base">
            Set your role, session format, and interviewer — then enter the practice room.
          </p>
          {credits && (
            <Badge className="mt-2 rounded-full bg-teal-400/10 px-3 py-1 text-teal-300 hover:bg-teal-400/10">
              {credits.credits} credits left
            </Badge>
          )}
          {(creditsError || (credits && credits.credits <= 0)) && (
            <p className="mt-2 text-sm font-medium text-amber-400">
              {creditsError || 'No credits remaining. Ask an admin to add practice credits.'}
            </p>
          )}
        </div>

        <div className="mb-6 flex items-center justify-center gap-2 sm:gap-3" aria-label="Setup progress">
          {STEPS.map((item, index) => {
            const isActive = step === item.id;
            const isDone = step > item.id;
            return (
              <div key={item.id} className="flex items-center gap-2 sm:gap-3">
                {index > 0 && <div className={`h-px w-6 sm:w-10 ${isDone || isActive ? 'bg-teal-400' : 'bg-white/10'}`} />}
                <button
                  type="button"
                  onClick={() => {
                    if (item.id < step || (item.id === 2 && canContinueStep1) || (item.id === 3 && canContinueStep1)) {
                      if (item.id > 1 && !canContinueStep1) return;
                      setStep(item.id);
                    }
                  }}
                  className={`flex items-center gap-2 rounded-full px-2.5 py-1.5 text-xs font-bold transition-colors sm:px-3 ${
                    isActive
                      ? 'bg-teal-400 text-slate-950'
                      : isDone
                        ? 'bg-teal-400/10 text-teal-300'
                        : 'bg-white/5 text-white/35'
                  }`}
                  aria-current={isActive ? 'step' : undefined}
                >
                  <span className="flex h-5 w-5 items-center justify-center rounded-full bg-white/20 text-[10px]">
                    {isDone ? <CheckCircle2 className="h-3.5 w-3.5" /> : item.id}
                  </span>
                  <span className="hidden sm:inline">{item.label}</span>
                </button>
              </div>
            );
          })}
        </div>

        <Card className="rounded-2xl border-white/10 bg-[#151b24] p-5 shadow-xl shadow-black/40 md:p-8">
          <form onSubmit={handleStart} className="space-y-8">
            <AnimatePresence mode="wait">
              {step === 1 && (
                <motion.div
                  key="step-1"
                  initial={{ opacity: 0, x: 16 }}
                  animate={{ opacity: 1, x: 0 }}
                  exit={{ opacity: 0, x: -16 }}
                  transition={{ duration: 0.25 }}
                  className="space-y-6"
                >
                  <div className="space-y-4 rounded-2xl border border-teal-400/20 bg-teal-400/5 p-5">
                    <div className="flex flex-col justify-between gap-2 border-b border-teal-400/10 pb-3 md:flex-row md:items-center">
                      <div>
                        <h3 className="flex items-center gap-2 text-sm font-bold text-white">
                          <UploadCloud className="h-4.5 w-4.5 text-teal-400" />
                          Quick Setup with Resume
                        </h3>
                        <p className="text-xs text-white/50">
                          Upload a PDF or TXT resume to auto-fill job role, industry, and skills.
                        </p>
                      </div>
                      <Badge variant="secondary" className="self-start bg-teal-400/15 text-[10px] font-bold uppercase text-teal-300 md:self-center">
                        AI Autofill
                      </Badge>
                    </div>

                    <div className="flex flex-col gap-3">
                      <label
                        htmlFor="resume-upload-input"
                        onDragEnter={(e) => {
                          e.preventDefault();
                          setIsDraggingResume(true);
                        }}
                        onDragOver={(e) => {
                          e.preventDefault();
                          setIsDraggingResume(true);
                        }}
                        onDragLeave={(e) => {
                          e.preventDefault();
                          setIsDraggingResume(false);
                        }}
                        onDrop={(e) => {
                          e.preventDefault();
                          setIsDraggingResume(false);
                          const file = e.dataTransfer.files?.[0];
                          if (file && !isParsingResume) void processResumeFile(file);
                        }}
                        className={`relative cursor-pointer rounded-xl border-2 border-dashed p-6 text-center transition-all ${
                          isDraggingResume
                            ? 'border-teal-400 bg-teal-400/10'
                            : 'border-teal-400/30 hover:border-teal-400 hover:bg-teal-400/5'
                        }`}
                      >
                        <input
                          type="file"
                          accept=".pdf,.txt"
                          onChange={handleResumeUpload}
                          disabled={isParsingResume}
                          className="sr-only"
                          id="resume-upload-input"
                        />
                        <div className="flex flex-col items-center gap-2">
                          {isParsingResume ? (
                            <>
                              <Loader2 className="h-8 w-8 animate-spin text-teal-400" />
                              <span className="text-xs font-semibold text-white/65">Reading your resume...</span>
                              <span className="text-[10px] text-white/35">Auto-filling job role, industry, and skills</span>
                            </>
                          ) : (
                            <>
                              <FileText className="h-8 w-8 text-white/35" />
                              <span className="text-xs font-semibold text-white/65">Click to upload or drag & drop</span>
                              <span className="text-[10px] text-white/35">Supports PDF or TXT up to 8MB</span>
                            </>
                          )}
                        </div>
                      </label>

                      {resumeError && (
                        <p className="rounded-lg border border-red-500/20 bg-red-500/10 px-3 py-1.5 text-center text-xs font-semibold text-red-400">
                          {resumeError}
                        </p>
                      )}
                      {resumeSuccess && (
                        <p className="rounded-lg border border-emerald-500/20 bg-emerald-500/10 px-3 py-1.5 text-center text-xs font-semibold text-emerald-400">
                          {resumeSuccess}
                        </p>
                      )}
                    </div>
                  </div>

                  <div className="space-y-6">
                    <h2 className="border-b border-white/10 pb-2 text-lg font-bold text-white">Target role</h2>
                    <div className="grid grid-cols-1 gap-6 md:grid-cols-3">
                      <div className="space-y-2">
                        <Label htmlFor="role" className="flex items-center gap-2 font-semibold text-white/65">
                          <Briefcase className="h-4 w-4 text-teal-400" />
                          Target Job Role
                        </Label>
                        <Input
                          id="role"
                          placeholder="e.g. Senior Frontend Engineer"
                          className="h-11 border-white/10 bg-white/5 text-white placeholder:text-white/35 transition-colors focus:border-teal-400"
                          value={jobRole}
                          onChange={(e) => setJobRole(e.target.value)}
                          required
                        />
                      </div>
                      <div className="space-y-2">
                        <Label htmlFor="industry" className="flex items-center gap-2 font-semibold text-white/65">
                          <Globe className="h-4 w-4 text-teal-400" />
                          Industry/Sector
                        </Label>
                        <Input
                          id="industry"
                          placeholder="e.g. Technology, Finance"
                          className="h-11 border-white/10 bg-white/5 text-white placeholder:text-white/35 transition-colors focus:border-teal-400"
                          value={industry}
                          onChange={(e) => setIndustry(e.target.value)}
                        />
                      </div>
                      <div className="space-y-2">
                        <Label htmlFor="skills" className="flex items-center gap-2 font-semibold text-white/65">
                          <Code className="h-4 w-4 text-teal-400" />
                          Key Skills / Core Technologies
                        </Label>
                        <Input
                          id="skills"
                          placeholder="e.g. React, Node.js, SQL"
                          className="h-11 border-white/10 bg-white/5 text-white placeholder:text-white/35 transition-colors focus:border-teal-400"
                          value={keySkills}
                          onChange={(e) => setKeySkills(e.target.value)}
                        />
                      </div>
                    </div>
                  </div>
                </motion.div>
              )}

              {step === 2 && (
                <motion.div
                  key="step-2"
                  initial={{ opacity: 0, x: 16 }}
                  animate={{ opacity: 1, x: 0 }}
                  exit={{ opacity: 0, x: -16 }}
                  transition={{ duration: 0.25 }}
                  className="space-y-6"
                >
                  <h2 className="border-b border-white/10 pb-2 text-lg font-bold text-white">Session details</h2>
                  <div className="grid grid-cols-1 gap-6 md:grid-cols-3">
                    <div className="space-y-2">
                      <Label className="flex items-center gap-2 font-semibold text-white/65">
                        <Zap className="h-4 w-4 text-teal-400" />
                        Expertise Level
                      </Label>
                      <Select value={difficulty} onValueChange={setDifficulty}>
                        <SelectTrigger className="h-11 border-white/10 bg-white/5 text-white focus:ring-teal-400">
                          <SelectValue placeholder="Select difficulty" />
                        </SelectTrigger>
                        <SelectContent className="border-white/10 bg-[#151b24] text-white">
                          <SelectItem value="easy">Entry / Junior</SelectItem>
                          <SelectItem value="medium">Intermediate / Mid-level (Recommended)</SelectItem>
                          <SelectItem value="hard">Senior / Expert</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                    <div className="space-y-2">
                      <Label className="flex items-center gap-2 font-semibold text-white/65">
                        <Settings2 className="h-4 w-4 text-teal-400" />
                        Total Questions
                      </Label>
                      <Select value={numQuestions} onValueChange={setNumQuestions}>
                        <SelectTrigger className="h-11 border-white/10 bg-white/5 text-white focus:ring-teal-400">
                          <SelectValue placeholder="Select amount" />
                        </SelectTrigger>
                        <SelectContent className="border-white/10 bg-[#151b24] text-white">
                          <SelectItem value="3">3 Questions (Mini)</SelectItem>
                          <SelectItem value="4">4 Questions (Balanced) (Recommended)</SelectItem>
                          <SelectItem value="6">6 Questions (Deep Dive)</SelectItem>
                          <SelectItem value="10">10 Questions (Marathon)</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                    <div className="space-y-2">
                      <Label className="flex items-center gap-2 font-semibold text-white/65">
                        <Award className="h-4 w-4 text-teal-400" />
                        Interview Category
                      </Label>
                      <Select value={category} onValueChange={setCategory}>
                        <SelectTrigger className="h-11 border-white/10 bg-white/5 text-white focus:ring-teal-400">
                          <SelectValue placeholder="Select Category" />
                        </SelectTrigger>
                        <SelectContent className="border-white/10 bg-[#151b24] text-white">
                          <SelectItem value="technical">Technical Q&A</SelectItem>
                          <SelectItem value="behavioral">Behavioral (HR)</SelectItem>
                          <SelectItem value="system-design">System Design</SelectItem>
                          <SelectItem value="coding">Coding Sandbox</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                  </div>
                  <div className="rounded-xl border border-white/10 bg-white/[0.04] p-4 text-sm text-white/65">
                    Practicing as <span className="font-semibold text-white">{jobRole || 'your role'}</span>
                    {industry ? <> in <span className="font-semibold text-white">{industry}</span></> : null}.
                  </div>
                </motion.div>
              )}

              {step === 3 && (
                <motion.div
                  key="step-3"
                  initial={{ opacity: 0, x: 16 }}
                  animate={{ opacity: 1, x: 0 }}
                  exit={{ opacity: 0, x: -16 }}
                  transition={{ duration: 0.25 }}
                  className="space-y-6"
                >
                  <div className="flex items-center justify-between border-b border-white/10 pb-2">
                    <h2 className="text-lg font-bold text-white">Select your interviewer</h2>
                    <Badge variant="outline" className="border-teal-400/20 bg-teal-400/10 text-[10px] uppercase tracking-widest text-teal-300">
                      6 AI Personas
                    </Badge>
                  </div>
                  <div className="grid grid-cols-1 gap-4 md:grid-cols-2" role="radiogroup" aria-label="Interviewer persona">
                    {INTERVIEWER_PERSONAS.map((p) => {
                      const Icon = p.icon;
                      const isActive = persona === p.name;
                      return (
                        <div
                          key={p.id}
                          role="radio"
                          aria-checked={isActive}
                          tabIndex={0}
                          onClick={() => selectPersona(p.name, p.tone)}
                          onKeyDown={(e) => handlePersonaKeyDown(e, p.name, p.tone)}
                          className={`
                            group relative flex cursor-pointer flex-col rounded-2xl border-2 p-3 transition-all md:p-4
                            focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-400 focus-visible:ring-offset-2 focus-visible:ring-offset-[#151b24]
                            ${isActive
                              ? 'gap-2 border-teal-400 bg-teal-400/10 ring-4 ring-teal-400/20'
                              : 'gap-0 border-white/10 bg-white/[0.04] hover:border-white/20 hover:shadow-md hover:shadow-black/40 md:gap-2'
                            }
                          `}
                        >
                          <div className="flex items-center gap-3">
                            <div
                              className={`
                              flex h-10 w-10 items-center justify-center rounded-xl transition-colors
                              ${isActive ? 'bg-teal-400 text-slate-950' : 'bg-white/5 text-white/35 group-hover:bg-white/10'}
                            `}
                            >
                              <Icon className="h-5 w-5" />
                            </div>
                            <div className="flex flex-col">
                              <span className={`flex items-center gap-1.5 text-sm font-bold leading-tight ${isActive ? 'text-teal-300' : 'text-white'}`}>
                                {p.name}
                                {p.id === 'friendly_recruiter' && (
                                  <span className="rounded bg-emerald-500/15 px-1 py-0.5 text-[9px] font-bold tracking-wide text-emerald-400">
                                    Recommended
                                  </span>
                                )}
                              </span>
                              <span className="text-[10px] font-medium uppercase tracking-tighter text-white/50">{p.description}</span>
                            </div>
                            {isActive && (
                              <div className="ml-auto flex h-5 w-5 items-center justify-center rounded-full bg-teal-400">
                                <CheckCircle2 className="h-3 w-3 text-slate-950" />
                              </div>
                            )}
                          </div>
                          <p
                            className={`
                            text-xs leading-relaxed transition-all duration-200
                            ${isActive ? 'mt-1 block text-teal-300/80 md:mt-0' : 'hidden text-white/50 md:block'}
                          `}
                          >
                            {p.longDescription}
                          </p>
                        </div>
                      );
                    })}
                  </div>

                  <div className="flex items-center gap-3 rounded-2xl border border-white/10 bg-white/[0.04] p-4">
                    <MicIcon className="h-5 w-5 text-teal-400" />
                    <div className="flex-1">
                      <Label className="mb-1 block text-xs font-bold uppercase tracking-widest text-white">Refine AI Voice Tone</Label>
                      <Select value={voiceTone} onValueChange={setVoiceTone}>
                        <SelectTrigger className="h-auto border-none bg-transparent p-0 text-sm font-medium text-white/65 shadow-none focus:ring-0">
                          <SelectValue placeholder="Select tone" />
                        </SelectTrigger>
                        <SelectContent className="border-white/10 bg-[#151b24] text-white">
                          <SelectItem value="Warm">Warm & Encouraging (Recommended for Friendly characters)</SelectItem>
                          <SelectItem value="Formal">Formal & Professional (Standard Corporate)</SelectItem>
                          <SelectItem value="Neutral">Neutral & Direct (No bias)</SelectItem>
                          <SelectItem value="Assertive">Assertive & Analytical (For Strict Leads)</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>

            <div className="flex flex-col gap-3 border-t border-white/10 pt-6 sm:flex-row sm:items-center sm:justify-between">
              {step > 1 ? (
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setStep((current) => current - 1)}
                  className="h-11 gap-2 border-white/10 text-white/65 hover:bg-white/[0.04] hover:text-white"
                >
                  <ArrowLeft className="h-4 w-4" />
                  Back
                </Button>
              ) : (
                <div className="hidden sm:block" />
              )}

              {step < 3 ? (
                <Button
                  type="submit"
                  disabled={(step === 1 && !canContinueStep1) || correctingText}
                  className="h-11 gap-2 bg-teal-400 font-bold text-slate-950 hover:bg-teal-300 disabled:opacity-60 sm:min-w-[10rem]"
                >
                  {correctingText ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" />
                      Checking text…
                    </>
                  ) : (
                    <>
                      Continue
                      <ArrowRight className="h-4 w-4" />
                    </>
                  )}
                </Button>
              ) : (
                <div className="flex w-full flex-col gap-3 sm:w-auto sm:items-end">
                  <Button
                    type="submit"
                    disabled={Boolean(credits && credits.credits <= 0) || correctingText}
                    className="h-12 w-full gap-3 bg-teal-400 text-base font-bold text-slate-950 shadow-xl shadow-teal-900/40 transition-all hover:scale-[1.01] hover:bg-teal-300 disabled:opacity-60 disabled:hover:scale-100 sm:w-auto sm:px-8"
                  >
                    {correctingText ? (
                      <>
                        <Loader2 className="h-5 w-5 animate-spin" />
                        Checking text…
                      </>
                    ) : (
                      <>
                        <Rocket className="h-5 w-5" />
                        Start Interview
                        <ArrowRight className="ml-1 h-5 w-5" />
                      </>
                    )}
                  </Button>
                  <p className="text-center text-[10px] font-bold uppercase tracking-widest text-white/35 sm:text-right">
                    Camera and microphone access required for live analysis.
                    {credits ? ' · Credits power practice time' : ''}
                  </p>
                </div>
              )}
            </div>
          </form>
        </Card>
      </motion.div>
    </div>
  );
}
