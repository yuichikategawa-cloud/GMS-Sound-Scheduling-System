/// <reference lib="deno.ns" />

import {
  setServantMonthlyServingDaySoftLimit,
  type ServantManagementClient,
} from "../../src/features/servants/services/servantManagement.ts";

Deno.test("monthly serving-day soft limit enforces the Production maximum of ten", async () => {
  const tables: string[] = [];
  const writes: unknown[] = [];
  const filters: unknown[] = [];
  const client = {
    from: (table: string) => {
      tables.push(table);
      return {
        update: (payload: unknown) => ({
          eq: (column: string, value: string) => {
            writes.push(payload);
            filters.push({ column, value });
            return Promise.resolve({ data: null, error: null });
          },
        }),
      };
    },
  } as unknown as ServantManagementClient;

  for (const invalid of [0, 1.5, 11, 31, Number.NaN]) {
    let thrown: unknown;
    try {
      setServantMonthlyServingDaySoftLimit(client, "servant-id", invalid);
    } catch (error) {
      thrown = error;
    }
    if (!(thrown instanceof Error) || !thrown.message.includes("between 1 and 10")) {
      throw new Error(`Expected ${invalid} to be rejected by the 1–10 monthly limit.`);
    }
  }

  if (tables.length || writes.length || filters.length) {
    throw new Error("Invalid limits must not initiate database requests.");
  }

  for (const limit of [1, 10, null] as const) {
    await setServantMonthlyServingDaySoftLimit(client, "servant-id", limit);
  }

  if (JSON.stringify(writes) !== JSON.stringify([
    { monthly_serving_day_soft_limit: 1 },
    { monthly_serving_day_soft_limit: 10 },
    { monthly_serving_day_soft_limit: null },
  ])) {
    throw new Error("Minimum, maximum and NULL/unlimited values must remain writable.");
  }
  if (JSON.stringify(tables) !== JSON.stringify(["servants", "servants", "servants"]) ||
      JSON.stringify(filters) !== JSON.stringify(Array.from({ length: 3 }, () => ({ column: "id", value: "servant-id" })))) {
    throw new Error("Soft-limit updates must target only the selected servant.");
  }
});


Deno.test("monthly soft-limit migrations safely reconcile environments where the schema already exists", async () => {
  const baseline = await Deno.readTextFile(new URL(
    "../../supabase/migrations/20261124180000_servant_monthly_serving_day_soft_limit.sql",
    import.meta.url,
  ));
  const maximum = await Deno.readTextFile(new URL(
    "../../supabase/migrations/20261124191000_servant_monthly_serving_day_soft_limit_max_10.sql",
    import.meta.url,
  ));

  if (!baseline.includes("ADD COLUMN IF NOT EXISTS monthly_serving_day_soft_limit")) {
    throw new Error("The baseline migration must not fail when the Production column already exists.");
  }
  if (!baseline.includes("pg_catalog.pg_constraint") || !baseline.includes("IF NOT EXISTS")) {
    throw new Error("The baseline constraint must be created only when it is missing.");
  }
  if (!maximum.includes("pg_catalog.pg_get_constraintdef") ||
      !maximum.includes("v_definition LIKE '%<= 10%'")) {
    throw new Error("The maximum migration must recognize an already-enforced maximum of ten.");
  }
});
