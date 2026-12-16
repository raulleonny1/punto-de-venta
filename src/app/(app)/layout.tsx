"use client";

import { AuthGuard } from "@/components/AuthGuard";
import { MobileShell } from "@/components/MobileShell";

export default function AppLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <AuthGuard>
      <MobileShell>{children}</MobileShell>
    </AuthGuard>
  );
}
