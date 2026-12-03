"use client";

import { RefreshCw, Search, Trash2 } from "lucide-react";
import { useId, useState, type FormEvent } from "react";
import { Button } from "./ui";

interface SearchBarProps {
  initialValue: string;
  history: string[];
  loading: boolean;
  onSearch: (pid: string) => void;
  onClearHistory: () => void;
}

export function SearchBar({ initialValue, history, loading, onSearch, onClearHistory }: SearchBarProps) {
  const [value, setValue] = useState(initialValue);
  const listId = useId();

  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (value.trim()) onSearch(value);
  };

  return (
    <form onSubmit={submit} className="flex flex-col gap-2 sm:flex-row" role="search">
      <div className="relative flex-1">
        <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted" aria-hidden />
        <input
          type="text"
          value={value}
          onChange={(e) => setValue(e.target.value)}
          list={listId}
          placeholder="FAIR Digital Object PID, e.g. 21.T11981/…"
          aria-label="FAIR Digital Object PID"
          autoComplete="off"
          autoCapitalize="off"
          spellCheck={false}
          className="h-11 w-full rounded-lg border border-border bg-surface pl-9 pr-3 font-mono text-sm placeholder:font-sans placeholder:text-muted"
        />
        <datalist id={listId}>
          {history.map((pid) => (
            <option key={pid} value={pid} />
          ))}
        </datalist>
      </div>
      <div className="flex gap-2">
        <Button type="submit" variant="primary" className="h-11 flex-1 sm:flex-none" disabled={loading || !value.trim()}>
          <RefreshCw className={loading ? "size-4 animate-spin" : "size-4"} aria-hidden />
          {loading ? "Loading" : "Load"}
        </Button>
        <Button
          variant="secondary"
          className="h-11"
          onClick={onClearHistory}
          disabled={history.length === 0}
          title="Clear PID history"
        >
          <Trash2 className="size-4" aria-hidden />
          <span className="sm:sr-only lg:not-sr-only">Clear history</span>
        </Button>
      </div>
    </form>
  );
}
