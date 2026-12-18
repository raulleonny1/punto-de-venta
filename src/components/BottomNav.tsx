"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useAuth } from "@/context/AuthContext";

export function BottomNav() {
  const pathname = usePathname();
  const { isAdmin, isSeller, canCharge } = useAuth();

  const links = [
    { href: "/sell", label: "Vender", icon: SellIcon, show: true },
    {
      href: "/caja",
      label: "Caja",
      icon: CajaIcon,
      show: canCharge || isSeller,
    },
    {
      href: "/events",
      label: "Eventos",
      icon: EventsIcon,
      show: isAdmin || canCharge,
    },
    {
      href: "/catalog",
      label: "Catálogo",
      icon: CatalogIcon,
      show: isAdmin || canCharge,
    },
    { href: "/more", label: "Más", icon: MoreIcon, show: true },
  ].filter((l) => l.show);

  const cols =
    links.length <= 3 ? "grid-cols-3" : links.length === 4 ? "grid-cols-4" : "grid-cols-5";

  return (
    <nav className="shell-fixed fixed bottom-0 left-1/2 z-40 -translate-x-1/2 border-t border-line bg-bg-elevated/95 px-2 pb-[max(0.5rem,env(safe-area-inset-bottom))] pt-2 backdrop-blur-md md:px-4 md:pt-2.5">
      <ul className={`grid ${cols} gap-1`}>
        {links.map(({ href, label, icon: Icon }) => {
          const active = pathname === href || pathname.startsWith(`${href}/`);
          return (
            <li key={href}>
              <Link
                href={href}
                className={`flex min-h-12 flex-col items-center justify-center gap-1 rounded-xl px-2 py-2 text-[11px] font-semibold tracking-wide transition md:min-h-14 md:text-xs ${
                  active
                    ? "bg-accent-soft text-accent"
                    : "text-ink-muted hover:text-ink"
                }`}
              >
                <Icon active={active} />
                {label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}

function SellIcon({ active }: { active: boolean }) {
  return (
    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" aria-hidden>
      <path
        d="M4 7h16l-1.2 12.2a2 2 0 0 1-2 1.8H7.2a2 2 0 0 1-2-1.8L4 7Z"
        stroke={active ? "currentColor" : "#64748b"}
        strokeWidth="1.8"
      />
      <path
        d="M8 7V5.5A3.5 3.5 0 0 1 11.5 2h1A3.5 3.5 0 0 1 16 5.5V7"
        stroke={active ? "currentColor" : "#64748b"}
        strokeWidth="1.8"
      />
    </svg>
  );
}

function CajaIcon({ active }: { active: boolean }) {
  return (
    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" aria-hidden>
      <rect
        x="3"
        y="6"
        width="18"
        height="13"
        rx="2"
        stroke={active ? "currentColor" : "#64748b"}
        strokeWidth="1.8"
      />
      <path
        d="M3 10h18"
        stroke={active ? "currentColor" : "#64748b"}
        strokeWidth="1.8"
      />
      <path
        d="M8 14h4"
        stroke={active ? "currentColor" : "#64748b"}
        strokeWidth="1.8"
        strokeLinecap="round"
      />
    </svg>
  );
}

function EventsIcon({ active }: { active: boolean }) {
  return (
    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" aria-hidden>
      <rect
        x="3"
        y="5"
        width="18"
        height="14"
        rx="2"
        stroke={active ? "currentColor" : "#64748b"}
        strokeWidth="1.8"
      />
      <path
        d="M8 12h8M8 15h5"
        stroke={active ? "currentColor" : "#64748b"}
        strokeWidth="1.8"
        strokeLinecap="round"
      />
      <path
        d="M8 3v4M16 3v4"
        stroke={active ? "currentColor" : "#64748b"}
        strokeWidth="1.8"
        strokeLinecap="round"
      />
    </svg>
  );
}

function CatalogIcon({ active }: { active: boolean }) {
  return (
    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" aria-hidden>
      <path
        d="M5 4h10l4 4v12a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2Z"
        stroke={active ? "currentColor" : "#64748b"}
        strokeWidth="1.8"
      />
      <path
        d="M14 4v5h5"
        stroke={active ? "currentColor" : "#64748b"}
        strokeWidth="1.8"
      />
    </svg>
  );
}

function MoreIcon({ active }: { active: boolean }) {
  return (
    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" aria-hidden>
      <circle cx="6" cy="12" r="1.6" fill={active ? "currentColor" : "#64748b"} />
      <circle cx="12" cy="12" r="1.6" fill={active ? "currentColor" : "#64748b"} />
      <circle cx="18" cy="12" r="1.6" fill={active ? "currentColor" : "#64748b"} />
    </svg>
  );
}
