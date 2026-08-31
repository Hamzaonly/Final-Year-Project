import { Brain } from 'lucide-react';

interface AnimatedLogoProps {
  className?: string;
}

export function AnimatedLogo({ className = '' }: AnimatedLogoProps) {
  return (
    <span
      className={`inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-gradient-to-br from-teal-600 via-sky-600 to-cyan-500 ${className}`}
      aria-hidden="true"
    >
      <Brain className="h-[18px] w-[18px] text-white" />
    </span>
  );
}
