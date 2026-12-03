"use client";

import { useCallback, useMemo, useRef, useState } from "react";
import type { MessageLevel } from "@/lib/types";

export interface LogMessage {
  id: number;
  level: MessageLevel;
  text: string;
  time: Date;
}

export function useMessages() {
  const [messages, setMessages] = useState<LogMessage[]>([]);
  const nextId = useRef(1);

  const add = useCallback((level: MessageLevel, text: string) => {
    setMessages((current) => [{ id: nextId.current++, level, text, time: new Date() }, ...current]);
  }, []);

  const api = useMemo(
    () => ({
      info: (text: string) => add("info", text),
      error: (text: string) => add("error", text),
      close: (id: number) => setMessages((m) => m.filter((x) => x.id !== id)),
      /** Removes all messages, or only those of the given level. */
      clear: (level?: MessageLevel) => setMessages((m) => (level ? m.filter((x) => x.level !== level) : [])),
    }),
    [add],
  );

  return { messages, ...api };
}
