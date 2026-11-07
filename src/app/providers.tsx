"use client";

import { MantineProvider } from "@mantine/core";
import { DatesProvider } from "@mantine/dates";
import { ModalsProvider } from "@mantine/modals";
import { Notifications } from "@mantine/notifications";
import "dayjs/locale/uk";
import { LucideProvider } from "lucide-react";
import type { ReactNode } from "react";
import { theme } from "@/theme";

interface ProvidersProps {
  children: ReactNode;
}

export function Providers({ children }: ProvidersProps) {
  return (
    <MantineProvider theme={theme}>
      <LucideProvider size={18} strokeWidth={1.75}>
        <DatesProvider settings={{ locale: "uk", firstDayOfWeek: 1 }}>
          <ModalsProvider>
            <Notifications />
            {children}
          </ModalsProvider>
        </DatesProvider>
      </LucideProvider>
    </MantineProvider>
  );
}
