
import React, { useState, useEffect, useRef } from 'react';
import { motion } from 'framer-motion';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Card } from '@/components/ui/card';
import { Link, useNavigate } from 'react-router-dom';
import { Rocket, Mail, Lock, User as UserIcon, AlertCircle } from 'lucide-react';
import { useAuth } from '@/src/lib/auth';

function mapFirebaseError(message: string): string {
  if (message.includes('email-already-in-use')) return 'An account with this email already exists.';
  if (message.includes('invalid-email')) return 'Please enter a valid email address.';
  if (message.includes('weak-password')) return 'Password must be at least 6 characters.';
  if (message.includes('too-many-requests')) return 'Too many attempts. Please try again later.';
  if (message.includes('network-request-failed')) return 'Network error. Please check your connection.';
  if (message.includes('operation-not-allowed')) return 'Email/password signup is not enabled in Firebase Authentication.';
  if (message.includes('unauthorized-domain')) return 'This website domain is not authorized in Firebase Authentication.';
  return message;
}

export default function Signup() {
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const signupInProgressRef = useRef(false);
  const navigate = useNavigate();
  const { user, signUpWithEmail, signInWithGoogle } = useAuth();

  useEffect(() => {
    if (user && !signupInProgressRef.current) {
      navigate(user.emailVerified ? '/dashboard' : '/verify-email');
    }
  }, [user, navigate]);

  const handleSignup = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    // Client-side validation
    if (fullName.trim().length < 2) {
      setError('Full name must be at least 2 characters.');
      return;
    }
    if (password.length < 6) {
      setError('Password must be at least 6 characters.');
      return;
    }
    if (password !== confirmPassword) {
      setError('Passwords do not match.');
      return;
    }

    signupInProgressRef.current = true;
    setLoading(true);
    try {
      await signUpWithEmail(email, password, fullName.trim());
      navigate('/verify-email');
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Failed to create account';
      setError(mapFirebaseError(message));
    } finally {
      signupInProgressRef.current = false;
      setLoading(false);
    }
  };

  const handleGoogleLogin = async () => {
    setError('');
    try {
      await signInWithGoogle();
      navigate('/dashboard');
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Google login failed';
      setError(mapFirebaseError(message));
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
            <div className="w-12 h-12 bg-teal-400 rounded-2xl flex items-center justify-center rotate-12 mb-2 shadow-lg shadow-teal-900/40">
              <Rocket className="w-6 h-6 text-slate-950" />
            </div>
            <h1 className="text-2xl font-bold tracking-tight text-white">Create Account</h1>
            <p className="text-white/50 text-sm">Join modern interview prep platform</p>
          </div>

          <form onSubmit={handleSignup} className="space-y-4">
            {error && (
              <div className="bg-red-500/10 text-red-400 p-3 rounded-lg text-xs flex items-center gap-2 border border-red-500/20">
                <AlertCircle className="w-4 h-4 flex-shrink-0" />
                {error}
              </div>
            )}
            <div className="space-y-2 text-left">
              <div className="relative">
                <UserIcon className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-white/35" />
                <Input 
                  placeholder="Full Name" 
                  className="bg-white/5 border-white/10 pl-10 focus:border-teal-400 transition-colors text-white placeholder:text-white/35"
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  disabled={loading}
                  required
                  minLength={2}
                  aria-label="Full name"
                />
              </div>
            </div>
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
            <div className="space-y-2 text-left">
              <div className="relative">
                <Lock className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-white/35" />
                <Input 
                  type="password" 
                  placeholder="Create Password (min. 6 chars)" 
                  className="bg-white/5 border-white/10 pl-10 focus:border-teal-400 transition-colors text-white placeholder:text-white/35"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  disabled={loading}
                  required
                  minLength={6}
                  aria-label="Password"
                />
              </div>
            </div>
            <div className="space-y-2 text-left">
              <div className="relative">
                <Lock className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-white/35" />
                <Input 
                  type="password" 
                  placeholder="Confirm Password" 
                  className={`bg-white/5 border-white/10 pl-10 focus:border-teal-400 transition-colors text-white placeholder:text-white/35 ${
                    confirmPassword && password !== confirmPassword ? 'border-red-500/40 focus:border-red-400' : ''
                  }`}
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  disabled={loading}
                  required
                  minLength={6}
                  aria-label="Confirm password"
                />
              </div>
              {confirmPassword && password !== confirmPassword && (
                <p className="text-[11px] text-red-400 font-medium pl-1">Passwords do not match</p>
              )}
            </div>
            <Button type="submit" disabled={loading} className="w-full bg-teal-400 hover:bg-teal-300 text-slate-950 font-semibold h-11 transform hover:shadow-lg shadow-teal-900/40 transition-all">
              {loading ? 'Creating account...' : 'Join Now'}
            </Button>
          </form>

          <div className="relative my-6">
            <div className="absolute inset-0 flex items-center">
              <div className="w-full border-t border-white/10"></div>
            </div>
            <div className="relative flex justify-center text-xs uppercase">
              <span className="bg-[#151b24] px-2 text-white/35 font-bold tracking-widest">Or join with</span>
            </div>
          </div>

          <Button 
            variant="outline" 
            onClick={handleGoogleLogin}
            disabled={loading}
            className="w-full border-white/10 text-white/65 hover:bg-white/[0.04] hover:text-white h-11 transition-all"
            aria-label="Sign up with Google"
          >
            <img src="https://www.gstatic.com/firebasejs/ui/2.0.0/images/auth/google.svg" className="w-5 h-5 mr-2" alt="Google" />
            Google
          </Button>

          <div className="mt-6 text-center text-sm text-white/50">
            Already have an account?{' '}
            <Link to="/login" className="text-teal-400 hover:underline font-medium">
              Login here
            </Link>
          </div>
        </Card>
      </motion.div>
    </div>
  );
}
