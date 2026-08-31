import { motion } from 'framer-motion';

interface Props {
  code: string;
  language: string;
  onCodeChange: (code: string) => void;
  onLanguageChange: (language: string, template: string) => void;
}

const LANGUAGES = {
  javascript: { label: 'JavaScript', template: '// Write your JS solution here...\nfunction solve() {\n  \n}' },
  python: { label: 'Python', template: '# Write your Python solution here...\ndef solve():\n    pass' },
  cpp: { label: 'C++', template: '// Write your C++ solution here...\n#include <iostream>\nusing namespace std;\n\nvoid solve() {\n  \n}' },
};

export function CodeEditor({ code, language, onCodeChange, onLanguageChange }: Props) {
  return (
    <motion.div initial={{ opacity: 0, x: 50 }} animate={{ opacity: 1, x: 0 }} transition={{ duration: 0.8 }} className="flex h-[min(42dvh,22rem)] min-h-[16rem] w-full flex-col overflow-hidden rounded-[16px] border border-white/10 bg-gradient-to-b from-zinc-900 via-zinc-950 to-black shadow-2xl sm:h-full sm:min-h-[400px] sm:rounded-[28px] lg:h-full lg:min-h-0 lg:min-w-0 lg:flex-1">
      <div className="flex items-center justify-between border-b border-white/10 bg-zinc-950/90 px-3 py-2.5 sm:px-5 sm:py-3.5">
        <div className="flex items-center gap-2">
          <span className="h-2.5 w-2.5 animate-pulse rounded-full bg-emerald-500" />
          <span className="text-[10px] font-bold uppercase tracking-wider text-neutral-300 sm:text-xs">Coding Sandbox</span>
        </div>
        <select value={language} onChange={(event) => {
          const nextLanguage = event.target.value as keyof typeof LANGUAGES;
          onLanguageChange(nextLanguage, LANGUAGES[nextLanguage].template);
        }} className="cursor-pointer rounded-lg border border-white/10 bg-zinc-800 px-2 py-1 text-[11px] text-white transition hover:bg-zinc-700 focus:outline-none sm:px-2.5 sm:text-xs">
          {Object.entries(LANGUAGES).map(([value, option]) => <option key={value} value={value}>{option.label}</option>)}
        </select>
      </div>
      <div className="relative flex min-h-0 flex-1 overflow-hidden bg-zinc-950 p-3 font-mono text-xs sm:min-h-[300px] sm:p-4 sm:text-sm">
        <div className="hidden select-none flex-col border-r border-white/5 pr-3 text-right text-neutral-600 sm:flex">
          {code.split('\n').map((_, index) => <span key={index} style={{ height: 21, lineHeight: '21px' }}>{index + 1}</span>)}
        </div>
        <textarea value={code} onChange={(event) => onCodeChange(event.target.value)} className="h-full w-full flex-1 resize-none overflow-y-auto whitespace-pre bg-transparent text-emerald-400 focus:outline-none sm:pl-3" style={{ lineHeight: '21px', fontFamily: '"Courier New", Courier, monospace' }} placeholder="Write your code here..." spellCheck={false} />
      </div>
      <div className="flex items-center justify-between border-t border-white/5 bg-zinc-950/80 px-3 py-2 text-[10px] text-neutral-400 sm:px-5 sm:py-3">
        <span>Press Tab to indent</span><span className="hidden sm:inline">Code will be analyzed with audio</span>
      </div>
    </motion.div>
  );
}
