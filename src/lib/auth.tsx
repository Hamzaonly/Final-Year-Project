
import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { 
  User,
  onAuthStateChanged,
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  signInWithPopup,
  signOut as firebaseSignOut,
  updateProfile,
  sendEmailVerification
} from 'firebase/auth';
import { doc, setDoc, getDoc, serverTimestamp } from 'firebase/firestore';
import { auth, googleProvider, db } from './firebase';

interface AuthContextType {
  user: User | null;
  loading: boolean;
  isAdmin: boolean;
  refreshAdminStatus: () => Promise<boolean>;
  signInWithGoogle: () => Promise<void>;
  signOut: () => Promise<void>;
  signUpWithEmail: (email: string, password: string, fullName: string) => Promise<void>;
  signInWithEmail: (email: string, password: string) => Promise<void>;
  sendVerificationEmail: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | null>(null);

function adminEmailAllowlist(): Set<string> {
  return new Set(
    String(import.meta.env.VITE_ADMIN_EMAILS || '')
      .split(',')
      .map((email) => email.trim().toLowerCase())
      .filter(Boolean),
  );
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const [isAdmin, setIsAdmin] = useState(false);

  const refreshAdminStatus = useCallback(async () => {
    const current = auth.currentUser;
    if (!current) {
      setIsAdmin(false);
      return false;
    }

    try {
      const token = await current.getIdTokenResult(true);
      const claimAdmin = token.claims.admin === true;
      const emailAdmin = Boolean(current.email) && adminEmailAllowlist().has(current.email!.toLowerCase());
      const next = claimAdmin || emailAdmin;
      setIsAdmin(next);
      return next;
    } catch {
      setIsAdmin(false);
      return false;
    }
  }, []);

  // Restore user from Firebase on mount & track auth changes
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (firebaseUser) => {
      setUser(firebaseUser);
      if (firebaseUser) {
        try {
          const token = await firebaseUser.getIdTokenResult();
          const claimAdmin = token.claims.admin === true;
          const emailAdmin = Boolean(firebaseUser.email) && adminEmailAllowlist().has(firebaseUser.email!.toLowerCase());
          setIsAdmin(claimAdmin || emailAdmin);
        } catch {
          setIsAdmin(false);
        }
      } else {
        setIsAdmin(false);
      }
      setLoading(false);
    });
    return unsubscribe;
  }, []);

  // Firebase sign-up with email/password
  const signUpWithEmail = async (email: string, password: string, fullName: string) => {
    setLoading(true);
    try {
      const userCredential = await createUserWithEmailAndPassword(auth, email, password);
      const firebaseUser = userCredential.user;

      // Send this immediately after account creation. Profile setup must not be
      // able to prevent the verification email from being requested.
      await sendEmailVerification(firebaseUser);

      // Update Auth Profile displayName
      await updateProfile(firebaseUser, { displayName: fullName });

      // Save profile to Firestore 'users' collection (100 credits ≈ 50 min practice)
      await setDoc(doc(db, 'users', firebaseUser.uid), {
        fullName,
        email,
        credits: 100,
        creditsUsed: 0,
        createdAt: serverTimestamp()
      });
    } catch (error) {
      console.error("Error signing up", error);
      throw error;
    } finally {
      setLoading(false);
    }
  };

  // Send verification email to the currently logged in user
  const sendVerificationEmail = async () => {
    if (!auth.currentUser) {
      throw new Error('auth/no-current-user');
    }
    await sendEmailVerification(auth.currentUser);
  };

  // Firebase sign-in with email/password
  const signInWithEmail = async (email: string, password: string) => {
    setLoading(true);
    try {
      await signInWithEmailAndPassword(auth, email, password);
    } catch (error) {
      console.error("Error signing in", error);
      throw error;
    } finally {
      setLoading(false);
    }
  };

  // Firebase Google sign-in
  const signInWithGoogle = async () => {
    setLoading(true);
    try {
      const userCredential = await signInWithPopup(auth, googleProvider);
      const firebaseUser = userCredential.user;
      
      // Check if user document already exists in Firestore. If not, create it!
      const userDocRef = doc(db, 'users', firebaseUser.uid);
      const userDoc = await getDoc(userDocRef);
      if (!userDoc.exists()) {
        await setDoc(userDocRef, {
          fullName: firebaseUser.displayName || firebaseUser.email?.split('@')[0] || 'Google User',
          email: firebaseUser.email || '',
          credits: 100,
          creditsUsed: 0,
          createdAt: serverTimestamp()
        });
      }
    } catch (error) {
      console.error("Error signing in with Google", error);
      throw error;
    } finally {
      setLoading(false);
    }
  };

  const signOut = async () => {
    try {
      await firebaseSignOut(auth);
    } catch (error) {
      console.error("Error signing out", error);
    }
  };

  return (
    <AuthContext.Provider value={{
      user,
      loading,
      isAdmin,
      refreshAdminStatus,
      signInWithGoogle,
      signOut,
      signUpWithEmail,
      signInWithEmail,
      sendVerificationEmail,
    }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
}
