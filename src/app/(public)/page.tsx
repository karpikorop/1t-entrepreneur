import { Container, Stack, Text } from "@mantine/core";
import { getTranslations } from "next-intl/server";
import { LinkButton } from "@/components/LinkButton";
import { Logo } from "@/components/Logo";

export default async function HomePage() {
  const t = await getTranslations("public");

  return (
    <Container size="sm" py={120}>
      <Stack align="flex-start">
        <Logo height={32} />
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
