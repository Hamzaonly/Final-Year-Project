
import React, { useState, useEffect } from 'react';
import { motion } from 'framer-motion';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Card } from '@/components/ui/card';
import { Link, useNavigate } from 'react-router-dom';
import { Rocket, Mail, Lock, AlertCircle } from 'lucide-react';
import { useAuth } from '@/src/lib/auth';

export default function Login() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const navigate = useNavigate();
  const { user, signInWithEmail, signInWithGoogle } = useAuth();

  useEffect(() => {
    if (user) {
      navigate('/dashboard');
    }
  }, [user, navigate]);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      await signInWithEmail(email, password);
      navigate('/dashboard');
    } catch (err: any) {
      console.error(err);
      setError(err.message || 'Failed to login');
    } finally {
      setLoading(false);
    }
  };

  const handleGoogleLogin = async () => {
    setError('');
    try {
      await signInWithGoogle();
      navigate('/dashboard');
    } catch (err: any) {
      console.error(err);
      setError(err.message || 'Google login failed');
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
            <h1 className="text-2xl font-bold tracking-tight text-white">Welcome Back</h1>
            <p className="text-white/50 text-sm">Enter your credentials to continue</p>
          </div>

          <form onSubmit={handleLogin} className="space-y-4">
            {error && (
              <div className="bg-red-500/10 text-red-400 p-3 rounded-lg text-xs flex items-center gap-2 border border-red-500/20">
                <AlertCircle className="w-4 h-4" />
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
                />
              </div>
            </div>
            <div className="space-y-2 text-left">
              <div className="relative">
                <Lock className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-white/35" />
                <Input 
                  type="password" 
                  placeholder="Password" 
                  className="bg-white/5 border-white/10 pl-10 focus:border-teal-400 transition-colors text-white placeholder:text-white/35"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  disabled={loading}
                  required
                  aria-label="Password"
                />
              </div>
            </div>
            <div className="flex justify-end">
              <Link to="/forgot-password" className="text-xs text-teal-400 hover:underline font-medium">
                Forgot Password?
              </Link>
            </div>
            <Button type="submit" disabled={loading} className="w-full bg-teal-400 hover:bg-teal-300 text-slate-950 font-semibold h-11 transition-all">
              {loading ? 'Logging in...' : 'Login'}
            </Button>
          </form>

          <div className="relative my-6">
            <div className="absolute inset-0 flex items-center">
              <div className="w-full border-t border-white/10"></div>
            </div>
            <div className="relative flex justify-center text-xs uppercase">
              <span className="bg-[#151b24] px-2 text-white/35 font-bold tracking-widest">Or continue with</span>
            </div>
          </div>

          <Button 
            variant="outline" 
            onClick={handleGoogleLogin}
            disabled={loading}
            className="w-full border-white/10 text-white/65 hover:bg-white/[0.04] hover:text-white h-11 transition-all"
          >
            <img src="https://www.gstatic.com/firebasejs/ui/2.0.0/images/auth/google.svg" className="w-5 h-5 mr-2" alt="Google" />
            Google
          </Button>

          <div className="mt-6 text-center text-sm text-white/50">
            Don't have an account?{' '}
            <Link to="/signup" className="text-teal-400 hover:underline font-medium">
              Create an account
            </Link>
          </div>
        </Card>
      </motion.div>
    </div>
  );
}
