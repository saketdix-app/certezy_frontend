import { useEffect, useMemo, useState } from "react";
import { Check, Globe2, Lock, Search } from "lucide-react";

import chatService from "@/services/chatService";
import { cn } from "@/lib/utils";
import { ROLE_LABEL } from "@/lib/chat";

const COLORS = ["bg-sky-600", "bg-emerald-600", "bg-violet-600", "bg-amber-600", "bg-rose-600", "bg-teal-600", "bg-indigo-600", "bg-fuchsia-600"];

export function Avatar({ name, src, id = 0, size = 36, group, type }) {
    const [broken, setBroken] = useState(false);
    const initials =
        String(name ?? "?")
            .trim()
            .split(/\s+/)
            .slice(0, 2)
            .map((w) => w[0]?.toUpperCase())
            .join("") || "?";
    const style = { width: size, height: size, fontSize: Math.round(size * 0.38) };
    if (group) {
        const Icon = type === "private" ? Lock : Globe2;
        return (
            <span style={style} className="inline-flex shrink-0 items-center justify-center rounded-xl bg-action-soft text-action-soft-ink" aria-hidden="true">
                <Icon size={Math.round(size * 0.48)} />
            </span>
        );
    }
    if (src && !broken) return <img src={src} alt="" style={style} onError={() => setBroken(true)} className="shrink-0 rounded-full object-cover" />;
    return (
        <span style={style} className={cn("inline-flex shrink-0 items-center justify-center rounded-full font-bold text-white", COLORS[Number(id) % COLORS.length])} aria-hidden="true">
            {initials}
        </span>
    );
}

/** Pick people on the team (checkbox list with search). */
export function PeoplePicker({ selected, onChange, exclude = [], meId, single = false, onPick }) {
    const [people, setPeople] = useState(null);
    const [q, setQ] = useState("");
    useEffect(() => {
        let alive = true;
        chatService
            .people()
            .then(({ data }) => alive && setPeople(data?.data ?? []))
            .catch(() => alive && setPeople([]));
        return () => {
            alive = false;
        };
    }, []);
    const list = useMemo(() => {
        const skip = new Set([...exclude, meId].filter(Boolean));
        const s = q.trim().toLowerCase();
        return (people ?? []).filter((p) => !skip.has(p.id) && (!s || p.name.toLowerCase().includes(s) || (ROLE_LABEL[p.role] ?? "").toLowerCase().includes(s)));
    }, [people, q, exclude, meId]);
    const toggle = (id) => {
        if (single) return onPick?.(id);
        onChange(selected.includes(id) ? selected.filter((x) => x !== id) : [...selected, id]);
    };
    return (
        <div>
            <label className="relative block">
                <Search size={16} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" aria-hidden="true" />
                <input
                    value={q}
                    onChange={(e) => setQ(e.target.value)}
                    placeholder="Search people"
                    aria-label="Search people"
                    className="w-full rounded-lg border border-slate-200 bg-surface py-2 pl-9 pr-3 text-ui focus:border-action focus:outline-none"
                />
            </label>
            <ul className="mt-2 max-h-72 overflow-y-auto rounded-lg border border-slate-200">
                {people === null && <li className="p-3 text-small text-slate-500">Loading…</li>}
                {people !== null && !list.length && <li className="p-3 text-small text-slate-500">No one found</li>}
                {list.map((p) => {
                    const on = selected?.includes(p.id);
                    return (
                        <li key={p.id}>
                            <button
                                type="button"
                                onClick={() => toggle(p.id)}
                                aria-pressed={single ? undefined : on}
                                className="flex w-full items-center gap-3 px-3 py-2 text-left hover:bg-slate-50"
                            >
                                <Avatar name={p.name} src={p.avatar} id={p.id} size={32} />
                                <span className="min-w-0 flex-1">
                                    <span className="block truncate text-ui font-medium text-slate-900">{p.name}</span>
                                    <span className="block text-small text-slate-500">{ROLE_LABEL[p.role] ?? p.role}</span>
                                </span>
                                {!single && (
                                    <span
                                        className={cn(
                                            "inline-flex h-5 w-5 items-center justify-center rounded border",
                                            on ? "border-action bg-action text-white" : "border-slate-300"
                                        )}
                                        aria-hidden="true"
                                    >
                                        {on && <Check size={14} />}
                                    </span>
                                )}
                            </button>
                        </li>
                    );
                })}
            </ul>
        </div>
    );
}
