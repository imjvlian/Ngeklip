import { useEffect, useState } from "react";
import { account } from "../account";
import {
  usernameCandidate,
  scheduleUsernameCheck,
  type UsernameResult,
} from "../creator-profile";

export function useUsernameCheck(
  raw: string,
  enabled: boolean,
  current?: string,
) {
  const input = usernameCandidate(raw, enabled, current);
  const candidate = input.candidate;
  const [result, setResult] = useState<{
    name: string;
    state: UsernameResult;
  }>();
  const [attempt, retry] = useState(0);
  useEffect(() => {
    setResult(undefined);
    if (!candidate) return;
    return scheduleUsernameCheck(
      async (signal) => {
        if (!account) throw Error();
        const { data, error } = await account
          .rpc("creator_username_available", { candidate })
          .abortSignal(signal);
        if (error || typeof data !== "boolean") throw Error();
        return data;
      },
      (state) => setResult({ name: candidate, state }),
    );
  }, [candidate, attempt]);
  const state =
    input.state !== "check"
      ? input.state
      : result?.name === candidate
        ? result?.state
        : "checking";
  return {
    state,
    valid: state === "idle" || state === "own" || state === "available",
    retry: () => retry((a) => a + 1),
    taken: () => {
      if (candidate) setResult({ name: candidate, state: "taken" });
    },
  };
}
