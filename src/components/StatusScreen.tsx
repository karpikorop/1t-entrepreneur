import { Center, Divider, Group, Stack, Text, Title } from "@mantine/core";
import type { ReactNode } from "react";
import { Logo } from "./Logo";

interface StatusScreenProps {
  code?: string;
  message: string;
  actions: ReactNode;
}

export function StatusScreen({ code, message, actions }: StatusScreenProps) {
  return (
    <Center mih="100dvh" p="md">
      <Stack align="center" gap="xl">
        <Logo height={28} />
        <Group gap="md" wrap="nowrap">
          {code && (
            <>
              <Title order={1}>{code}</Title>
              <Divider orientation="vertical" />
            </>
          )}
          <Text>{message}</Text>
        </Group>
        <Group gap="sm">{actions}</Group>
      </Stack>
    </Center>
  );
}
