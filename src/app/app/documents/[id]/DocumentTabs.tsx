"use client";

import { useTranslations } from "next-intl";
import type { ReactNode } from "react";
import { Panel } from "@/components/Panel";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";

interface DocumentTabsProps {
  relatedCount: number;
  related: ReactNode;
  /** `null` for documents that are not posted: they have no movements. */
  movements: ReactNode | null;
}

export function DocumentTabs({ relatedCount, related, movements }: DocumentTabsProps) {
  const t = useTranslations("document.tabs");

  return (
    <Panel>
      <Tabs defaultValue="related">
        <TabsList variant="line" className="md:px-5">
          <TabsTrigger value="related">
            {t("related")}
            {relatedCount > 0 && <Badge>{relatedCount}</Badge>}
          </TabsTrigger>
          {movements && <TabsTrigger value="movements">{t("movements")}</TabsTrigger>}
        </TabsList>
        <TabsContent value="related">{related}</TabsContent>
        {movements && <TabsContent value="movements">{movements}</TabsContent>}
      </Tabs>
    </Panel>
  );
}
