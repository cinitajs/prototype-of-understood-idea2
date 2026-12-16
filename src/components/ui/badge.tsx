import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

const badgeVariants = cva(
  "inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-semibold transition-colors",
  {
    variants: {
      variant: {
        default: "bg-[#E3DFFF] text-[#1F00A4]",
        secondary: "bg-[#D8E2FF] text-[#002E6A]",
        teal: "bg-[#CCFBF1] text-[#003731]",
        success: "bg-[#D1FAE5] text-[#064E3B]",
        warning: "bg-[#FEF3C7] text-[#78350F]",
        error: "bg-[#FEE2E2] text-[#7F1D1D]",
        neutral: "bg-[#F1F5F9] text-[#475569] border border-[#E2E8F0]",
      },
    },
    defaultVariants: {
      variant: "default",
    },
  }
);

export interface BadgeProps
  extends React.HTMLAttributes<HTMLSpanElement>,
    VariantProps<typeof badgeVariants> {}

export function Badge({ className, variant, ...props }: BadgeProps) {
  return (
    <span className={cn(badgeVariants({ variant }), className)} {...props} />
  );
}
