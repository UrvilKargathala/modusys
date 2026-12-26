"use client";

import { useState } from "react";
import { Check, ChevronDown } from "lucide-react";
import { Popover, PopoverTrigger, PopoverContent } from "@/components/ui/popover";
import { Input } from "@/components/ui/input";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { useOrgUsers } from "@/lib/store/users-store";
import { cn, selectedFirst } from "@/lib/utils";

function Person({ name }: { name: string }) {
  return (
    <span className="flex min-w-0 items-center gap-2">
      <Avatar className="h-5 w-5">
        <AvatarFallback className="bg-primary-transparent text-[10px] text-primary">{name[0]}</AvatarFallback>
      </Avatar>
      <span className="min-w-0 truncate">{name}</span>
    </span>
  );
}

export function UserPicker({ id, value, onChange }: { id?: string; value: string; onChange: (userId: string) => void }) {
  const users = useOrgUsers();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const selected = users.find((u) => u.id === value);
  const results = users
    .filter((u) => u.name.toLowerCase().includes(query.toLowerCase()))
    .sort((a, b) => a.name.localeCompare(b.name, undefined, { sensitivity: "base", numeric: true }));

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger
        id={id}
        className="flex w-full items-center justify-between rounded-lg border border-grey-100 bg-card px-3 py-2 text-sm font-body text-grey-900 outline-none focus:border-primary"
      >
        {selected ? (
          <Person name={selected.name} />
        ) : (
          <span className="text-grey-400">Select assignee</span>
        )}
        <ChevronDown className="h-3.5 w-3.5 text-grey-400" />
      </PopoverTrigger>
      <PopoverContent align="start" className="w-64 p-2">
        <Input
          autoFocus
          placeholder="Search team members"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          className="mb-2"
        />
        <div className="flex max-h-52 flex-col overflow-y-auto">
          {selectedFirst(results, (u) => u.id === value).map((u) => (
            <button data-opt
              key={u.id}
              type="button"
              onClick={() => {
                onChange(u.id);
                setOpen(false);
                setQuery("");
              }}
              className={cn(
                "flex items-center justify-between gap-2 rounded-md px-2 py-1.5 text-left text-sm font-body hover:bg-light-600",
                u.id === value ? "bg-picked font-medium text-grey-900" : "text-grey-800"
              )}
            >
              <Person name={u.name} />
              {u.id === value && <Check className="h-3.5 w-3.5" />}
            </button>
          ))}
          {results.length === 0 && (
            <span className="px-2 py-1.5 text-sm font-body text-grey-400">No matches</span>
          )}
        </div>
      </PopoverContent>
    </Popover>
  );
}

export function UsersPicker({ id, value, onChange, max }: { id?: string; value: string[]; onChange: (userIds: string[]) => void; max: number }) {
  const users = useOrgUsers();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [onTop, setOnTop] = useState<string[]>([]);
  const names = value.map((userId) => users.find((u) => u.id === userId)?.name ?? "Unknown");
  const results = users
    .filter((u) => u.name.toLowerCase().includes(query.toLowerCase()))
    .sort(
      (a, b) =>
        Number(onTop.includes(b.id)) - Number(onTop.includes(a.id)) ||
        a.name.localeCompare(b.name, undefined, { sensitivity: "base", numeric: true })
    );

  return (
    <Popover
      open={open}
      onOpenChange={(next) => {
        setOpen(next);
        setQuery("");
        if (next) setOnTop(value);
      }}
    >
      <PopoverTrigger
        id={id}
        className="flex w-full min-w-0 items-center justify-between gap-2 rounded-lg border border-grey-100 bg-card px-3 py-2 text-left text-sm font-body text-grey-900 outline-none focus:border-primary"
      >
        {names.length === 0 ? (
          <span className="text-grey-400">Select assignees</span>
        ) : names.length === 1 ? (
          <Person name={names[0]} />
        ) : (
          <span className="flex min-w-0 items-center gap-2">
            <span className="shrink-0 rounded-full bg-primary-transparent px-2 py-0.5 text-xs font-number text-primary">{names.length}</span>
            <span className="min-w-0 truncate">{names.join(", ")}</span>
          </span>
        )}
        <ChevronDown className="h-3.5 w-3.5 shrink-0 text-grey-400" />
      </PopoverTrigger>
      <PopoverContent align="start" className="w-(--anchor-width) min-w-64 p-2">
        <Input autoFocus placeholder="Search team members" value={query} onChange={(e) => setQuery(e.target.value)} className="mb-2" />
        <div role="group" aria-label="Team members" className="flex max-h-52 flex-col overflow-y-auto">
          {results.map((u) => {
            const picked = value.includes(u.id);
            return (
              <button
                data-opt
                key={u.id}
                type="button"
                role="checkbox"
                aria-checked={picked}
                disabled={!picked && value.length >= max}
                onClick={() => onChange(picked ? value.filter((x) => x !== u.id) : [...value, u.id])}
                className={cn(
                  "flex items-center justify-between gap-2 rounded-md px-2 py-1.5 text-left text-sm font-body hover:bg-light-600 disabled:cursor-not-allowed disabled:opacity-50",
                  picked ? "bg-picked font-medium text-grey-900" : "text-grey-800"
                )}
              >
                <Person name={u.name} />
                {picked && <Check className="h-3.5 w-3.5 shrink-0" />}
              </button>
            );
          })}
          {results.length === 0 && <span className="px-2 py-1.5 text-sm font-body text-grey-400">No matches</span>}
        </div>
        <button
          type="button"
          onClick={() => setOpen(false)}
          className="mt-1 w-full rounded-md border-t border-grey-100 px-2 py-2 text-center text-sm font-body font-medium text-primary hover:bg-light-600"
        >
          Done
        </button>
      </PopoverContent>
    </Popover>
  );
}
