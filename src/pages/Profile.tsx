import React, { useState, useEffect } from 'react';
import { motion } from 'framer-motion';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Card } from '@/components/ui/card';
import { Label } from '@/components/ui/label';
import { Link } from 'react-router-dom';
import { UserCircle, Mail, Save, CheckCircle2, AlertCircle, ArrowLeft, Calendar } from 'lucide-react';
import { useAuth } from '@/src/lib/auth';
import { doc, getDoc, updateDoc } from 'firebase/firestore';
import { updateProfile } from 'firebase/auth';
import { db } from '@/src/lib/firebase';

export default function Profile() {
  const { user } = useAuth();
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [createdAt, setCreatedAt] = useState('');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [success, setSuccess] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    async function fetchProfile() {
      if (!user) return;
      setLoading(true);
      try {
        const profileDoc = await getDoc(doc(db, 'users', user.uid));
        if (profileDoc.exists()) {
          const data = profileDoc.data();
          setFullName(data.fullName || user.displayName || '');
          setEmail(data.email || user.email || '');
          if (data.createdAt) {
            const date = typeof data.createdAt.toDate === 'function'
              ? data.createdAt.toDate()
              : new Date(data.createdAt);
            setCreatedAt(date.toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' }));
          }
        } else {
          setFullName(user.displayName || '');
          setEmail(user.email || '');
        }
      } catch (err) {
        setFullName(user.displayName || '');
        setEmail(user.email || '');
      } finally {
        setLoading(false);
      }
    }
    fetchProfile();
  }, [user]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;

    setError('');
    setSuccess('');
    setSaving(true);

    try {
      // Update Firebase Auth profile
      await updateProfile(user, { displayName: fullName });

      // Update Firestore document
      const userDocRef = doc(db, 'users', user.uid);
      const userDoc = await getDoc(userDocRef);
      if (userDoc.exists()) {
        await updateDoc(userDocRef, { fullName });
      }

      setSuccess('Profile updated successfully!');
      setTimeout(() => setSuccess(''), 3000);
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Failed to update profile';
      setError(message);
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[60vh] gap-4">
        <div className="w-10 h-10 border-4 border-teal-400 border-t-transparent rounded-full animate-spin" />
        <p className="text-white/50 font-medium animate-pulse">Loading profile...</p>
      </div>
    );
  }

  return (
    <div className="max-w-2xl mx-auto py-8">
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.4 }}
      >
        <div className="flex items-center gap-4 mb-8">
          <Link to="/dashboard">
            <Button variant="outline" size="icon" className="border-white/15 bg-transparent text-white/70 hover:bg-white/10 shadow-sm shadow-black/40 rounded-xl" aria-label="Back to dashboard">
              <ArrowLeft className="w-4 h-4" />
            </Button>
          </Link>
          <div>
            <h1 className="text-3xl font-bold tracking-tight text-white">My Profile</h1>
            <p className="text-white/50 text-sm">Manage your account information</p>
          </div>
        </div>

        <Card className="p-8 bg-[#151b24] border-white/10 shadow-xl shadow-black/40 rounded-2xl">
          {/* Avatar header */}
          <div className="flex flex-col items-center gap-3 mb-8 pb-6 border-b border-white/10">
            <div className="w-20 h-20 rounded-full bg-gradient-to-br from-teal-400 to-teal-500 flex items-center justify-center text-slate-950 shadow-lg shadow-teal-900/40">
              <span className="text-2xl font-black">
                {fullName ? fullName.charAt(0).toUpperCase() : 'U'}
              </span>
            </div>
            <div className="text-center">
              <h2 className="text-xl font-bold text-white">{fullName || 'User'}</h2>
              <p className="text-white/50 text-sm">{email}</p>
            </div>
            {createdAt && (
              <div className="flex items-center gap-1.5 text-xs text-white/40">
                <Calendar className="w-3.5 h-3.5" />
                Member since {createdAt}
              </div>
            )}
          </div>

          <form onSubmit={handleSave} className="space-y-6">
            {success && (
              <div className="bg-emerald-500/10 text-emerald-300 p-3 rounded-lg text-xs flex items-center gap-2 border border-emerald-500/20">
                <CheckCircle2 className="w-4 h-4 flex-shrink-0" />
                {success}
              </div>
            )}
            {error && (
              <div className="bg-red-500/10 text-red-400 p-3 rounded-lg text-xs flex items-center gap-2 border border-red-500/20">
                <AlertCircle className="w-4 h-4 flex-shrink-0" />
                {error}
              </div>
            )}

            <div className="space-y-2">
              <Label htmlFor="fullName" className="text-white/70 font-semibold flex items-center gap-2">
                <UserCircle className="w-4 h-4 text-teal-400" />
                Full Name
              </Label>
              <Input
                id="fullName"
                placeholder="Your full name"
                className="bg-white/5 border-white/10 h-11 focus:border-teal-400 transition-colors text-white placeholder:text-white/40"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                disabled={saving}
                required
                aria-label="Full name"
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="email" className="text-white/70 font-semibold flex items-center gap-2">
                <Mail className="w-4 h-4 text-teal-400" />
                Email Address
              </Label>
              <Input
                id="email"
                type="email"
                className="bg-white/[0.03] border-white/10 h-11 text-white/50 cursor-not-allowed"
                value={email}
                disabled
                aria-label="Email address (cannot be changed)"
              />
              <p className="text-[10px] text-white/40">Email address cannot be changed.</p>
            </div>

            <div className="pt-2">
              <Button
                type="submit"
                disabled={saving}
                className="w-full bg-teal-400 hover:bg-teal-300 text-slate-950 font-semibold h-11 transition-all gap-2"
              >
                <Save className="w-4 h-4" />
                {saving ? 'Saving...' : 'Save Changes'}
              </Button>
            </div>
          </form>
        </Card>
      </motion.div>
    </div>
  );
}
