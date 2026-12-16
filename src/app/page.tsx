"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";

export default function Home() {
  const router = useRouter();
  useEffect(() => {
    router.replace("/login");
  }, [router]);

  return (
    <div className="flex min-h-dvh items-center justify-center bg-[#f3f4f6]">
      <div className="h-10 w-10 animate-pulse rounded-full bg-[#7f1d1d]/20" />
    </div>
  );
}
