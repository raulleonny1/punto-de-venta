"use client";

import { useEffect, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/context/AuthContext";

export function AuthGuard({ children }: { children: ReactNode }) {
  const { user, loading, configured } = useAuth();
  const router = useRouter();

  useEffect(() => {
    if (loading) return;
    if (!configured || !user) {
      router.replace("/login");
    }
  }, [user, loading, configured, router]);

  if (loading) {
    return (
      <div className="flex min-h-dvh items-center justify-center bg-bg">
        <div className="h-10 w-10 animate-pulse rounded-full bg-accent/20" />
      </div>
    );
  }

  if (!configured || !user) {
    return (
      <div className="flex min-h-dvh items-center justify-center bg-bg">
        <div className="h-10 w-10 animate-pulse rounded-full bg-accent/20" />
      </div>
    );
  }

  return <>{children}</>;
}
