import { expect, it } from "vite-plus/test";
import { readChatExport } from "./chatImport";

function node(parent: string | null, role: string, text: string) {
  return {
    parent,
    message: { author: { role }, content: { content_type: "text", parts: [text] }, create_time: 1 },
  };
}

it("imports only the active ChatGPT branch, excluding hidden context, actions and alternate answers", () => {
  const hidden = {
    ...node("user", "assistant", "private"),
    message: {
      ...node(null, "assistant", "private").message,
      metadata: { is_visually_hidden_from_conversation: true },
    },
  };
  const mapping = {
    root: node(null, "system", "policy"),
    user: node("root", "user", "Question"),
    hidden,
    other: node("user", "assistant", "Superseded"),
    tool: node("hidden", "tool", "Output"),
    answer: node("tool", "assistant", "Final"),
  };
  const chat = { title: "Test", current_node: "answer", mapping };
  const result = readChatExport([
    chat,
    { ...chat, current_node: "missing" },
    { ...chat, mapping: { ...mapping, user: node("answer", "user", "cycle") } },
    { ...chat, mapping: { ...mapping, user: node("root", "user", "x".repeat(120_000)) } },
  ]);
  expect(result.skipped).toBe(3);
  expect(result.chats).toEqual([
    {
      title: "Test",
      history: [
        { role: "user", text: "Question", createdAt: "1970-01-01T00:00:01.000Z" },
        { role: "assistant", text: "Final", createdAt: "1970-01-01T00:00:01.000Z" },
      ],
    },
  ]);
});
