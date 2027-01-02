import { aws } from "./storage.mjs";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";
const single = (x) => (Array.isArray(x) && x.length === 1 ? x[0] : x);
function statements(doc) {
  const p =
    typeof doc === "string"
      ? JSON.parse(doc.startsWith("%") ? decodeURIComponent(doc) : doc)
      : doc;
  return Array.isArray(p.Statement) ? p.Statement : [p.Statement];
}
export function bucketSafe(doc, bucket, arn) {
  const rules = statements(doc);
  const allow = rules.filter((s) => s.Effect === "Allow");
  const a = allow[0];
  const exact = "arn:aws:s3:::" + bucket;
  return (
    allow.length === 1 &&
    single(a.Action) === "s3:GetObject" &&
    single(a.Resource) === exact + "/public/*" &&
    Object.keys(a.Principal).length === 1 &&
    single(a.Principal.Service) === "cloudfront.amazonaws.com" &&
    single(a.Condition?.StringEquals?.["AWS:SourceArn"]) === arn &&
    rules.some(
      (s) =>
        s.Effect === "Deny" &&
        (s.Principal === "*" || s.Principal?.AWS === "*") &&
        single(s.Action) === "s3:*" &&
        Array.isArray(s.Resource) &&
        s.Resource.includes(exact) &&
        s.Resource.includes(exact + "/*") &&
        String(s.Condition?.Bool?.["aws:SecureTransport"]) === "false",
    )
  );
}
export function roleSafe(doc, tableArn) {
  const rules = statements(doc);
  return (
    rules.length === 1 &&
    rules[0].Effect === "Allow" &&
    single(rules[0].Action) === "dynamodb:UpdateItem" &&
    single(rules[0].Resource) === tableArn
  );
}
export function alertsSafe(notifications) {
  return [1, 5].every((amount) =>
    notifications.some(
      (n) =>
        n.NotificationType === "ACTUAL" &&
        n.ComparisonOperator === "GREATER_THAN" &&
        n.ThresholdType === "ABSOLUTE_VALUE" &&
        n.Threshold === amount,
    ),
  );
}

