/// <reference lib="deno.ns" />

import {
  setServantMonthlyServingDaySoftLimit,
  type ServantManagementClient,
} from "../../src/features/servants/services/servantManagement.ts";

function assert(condition: unknown, message: string): asserts condition {
  if (!condition) throw new Error(message);
}

Deno.test("monthly serving-day soft limit enforces the Production maximum of ten", async () => {
  const writes: unknown[] = [];
  const client = {
    from: () => ({
      update: (payload: unknown) => ({
        eq: () => {
          writes.push(payload);
          return Promise.resolve({ data: null, error: null });
        },
      }),
    }),
  } as unknown as ServantManagementClient;

  for (const invalid of [0, 1.5, 11, 31]) {
    let thrown: unknown;
    try {
      setServantMonthlyServingDaySoftLimit(client, "servant-id", invalid);
    } catch (error) {
      thrown = error;
    }
    assert(thrown instanceof Error && thrown.message.includes("between 1 and 10"),
      `Expected ${invalid} to be rejected by the 1–10 monthly limit.`);
  }

  await setServantMonthlyServingDaySoftLimit(client, "servant-id", 10);
  await setServantMonthlyServingDaySoftLimit(client, "servant-id", null);

  assert(JSON.stringify(writes) === JSON.stringify([
    { monthly_serving_day_soft_limit: 10 },
    { monthly_serving_day_soft_limit: null },
  ]), "The maximum valid limit and NULL/unlimited value must remain writable.");
});

Deno.test("Production monthly soft-limit migration enforces a safe maximum of ten", async () => {
  const migration = await Deno.readTextFile(new URL(
    "../../supabase/migrations/20261124145003_promote_monthly_serving_day_soft_limit.sql",
    import.meta.url,
  ));
  assert(migration.includes("ADD COLUMN IF NOT EXISTS monthly_serving_day_soft_limit"),
    "The Production migration must be repeat-safe when the column already exists.");
  assert(migration.includes("NOT BETWEEN 1 AND 10"),
    "The migration must reject pre-existing values outside the Production 1–10 range.");
  assert(migration.includes("monthly_serving_day_soft_limit BETWEEN 1 AND 10"),
    "The database constraint must enforce the Production maximum.");
});
