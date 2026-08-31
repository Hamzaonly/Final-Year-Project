import React, { useState, useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { useAuth } from '@/src/lib/auth';
import { useNavigate } from 'react-router-dom';
import { Mail, CheckCircle2, AlertCircle, Loader2, RefreshCw, LogOut } from 'lucide-react';
import { auth } from '@/src/lib/firebase';

function mapVerificationError(message: string): string {
  if (message.includes('too-many-requests')) return 'Too many verification emails were requested. Please wait and try again.';
  if (message.includes('network-request-failed')) return 'Network error. Please check your connection and try again.';
  if (message.includes('unauthorized-domain')) return 'This website domain is not authorized in Firebase Authentication.';
  if (message.includes('no-current-user')) return 'Your session has expired. Please log in again.';
  return message || 'Failed to send verification email.';
}

export default function VerifyEmail() {
  const { user, signOut, sendVerificationEmail } = useAuth();
  const navigate = useNavigate();
  
  const [checking, setChecking] = useState(false);
  const [resending, setResending] = useState(false);
  const [cooldown, setCooldown] = useState(0);
  const [message, setMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  
  const pollIntervalRef = useRef<NodeJS.Timeout | null>(null);

  // Auto redirect if already verified
  useEffect(() => {
    if (user?.emailVerified) {
      navigate('/dashboard');
    }
  }, [user, navigate]);

  // Set up 3-second polling to auto-detect verification
  useEffect(() => {
    if (!user || user.emailVerified) return;

    pollIntervalRef.current = setInterval(async () => {
      try {
        await auth.currentUser?.reload();
        if (auth.currentUser?.emailVerified) {
          clearInterval(pollIntervalRef.current!);
          navigate('/dashboard');
        }
      } catch (err) {
        console.error("Error checking verification state:", err);
      }
    }, 3000);

    return () => {
      if (pollIntervalRef.current) {
        clearInterval(pollIntervalRef.current);
      }
    };
  }, [user, navigate]);

  // Cooldown timer for resend
  useEffect(() => {
    if (cooldown > 0) {
      const timer = setTimeout(() => setCooldown(cooldown - 1), 1000);
      return () => clearTimeout(timer);
    }
  }, [cooldown]);

  const handleCheckStatus = async () => {
    setChecking(true);
    setMessage(null);
    try {
      await auth.currentUser?.reload();
      if (auth.currentUser?.emailVerified) {
        navigate('/dashboard');
      } else {
        setMessage({ type: 'error', text: 'Email is not verified yet. Please check your inbox or spam folder.' });
      }
    } catch (err: any) {
      setMessage({ type: 'error', text: err.message || 'Failed to check verification status.' });
    } finally {
      setChecking(false);
    }
  };

  const handleResend = async () => {
    if (cooldown > 0) return;
    setResending(true);
    setMessage(null);
    try {
      await sendVerificationEmail();
      setMessage({ type: 'success', text: 'Verification link resent successfully!' });
      setCooldown(60); // 60 seconds cooldown
    } catch (err: unknown) {
      const errorMessage = err instanceof Error ? err.message : '';
      setMessage({ type: 'error', text: mapVerificationError(errorMessage) });
    } finally {
      setResending(false);
    }
  };

  const handleLogout = async () => {
    await signOut();
    navigate('/login');
  };

  return (
    <div className="flex flex-col items-center justify-center py-12 min-h-[70vh]">
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.4 }}
        className="w-full max-w-md"
      >
        <Card className="p-8 bg-[#151b24] border-white/10 shadow-xl shadow-black/40 text-center relative overflow-hidden">
          {/* Top Decorative bar */}
          <div className="absolute top-0 left-0 right-0 h-1.5 bg-gradient-to-r from-teal-400 via-sky-400 to-teal-300" />
          
          <div className="flex flex-col items-center gap-4 mb-6 mt-2">
            {/* Animated mail icon wrapper */}
            <motion.div
              animate={{ 
                y: [0, -8, 0],
              }}
              transition={{ 
                repeat: Infinity,
                duration: 2.5,
                ease: "easeInOut"
              }}
              className="w-16 h-16 bg-teal-400/10 rounded-2xl flex items-center justify-center text-teal-400 shadow-md shadow-teal-900/40 border border-teal-400/20"
            >
              <Mail className="w-8 h-8" />
            </motion.div>

            <h1 className="text-2xl font-bold tracking-tight text-white">Verify Your Email</h1>
            <p className="text-white/50 text-sm max-w-xs leading-relaxed">
              We sent a verification link to <span className="font-semibold text-white break-all">{user?.email}</span>. Please click the link to activate your account.
            </p>
          </div>

          <AnimatePresence mode="wait">
            {message && (
              <motion.div
                initial={{ opacity: 0, height: 0 }}
                animate={{ opacity: 1, height: 'auto' }}
                exit={{ opacity: 0, height: 0 }}
                className={`p-4 mb-6 rounded-xl text-xs font-medium border text-left flex items-start gap-3 ${
                  message.type === 'success' 
                    ? 'bg-emerald-500/10 border-emerald-500/20 text-emerald-300' 
                    : 'bg-amber-500/10 border-amber-500/20 text-amber-300'
                }`}
              >
                {message.type === 'success' ? (
                  <CheckCircle2 className="w-4 h-4 mt-0.5 shrink-0" />
                ) : (
                  <AlertCircle className="w-4 h-4 mt-0.5 shrink-0" />
                )}
                <span>{message.text}</span>
              </motion.div>
            )}
          </AnimatePresence>

          <div className="space-y-4">
            <Button
              onClick={handleCheckStatus}
              disabled={checking}
              className="w-full bg-teal-400 hover:bg-teal-300 text-slate-950 font-semibold h-12 flex items-center justify-center gap-2 shadow-lg shadow-teal-900/40 transition-all"
            >
              {checking ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <RefreshCw className="w-4 h-4" />
              )}
              {checking ? 'Checking status...' : 'Check Verification Status'}
            </Button>

            <div className="flex flex-col sm:flex-row gap-3 pt-2">
              <Button
                variant="outline"
                onClick={handleResend}
                disabled={resending || cooldown > 0}
                className="flex-1 border-white/15 text-white/70 hover:bg-white/10 h-11 text-xs"
              >
                {resending ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin mr-1.5" />
                ) : null}
                {cooldown > 0 
                  ? `Resend link in ${cooldown}s` 
                  : 'Resend verification link'}
              </Button>

              <Button
                variant="ghost"
                onClick={handleLogout}
                className="border border-transparent hover:bg-red-500/10 text-white/50 hover:text-red-400 h-11 text-xs flex items-center justify-center gap-1.5"
              >
                <LogOut className="w-3.5 h-3.5" />
                Log Out
              </Button>
            </div>
          </div>

          <div className="mt-8 pt-6 border-t border-white/10 flex items-center justify-center gap-2">
            <div className="w-2 h-2 bg-teal-400 rounded-full animate-ping" />
            <span className="text-xs text-white/40 font-medium">Checking verification in background...</span>
          </div>
        </Card>
      </motion.div>
    </div>
  );
}
