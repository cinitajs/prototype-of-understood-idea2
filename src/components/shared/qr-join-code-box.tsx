"use client";

import { useEffect, useState } from "react";
import QRCode from "qrcode";
import { Check, Copy, QrCode } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";

export function QrJoinCodeBox({
  joinCode,
  compact = false,
}: {
  joinCode: string;
  compact?: boolean;
}) {
  const [qrDataUrl, setQrDataUrl] = useState<string>("");
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    const origin =
      typeof window !== "undefined"
        ? window.location.origin
        : "http://localhost:3000";
    const joinUrl = `${origin}/student/classes?code=${encodeURIComponent(joinCode)}`;
    QRCode.toDataURL(joinUrl, {
      width: compact ? 112 : 168,
      margin: 1,
      color: { dark: "#0F172A", light: "#FFFFFF" },
    })
      .then(setQrDataUrl)
      .catch(() => {});
  }, [joinCode, compact]);

  async function copyCode() {
    try {
      await navigator.clipboard.writeText(joinCode);
      setCopied(true);
      toast.success(`Join code ${joinCode} copied to clipboard.`);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      toast.error("Could not copy automatically. Copy the code manually.");
    }
  }

  return (
    <div className="flex items-center gap-4 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3.5">
      {qrDataUrl ? (
        <img
          src={qrDataUrl}
          alt={`QR code to join class ${joinCode}`}
          className={
            compact
              ? "h-20 w-20 rounded-lg border border-[#E2E8F0] bg-white p-1"
              : "h-28 w-28 rounded-lg border border-[#E2E8F0] bg-white p-1.5"
          }
        />
      ) : (
        <div className="h-20 w-20 rounded-lg border border-[#E2E8F0] bg-white flex items-center justify-center text-[#64748B]">
          <QrCode className="h-6 w-6" />
        </div>
      )}

      <div className="space-y-1.5 min-w-0">
        <span className="text-xs font-semibold text-[#64748B] block">
          Class Join Code
        </span>
        <div className="flex items-center gap-2 flex-wrap">
          <code className="font-mono text-lg font-semibold tracking-wider text-[#4338CA] bg-white border border-[#E2E8F0] rounded-lg px-2.5 py-1">
            {joinCode}
          </code>
          <Button type="button" size="sm" variant="outline" onClick={copyCode}>
            {copied ? <Check className="h-3.5 w-3.5 text-[#059669]" /> : <Copy className="h-3.5 w-3.5" />}
            {copied ? "Copied" : "Copy code"}
          </Button>
        </div>
        <p className="text-[11px] text-[#64748B]">
          Students can enter this code or scan the QR code to enroll.
        </p>
      </div>
    </div>
  );
}
