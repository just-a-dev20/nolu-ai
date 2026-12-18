import { reportedScheduledRunStatus, type ScheduledTask } from "@t3tools/contracts";
import { flattenThemeColor, themeColorContrastRatio } from "@t3tools/shared/mobileTheme";
import { msg, type M } from "gt-i18n";
import type { PersonalKind } from "./personalThreads.ts";

export type PersonalPhonePage = "home" | "more" | PersonalKind;

export const personalPhoneTabs = [
  { page: "home", icon: "house" },
  { page: "dot", icon: "person.crop.circle" },
  { page: "more", icon: "square.grid.2x2" },
] as const;

const shortcuts = [
  { page: "Chats", label: msg("Chats"), icon: "bubble.left.and.bubble.right", color: "#168bd4" },
  { page: "Projects", label: msg("Projects"), icon: "folder", color: "#1da6df" },
  {
    page: "ScheduledTasks",
    label: msg("Scheduled tasks"),
    icon: "calendar.badge.clock",
    color: "#9261e4",
  },
  { page: "Providers", label: msg("Providers"), icon: "person.2", color: "#437aec" },
  { page: "Environments", label: msg("Environments"), icon: "server.rack", color: "#19a48e" },
  { page: "Voice", label: msg("Voice"), icon: "mic", color: "#ec8850" },
  { page: "Appearance", label: msg("Appearance"), icon: "paintbrush", color: "#b261cf" },
] as const;

export function personalPhoneShortcutRows(m: M, query: string) {
  const needle = query.trim().toLowerCase();
  const tiles = shortcuts
    .map((entry) => ({ ...entry, title: m(entry.label) }))
    .filter((entry) => entry.title.toLowerCase().includes(needle));
  const rows = [];
  for (let i = 0; i < tiles.length; i += 2) rows.push(tiles.slice(i, i + 2));
  return rows;
}

// Keep the theme’s message text legible on the tinted surface.
export function personalBubbleColor(background: string, foreground: string) {
  const tinted = flattenThemeColor("rgba(0, 164, 244, 0.26)", background);
  return themeColorContrastRatio(tinted, foreground) >= 4.5 ? tinted : background;
}

// Embedded media, tables and code blocks need the full measured timeline width.
export function personalTextBubble(text: string) {
  return !/(?:!\[|<img\b|^ {0,3}(?:`{3}|~{3})|^ {4}|^ {0,3}\|? *:?-+:? *\|)/im.test(text);
}

// Both tablet sidebars open existing destinations in the adjacent detail column.
export const personalTabletLinks = [
  { page: "Assistants", icon: "person.crop.circle", label: msg("Assistants") },
  { page: "ScheduledTasks", icon: "clock", label: msg("Scheduled tasks") },
  { page: "Appearance", icon: "slider.horizontal.3", label: msg("Appearance") },
  { page: "Code", icon: "chevron.left.forwardslash.chevron.right", label: msg("Code") },
  { page: "Projects", icon: "folder", label: msg("Projects") },
  { page: "Providers", icon: "person.2", label: msg("Providers") },
] as const;

export type PersonalTabletPage = (typeof personalTabletLinks)[number]["page"] | "Chats";
export const personalTabletRecentCount = 5;

export const tabletTaskFilters = [
  { value: "active", label: msg({ context: "thread list section" })`Active` },
  { value: "paused", label: msg("Paused") },
  { value: "completed", label: msg("Completed") },
] as const;
export type TabletTaskFilter = (typeof tabletTaskFilters)[number]["value"];

export function tabletTaskStatus(task: ScheduledTask): TabletTaskFilter {
  if (
    task.schedule.type === "once" &&
    task.nextRunAt === null &&
    reportedScheduledRunStatus(task) === "succeeded"
  )
    return "completed";
  return task.enabled ? "active" : "paused";
}
