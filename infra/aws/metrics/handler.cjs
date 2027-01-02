// The deployment script inlines the app's allowlist and validation.
const {
  DynamoDBClient,
  UpdateItemCommand,
} = require("@aws-sdk/client-dynamodb");
const client = new DynamoDBClient({ maxAttempts: 1 });
exports.handler = async (event) => {
  let counts;
  try {
    if (
      event.isBase64Encoded ||
      event.requestContext?.http?.method !== "POST" ||
      !/^application\/json(?:;|$)/i.test(
        event.headers?.["content-type"] || "",
      ) ||
      typeof event.body !== "string" ||
      Buffer.byteLength(event.body) > 1024
    )
      return { statusCode: 400 };
    counts = exports.validateCounts(JSON.parse(event.body));
  } catch {
    return { statusCode: 400 };
  }
  const now = Date.now();
  const day = new Date(now + 7 * 3600000).toISOString().slice(0, 10);
  const names = { "#expires": "expires" };
  const values = {
    ":ttl": {
      N: String(
        Math.floor(Date.parse(day + "T00:00:00+07:00") / 1000) + 31 * 86400,
      ),
    },
  };
  const counters = Object.entries(counts).map(([key, value], i) => {
    names["#n" + i] = key;
    values[":v" + i] = { N: String(value) };
    return "#n" + i + " :v" + i;
  });
  try {
    await client.send(
      new UpdateItemCommand({
        TableName: process.env.TABLE,
        Key: { day: { S: day } },
        UpdateExpression: "SET #expires = :ttl ADD " + counters.join(", "),
        ExpressionAttributeNames: names,
        ExpressionAttributeValues: values,
      }),
    );
    return { statusCode: 204 };
  } catch {
    return { statusCode: 503 };
  }
};
