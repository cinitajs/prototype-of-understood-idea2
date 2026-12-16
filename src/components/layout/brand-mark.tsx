import Link from "next/link";
import { GraduationCap } from "lucide-react";

export function BrandMark({ href = "/" }: { href?: string }) {
  return (
    <Link href={href} className="inline-flex items-center gap-2.5 group">
      <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#4338CA] text-white shadow-xs">
        <GraduationCap className="h-5 w-5" />
      </span>
      <span className="flex flex-col leading-none">
        <span className="font-display text-lg font-bold tracking-tight text-[#0F172A]">
          UNDERSTOOD
        </span>
        <span className="text-[11px] font-medium text-[#64748B]">
          Comprehension-First Learning
        </span>
      </span>
    </Link>
  );
}
