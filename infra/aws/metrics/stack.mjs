import ts from "typescript";
import { readFileSync } from "node:fs";
import { aws } from "../content/storage.mjs";
import { pathToFileURL } from "node:url";
import { resolve } from "node:path";
export const name = "ngeklip-metrics-beta";
const read = (path) => readFileSync(new URL(path, import.meta.url), "utf8");
export function build() {
  const source = read("../../../src/usage.ts").split(
    "export function createCounters",
  )[0];
  const code =
    ts.transpileModule(source, {
      compilerOptions: {
        module: ts.ModuleKind.CommonJS,
        target: ts.ScriptTarget.ES2022,
      },
    }).outputText +
    "\n" +
    read("./handler.cjs");
  return {
    AWSTemplateFormatVersion: "2010-09-09",
    Transform: "AWS::Serverless-2016-10-31",
    Description: "Ngeklip daily opt-in counters only",
    Resources: {
      Daily: {
        Type: "AWS::DynamoDB::Table",
        Properties: {
          BillingMode: "PAY_PER_REQUEST",
          AttributeDefinitions: [{ AttributeName: "day", AttributeType: "S" }],
          KeySchema: [{ AttributeName: "day", KeyType: "HASH" }],
          TimeToLiveSpecification: { AttributeName: "expires", Enabled: true },
        },
      },
      MetricsApi: {
        Type: "AWS::Serverless::HttpApi",
        Properties: {
          StageName: "$default",
          DefaultRouteSettings: {
            ThrottlingBurstLimit: 3,
            ThrottlingRateLimit: 1,
          },
        },
      },
      WriteDaily: {
        Type: "AWS::IAM::Role",
        Properties: {
          AssumeRolePolicyDocument: {
            Version: "2012-10-17",
            Statement: [
              {
                Effect: "Allow",
                Principal: { Service: "lambda.amazonaws.com" },
                Action: "sts:AssumeRole",
              },
            ],
          },
          Policies: [
            {
              PolicyName: "IncrementOnly",
              PolicyDocument: {
                Version: "2012-10-17",
                Statement: [
                  {
                    Effect: "Allow",
                    Action: "dynamodb:UpdateItem",
                    Resource: { "Fn::GetAtt": ["Daily", "Arn"] },
                  },
                ],
              },
            },
          ],
        },
      },
      Aggregate: {
        Type: "AWS::Serverless::Function",
        Properties: {
          Runtime: "nodejs22.x",
          Handler: "index.handler",
          Timeout: 4,
          MemorySize: 128,
          Role: { "Fn::GetAtt": ["WriteDaily", "Arn"] },
          Environment: { Variables: { TABLE: { Ref: "Daily" } } },
          InlineCode: code,
          Events: {
            Collect: {
              Type: "HttpApi",
              Properties: {
                ApiId: { Ref: "MetricsApi" },
                Path: "/v1/counts",
                Method: "POST",
              },
            },
          },
        },
      },
    },
    Outputs: {
      Endpoint: {
        Value: {
          "Fn::Sub":
            "https://${MetricsApi}.execute-api.${AWS::Region}.${AWS::URLSuffix}/v1/counts",
        },
      },
      Table: { Value: { Ref: "Daily" } },
    },
  };
}
export async function deployment() {
  const { Stacks } = await aws(
    "cloudformation",
    "describe-stacks",
    "--stack-name",
    name,
  );
  const { Endpoint, Table } = Object.fromEntries(
    Stacks[0].Outputs.map((x) => [x.OutputKey, x.OutputValue]),
  );
  if (
    !/^https:\/\/[a-z0-9]+\.execute-api\.ap-southeast-2\.amazonaws\.com\/v1\/counts$/.test(
      Endpoint,
    ) ||
    !/^ngeklip-metrics-beta-Daily-[a-zA-Z0-9]+$/.test(Table)
  )
    throw Error("Unexpected stack");
  return { Endpoint, Table };
}
if (
  process.argv[1] &&
  import.meta.url === pathToFileURL(resolve(process.argv[1])).href
) {
  const body = JSON.stringify(build());
  await aws("cloudformation", "validate-template", "--template-body", body);
  console.log("Template valid");
  if (process.argv[2] === "create") {
    const plan = await aws("freetier", "get-account-plan-state");
    const identity = await aws("sts", "get-caller-identity");
    if (
      !plan.accountId ||
      plan.accountId !== identity.Account ||
      plan.accountPlanStatus !== "ACTIVE" ||
      plan.accountPlanType !== "FREE" ||
      !(plan.accountPlanRemainingCredits.amount > 0)
    )
      throw Error("Account check failed");
    await aws(
      "cloudformation",
      "create-stack",
      "--stack-name",
      name,
      "--template-body",
      body,
      "--capabilities",
      "CAPABILITY_IAM",
      "CAPABILITY_AUTO_EXPAND",
      "--on-failure",
      "DELETE",
    );
    console.log("Creation requested");
  }
}
