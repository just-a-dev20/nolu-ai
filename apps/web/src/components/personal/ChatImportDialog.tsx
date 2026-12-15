import { useState } from "react";
import { T, useGT, Var } from "gt-react";

import { randomUUID } from "~/lib/utils";
import { Button } from "../ui/button";
import {
  Dialog,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogPanel,
  DialogPopup,
  DialogTitle,
} from "../ui/dialog";
import { Input } from "../ui/input";
import { readChatExport, type ChatImport } from "./chatImport";

export function ChatImportDialog(props: {
  busy: boolean;
  onClose: () => void;
  onSelect: (entry: ChatImport) => void;
}) {
  const gt = useGT();
  const [result, setResult] = useState<{
    chats: Array<ChatImport & { key: string }>;
    skipped: number;
  } | null>(null);
  const [query, setQuery] = useState("");
  const [error, setError] = useState("");
  const [reading, setReading] = useState(false);
  const read = async (file: File) => {
    setResult(null);
    setError("");
    setQuery("");
    if (file.size > 64 * 1024 * 1024) {
      setError(gt`Choose a JSON file smaller than 64 MB.`);
      return;
    }
    setReading(true);
    try {
      const parsed = readChatExport(JSON.parse(await file.text()));
      if (!parsed.chats.length) setError(gt`No supported conversations found.`);
      else
        setResult({
          ...parsed,
          chats: parsed.chats.map((chat) => ({ ...chat, key: randomUUID() })),
        });
    } catch {
      setError(gt`Could not read the ChatGPT export.`);
    } finally {
      setReading(false);
    }
  };
  const matches = result?.chats.filter((chat) =>
    chat.title.toLowerCase().includes(query.trim().toLowerCase()),
  );
  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open && !props.busy) props.onClose();
      }}
    >
      <DialogPopup className="max-w-lg">
        <DialogHeader>
          <DialogTitle>
            <T>Import from ChatGPT</T>
          </DialogTitle>
          <DialogDescription>
            <T>
              Open conversations.json from your extracted export. Only the chat you select is sent
              to this server. Imports visible text from the active branch, up to 200 messages and
              120,000 characters.
            </T>
          </DialogDescription>
        </DialogHeader>
        <DialogPanel>
          <Input
            nativeInput
            type="file"
            accept=".json,application/json"
            disabled={props.busy || reading}
            aria-label={gt`ChatGPT export`}
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) void read(file);
            }}
          />
          {error && (
            <p className="text-sm text-destructive" role="alert">
              {error}
            </p>
          )}
          {result && matches && (
            <>
              <Input
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder={gt`Filter by name`}
                aria-label={gt`Filter by name`}
              />
              {!!result.skipped && (
                <p className="text-sm text-muted-foreground">
                  <T>
                    Skipped empty, unsupported or oversized chats (<Var>{result.skipped}</Var>).
                  </T>
                </p>
              )}
              {matches.length === 0 && (
                <p className="text-sm text-muted-foreground">
                  <T>No matches</T>
                </p>
              )}
              {matches.slice(0, 100).map((chat) => (
                <div key={chat.key} className="flex items-center justify-between gap-3">
                  <span className="truncate text-sm" dir="auto">
                    {chat.title}
                  </span>
                  <Button
                    size="sm"
                    variant="outline"
                    disabled={props.busy}
                    onClick={() => props.onSelect(chat)}
                  >
                    <T>Import</T>
                  </Button>
                </div>
              ))}
              {matches.length > 100 && (
                <p className="text-sm text-muted-foreground">
                  <T>Showing the first 100 matches. Refine your search to see more.</T>
                </p>
              )}
            </>
          )}
        </DialogPanel>
        <DialogFooter>
          <Button variant="outline" disabled={props.busy} onClick={props.onClose}>
            <T>Cancel</T>
          </Button>
        </DialogFooter>
      </DialogPopup>
    </Dialog>
  );
}
