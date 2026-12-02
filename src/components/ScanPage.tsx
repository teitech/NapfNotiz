"use client";
import { useRouter } from "next/navigation";
import { Scanner } from "./Scanner";
export function ScanPage() {
  const router = useRouter();
  return <Scanner onCode={(c) => router.push(`/scan/${c}`)} />;
}
