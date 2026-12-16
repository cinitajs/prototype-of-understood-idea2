import type { LucideIcon } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { cn } from "@/lib/utils";

interface StatCardProps {
  label: string;
  value: string | number;
  helper?: string;
  icon: LucideIcon;
  tone?: "indigo" | "blue" | "teal" | "amber" | "red" | "green";
}

const TONE_MAP = {
  indigo: "bg-[#E3DFFF] text-[#4338CA]",
  blue: "bg-[#D8E2FF] text-[#3B82F6]",
  teal: "bg-[#CCFBF1] text-[#0F766E]",
  amber: "bg-[#FEF3C7] text-[#D97706]",
  red: "bg-[#FEE2E2] text-[#DC2626]",
  green: "bg-[#D1FAE5] text-[#059669]",
};

export function StatCard({
  label,
  value,
  helper,
  icon: Icon,
  tone = "indigo",
}: StatCardProps) {
  return (
    <Card>
      <CardContent className="p-5">
        <div className="flex items-start justify-between gap-3">
          <div className="space-y-1 min-w-0">
            <p className="text-xs font-semibold text-[#64748B] truncate">{label}</p>
            <p className="font-display text-2xl font-bold text-[#0F172A] tabular-nums">
              {value}
            </p>
            {helper && (
              <p className="text-xs text-[#64748B] leading-snug">{helper}</p>
            )}
          </div>
          <div
            className={cn(
              "flex h-10 w-10 shrink-0 items-center justify-center rounded-xl",
              TONE_MAP[tone]
            )}
          >
            <Icon className="h-5 w-5" />
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
