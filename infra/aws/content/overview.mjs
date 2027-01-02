import { createClient } from "@supabase/supabase-js";

export async function costs(aws) {
  const plan = await aws("freetier", "get-account-plan-state");
  const credits = plan.accountPlanRemainingCredits;
  const result = {
    credits:
      credits?.unit === "USD" && Number.isFinite(credits.amount)
        ? credits.amount
        : null,
    expires: plan.accountPlanExpirationDate ?? null,
    budgets: null,
  };
  result.usage = [];
  try {
    const { freeTierUsages } = await aws("freetier", "get-free-tier-usage");
    result.usage = freeTierUsages
      .filter((x) => x.limit > 0 && Number.isFinite(x.actualUsageAmount))
      .map((x) => ({
        service: x.service,
        unit: x.unit,
        amount: x.actualUsageAmount,
        limit: x.limit,
      }));
  } catch {
    /* Some plans only expose credits. */
  }
  if (!/^\d{12}$/.test(plan.accountId)) return result;
  try {
    const { Budgets } = await aws(
      "budgets",
      "describe-budgets",
      "--account-id",
      plan.accountId,
    );
    result.budgets = Budgets.filter(
      (b) =>
        b.TimeUnit === "MONTHLY" &&
        b.BudgetType === "COST" &&
        b.BudgetLimit?.Unit === "USD" &&
        Number(b.BudgetLimit.Amount) > 0,
    ).map((b) => {
      const spend = b.CalculatedSpend?.ActualSpend;
      return {
        name: b.BudgetName,
        limit: Number(b.BudgetLimit.Amount),
        spent:
          spend?.Unit === "USD" && Number.isFinite(Number(spend.Amount))
            ? Number(spend.Amount)
            : null,
      };
    });
  } catch {
    /* Credits can still be shown without permission to read budgets. */
  }
  return result;
}

export async function summarize(list, now = Date.now()) {
  const rows = [];
  const seen = new Set();
  for (let page = 1; page <= 50; page++) {
    const { data, error } = await list({ page, perPage: 200 });
    if (error || !Array.isArray(data?.users))
      throw Error("Accounts unavailable");
    for (const u of data.users) {
      if (!u.id || seen.has(u.id)) continue;
      seen.add(u.id);
      if (u.is_anonymous) continue;
      rows.push({
        ref: u.id.slice(0, 8),
        joined: u.created_at?.slice(0, 10),
        status:
          Date.parse(u.banned_until) > now
            ? "Dibatasi"
            : u.email_confirmed_at
              ? "Terverifikasi"
              : "Belum dikonfirmasi",
        nova: u.app_metadata?.plan?.toLowerCase?.() === "nova",
        recent: Date.parse(u.last_sign_in_at) >= now - 30 * 86400000,
      });
    }
    if (
      (!data.nextPage && data.users.length < 200) ||
      (data.lastPage && page >= data.lastPage)
    ) {
      return {
        total: rows.length,
        nova: rows.filter((u) => u.nova).length,
        recent: rows.filter((u) => u.recent).length,
        rows,
      };
    }
  }
  throw Error("Too many accounts");
}

export async function accounts() {
  const url = process.env.NGEKLIP_ADMIN_SUPABASE_URL;
  const key = process.env.NGEKLIP_ADMIN_SUPABASE_KEY;
  if (!/^https:\/\/[a-z0-9]+\.supabase\.co$/.test(url) || !key)
    return { configured: false };
  const client = createClient(url, key, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
      detectSessionInUrl: false,
    },
  });
  return {
    configured: true,
    ...(await summarize((options) => client.auth.admin.listUsers(options))),
  };
}
