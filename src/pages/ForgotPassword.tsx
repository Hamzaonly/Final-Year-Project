
import React, { useState } from 'react';
import { motion } from 'framer-motion';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Card } from '@/components/ui/card';
import { Link } from 'react-router-dom';
import { Mail, ArrowLeft, AlertCircle, CheckCircle2 } from 'lucide-react';
import { sendPasswordResetEmail } from 'firebase/auth';
import { auth } from '@/src/lib/firebase';

export default function ForgotPassword() {
  const [email, setEmail] = useState('');
  const [error, setError] = useState('');
  const [success, setSuccess] = useState(false);
  const [loading, setLoading] = useState(false);

  const handleReset = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSuccess(false);
    setLoading(true);

    try {
      await sendPasswordResetEmail(auth, email);
      setSuccess(true);
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Failed to send reset email';
      if (message.includes('user-not-found') || message.includes('invalid-email')) {
        setError('No account found with this email address.');
      } else if (message.includes('too-many-requests')) {
        setError('Too many requests. Please try again in a few minutes.');
      } else {
        setError(message);
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex flex-col items-center justify-center py-12 min-h-[70vh]">
      <motion.div
        initial={{ opacity: 0, scale: 0.95 }}
        animate={{ opacity: 1, scale: 1 }}
        transition={{ duration: 0.3 }}
        className="w-full max-w-md"
      >
        <Card className="p-8 bg-[#151b24] border-white/10 shadow-xl shadow-black/40">
          <div className="flex flex-col items-center gap-2 mb-8">
            <div className="w-12 h-12 bg-teal-400 rounded-2xl flex items-center justify-center mb-2 shadow-lg shadow-teal-900/40">
              <Mail className="w-6 h-6 text-slate-950" />
            </div>
            <h1 className="text-2xl font-bold tracking-tight text-white">Reset Password</h1>
            <p className="text-white/50 text-sm text-center">
              Enter your email address and we'll send you a link to reset your password.
            </p>
          </div>

          {success ? (
            <div className="flex flex-col items-center gap-4 text-center">
              <div className="w-14 h-14 rounded-full bg-emerald-500/10 flex items-center justify-center">
                <CheckCircle2 className="w-7 h-7 text-emerald-400" />
              </div>
              <div>
                <h3 className="text-lg font-bold text-white mb-1">Check Your Email</h3>
                <p className="text-white/50 text-sm">
                  We've sent a password reset link to <strong className="text-white/65">{email}</strong>. 
                  Please check your inbox and spam folder.
                </p>
              </div>
              <Link to="/login" className="mt-2">
                <Button className="bg-teal-400 hover:bg-teal-300 text-slate-950 font-semibold h-11 px-8">
                  <ArrowLeft className="w-4 h-4 mr-2" />
                  Back to Login
                </Button>
              </Link>
            </div>
          ) : (
            <form onSubmit={handleReset} className="space-y-4">
              {error && (
                <div className="bg-red-500/10 text-red-400 p-3 rounded-lg text-xs flex items-center gap-2 border border-red-500/20">
                  <AlertCircle className="w-4 h-4 flex-shrink-0" />
                  {error}
                </div>
              )}
              <div className="space-y-2 text-left">
                <div className="relative">
                  <Mail className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-white/35" />
                  <Input
                    type="email"
                    placeholder="Email address"
                    className="bg-white/5 border-white/10 pl-10 focus:border-teal-400 transition-colors text-white placeholder:text-white/35"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    disabled={loading}
                    required
                    aria-label="Email address"
                  />
                </div>
              </div>
              <Button
                type="submit"
                disabled={loading}
                className="w-full bg-teal-400 hover:bg-teal-300 text-slate-950 font-semibold h-11 transition-all"
              >
                {loading ? 'Sending...' : 'Send Reset Link'}
              </Button>
            </form>
          )}

          {!success && (
            <div className="mt-6 text-center text-sm text-white/50">
              Remember your password?{' '}
              <Link to="/login" className="text-teal-400 hover:underline font-medium">
                Back to Login
              </Link>
            </div>
          )}
        </Card>
      </motion.div>
    </div>
  );
}
