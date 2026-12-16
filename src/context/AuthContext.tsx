"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import {
  onAuthStateChanged,
  signInWithEmailAndPassword,
  signOut as firebaseSignOut,
  type User,
} from "firebase/auth";
import { doc, getDoc, setDoc } from "firebase/firestore";
import { getDb, getFirebaseAuth } from "@/lib/firebase";
import type { AppUser, UserRole } from "@/lib/types";

type AuthContextValue = {
  user: User | null;
  profile: AppUser | null;
  loading: boolean;
  configured: boolean;
  login: (email: string, password: string) => Promise<void>;
  logout: () => Promise<void>;
  isAdmin: boolean;
  isCashier: boolean;
  isSeller: boolean;
  canCharge: boolean;
};

const AuthContext = createContext<AuthContextValue | null>(null);

async function ensureProfile(user: User): Promise<AppUser> {
  const ref = doc(getDb(), "users", user.uid);
  const snap = await getDoc(ref);
  if (snap.exists()) {
    const data = snap.data();
    return {
      uid: user.uid,
      email: data.email ?? user.email ?? "",
      name: data.name ?? user.email?.split("@")[0] ?? "Usuario",
      role: (data.role as UserRole) ?? "cashier",
      createdAt: data.createdAt ?? Date.now(),
    };
  }

  const profile: AppUser = {
    uid: user.uid,
    email: user.email ?? "",
    name: user.email?.split("@")[0] ?? "Admin",
    role: "admin",
    createdAt: Date.now(),
  };
  await setDoc(ref, profile);
  return profile;
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<AppUser | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let unsub: (() => void) | undefined;
    const timeout = window.setTimeout(() => setLoading(false), 4000);

    try {
      unsub = onAuthStateChanged(getFirebaseAuth(), async (next) => {
        setUser(next);
        if (next) {
          try {
            const p = await ensureProfile(next);
            setProfile(p);
          } catch {
            setProfile(null);
          }
        } else {
          setProfile(null);
        }
        setLoading(false);
        window.clearTimeout(timeout);
      });
    } catch {
      setLoading(false);
      window.clearTimeout(timeout);
    }

    return () => {
      window.clearTimeout(timeout);
      unsub?.();
    };
  }, []);

  const login = useCallback(async (email: string, password: string) => {
    await signInWithEmailAndPassword(getFirebaseAuth(), email, password);
  }, []);

  const logout = useCallback(async () => {
    await firebaseSignOut(getFirebaseAuth());
  }, []);

  const value = useMemo<AuthContextValue>(() => {
    const role = profile?.role;
    return {
      user,
      profile,
      loading,
      configured: true,
      login,
      logout,
      isAdmin: role === "admin",
      isCashier: role === "cashier",
      isSeller: role === "seller",
      canCharge: role === "admin" || role === "cashier",
    };
  }, [user, profile, loading, login, logout]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth debe usarse dentro de AuthProvider");
  return ctx;
}
