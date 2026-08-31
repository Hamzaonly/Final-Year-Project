import { AnimatePresence, motion } from 'framer-motion';

import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { INTERVIEWER_PERSONAS } from '@/src/constants/personas';

interface Props {
  open: boolean;
  persona: string;
  voiceTone: string;
  onClose: () => void;
  onPersonaChange: (value: string) => void;
  onVoiceToneChange: (value: string) => void;
}

export function InterviewSettingsModal({ open, persona, voiceTone, onClose, onPersonaChange, onVoiceToneChange }: Props) {
  return (
    <AnimatePresence>
      {open && (
        <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-black/60 p-4 backdrop-blur-sm" onClick={onClose}>
          <motion.div initial={{ opacity: 0, scale: 0.9 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.9 }} className="max-h-[calc(100dvh-2rem)] w-full max-w-sm overflow-y-auto rounded-[24px] border border-white/10 bg-[#151b24] p-5 shadow-2xl shadow-black/60 sm:rounded-[28px] sm:p-8" onClick={(event) => event.stopPropagation()}>
            <h2 className="mb-6 text-2xl font-bold text-white">Interview Settings</h2>
            <div className="space-y-5">
              <div className="space-y-2">
                <Label className="text-sm font-semibold text-white/50">Interviewer Persona</Label>
                <Select value={persona} onValueChange={onPersonaChange}>
                  <SelectTrigger className="h-10 border-white/10 bg-white/5 text-white focus:ring-teal-400"><SelectValue /></SelectTrigger>
                  <SelectContent className="border-white/10 bg-[#151b24] text-white">
                    {INTERVIEWER_PERSONAS.map((item) => <SelectItem key={item.id} value={item.name}>{item.name}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label className="text-sm font-semibold text-white/50">Voice Tone</Label>
                <Select value={voiceTone} onValueChange={onVoiceToneChange}>
                  <SelectTrigger className="h-10 border-white/10 bg-white/5 text-white focus:ring-teal-400"><SelectValue /></SelectTrigger>
                  <SelectContent className="border-white/10 bg-[#151b24] text-white">
                    <SelectItem value="Warm">Warm & Encouraging</SelectItem>
                    <SelectItem value="Formal">Formal & Professional</SelectItem>
                    <SelectItem value="Neutral">Neutral & Direct</SelectItem>
                    <SelectItem value="Assertive">Assertive & Analytical</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>
            <Button onClick={onClose} className="mt-8 h-11 w-full rounded-lg bg-teal-400 font-semibold text-slate-950 hover:bg-teal-300">Done</Button>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
