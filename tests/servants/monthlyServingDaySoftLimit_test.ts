/// <reference lib="deno.ns" />

import {
  setServantMonthlyServingDaySoftLimit,
  type ServantManagementClient,
} from "../../src/features/servants/services/servantManagement.ts";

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
    if (!(thrown instanceof Error) || !thrown.message.includes("between 1 and 10")) {
      throw new Error(`Expected ${invalid} to be rejected by the 1–10 monthly limit.`);
    }
  }

  await setServantMonthlyServingDaySoftLimit(client, "servant-id", 10);
  await setServantMonthlyServingDaySoftLimit(client, "servant-id", null);

  if (JSON.stringify(writes) !== JSON.stringify([
    { monthly_serving_day_soft_limit: 10 },
    { monthly_serving_day_soft_limit: null },
  ])) {
    throw new Error("The maximum valid limit and NULL/unlimited value must remain writable.");
  }
});
