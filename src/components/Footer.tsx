import { Link } from 'react-router-dom';
import { AnimatedLogo } from '@/src/components/AnimatedLogo';

export default function Footer() {
  return (
    <footer className="relative mt-20 bg-[#080c11] text-white/60" role="contentinfo">
      <div className="h-px w-full bg-gradient-to-r from-transparent via-teal-400/40 to-transparent" />

      <div className="container mx-auto px-4 py-16">
        <div className="flex flex-col justify-between gap-12 md:flex-row">
          <div className="flex max-w-xs flex-col gap-4">
            <Link to="/" className="group flex items-center gap-2.5" aria-label="Aura home">
              <AnimatedLogo className="shadow-lg shadow-teal-900/30" />
              <span className="flex flex-col leading-tight">
                <span className="font-[family-name:var(--font-display)] text-xl font-extrabold tracking-tight text-white">Aura</span>
                <span className="text-[10px] font-medium tracking-wide text-white/40">AI-based Unified Rehearsal Assistant</span>
              </span>
            </Link>
            <p className="text-sm leading-relaxed text-white/45">
              AI-powered interview coaching with real-time face analysis, voice metrics, and personalized feedback to help you land your dream job.
            </p>
          </div>

          <div className="grid grid-cols-2 gap-8 text-sm sm:gap-12 md:gap-16">
            <div className="flex flex-col gap-3">
              <span className="mb-1 text-xs font-semibold tracking-wider text-white uppercase">Product</span>
              <Link to="/" className="text-white/45 transition-colors hover:text-teal-300">Home</Link>
              <Link to="/dashboard" className="text-white/45 transition-colors hover:text-teal-300">Dashboard</Link>
              <Link to="/interview/setup" className="text-white/45 transition-colors hover:text-teal-300">Start Practice</Link>
            </div>
            <div className="flex flex-col gap-3">
              <span className="mb-1 text-xs font-semibold tracking-wider text-white uppercase">Account</span>
              <Link to="/login" className="text-white/45 transition-colors hover:text-teal-300">Login</Link>
              <Link to="/signup" className="text-white/45 transition-colors hover:text-teal-300">Sign Up</Link>
              <Link to="/profile" className="text-white/45 transition-colors hover:text-teal-300">Profile</Link>
            </div>
            <div className="col-span-2 flex flex-col gap-3 sm:col-span-1">
              <span className="mb-1 text-xs font-semibold tracking-wider text-white uppercase">Legal</span>
              <Link to="/privacy" className="text-white/45 transition-colors hover:text-teal-300">Privacy</Link>
              <Link to="/terms" className="text-white/45 transition-colors hover:text-teal-300">Terms</Link>
            </div>
          </div>
        </div>
      </div>

      <div className="border-t border-white/8">
        <div className="container mx-auto flex flex-col items-center justify-between gap-3 px-4 py-5 text-xs text-white/35 sm:flex-row">
          <span>&copy; {new Date().getFullYear()} Aura. All rights reserved.</span>
          <span>Built with AI &middot; Powered by Gemini</span>
        </div>
      </div>
    </footer>
  );
}
