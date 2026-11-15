"use client";

import { Badge, Checkbox, Group, Stack } from "@mantine/core";
import { usePathname, useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { useTransition } from "react";
import { Amount } from "@/components/Amount";
import { DataTable } from "@/components/DataTable";
import { SearchInput } from "@/components/SearchInput";
import { PAGE_SIZE } from "@/lib/list-params";
import type { ProductRow } from "@/server/catalogs";

interface ProductsTableProps {
  rows: ProductRow[];
  total: number;
  categories: { id: string; name: string }[];
  query: string | null;
  showArchived: boolean;
  page: number;
}

export function ProductsTable({ rows, total, categories, query, showArchived, page }: ProductsTableProps) {
  const t = useTranslations("catalogs");
  const tl = useTranslations("documentList");
  const router = useRouter();
  const pathname = usePathname();
  const [pending, startTransition] = useTransition();

  const navigate = (next: { query: string | null; showArchived: boolean; page: number }) => {
    const params = new URLSearchParams();
    if (next.query) params.set("q", next.query);
    if (next.showArchived) params.set("archived", "1");
    if (next.page > 1) params.set("page", String(next.page));
    const href = params.size > 0 ? `${pathname}?${params}` : pathname;
    startTransition(() => router.push(href, { scroll: false }));
  };

  return (
    <Stack>
      <Group align="flex-end">
        <SearchInput
          label={t("search")}
          placeholder={t("products.searchPlaceholder")}
          query={query}
          onSearch={(next) => navigate({ query: next, showArchived, page: 1 })}
        />
        <Checkbox
          label={t("showArchived")}
          checked={showArchived}
          onChange={(event) => navigate({ query, showArchived: event.currentTarget.checked, page: 1 })}
          mb={8}
        />
      </Group>
      <DataTable
        storeColumnsKey="products"
        records={rows}
        fetching={pending}
        minHeight={rows.length ? undefined : 200}
        noRecordsText={t("empty")}
        page={page}
        totalRecords={total}
        recordsPerPage={PAGE_SIZE}
        onPageChange={(next) => navigate({ query, showArchived, page: next })}
        paginationText={({ from, to, totalRecords }) => tl("pagination", { from, to, total: totalRecords })}
        columns={[
          {
            accessor: "name",
            title: t("products.name"),
            render: (row) => (
              <Group gap="xs" wrap="nowrap">
                {row.name}
                {row.archived && (
                  <Badge size="xs" color="gray" variant="light">
                    {t("archived")}
                  </Badge>
                )}
              </Group>
            ),
          },
          { accessor: "unitName", title: t("products.unit") },
          ...categories.map((category) => ({
            accessor: `price-${category.id}`,
            title: category.name,
            textAlign: "right" as const,
            render: (row: ProductRow) =>
              row.prices[category.id] && <Amount value={row.prices[category.id]} kind="price" />,
          })),
          { accessor: "comment", title: t("products.comment") },
        ]}
      />
    </Stack>
  );
}
