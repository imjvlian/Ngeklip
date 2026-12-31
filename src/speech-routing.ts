import {
  describeModel,
  openCodeId,
  usesAudioChat,
  type Model,
} from "./ai-models.ts";
import type { ModelChoice } from "./model-preferences";
import type { LimitInfo } from "./ai-limit";
import {
  speechDestination,
  nimAudio,
  timedCues,
  type SpeechPart,
  type Cue,
} from "./transcript.ts";

export type SpeechRoute = { choice: ModelChoice; model: Model };
export function groqWhisper(turbo: boolean): ModelChoice {
  return {
    provider: "groq",
    model: turbo ? "whisper-large-v3-turbo" : "whisper-large-v3",
  };
}
type Reply = LimitInfo & { rows?: unknown; timing?: "word" | "segment" };
const cooldown = new Map<string, number>();
const recent = new Map<string, number>();
const key = (r: SpeechRoute) => r.choice.provider + "|" + r.model.id;
const ready = (r: SpeechRoute) =>
  [r.choice.provider, key(r)].every(
    (k) => (cooldown.get(k) ?? 0) <= Date.now(),
  );

export function freeSpeechRoutes(
  catalogs: { provider: string; models: Model[] }[],
) {
  const routes: SpeechRoute[] = [];
  for (const { provider, models } of catalogs) {
    if (provider !== openCodeId && provider !== "openrouter") continue;
    for (const m of models) {
      if (
        m.route ||
        m.source ||
        m.paidText ||
        m.unverified ||
        m.id.startsWith("openrouter/") ||
        m.id.startsWith("~")
      )
        continue;
      const info = describeModel(provider, m, "transcription");
      if (!info.supported || info.price !== "Gratis") continue;
      const choice: ModelChoice = {
        provider,
        model: m.id,
        freeOnly: true,
        protocol: m.protocol,
        audioChat: usesAudioChat(provider, m) ? true : undefined,
      };
      const r = { choice, model: m };
      if (ready(r) && speechDestination(choice)) routes.push(r);
    }
  }
  const score = (r: SpeechRoute) =>
    ((recent.get(key(r)) ?? 0) > Date.now() ? 100 : 0) +
    (!r.choice.audioChat ? 10 : 0) +
    (r.model.methods?.includes("structured_outputs") ? 1 : 0);
  return routes.sort((a, b) => score(b) - score(a)).slice(0, 3);
}

export function speechSession(timeline: string, parts: SpeechPart[]) {
  return {
    timeline,
    parts: [...parts],
    completed: 0,
    cues: [] as Cue[],
    budget: 0,
    kinds: new Set<Reply["timing"]>(),
    via: new Map<string, ModelChoice>(),
    last: "",
  };
}
export type SpeechSession = ReturnType<typeof speechSession>;
export async function runSpeech(
  session: SpeechSession,
  routes: SpeechRoute[],
  auto: boolean,
  id: string,
  send: (raw: string) => Promise<Reply>,
  active: () => boolean,
  progress: (index: number, total: number, route: SpeechRoute) => void,
): Promise<Reply> {
  const queue = [...routes].sort(
    (a, b) => Number(key(b) === session.last) - Number(key(a) === session.last),
  );
  const failed = new Set<string>();
  while (session.completed < session.parts.length) {
    const i = session.completed,
      part = session.parts[i];
    let reply: Reply = { status: "noFree" };
    let advance = false;
    for (const route of queue) {
      if (!active()) return { status: "cancelled" };
      if (auto && (!ready(route) || failed.has(key(route)))) continue;
      const { choice, model } = route;
      progress(i + 1, session.parts.length, route);
      reply = await send(
        JSON.stringify({
          ...choice,
          id,
          uri: part.uri,
          start: part.start,
          end: part.end,
          destination: speechDestination(choice),
          nimAudio: nimAudio(choice, model),
          structured: model.methods?.includes("structured_outputs") === true,
          timing:
            model.methods?.includes("segment") &&
            !model.methods.includes("word")
              ? "segment"
              : "word",
        }),
      );
      if (!active()) return { status: "cancelled" };
      if (reply.status === "silent") {
        session.completed++;
        advance = true;
        break;
      }
      if (reply.status === "ok") {
        let cues: Cue[] = [];
        try {
          cues = timedCues(part, reply.rows);
        } catch {
          reply = { status: "speechTimeline" };
        }
        if (reply.status === "ok") {
          const size = JSON.stringify(cues).length;
          if (
            session.budget + size > 550000 ||
            session.cues.length + cues.length > 40000
          )
            return { status: "large" };
          session.budget += size;
          session.cues.push(...cues);
          if (cues.length) {
            session.kinds.add(reply.timing);
            session.via.set(key(route), choice);
            session.last = key(route);
            recent.set(key(route), Date.now() + 900000);
            queue.splice(queue.indexOf(route), 1);
            queue.unshift(route);
          }
          session.completed++;
          advance = true;
          break;
        }
      }
      if (!auto) return reply;
      if (
        (reply.status === "speechTruncated" ||
          reply.limitKind === "tooLarge") &&
        part.end - part.start > 6000
      ) {
        const mid = Math.floor((part.start + part.end) / 2);
        session.parts.splice(
          i,
          1,
          { ...part, end: mid },
          {
            ...part,
            start: mid,
            sourceOffset: part.sourceOffset + mid - part.start,
          },
        );
        advance = true;
        break;
      }
      if (
        ![
          "speechFormat",
          "speechRange",
          "speechUnit",
          "speechOverlap",
          "speechNoTiming",
          "speechEmpty",
          "speechTimeline",
          "speechTruncated",
          "response",
          "limited",
          "unavailable",
          "credit",
        ].includes(reply.status)
      )
        return reply;
      const account =
        reply.status === "credit" ||
        (reply.status === "limited" &&
          !["capacity", "shared", "upstream"].includes(reply.limitKind ?? ""));
      cooldown.set(
        account ? choice.provider : key(route),
        Date.now() + 1000 * Math.max(30, reply.retrySeconds ?? 0),
      );
      failed.add(key(route));
    }
    if (!advance) return reply;
  }
  return { status: session.cues.length ? "ok" : "silent" };
}
