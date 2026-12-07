"use client";

import { Badge, Paper, Tabs } from "@mantine/core";
import { useTranslations } from "next-intl";
import type { ReactNode } from "react";

interface DocumentTabsProps {
  relatedCount: number;
  related: ReactNode;
  /** `null` for documents that are not posted: they have no movements. */
  movements: ReactNode | null;
}

export function DocumentTabs({ relatedCount, related, movements }: DocumentTabsProps) {
  const t = useTranslations("document.tabs");

  return (
    <Paper style={{ overflow: "hidden" }}>
      <Tabs defaultValue="related" keepMounted={false}>
        <Tabs.List px="md">
          <Tabs.Tab
            value="related"
            py="md"
            rightSection={
              relatedCount > 0 && (
                <Badge size="sm" variant="light" color="gray" circle>
                  {relatedCount}
                </Badge>
              )
            }
          >
            {t("related")}
          </Tabs.Tab>
          {movements && (
            <Tabs.Tab value="movements" py="md">
              {t("movements")}
            </Tabs.Tab>
          )}
        </Tabs.List>
        <Tabs.Panel value="related" p="sm">
          {related}
        </Tabs.Panel>
        {movements && <Tabs.Panel value="movements">{movements}</Tabs.Panel>}
      </Tabs>
    </Paper>
  );
}
