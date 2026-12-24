"use client";

import { MonitorSmartphone } from "lucide-react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { authClient } from "@/lib/auth-client";

export interface SessionRow {
  id: string;
  device: string | null;
  lastSeen: string;
  isCurrent: boolean;
}

export function SessionsList({ sessions }: { sessions: SessionRow[] }) {
  const t = useTranslations("cabinet.settings");
  const ta = useTranslations("auth");
  const router = useRouter();
  const [loading, setLoading] = useState(false);

  const signOutOthers = async () => {
    setLoading(true);
    const { error } = await authClient.revokeOtherSessions();
    setLoading(false);
    if (error) {
      toast.error(ta("unknownError"));
      return;
    }
    toast.success(t("sessions.signedOut"));
    router.refresh();
  };

  return (
    <div className="flex flex-col gap-4">
      <h3 className="text-base font-semibold tracking-tight">{t("sessions.title")}</h3>
      <ul className="divide-y rounded-xl border">
        {sessions.map(({ id, device, lastSeen, isCurrent }) => (
          <li key={id} className="flex items-center gap-3 px-4 py-3 text-sm">
            <MonitorSmartphone className="size-4.5 shrink-0 text-muted-foreground" />
            <span className="min-w-0 flex-1 truncate">{device ?? t("sessions.unknownDevice")}</span>
            {isCurrent ? (
              <Badge tone="green" dot>
                {t("sessions.current")}
              </Badge>
            ) : (
              <span className="text-[0.8125rem] text-muted-foreground tabular-nums">{lastSeen}</span>
            )}
          </li>
        ))}
      </ul>
      {sessions.length > 1 && (
        <Button variant="outline" onClick={signOutOthers} loading={loading} className="sm:self-start">
          {t("sessions.signOutOthers")}
        </Button>
      )}
    </div>
  );
}
