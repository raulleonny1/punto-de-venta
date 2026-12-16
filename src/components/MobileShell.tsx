"use client";

import type { ReactNode } from "react";
import { BottomNav } from "./BottomNav";

export function MobileShell({
  children,
  showNav = true,
}: {
  children: ReactNode;
  showNav?: boolean;
}) {
  return (
    <div className="mobile-shell" suppressHydrationWarning>
      <div className={showNav ? "safe-bottom" : ""} suppressHydrationWarning>
        {children}
      </div>
      {showNav ? <BottomNav /> : null}
    </div>
  );
}
