import { ChatHistory } from "@t3tools/contracts";
import * as Schema from "effect/Schema";

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);
const validHistory = Schema.is(ChatHistory);

export interface ChatImport {
  title: string;
  history: ChatHistory;
}

function readChat(raw: unknown): ChatImport | null {
  if (!isRecord(raw) || !isRecord(raw.mapping) || typeof raw.current_node !== "string") return null;
  let id: unknown = raw.current_node;
  const seen = new Set<string>();
  const messages: Array<ChatHistory[number]> = [];
  // A regenerated answer has siblings. Only the path to the selected leaf is a conversation.
  while (id != null) {
    if (typeof id !== "string" || seen.has(id) || !Object.hasOwn(raw.mapping, id)) return null;
    seen.add(id);
    const node: unknown = raw.mapping[id];
    if (!isRecord(node)) return null;
    id = node.parent;
    const message = node.message;
    if (!isRecord(message) || !isRecord(message.author) || !isRecord(message.content)) continue;
    const role = message.author.role;
    if (role !== "user" && role !== "assistant") continue;
    if (message.recipient && message.recipient !== "all") continue;
    if (message.channel && message.channel !== "final") continue;
    if (isRecord(message.metadata) && message.metadata.is_visually_hidden_from_conversation)
      continue;
    const { parts, content_type } = message.content;
    if (content_type !== "text" && content_type !== "multimodal_text") continue;
    if (!Array.isArray(parts)) continue;
    const text = parts.filter((part): part is string => typeof part === "string").join("\n");
    if (!text.trim()) continue;
    const time = typeof message.create_time === "number" ? message.create_time : raw.create_time;
    const createdAt = new Date(
      typeof time === "number" && time >= 0 && time < 253402300800 ? time * 1000 : 0,
    ).toISOString();
    messages.push({ role, text, createdAt });
  }
  const history = messages.reverse();
  if (!validHistory(history)) return null;
  const title = typeof raw.title === "string" ? raw.title.trim() : "";
  return { title: (title || history[0]!.text.trim()).slice(0, 180).trim(), history };
}

export function readChatExport(raw: unknown) {
  const conversations: unknown[] = Array.isArray(raw) ? raw : [raw];
  const chats = conversations.map(readChat).filter((entry) => entry !== null);
  return { chats, skipped: conversations.length - chats.length };
}
