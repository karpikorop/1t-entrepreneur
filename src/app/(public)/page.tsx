import { Container, Stack, Text, Title } from "@mantine/core";
import { getTranslations } from "next-intl/server";
import { LinkButton } from "@/components/LinkButton";

export default async function HomePage() {
  const t = await getTranslations("public");

  return (
    <Container size="sm" py={120}>
      <Stack align="flex-start">
        <Title order={1}>{t("title")}</Title>
        <Text size="lg" c="dimmed">
          {t("subtitle")}
        </Text>
        <LinkButton href="/login" size="md">
          {t("signIn")}
        </LinkButton>
      </Stack>
    </Container>
  );
}
