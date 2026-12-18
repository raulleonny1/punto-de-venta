"use client";

import type { ReactNode } from "react";
import { useCart } from "@/context/CartContext";
import { BottomNav } from "./BottomNav";

export function MobileShell({
  children,
  showNav = true,
}: {
  children: ReactNode;
  showNav?: boolean;
}) {
  const { count } = useCart();
  const padClass = !showNav
    ? ""
    : count > 0
      ? "safe-bottom-cart"
      : "safe-bottom";

  return (
    <div className="mobile-shell" suppressHydrationWarning>
      <div className={padClass} suppressHydrationWarning>
        {children}
      </div>
      {showNav ? <BottomNav /> : null}
    </div>
  );
}
