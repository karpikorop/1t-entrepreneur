import { Container, Paper, Stack, Title } from "@mantine/core";
import { ArrowLeft } from "lucide-react";
import { useTranslations } from "next-intl";
import type { ReactNode } from "react";
import { LinkButton } from "./LinkButton";

interface AuthCardProps {
  title: string;
  children: ReactNode;
}

export function AuthCard({ title, children }: AuthCardProps) {
  const t = useTranslations("auth");

  return (
    <Container size={420} py={80}>
      <LinkButton href="/" variant="subtle" color="gray" size="compact-sm" leftSection={<ArrowLeft />} mb="sm">
        {t("backToHome")}
      </LinkButton>
      <Paper p="xl">
        <Stack>
          <Title order={2}>{title}</Title>
          {children}
        </Stack>
      </Paper>
    </Container>
  );
}
