import { useEffect, useState, type MouseEvent } from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { UserCircle, LogOut, LayoutDashboard, Shield, Menu, X } from 'lucide-react';
import { useAuth } from '@/src/lib/auth';
import { AnimatedLogo } from '@/src/components/AnimatedLogo';
import { clearAdminCache, prefetchAdminDashboard, prefetchAdminRouteChunks } from '@/src/services/adminApi';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from '@/components/ui/alert-dialog';

const NAV_LINKS = [
  { label: 'Home', to: '/', hash: null },
  { label: 'Features', to: '/', hash: '#features' },
  { label: 'How It Works', to: '/', hash: '#how-it-works' },
  { label: 'Evaluation', to: '/', hash: '#evaluation' },
] as const;

export default function Navbar() {
  const navigate = useNavigate();
  const location = useLocation();
  const { user, signOut, isAdmin } = useAuth();
  const [mobileOpen, setMobileOpen] = useState(false);

  useEffect(() => {
    setMobileOpen(false);
  }, [location.pathname, location.hash]);

  useEffect(() => {
    if (!isAdmin) return;
    prefetchAdminRouteChunks();
    void prefetchAdminDashboard();
  }, [isAdmin]);

  useEffect(() => {
    if (!mobileOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMobileOpen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [mobileOpen]);

  const handleLogout = async () => {
    clearAdminCache();
    await signOut();
    navigate('/');
  };

  const warmAdmin = () => {
    prefetchAdminRouteChunks();
    void prefetchAdminDashboard();
  };

  const handleAnchorClick = (e: MouseEvent<HTMLAnchorElement>, hash: string) => {
    e.preventDefault();
    setMobileOpen(false);
    if (location.pathname !== '/') {
      navigate('/', { state: { scrollTo: hash } });
    } else {
      const el = document.querySelector(hash);
      if (el) el.scrollIntoView({ behavior: 'smooth' });
    }
  };

  const renderNavLink = (link: (typeof NAV_LINKS)[number], className: string) => {
    if (link.hash) {
      return (
        <a key={link.label} href={link.hash} onClick={(e) => handleAnchorClick(e, link.hash)} className={className}>
          {link.label}
        </a>
      );
    }
    return (
      <Link key={link.label} to={link.to} onClick={() => setMobileOpen(false)} className={className}>
        {link.label}
      </Link>
    );
  };

  return (
    <nav className="sticky top-0 z-50 border-b border-white/5 bg-[#0c1117]/80 backdrop-blur-xl" role="navigation" aria-label="Main navigation">
      <div className="container relative mx-auto flex h-14 items-center justify-between px-3 sm:h-16 sm:px-4">
        <Link to="/" className="group flex items-center gap-2 font-bold tracking-tighter sm:gap-2.5 sm:text-xl" aria-label="Aura - Home">
          <AnimatedLogo className="shadow-lg shadow-teal-900/40" />
          <span className="hidden flex-col leading-tight min-[350px]:flex">
            <span className="font-[family-name:var(--font-display)] font-extrabold tracking-tight text-white">Aura</span>
            <span className="text-[8px] font-medium tracking-wide text-white/40 sm:text-[9px]">AI-based Unified Rehearsal Assistant</span>
          </span>
        </Link>

        <div className="absolute left-1/2 hidden -translate-x-1/2 items-center gap-8 lg:flex">
          {NAV_LINKS.map((link) =>
            renderNavLink(link, 'text-sm font-medium text-white/55 transition-colors hover:text-teal-300'),
          )}
        </div>

        <div className="flex items-center gap-1 sm:gap-2 lg:gap-3">
          {user ? (
            <>
              <Link to="/dashboard">
                <Button variant="ghost" size="sm" className="gap-2 px-2 text-white/70 hover:bg-white/10 hover:text-teal-300 sm:px-3" aria-label="Go to dashboard">
                  <LayoutDashboard className="h-4 w-4" />
                  <span className="hidden sm:inline">Dashboard</span>
                </Button>
              </Link>
              {isAdmin && (
                <Link to="/admin" onMouseEnter={warmAdmin} onFocus={warmAdmin}>
                  <Button variant="ghost" size="sm" className="gap-2 px-2 text-teal-300 hover:bg-white/10 hover:text-teal-200 sm:px-3" aria-label="Open admin panel">
                    <Shield className="h-4 w-4" />
                    <span className="hidden sm:inline">Admin</span>
                  </Button>
                </Link>
              )}
              <Link to="/profile">
                <Button variant="outline" size="icon" className="flex h-9 w-9 items-center justify-center rounded-full border-white/15 bg-transparent text-white/70 hover:bg-white/10" aria-label="Go to profile">
                  <UserCircle className="h-5 w-5" />
                </Button>
              </Link>
              <AlertDialog>
                <AlertDialogTrigger
                  render={
                    <Button variant="ghost" size="icon" className="cursor-pointer text-white/40 transition-colors hover:text-red-400" aria-label="Sign out">
                      <LogOut className="h-4 w-4" />
                    </Button>
                  }
                />
                <AlertDialogContent className="max-w-sm rounded-2xl border border-white/10 bg-[#151b24] text-white">
                  <AlertDialogHeader>
                    <AlertDialogTitle className="text-lg font-bold text-white">Confirm Sign Out</AlertDialogTitle>
                    <AlertDialogDescription className="text-sm text-white/50">
                      Are you sure you want to sign out? You will need to log back in to access your dashboard.
                    </AlertDialogDescription>
                  </AlertDialogHeader>
                  <AlertDialogFooter className="mt-4 gap-3 sm:gap-3">
                    <AlertDialogCancel className="cursor-pointer border-white/15 bg-transparent text-white/70 hover:bg-white/10">Cancel</AlertDialogCancel>
                    <AlertDialogAction onClick={handleLogout} className="cursor-pointer border-0 bg-red-600 text-white hover:bg-red-700">Sign Out</AlertDialogAction>
                  </AlertDialogFooter>
                </AlertDialogContent>
              </AlertDialog>
            </>
          ) : (
            <>
              <Link to="/login">
                <Button variant="ghost" size="sm" className="font-medium text-white/70 hover:bg-white/10 hover:text-white">Login</Button>
              </Link>
              <Link to="/signup">
                <Button size="sm" className="border-0 bg-teal-400 font-medium text-slate-950 shadow-md shadow-teal-900/30 hover:bg-teal-300">
                  Get Started
                </Button>
              </Link>
            </>
          )}

          <Button
            type="button"
            variant="ghost"
            size="icon"
            className="text-white/70 hover:bg-white/10 hover:text-teal-300 lg:hidden"
            aria-label={mobileOpen ? 'Close menu' : 'Open menu'}
            aria-expanded={mobileOpen}
            aria-controls="mobile-nav-menu"
            onClick={() => setMobileOpen((open) => !open)}
          >
            {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </Button>
        </div>
      </div>

      {mobileOpen && (
        <div id="mobile-nav-menu" className="border-t border-white/10 bg-[#0c1117]/95 px-4 py-4 shadow-lg backdrop-blur-xl lg:hidden">
          <div className="mx-auto flex max-w-lg flex-col gap-1">
            {NAV_LINKS.map((link) =>
              renderNavLink(link, 'rounded-xl px-3 py-3 text-sm font-semibold text-white/80 transition-colors hover:bg-white/10 hover:text-teal-300'),
            )}
            {user && (
              <Link to="/interview/setup" onClick={() => setMobileOpen(false)} className="mt-2 rounded-xl bg-teal-400 px-3 py-3 text-center text-sm font-bold text-slate-950">
                Start practice
              </Link>
            )}
          </div>
        </div>
      )}

      <div className="nav-glow-line" />
    </nav>
  );
}
