// Only messages written by Ngeklip may cross this boundary. Native and
// provider exceptions can contain implementation details or private data.
export class UserMessage extends Error {}
export function userMessage(error: unknown, fallback: string) {
  return error instanceof UserMessage ? error.message : fallback;
}
