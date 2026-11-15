"use client";

import { Tabs } from "@mantine/core";
import { useTranslations } from "next-intl";
import type { ReactNode } from "react";

/** `movements` is `null` for documents that are not posted: they have no movements. */
export function DocumentTabs({ related, movements }: { related: ReactNode; movements: ReactNode | null }) {
  const t = useTranslations("document.tabs");

  return (
    <Tabs defaultValue="related" keepMounted={false}>
      <Tabs.List>
        <Tabs.Tab value="related">{t("related")}</Tabs.Tab>
        {movements && <Tabs.Tab value="movements">{t("movements")}</Tabs.Tab>}
      </Tabs.List>
      <Tabs.Panel value="related" pt="md">
        {related}
      </Tabs.Panel>
      {movements && (
        <Tabs.Panel value="movements" pt="md">
          {movements}
        </Tabs.Panel>
      )}
    </Tabs>
  );
}