export function cachedAudit(run = audit, now = Date.now) {
  let current, pending;
  return async () => {
    if (current && now() - current.at < 60000) return current;
    pending ??= run()
      .then((checks) => (current = { checks, at: now() }))
      .finally(() => {
        pending = undefined;
      });
    return pending;
  };
}
export async function audit(call = aws) {
  const checks = [];
  async function check(label, fn) {
    const row = { label, result: "unknown" };
    checks.push(row);
    try {
      const value = await fn();
      if (typeof value === "boolean") row.result = value ? "pass" : "review";
    } catch {
      /* No AWS error bodies or account identifiers in the panel. */
    }
  }
  async function resources(stack) {
    const { StackResourceSummaries: rows } = await call(
      "cloudformation",
      "list-stack-resources",
      "--stack-name",
      stack,
    );
    return Object.fromEntries(
      rows.map((x) => [x.LogicalResourceId, x.PhysicalResourceId]),
    );
  }
  const [s, m, identity] = await Promise.all([
    resources("ngeklip-content-beta"),
    resources("ngeklip-metrics-beta"),
    call("sts", "get-caller-identity"),
  ]);
  const id = identity.Account;
  if (
    !/^\d{12}$/.test(id) ||
    !s.Origin ||
    !s.Access ||
    !m.Aggregate ||
    !m.Daily ||
    !m.MetricsApi ||
    !m.WriteDaily ||
    !s.Delivery
  )
    throw Error("Stack incomplete");
  const arn = "arn:aws:dynamodb:ap-southeast-2:" + id + ":table/" + m.Daily;
  const s3 = (op) => call("s3api", op, "--bucket", s.Origin);
  const api = (op) => call("apigatewayv2", op, "--api-id", m.MetricsApi);
  const role = (op) => call("iam", op, "--role-name", m.WriteDaily);
  let budget;
  await Promise.all([
    check("S3 · pemblokiran akses publik", async () => {
      const { PublicAccessBlockConfiguration: b } = await s3(
        "get-public-access-block",
      );
      return [
        "BlockPublicAcls",
        "IgnorePublicAcls",
        "BlockPublicPolicy",
        "RestrictPublicBuckets",
      ].every((k) => b[k] === true);
    }),
    check("S3 · CloudFront hanya membaca public/ melalui HTTPS", async () =>
      bucketSafe(
        (await s3("get-bucket-policy")).Policy,
        s.Origin,
        "arn:aws:cloudfront::" + id + ":distribution/" + s.Delivery,
      ),
    ),
    check(
      "S3 · versi objek untuk pemulihan",
      async () => (await s3("get-bucket-versioning")).Status === "Enabled",
    ),
    check("CloudFront · asal privat, HTTPS dan metode baca", async () => {
      const { DistributionConfig: c } = await call(
        "cloudfront",
        "get-distribution-config",
        "--id",
        s.Delivery,
      );
      const b = c.DefaultCacheBehavior,
        o = c.Origins.Items[0];
      return (
        c.Enabled &&
        c.Origins.Quantity === 1 &&
        c.CacheBehaviors.Quantity === 0 &&
        o.OriginAccessControlId === s.Access &&
        o.DomainName.startsWith(s.Origin + ".s3.") &&
        b.ViewerProtocolPolicy === "https-only" &&
        b.AllowedMethods.Items.sort().join() === "GET,HEAD"
      );
    }),
  ]);
  await Promise.all([
    check("Statistik · hanya POST /v1/counts", async () => {
      const { Items } = await api("get-routes");
      return Items.length === 1 && Items[0].RouteKey === "POST /v1/counts";
    }),
    check("Statistik · batas permintaan dan log akses", async () => {
      const stage = await call(
        "apigatewayv2",
        "get-stage",
        "--api-id",
        m.MetricsApi,
        "--stage-name",
        "$default",
      );
      const r = stage.DefaultRouteSettings;
      return (
        !stage.AccessLogSettings &&
        !Object.keys(stage.RouteSettings ?? {}).length &&
        r.ThrottlingRateLimit <= 1 &&
        r.ThrottlingBurstLimit <= 3
      );
    }),
    check("DynamoDB · penghapusan otomatis", async () => {
      const { TimeToLiveDescription: d } = await call(
        "dynamodb",
        "describe-time-to-live",
        "--table-name",
        m.Daily,
      );
      return d.TimeToLiveStatus === "ENABLED" && d.AttributeName === "expires";
    }),
    check("Lambda · peran dan batas eksekusi", async () => {
      const f = await call(
        "lambda",
        "get-function-configuration",
        "--function-name",
        m.Aggregate,
        "--query",
        "{Role:Role,Timeout:Timeout,MemorySize:MemorySize}",
      );
      return (
        f.Role === "arn:aws:iam::" + id + ":role/" + m.WriteDaily &&
        f.Timeout <= 4 &&
        f.MemorySize <= 128
      );
    }),
  ]);
  await Promise.all([
    check("IAM · izin hanya untuk memperbarui tabel statistik", async () => {
      const [inline, attached] = await Promise.all([
        role("list-role-policies"),
        role("list-attached-role-policies"),
      ]);
      if (attached.AttachedPolicies.length || inline.PolicyNames.length !== 1)
        return false;
      const { PolicyDocument } = await call(
        "iam",
        "get-role-policy",
        "--role-name",
        m.WriteDaily,
        "--policy-name",
        inline.PolicyNames[0],
      );
      return roleSafe(PolicyDocument, arn);
    }),
    check("Anggaran bulanan · maksimal US$10", async () => {
      const { Budgets } = await call(
        "budgets",
        "describe-budgets",
        "--account-id",
        id,
        "--max-results",
        "100",
      );
      if (!Array.isArray(Budgets)) return;
      budget = Budgets.find(
        (b) =>
          b.TimeUnit === "MONTHLY" &&
          b.BudgetType === "COST" &&
          b.BudgetLimit?.Unit === "USD" &&
          Number(b.BudgetLimit.Amount) > 0 &&
          Number(b.BudgetLimit.Amount) <= 10 &&
          !Object.keys(b.CostFilters ?? {}).length,
      );
      return !!budget;
    }),
    check("Paket AWS · Free aktif dan kredit tersedia", async () => {
      const p = await call("freetier", "get-account-plan-state");
      return (
        p.accountId === id &&
        p.accountPlanType === "FREE" &&
        p.accountPlanStatus === "ACTIVE" &&
        p.accountPlanRemainingCredits?.unit === "USD" &&
        p.accountPlanRemainingCredits.amount > 0
      );
    }),
  ]);
  await check("Peringatan biaya · US$1 dan US$5", async () => {
    if (!budget) {
      const { BudgetNotificationsForAccount: rows } = await call(
        "budgets",
        "describe-budget-notifications-for-account",
        "--account-id",
        id,
      );
      if (Array.isArray(rows) && !rows.length) return false;
      return;
    }
    const { Notifications } = await call(
      "budgets",
      "describe-notifications-for-budget",
      "--account-id",
      id,
      "--budget-name",
      budget.BudgetName,
    );
    return alertsSafe(Notifications);
  });
  return checks;
}
if (
  process.argv[1] &&
  import.meta.url === pathToFileURL(resolve(process.argv[1])).href
) {
  try {
    const rows = await audit();
    console.table(rows);
    if (rows.some((r) => r.result !== "pass")) process.exitCode = 2;
  } catch {
    console.error("Audit gagal. Periksa sesi dan stack AWS.");
    process.exitCode = 1;
  }
}
