"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/lib/useAuth";

export default function Home() {
  const router = useRouter();
  const { matrixUser, loading } = useAuth();

  useEffect(() => {
    if (loading) return;

    if (!matrixUser) {
      router.replace("/login");
      return;
    }

    if (matrixUser.active === false) {
      router.replace("/login");
      return;
    }

    if (matrixUser.role === "admin") {
      router.replace("/admin");
    } else if (matrixUser.role === "head") {
      router.replace("/head");
    } else if (matrixUser.role === "board") {
      router.replace("/board");
    } else {
      router.replace("/login");
    }
  }, [loading, matrixUser, router]);

  return (
    <div className="flex min-h-screen items-center justify-center text-sm text-neutral-500">
      Loading...
    </div>
  );
}