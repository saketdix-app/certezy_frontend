import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { useSelector } from "react-redux";
import toast from "react-hot-toast";
import {
    ArrowDown,
    ArrowLeft,
    BellOff,
    Download,
    FileText,
    Globe2,
    Info,
    Loader2,
    Lock,
    MessageSquarePlus,
    Paperclip,
    Pencil,
    Search,
    SendHorizontal,
    Trash2,
    Users,
    WifiOff,
    X,
} from "lucide-react";

import { selectUser } from "@/features/auth/authSlice";
import chatService, { CHAT_FILE_TYPES, CHAT_MAX_FILE } from "@/services/chatService";
import { CHAT_READ_EVENT, useChatSocket } from "@/lib/chatSocket";
import { CrmModal } from "@/components/crm/crmShared";
import { cn } from "@/lib/utils";
import { Avatar, PeoplePicker } from "./chatParts";
import { ROLE_LABEL, apiError, dayLabel, fileSize, previewOf, shortTime } from "@/lib/chat";

const btn = "inline-flex items-center justify-center gap-1.5 rounded-lg px-3 py-2 text-ui font-semibold transition-colors disabled:opacity-50";
const primary = `${btn} bg-action text-white hover:opacity-90`;
const ghost = `${btn} border border-slate-200 text-slate-700 hover:bg-slate-50`;

/**
 * Team Chat: the list of chats on the left, the open chat on the right.
 * On phones one at a time. `base` is "/admin/chat" or "/consultant/chat".
 */
export default function TeamChat({ base }) {
    const { roomId: roomParam } = useParams();
    const roomId = Number(roomParam) || null;
    const navigate = useNavigate();
    const me = useSelector(selectUser);
    const { socket, connected } = useChatSocket();
    const [rooms, setRooms] = useState(null);
    const [tab, setTab] = useState("chats");
    const [discover, setDiscover] = useState(null);
    const [q, setQ] = useState("");
    const [modal, setModal] = useState(null); // "group" | "direct"

    const loadRooms = useCallback(
        () =>
            chatService
                .rooms()
                .then(({ data }) => setRooms(data?.data ?? []))
                .catch((err) => {
                    setRooms((r) => r ?? []);
                    toast.error(apiError(err, "Couldn't load chats"));
                }),
        []
    );
    const loadDiscover = useCallback(
        () =>
            chatService
                .discover()
                .then(({ data }) => setDiscover(data?.data ?? []))
                .catch(() => setDiscover([])),
        []
    );

    useEffect(() => {
        loadRooms();
    }, [loadRooms]);
    useEffect(() => {
        if (tab === "find") loadDiscover();
    }, [tab, loadDiscover]);

    // Live: update the list in place from the event (no extra requests).
    // Only rare changes (added to / removed from a chat, reconnect) reload it.
    useEffect(() => {
        if (!socket) return undefined;
        let t = null;
        const reload = () => {
            clearTimeout(t);
            t = setTimeout(loadRooms, 1000);
        };
        const onMessage = (m) =>
            setRooms((list) => {
                if (!list) return list;
                const room = list.find((r) => r.id === m.room_id);
                if (!room) {
                    reload(); // a chat I was just added to
                    return list;
                }
                const counts = m.kind !== "system" && m.user?.id !== me?.id && m.room_id !== roomId;
                const updated = {
                    ...room,
                    unread: (room.unread ?? 0) + (counts ? 1 : 0),
                    last_message: { id: m.id, text: previewOf(m), kind: m.kind, user_id: m.user?.id ?? null, user_name: m.user?.name ?? null, created_at: m.created_at },
                    last_message_at: m.created_at,
                };
                return [updated, ...list.filter((r) => r.id !== m.room_id)];
            });
        const onUpdated = (m) =>
            setRooms((list) =>
                list?.map((r) => (r.id === m.room_id && r.last_message?.id === m.id ? { ...r, last_message: { ...r.last_message, text: previewOf(m) } } : r)) ?? list
            );
        const onRead = ({ room_id: id }) =>
            setRooms((list) => (list?.some((r) => r.id === id && r.unread) ? list.map((r) => (r.id === id ? { ...r, unread: 0 } : r)) : list));
        const removed = ({ room_id: id }) => {
            if (id === roomId) {
                toast("You're no longer in that chat");
                navigate(base, { replace: true });
            }
            setRooms((list) => list?.filter((r) => r.id !== id) ?? list);
        };
        socket.on("chat:message", onMessage);
        socket.on("chat:message_updated", onUpdated);
        socket.on("chat:room", reload);
        socket.on("chat:read", onRead);
        socket.on("chat:room_removed", removed);
        socket.on("connect", reload);
        return () => {
            clearTimeout(t);
            socket.off("chat:message", onMessage);
            socket.off("chat:message_updated", onUpdated);
            socket.off("chat:room", reload);
            socket.off("chat:read", onRead);
            socket.off("chat:room_removed", removed);
            socket.off("connect", reload);
        };
    }, [socket, loadRooms, roomId, base, navigate, me?.id]);

    const open = (id) => navigate(`${base}/${id}`);
    const shown = useMemo(() => {
        const s = q.trim().toLowerCase();
        return (rooms ?? []).filter((r) => !s || r.name?.toLowerCase().includes(s));
    }, [rooms, q]);

    // Callbacks for the open chat must stay the same between renders: the chat
    // reloads when they change (a new function each render made it reload forever).
    const markedRead = useCallback((id) => {
        // Only change the list (and re-render) when the count actually changes
        setRooms((list) => (list?.some((r) => r.id === id && r.unread) ? list.map((r) => (r.id === id ? { ...r, unread: 0 } : r)) : list));
        window.dispatchEvent(new Event(CHAT_READ_EVENT));
    }, []);
    const leaveOpenChat = useCallback(() => {
        loadRooms();
        navigate(base, { replace: true });
    }, [loadRooms, navigate, base]);

    return (
        <div className="flex h-[calc(100dvh-150px)] min-h-[480px] overflow-hidden rounded-2xl border border-slate-200 bg-surface">
            {/* ── Chat list ── */}
            <aside className={cn("flex w-full flex-col border-r border-slate-200 lg:w-[330px] lg:shrink-0", roomId && "hidden lg:flex")}>
                <div className="flex items-center justify-between gap-2 border-b border-slate-200 px-4 py-3">
                    <h2 className="whitespace-nowrap text-ui font-bold text-slate-900">Chats</h2>
                    <div className="flex gap-1.5">
                        <button type="button" className={cn(ghost, "px-2.5")} onClick={() => setModal("direct")} title="Message one person" aria-label="New chat">
                            <MessageSquarePlus size={17} aria-hidden="true" />
                        </button>
                        <button type="button" className={cn(primary, "whitespace-nowrap px-2.5")} onClick={() => setModal("group")}>
                            <Users size={16} aria-hidden="true" /> New group
                        </button>
                    </div>
                </div>
                {!connected && (
                    <p className="flex items-center gap-2 bg-amber-50 px-4 py-1.5 text-small text-amber-800">
                        <WifiOff size={14} aria-hidden="true" /> Connecting… new messages may be delayed
                    </p>
                )}
                <div className="flex gap-1 px-3 pt-3" role="tablist">
                    {[
                        ["chats", "My chats"],
                        ["find", "Find groups"],
                    ].map(([k, label]) => (
                        <button
                            key={k}
                            type="button"
                            role="tab"
                            aria-selected={tab === k}
                            onClick={() => setTab(k)}
                            className={cn(
                                "flex-1 rounded-lg px-3 py-1.5 text-ui font-semibold",
                                tab === k ? "bg-action-soft text-action-soft-ink" : "text-slate-600 hover:bg-slate-100"
                            )}
                        >
                            {label}
                        </button>
                    ))}
                </div>
                {tab === "chats" ? (
                    <>
                        <label className="relative mx-3 mt-3 block">
                            <Search size={16} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" aria-hidden="true" />
                            <input
                                value={q}
                                onChange={(e) => setQ(e.target.value)}
                                placeholder="Search chats"
                                aria-label="Search chats"
                                className="w-full rounded-lg border border-slate-200 bg-surface py-2 pl-9 pr-3 text-ui focus:border-action focus:outline-none"
                            />
                        </label>
                        <ul className="mt-2 flex-1 overflow-y-auto px-2 pb-3">
                            {rooms === null && <li className="p-4 text-small text-slate-500">Loading…</li>}
                            {rooms !== null && !shown.length && (
                                <li className="p-6 text-center text-small text-slate-500">
                                    {q ? "No chats match" : "No chats yet. Start one with a teammate, create a group, or join one under “Find groups”."}
                                </li>
                            )}
                            {shown.map((r) => (
                                <li key={r.id}>
                                    <button
                                        type="button"
                                        onClick={() => open(r.id)}
                                        aria-current={r.id === roomId ? "true" : undefined}
                                        className={cn(
                                            "flex w-full items-center gap-3 rounded-xl px-2.5 py-2.5 text-left",
                                            r.id === roomId ? "bg-action-soft" : "hover:bg-slate-50"
                                        )}
                                    >
                                        <Avatar
                                            name={r.name}
                                            src={r.other_user?.avatar}
                                            id={r.other_user?.id ?? r.id}
                                            group={r.type !== "direct"}
                                            type={r.type}
                                            size={42}
                                        />
                                        <span className="min-w-0 flex-1">
                                            <span className="flex items-center gap-2">
                                                <span className={cn("truncate text-ui text-slate-900", r.unread ? "font-bold" : "font-semibold")}>{r.name}</span>
                                                {r.muted && <BellOff size={13} className="shrink-0 text-slate-400" aria-label="Muted" />}
                                                <span className="ml-auto shrink-0 text-label text-slate-500">{shortTime(r.last_message?.created_at ?? r.last_message_at)}</span>
                                            </span>
                                            <span className="mt-0.5 flex items-center gap-2">
                                                <span className={cn("truncate text-small", r.unread ? "text-slate-800" : "text-slate-500")}>
                                                    {r.last_message
                                                        ? `${r.type !== "direct" && r.last_message.user_name ? `${r.last_message.user_id === me?.id ? "You" : r.last_message.user_name.split(" ")[0]}: ` : r.last_message.user_id === me?.id ? "You: " : ""}${r.last_message.text ?? ""}`
                                                        : "No messages yet"}
                                                </span>
                                                {r.unread > 0 && (
                                                    <span
                                                        className={cn(
                                                            "ml-auto inline-flex min-w-5 shrink-0 items-center justify-center rounded-full px-1.5 text-label font-bold text-white",
                                                            r.muted ? "bg-slate-400" : "bg-action"
                                                        )}
                                                        aria-label={`${r.unread} unread`}
                                                    >
                                                        {r.unread > 99 ? "99+" : r.unread}
                                                    </span>
                                                )}
                                            </span>
                                        </span>
                                    </button>
                                </li>
                            ))}
                        </ul>
                    </>
                ) : (
                    <ul className="mt-2 flex-1 overflow-y-auto px-2 pb-3">
                        {discover === null && <li className="p-4 text-small text-slate-500">Loading…</li>}
                        {discover !== null && !discover.length && (
                            <li className="p-6 text-center text-small text-slate-500">No other groups to join right now. Create one with “New group”.</li>
                        )}
                        {discover?.map((g) => (
                            <li key={g.id} className="flex items-center gap-3 rounded-xl px-2.5 py-2.5">
                                <Avatar group type={g.type} size={42} />
                                <span className="min-w-0 flex-1">
                                    <span className="block truncate text-ui font-semibold text-slate-900">{g.name}</span>
                                    <span className="block truncate text-small text-slate-500">
                                        {g.type === "private" ? "Private · " : ""}
                                        {g.member_count} member{g.member_count === 1 ? "" : "s"}
                                        {g.description ? ` · ${g.description}` : ""}
                                    </span>
                                </span>
                                {g.can_join ? (
                                    <button
                                        type="button"
                                        className={ghost}
                                        onClick={async () => {
                                            try {
                                                await chatService.join(g.id);
                                                await loadRooms();
                                                setTab("chats");
                                                open(g.id);
                                            } catch (err) {
                                                toast.error(apiError(err));
                                            }
                                        }}
                                    >
                                        Join
                                    </button>
                                ) : (
                                    <span className="text-label text-slate-500">Invite only</span>
                                )}
                            </li>
                        ))}
                    </ul>
                )}
            </aside>

            {/* ── Open chat ── */}
            <section className={cn("min-w-0 flex-1", !roomId && "hidden lg:flex")}>
                {roomId ? (
                    <Conversation
                        key={roomId}
                        roomId={roomId}
                        me={me}
                        socket={socket}
                        onBack={() => navigate(base)}
                        onChanged={loadRooms}
                        onRead={markedRead}
                        onLeft={leaveOpenChat}
                    />
                ) : (
                    <div className="flex h-full w-full flex-col items-center justify-center gap-2 p-8 text-center">
                        <Users size={40} className="text-slate-300" aria-hidden="true" />
                        <p className="text-ui font-semibold text-slate-700">Pick a chat, or start a new one</p>
                        <p className="max-w-sm text-small text-slate-500">
                            Public groups are open to the whole team. Private groups are only for the people a group admin adds.
                        </p>
                    </div>
                )}
            </section>

            {modal === "group" && (
                <NewGroupModal
                    meId={me?.id}
                    onClose={() => setModal(null)}
                    onCreated={(room) => {
                        setModal(null);
                        loadRooms();
                        open(room.id);
                    }}
                />
            )}
            {modal === "direct" && (
                <CrmModal title="Message a teammate" onClose={() => setModal(null)}>
                    <PeoplePicker
                        single
                        meId={me?.id}
                        onPick={async (id) => {
                            try {
                                const { data } = await chatService.openDirect(id);
                                setModal(null);
                                await loadRooms();
                                open(data.data.id);
                            } catch (err) {
                                toast.error(apiError(err));
                            }
                        }}
                    />
                </CrmModal>
            )}
        </div>
    );
}

function NewGroupModal({ meId, onClose, onCreated }) {
    const [name, setName] = useState("");
    const [description, setDescription] = useState("");
    const [type, setType] = useState("public");
    const [members, setMembers] = useState([]);
    const [busy, setBusy] = useState(false);
    const submit = async (e) => {
        e.preventDefault();
        if (!name.trim()) return toast.error("Give the group a name");
        setBusy(true);
        try {
            const { data } = await chatService.createGroup({ name: name.trim(), description: description.trim(), type, member_ids: members });
            toast.success("Group created");
            onCreated(data.data);
        } catch (err) {
            toast.error(apiError(err));
        } finally {
            setBusy(false);
        }
    };
    return (
        <CrmModal title="New group" onClose={onClose} wide>
            <form onSubmit={submit} className="space-y-4">
                <label className="block">
                    <span className="text-small font-semibold text-slate-700">Group name</span>
                    <input
                        value={name}
                        onChange={(e) => setName(e.target.value)}
                        maxLength={80}
                        autoFocus
                        placeholder="e.g. Sales team"
                        className="mt-1 w-full rounded-lg border border-slate-200 bg-surface px-3 py-2 text-ui focus:border-action focus:outline-none"
                    />
                </label>
                <label className="block">
                    <span className="text-small font-semibold text-slate-700">Description (optional)</span>
                    <input
                        value={description}
                        onChange={(e) => setDescription(e.target.value)}
                        maxLength={300}
                        placeholder="What's this group for?"
                        className="mt-1 w-full rounded-lg border border-slate-200 bg-surface px-3 py-2 text-ui focus:border-action focus:outline-none"
                    />
                </label>
                <fieldset>
                    <legend className="text-small font-semibold text-slate-700">Who can join</legend>
                    <div className="mt-1 grid gap-2 sm:grid-cols-2">
                        {[
                            ["public", Globe2, "Public", "Anyone on the team can find and join it"],
                            ["private", Lock, "Private", "Only people a group admin adds"],
                        ].map(([k, Icon, label, hint]) => (
                            <label
                                key={k}
                                className={cn(
                                    "flex cursor-pointer items-start gap-3 rounded-xl border p-3",
                                    type === k ? "border-action bg-action-soft" : "border-slate-200 hover:bg-slate-50"
                                )}
                            >
                                <input type="radio" name="type" value={k} checked={type === k} onChange={() => setType(k)} className="sr-only" />
                                <Icon size={18} className="mt-0.5 text-action" aria-hidden="true" />
                                <span>
                                    <span className="block text-ui font-semibold text-slate-900">{label}</span>
                                    <span className="block text-small text-slate-500">{hint}</span>
                                </span>
                            </label>
                        ))}
                    </div>
                </fieldset>
                <div>
                    <p className="text-small font-semibold text-slate-700">
                        Add people {members.length > 0 && <span className="font-normal text-slate-500">· {members.length} selected</span>}
                    </p>
                    <div className="mt-1">
                        <PeoplePicker selected={members} onChange={setMembers} meId={meId} />
                    </div>
                </div>
                <div className="flex justify-end gap-2">
                    <button type="button" className={ghost} onClick={onClose}>
                        Cancel
                    </button>
                    <button type="submit" className={primary} disabled={busy}>
                        {busy && <Loader2 size={16} className="animate-spin" aria-hidden="true" />} Create group
                    </button>
                </div>
            </form>
        </CrmModal>
    );
}

let clientSeq = 0;
const newClientId = () => `c${Date.now().toString(36)}${(clientSeq++).toString(36)}`;

function Conversation({ roomId, me, socket, onBack, onChanged, onRead, onLeft }) {
    const [room, setRoom] = useState(null);
    const [messages, setMessages] = useState([]);
    const [hasMore, setHasMore] = useState(false);
    const [loading, setLoading] = useState(true);
    const [olderBusy, setOlderBusy] = useState(false);
    const [blocked, setBlocked] = useState(null); // preview of a public group I'm not in
    const [text, setText] = useState("");
    const [editing, setEditing] = useState(null);
    const [typing, setTyping] = useState({});
    const [showInfo, setShowInfo] = useState(false);
    const [newBelow, setNewBelow] = useState(false);
    const listRef = useRef(null);
    const inputRef = useRef(null);
    const fileRef = useRef(null);
    const lastTypingSent = useRef(0);
    const nearBottom = useRef(true);

    const loadRoom = useCallback(
        () =>
            chatService
                .room(roomId)
                .then(({ data }) => {
                    setRoom(data.data);
                    return data.data;
                })
                .catch((err) => {
                    toast.error(apiError(err, "Chat not found"));
                    onLeft();
                    return null;
                }),
        [roomId, onLeft]
    );

    const scrollToBottom = (smooth) => {
        const el = listRef.current;
        if (el) el.scrollTo({ top: el.scrollHeight, behavior: smooth ? "smooth" : "auto" });
        setNewBelow(false);
    };

    // Mark read at most every 2 s (a busy group would otherwise send one per message)
    const readTimer = useRef(null);
    const lastRead = useRef(0);
    const markRead = useCallback(() => {
        if (document.hidden || readTimer.current) return;
        const wait = Math.max(0, lastRead.current + 2000 - Date.now());
        readTimer.current = setTimeout(() => {
            readTimer.current = null;
            lastRead.current = Date.now();
            chatService
                .read(roomId)
                .then(() => onRead(roomId))
                .catch(() => {});
        }, wait);
    }, [roomId, onRead]);
    useEffect(() => () => clearTimeout(readTimer.current), []);

    // First load
    useEffect(() => {
        let alive = true;
        setLoading(true);
        (async () => {
            const r = await loadRoom();
            if (!alive || !r) return;
            if (!r.is_member) {
                setBlocked(r);
                setLoading(false);
                return;
            }
            try {
                const { data } = await chatService.messages(roomId);
                if (!alive) return;
                setMessages(data.data.items);
                setHasMore(data.data.has_more);
                markRead();
            } catch (err) {
                toast.error(apiError(err));
            } finally {
                if (alive) setLoading(false);
                requestAnimationFrame(() => scrollToBottom(false));
            }
        })();
        return () => {
            alive = false;
        };
    }, [roomId, loadRoom, markRead]);

    // Live events for this chat
    useEffect(() => {
        if (!socket) return undefined;
        const timers = {};
        const onMessage = (m) => {
            if (m.room_id !== roomId) return;
            setMessages((list) => {
                if (list.some((x) => x.id === m.id)) return list;
                const i = m.client_id ? list.findIndex((x) => x.client_id === m.client_id) : -1;
                if (i >= 0) return list.map((x, j) => (j === i ? m : x));
                return [...list, m];
            });
            if (m.user) setTyping((t) => ({ ...t, [m.user.id]: undefined }));
            if (m.kind === "system") loadRoom();
            if (nearBottom.current || m.user?.id === me?.id) requestAnimationFrame(() => scrollToBottom(true));
            else setNewBelow(true);
            if (m.user?.id !== me?.id) markRead();
        };
        const onUpdated = (m) => m.room_id === roomId && setMessages((list) => list.map((x) => (x.id === m.id ? m : x)));
        const onTyping = ({ room_id: id, user_id: uid, name }) => {
            if (id !== roomId) return;
            setTyping((t) => ({ ...t, [uid]: name }));
            clearTimeout(timers[uid]);
            timers[uid] = setTimeout(() => setTyping((t) => ({ ...t, [uid]: undefined })), 3500);
        };
        const onRoom = ({ room_id: id }) => id === roomId && loadRoom();
        // Back online: fetch what was missed
        const onConnect = () =>
            setMessages((list) => {
                const lastId = [...list].reverse().find((x) => typeof x.id === "number")?.id;
                if (lastId)
                    chatService
                        .messages(roomId, { after: lastId, limit: 100 })
                        .then(({ data }) => setMessages((l) => [...l, ...data.data.items.filter((m) => !l.some((x) => x.id === m.id))]))
                        .catch(() => {});
                return list;
            });
        const onVisible = () => !document.hidden && markRead();
        socket.on("chat:message", onMessage);
        socket.on("chat:message_updated", onUpdated);
        socket.on("chat:typing", onTyping);
        socket.on("chat:room", onRoom);
        socket.on("connect", onConnect);
        document.addEventListener("visibilitychange", onVisible);
        return () => {
            Object.values(timers).forEach(clearTimeout);
            socket.off("chat:message", onMessage);
            socket.off("chat:message_updated", onUpdated);
            socket.off("chat:typing", onTyping);
            socket.off("chat:room", onRoom);
            socket.off("connect", onConnect);
            document.removeEventListener("visibilitychange", onVisible);
        };
    }, [socket, roomId, me?.id, loadRoom, markRead]);

    const loadOlder = async () => {
        if (olderBusy || !hasMore) return;
        const first = messages.find((m) => typeof m.id === "number");
        if (!first) return;
        setOlderBusy(true);
        const el = listRef.current;
        const prevHeight = el?.scrollHeight ?? 0;
        try {
            const { data } = await chatService.messages(roomId, { before: first.id });
            setMessages((list) => [...data.data.items, ...list]);
            setHasMore(data.data.has_more);
            requestAnimationFrame(() => {
                if (el) el.scrollTop = el.scrollHeight - prevHeight;
            });
        } catch (err) {
            toast.error(apiError(err));
        } finally {
            setOlderBusy(false);
        }
    };

    const onScroll = (e) => {
        const el = e.currentTarget;
        nearBottom.current = el.scrollHeight - el.scrollTop - el.clientHeight < 120;
        if (nearBottom.current) setNewBelow(false);
        if (el.scrollTop < 80) loadOlder();
    };

    const sendTyping = () => {
        const now = Date.now();
        if (socket && now - lastTypingSent.current > 2000) {
            lastTypingSent.current = now;
            socket.emit("chat:typing", { room_id: roomId });
        }
    };

    const send = async (body, attachment, clientId = newClientId()) => {
        const pending = {
            id: clientId,
            client_id: clientId,
            room_id: roomId,
            kind: attachment ? (attachment.mime.startsWith("image/") ? "image" : "file") : "text",
            body,
            user: { id: me.id, name: me.name },
            file: attachment ? { name: attachment.name, mime: attachment.mime, size: attachment.size, url: attachment.preview } : null,
            created_at: new Date().toISOString(),
            pending: true,
        };
        setMessages((list) => [...list.filter((m) => m.client_id !== clientId), pending]);
        requestAnimationFrame(() => scrollToBottom(true));
        try {
            const { data } = await chatService.send(roomId, {
                body,
                client_id: clientId,
                attachment: attachment ? { key: attachment.key, name: attachment.name, mime: attachment.mime, size: attachment.size } : null,
            });
            const m = data.data;
            setMessages((list) => {
                const without = list.filter((x) => x.id !== m.id);
                const i = without.findIndex((x) => x.client_id === clientId);
                return i >= 0 ? without.map((x, j) => (j === i ? m : x)) : [...without, m];
            });
        } catch (err) {
            setMessages((list) => list.map((x) => (x.client_id === clientId ? { ...x, pending: false, failed: apiError(err, "Not sent") } : x)));
        }
    };

    const submit = async (e) => {
        e?.preventDefault();
        const body = text.trim();
        if (!body) return;
        if (editing) {
            try {
                const { data } = await chatService.edit(editing.id, body);
                setMessages((list) => list.map((x) => (x.id === data.data.id ? data.data : x)));
                setEditing(null);
                setText("");
            } catch (err) {
                toast.error(apiError(err));
            }
            return;
        }
        setText("");
        send(body);
        inputRef.current?.focus();
    };

    const attach = async (file) => {
        if (!file) return;
        if (!CHAT_FILE_TYPES.includes(file.type)) return toast.error("Send a photo, PDF, Word, Excel, PowerPoint, CSV, text or ZIP file");
        if (file.size > CHAT_MAX_FILE) return toast.error("Files can be up to 25 MB");
        const clientId = newClientId();
        const caption = text.trim();
        setText("");
        const preview = file.type.startsWith("image/") ? URL.createObjectURL(file) : null;
        setMessages((list) => [
            ...list,
            {
                id: clientId,
                client_id: clientId,
                room_id: roomId,
                kind: preview ? "image" : "file",
                body: caption,
                user: { id: me.id, name: me.name },
                file: { name: file.name, mime: file.type, size: file.size, url: preview },
                created_at: new Date().toISOString(),
                pending: true,
                progress: 0,
            },
        ]);
        requestAnimationFrame(() => scrollToBottom(true));
        try {
            const att = await chatService.upload(roomId, file, (p) =>
                setMessages((list) => list.map((x) => (x.client_id === clientId ? { ...x, progress: p } : x)))
            );
            await send(caption, { ...att, preview }, clientId);
        } catch (err) {
            setMessages((list) => list.map((x) => (x.client_id === clientId ? { ...x, pending: false, failed: apiError(err, "Upload failed") } : x)));
        }
    };

    const startEdit = (m) => {
        setEditing(m);
        setText(m.body ?? "");
        inputRef.current?.focus();
    };
    const remove = async (m) => {
        if (!window.confirm("Delete this message for everyone?")) return;
        try {
            const { data } = await chatService.remove(m.id);
            setMessages((list) => list.map((x) => (x.id === data.data.id ? data.data : x)));
        } catch (err) {
            toast.error(apiError(err));
        }
    };

    if (loading && !room) {
        return (
            <div className="flex h-full w-full items-center justify-center text-slate-400">
                <Loader2 className="animate-spin" aria-label="Loading" />
            </div>
        );
    }
    if (!room) return null;

    const isGroup = room.type !== "direct";
    const amAdmin = room.my_role === "admin";
    const typers = Object.entries(typing)
        .filter(([, n]) => n)
        .map(([, n]) => n.split(" ")[0]);

    return (
        <div className="relative flex h-full w-full">
            <div className="flex min-w-0 flex-1 flex-col">
                {/* Header */}
                <header className="flex items-center gap-3 border-b border-slate-200 px-3 py-2.5 sm:px-4">
                    <button type="button" onClick={onBack} className="rounded-lg p-1.5 hover:bg-slate-100 lg:hidden" aria-label="Back to chats">
                        <ArrowLeft size={20} />
                    </button>
                    <Avatar name={room.name} src={room.other_user?.avatar} id={room.other_user?.id ?? room.id} group={isGroup} type={room.type} size={38} />
                    <button type="button" onClick={() => setShowInfo((v) => !v)} className="min-w-0 flex-1 text-left">
                        <span className="flex items-center gap-1.5">
                            <span className="truncate text-ui font-bold text-slate-900">{room.name}</span>
                            {room.type === "private" && <Lock size={13} className="text-slate-400" aria-label="Private group" />}
                        </span>
                        <span className="block truncate text-small text-slate-500">
                            {typers.length
                                ? `${typers.join(", ")} ${typers.length === 1 ? "is" : "are"} typing…`
                                : isGroup
                                  ? `${room.members?.length ?? room.member_count} members${room.type === "public" ? " · Public" : " · Private"}`
                                  : ROLE_LABEL[room.other_user?.role] ?? ""}
                        </span>
                    </button>
                    <button
                        type="button"
                        onClick={() => setShowInfo((v) => !v)}
                        className={cn("rounded-lg p-2 hover:bg-slate-100", showInfo && "bg-slate-100")}
                        aria-label="Chat details"
                        aria-expanded={showInfo}
                    >
                        <Info size={19} />
                    </button>
                </header>

                {blocked ? (
                    <div className="flex flex-1 flex-col items-center justify-center gap-3 p-8 text-center">
                        <Avatar group type={room.type} size={56} />
                        <p className="text-h3 font-bold text-slate-900">{room.name}</p>
                        {room.description && <p className="max-w-md text-ui text-slate-600">{room.description}</p>}
                        <p className="text-small text-slate-500">{room.members?.length ?? 0} members</p>
                        {room.can_join ? (
                            <button
                                type="button"
                                className={primary}
                                onClick={async () => {
                                    try {
                                        await chatService.join(room.id);
                                        setBlocked(null);
                                        onChanged();
                                        const r = await loadRoom();
                                        if (r) {
                                            const { data } = await chatService.messages(roomId);
                                            setMessages(data.data.items);
                                            setHasMore(data.data.has_more);
                                            requestAnimationFrame(() => scrollToBottom(false));
                                        }
                                    } catch (err) {
                                        toast.error(apiError(err));
                                    }
                                }}
                            >
                                Join group
                            </button>
                        ) : (
                            <p className="text-small text-slate-500">This group is private. Ask a group admin to add you.</p>
                        )}
                    </div>
                ) : (
                    <>
                        {/* Messages */}
                        <div ref={listRef} onScroll={onScroll} className="relative flex-1 overflow-y-auto bg-page px-3 py-4 sm:px-5" aria-live="polite">
                            {olderBusy && (
                                <p className="pb-2 text-center text-small text-slate-500">
                                    <Loader2 size={14} className="inline animate-spin" aria-hidden="true" /> Loading earlier messages…
                                </p>
                            )}
                            {!hasMore && messages.length > 0 && <p className="pb-3 text-center text-label text-slate-400">Start of the chat</p>}
                            {!messages.length && (
                                <p className="py-10 text-center text-small text-slate-500">No messages yet. Say hello 👋</p>
                            )}
                            <MessageList
                                messages={messages}
                                me={me}
                                isGroup={isGroup}
                                amAdmin={amAdmin}
                                onEdit={startEdit}
                                onDelete={remove}
                                onRetry={(m) => (m.file && !m.file.key ? toast.error("Attach the file again") : send(m.body, null, m.client_id))}
                            />
                        </div>
                        {newBelow && (
                            <button
                                type="button"
                                onClick={() => scrollToBottom(true)}
                                className="mx-auto -mt-12 mb-2 inline-flex items-center gap-1 rounded-full bg-action px-3 py-1.5 text-small font-semibold text-white shadow-lg"
                            >
                                <ArrowDown size={14} aria-hidden="true" /> New messages
                            </button>
                        )}

                        {/* Composer */}
                        <form onSubmit={submit} className="border-t border-slate-200 p-2.5 sm:p-3">
                            {editing && (
                                <div className="mb-2 flex items-center gap-2 rounded-lg bg-amber-50 px-3 py-1.5 text-small text-amber-800">
                                    <Pencil size={14} aria-hidden="true" /> Editing message
                                    <button
                                        type="button"
                                        className="ml-auto rounded p-0.5 hover:bg-amber-100"
                                        onClick={() => {
                                            setEditing(null);
                                            setText("");
                                        }}
                                        aria-label="Cancel editing"
                                    >
                                        <X size={14} />
                                    </button>
                                </div>
                            )}
                            <div className="flex items-end gap-2">
                                {!editing && (
                                    <>
                                        <input
                                            ref={fileRef}
                                            type="file"
                                            className="hidden"
                                            accept={CHAT_FILE_TYPES.join(",")}
                                            onChange={(e) => {
                                                attach(e.target.files?.[0]);
                                                e.target.value = "";
                                            }}
                                        />
                                        <button
                                            type="button"
                                            onClick={() => fileRef.current?.click()}
                                            className="rounded-lg p-2.5 text-slate-500 hover:bg-slate-100 hover:text-slate-700"
                                            aria-label="Attach a photo or file"
                                            title="Attach a photo or file (up to 25 MB)"
                                        >
                                            <Paperclip size={20} />
                                        </button>
                                    </>
                                )}
                                <textarea
                                    ref={inputRef}
                                    value={text}
                                    rows={1}
                                    maxLength={4000}
                                    onChange={(e) => {
                                        setText(e.target.value);
                                        sendTyping();
                                    }}
                                    onKeyDown={(e) => {
                                        if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
                                            e.preventDefault();
                                            submit();
                                        }
                                        if (e.key === "Escape" && editing) {
                                            setEditing(null);
                                            setText("");
                                        }
                                    }}
                                    onPaste={(e) => {
                                        const f = [...(e.clipboardData?.files ?? [])][0];
                                        if (f && !editing) {
                                            e.preventDefault();
                                            attach(f);
                                        }
                                    }}
                                    placeholder={`Message ${isGroup ? room.name : room.name?.split(" ")[0] ?? ""}`}
                                    aria-label="Message"
                                    className="max-h-40 min-h-[42px] flex-1 resize-none rounded-xl border border-slate-200 bg-surface px-3 py-2.5 text-ui focus:border-action focus:outline-none"
                                    style={{ height: Math.min(160, 42 + Math.max(0, text.split("\n").length - 1) * 20) }}
                                />
                                <button type="submit" className={cn(primary, "h-[42px] px-3")} disabled={!text.trim()} aria-label={editing ? "Save" : "Send"}>
                                    <SendHorizontal size={18} />
                                </button>
                            </div>
                            <p className="mt-1 hidden text-label text-slate-400 sm:block">Enter to send · Shift + Enter for a new line · paste a screenshot to send it</p>
                        </form>
                    </>
                )}
            </div>
            {showInfo && (
                <RoomInfo
                    room={room}
                    me={me}
                    onClose={() => setShowInfo(false)}
                    onChanged={(r) => {
                        if (r) setRoom(r);
                        else loadRoom();
                        onChanged();
                    }}
                    onLeft={onLeft}
                />
            )}
        </div>
    );
}

function MessageList({ messages, me, isGroup, amAdmin, onEdit, onDelete, onRetry }) {
    let lastDay = null;
    let prev = null;
    return messages.map((m) => {
        const day = new Date(m.created_at).toDateString();
        const showDay = day !== lastDay;
        lastDay = day;
        const mine = m.user?.id === me?.id;
        // Same person within 5 minutes: no repeated name / avatar
        const grouped =
            !showDay && prev && prev.kind !== "system" && m.kind !== "system" && prev.user?.id === m.user?.id && new Date(m.created_at) - new Date(prev.created_at) < 5 * 60e3;
        prev = m;
        return (
            <div key={m.client_id && m.pending ? m.client_id : m.id}>
                {showDay && (
                    <p className="my-3 text-center">
                        <span className="rounded-full bg-surface px-3 py-1 text-label font-semibold text-slate-500 shadow-sm">{dayLabel(m.created_at)}</span>
                    </p>
                )}
                {m.kind === "system" ? (
                    <p className="my-2 text-center text-small text-slate-500">{m.body}</p>
                ) : (
                    <Message m={m} mine={mine} grouped={grouped} isGroup={isGroup} canDelete={mine || (isGroup && amAdmin)} onEdit={onEdit} onDelete={onDelete} onRetry={onRetry} />
                )}
            </div>
        );
    });
}

function Message({ m, mine, grouped, isGroup, canDelete, onEdit, onDelete, onRetry }) {
    const time = new Date(m.created_at).toLocaleTimeString("en-IN", { hour: "numeric", minute: "2-digit" });
    return (
        <div className={cn("group flex items-end gap-2", mine ? "justify-end" : "justify-start", grouped ? "mt-0.5" : "mt-3")}>
            {!mine && isGroup && (
                <span className="w-8 shrink-0">{!grouped && <Avatar name={m.user?.name} src={m.user?.avatar} id={m.user?.id} size={32} />}</span>
            )}
            {mine && !m.deleted && !m.pending && !m.failed && (
                <MessageActions m={m} mine={mine} canDelete={canDelete} onEdit={onEdit} onDelete={onDelete} />
            )}
            <div
                className={cn(
                    "max-w-[78%] rounded-2xl px-3 py-2 shadow-sm sm:max-w-[65%]",
                    mine ? "rounded-br-md bg-action text-white" : "rounded-bl-md bg-surface text-slate-900",
                    m.deleted && "bg-transparent italic shadow-none ring-1 ring-slate-200",
                    m.pending && "opacity-70"
                )}
            >
                {!mine && isGroup && !grouped && <p className="mb-0.5 text-label font-bold text-action">{m.user?.name}</p>}
                {m.deleted ? (
                    <p className={cn("text-ui", mine ? "text-slate-500" : "text-slate-500")}>This message was deleted</p>
                ) : (
                    <>
                        {m.file && <Attachment m={m} mine={mine} />}
                        {m.body && <p className="whitespace-pre-wrap break-words text-ui">{linkify(m.body, mine)}</p>}
                    </>
                )}
                <p className={cn("mt-0.5 text-right text-[11px]", mine && !m.deleted ? "text-white/75" : "text-slate-400")}>
                    {m.edited_at && !m.deleted && "edited · "}
                    {m.pending ? (m.progress != null && m.progress < 100 ? `Uploading ${m.progress}%` : "Sending…") : time}
                </p>
                {m.failed && (
                    <p className="mt-1 text-small font-semibold text-red-200">
                        {m.failed} ·{" "}
                        <button type="button" className="underline" onClick={() => onRetry(m)}>
                            Try again
                        </button>
                    </p>
                )}
            </div>
            {!mine && !m.deleted && canDelete && <MessageActions m={m} mine={mine} canDelete={canDelete} onEdit={onEdit} onDelete={onDelete} />}
        </div>
    );
}

function MessageActions({ m, mine, canDelete, onEdit, onDelete }) {
    return (
        <span className="flex shrink-0 gap-0.5 opacity-0 transition-opacity focus-within:opacity-100 group-hover:opacity-100">
            {mine && m.kind === "text" && (
                <button type="button" onClick={() => onEdit(m)} className="rounded p-1 text-slate-400 hover:bg-slate-200 hover:text-slate-700" aria-label="Edit message">
                    <Pencil size={14} />
                </button>
            )}
            {canDelete && (
                <button type="button" onClick={() => onDelete(m)} className="rounded p-1 text-slate-400 hover:bg-red-50 hover:text-red-600" aria-label="Delete message">
                    <Trash2 size={14} />
                </button>
            )}
        </span>
    );
}

const URL_RE = /(https?:\/\/[^\s<]+)/g;
function linkify(text, mine) {
    return String(text)
        .split(URL_RE)
        .map((part, i) =>
            URL_RE.test(part) ? (
                <a key={i} href={part} target="_blank" rel="noopener noreferrer" className={cn("underline", mine ? "text-white" : "text-action")}>
                    {part}
                </a>
            ) : (
                part
            )
        );
}

function Attachment({ m, mine }) {
    const [fresh, setUrl] = useState(null);
    const url = fresh ?? m.file.url;
    const [retried, setRetried] = useState(false);
    const download = async () => {
        if (typeof m.id !== "number") return;
        try {
            const { data } = await chatService.fileLink(m.id, true);
            window.open(data.data.url, "_blank", "noopener");
        } catch (err) {
            toast.error(apiError(err));
        }
    };
    // Links expire after an hour: get a fresh one once
    const refresh = async () => {
        if (retried || typeof m.id !== "number") return;
        setRetried(true);
        try {
            const { data } = await chatService.fileLink(m.id);
            setUrl(data.data.url);
        } catch {
            /* keep the broken image */
        }
    };
    if (m.kind === "image" && url) {
        return (
            <a
                href={url}
                target="_blank"
                rel="noopener noreferrer"
                className="-mx-1 -mt-0.5 mb-1 block overflow-hidden rounded-xl"
                onClick={(e) => typeof m.id !== "number" && e.preventDefault()}
            >
                <img src={url} alt={m.file.name} onError={refresh} className="max-h-72 w-full min-w-40 bg-slate-100 object-cover" />
            </a>
        );
    }
    return (
        <button
            type="button"
            onClick={download}
            className={cn("mb-1 flex w-full min-w-52 items-center gap-3 rounded-xl p-2 text-left", mine ? "bg-white/15 hover:bg-white/25" : "bg-slate-100 hover:bg-slate-200")}
        >
            <FileText size={28} className={mine ? "text-white" : "text-action"} aria-hidden="true" />
            <span className="min-w-0 flex-1">
                <span className="block truncate text-ui font-semibold">{m.file.name}</span>
                <span className={cn("block text-label", mine ? "text-white/75" : "text-slate-500")}>{fileSize(m.file.size)}</span>
            </span>
            {typeof m.id === "number" && <Download size={16} aria-label="Download" />}
        </button>
    );
}

function RoomInfo({ room, me, onClose, onChanged, onLeft }) {
    const isGroup = room.type !== "direct";
    const amAdmin = room.my_role === "admin";
    const [edit, setEdit] = useState(false);
    const [name, setName] = useState(room.name ?? "");
    const [description, setDescription] = useState(room.description ?? "");
    const [adding, setAdding] = useState(false);
    const [toAdd, setToAdd] = useState([]);
    const [busy, setBusy] = useState(false);
    const canAdd = isGroup && (room.type === "public" || amAdmin);

    const run = async (fn, okMsg) => {
        setBusy(true);
        try {
            const { data } = await fn();
            if (okMsg) toast.success(okMsg);
            onChanged(data?.data?.members ? data.data : null);
            return true;
        } catch (err) {
            toast.error(apiError(err));
            return false;
        } finally {
            setBusy(false);
        }
    };

    return (
        <aside className="fixed inset-0 z-40 flex w-full flex-col overflow-y-auto border-l border-slate-200 bg-surface lg:absolute lg:inset-y-0 lg:left-auto lg:right-0 lg:z-20 lg:w-[340px] lg:shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-200 px-4 py-3">
                <h3 className="text-ui font-bold text-slate-900">{isGroup ? "Group details" : "Chat details"}</h3>
                <button type="button" onClick={onClose} className="rounded-lg p-1.5 hover:bg-slate-100" aria-label="Close details">
                    <X size={18} />
                </button>
            </div>
            <div className="space-y-5 p-4">
                <div className="flex flex-col items-center gap-2 text-center">
                    <Avatar name={room.name} src={room.other_user?.avatar} id={room.other_user?.id ?? room.id} group={isGroup} type={room.type} size={64} />
                    {edit ? (
                        <div className="w-full space-y-2 text-left">
                            <input
                                value={name}
                                onChange={(e) => setName(e.target.value)}
                                maxLength={80}
                                aria-label="Group name"
                                className="w-full rounded-lg border border-slate-200 bg-surface px-3 py-2 text-ui focus:border-action focus:outline-none"
                            />
                            <textarea
                                value={description}
                                onChange={(e) => setDescription(e.target.value)}
                                maxLength={300}
                                rows={2}
                                placeholder="Description"
                                aria-label="Description"
                                className="w-full rounded-lg border border-slate-200 bg-surface px-3 py-2 text-ui focus:border-action focus:outline-none"
                            />
                            <div className="flex justify-end gap-2">
                                <button type="button" className={ghost} onClick={() => setEdit(false)}>
                                    Cancel
                                </button>
                                <button
                                    type="button"
                                    className={primary}
                                    disabled={busy || !name.trim()}
                                    onClick={async () => (await run(() => chatService.updateGroup(room.id, { name: name.trim(), description: description.trim() }), "Saved")) && setEdit(false)}
                                >
                                    Save
                                </button>
                            </div>
                        </div>
                    ) : (
                        <>
                            <p className="text-h3 font-bold text-slate-900">{room.name}</p>
                            {room.description && <p className="text-small text-slate-600">{room.description}</p>}
                            {!isGroup && <p className="text-small text-slate-500">{ROLE_LABEL[room.other_user?.role] ?? ""}</p>}
                            {isGroup && amAdmin && (
                                <button type="button" className="text-small font-semibold text-action hover:underline" onClick={() => setEdit(true)}>
                                    Edit name and description
                                </button>
                            )}
                        </>
                    )}
                </div>

                {isGroup && (
                    <div className="rounded-xl border border-slate-200 p-3">
                        <p className="flex items-center gap-2 text-ui font-semibold text-slate-900">
                            {room.type === "private" ? <Lock size={16} aria-hidden="true" /> : <Globe2 size={16} aria-hidden="true" />}
                            {room.type === "private" ? "Private group" : "Public group"}
                        </p>
                        <p className="mt-0.5 text-small text-slate-500">
                            {room.type === "private" ? "Only people a group admin adds can see and join it." : "Anyone on the team can find and join it."}
                        </p>
                        {amAdmin && (
                            <button
                                type="button"
                                className="mt-2 text-small font-semibold text-action hover:underline"
                                disabled={busy}
                                onClick={() => run(() => chatService.updateGroup(room.id, { type: room.type === "private" ? "public" : "private" }), "Updated")}
                            >
                                Make it {room.type === "private" ? "public" : "private"}
                            </button>
                        )}
                    </div>
                )}

                <label className="flex items-center justify-between gap-3 rounded-xl border border-slate-200 p-3">
                    <span>
                        <span className="block text-ui font-semibold text-slate-900">Mute</span>
                        <span className="block text-small text-slate-500">No phone notifications for this chat</span>
                    </span>
                    <input type="checkbox" checked={Boolean(room.muted)} disabled={busy} onChange={(e) => run(() => chatService.mute(room.id, e.target.checked))} className="h-5 w-5 accent-[var(--color-action,#1d4ed8)]" />
                </label>

                {isGroup && (
                    <div>
                        <div className="mb-2 flex items-center justify-between">
                            <p className="text-ui font-semibold text-slate-900">{room.members?.length ?? 0} members</p>
                            {canAdd && !adding && (
                                <button type="button" className="text-small font-semibold text-action hover:underline" onClick={() => setAdding(true)}>
                                    + Add people
                                </button>
                            )}
                        </div>
                        {adding && (
                            <div className="mb-3 space-y-2">
                                <PeoplePicker selected={toAdd} onChange={setToAdd} meId={me?.id} exclude={room.members?.map((m) => m.id)} />
                                <div className="flex justify-end gap-2">
                                    <button
                                        type="button"
                                        className={ghost}
                                        onClick={() => {
                                            setAdding(false);
                                            setToAdd([]);
                                        }}
                                    >
                                        Cancel
                                    </button>
                                    <button
                                        type="button"
                                        className={primary}
                                        disabled={busy || !toAdd.length}
                                        onClick={async () => {
                                            if (await run(() => chatService.addMembers(room.id, toAdd), "Added")) {
                                                setAdding(false);
                                                setToAdd([]);
                                            }
                                        }}
                                    >
                                        Add {toAdd.length || ""}
                                    </button>
                                </div>
                            </div>
                        )}
                        <ul className="divide-y divide-slate-100">
                            {room.members?.map((p) => (
                                <li key={p.id} className="flex items-center gap-3 py-2">
                                    <Avatar name={p.name} src={p.avatar} id={p.id} size={34} />
                                    <span className="min-w-0 flex-1">
                                        <span className="block truncate text-ui font-medium text-slate-900">
                                            {p.name}
                                            {p.id === me?.id && " (you)"}
                                        </span>
                                        <span className="block text-label text-slate-500">
                                            {ROLE_LABEL[p.user_role] ?? p.user_role}
                                            {!p.is_active && " · deactivated"}
                                        </span>
                                    </span>
                                    {p.role === "admin" && <span className="rounded bg-action-soft px-1.5 py-0.5 text-label font-bold text-action-soft-ink">Admin</span>}
                                    {amAdmin && p.id !== me?.id && (
                                        <MemberMenu
                                            p={p}
                                            busy={busy}
                                            onRole={(role) => run(() => chatService.setRole(room.id, p.id, role))}
                                            onRemove={() => window.confirm(`Remove ${p.name} from the group?`) && run(() => chatService.removeMember(room.id, p.id), "Removed")}
                                        />
                                    )}
                                </li>
                            ))}
                        </ul>
                    </div>
                )}

                {isGroup && (
                    <button
                        type="button"
                        className={cn(btn, "w-full border border-red-200 text-red-600 hover:bg-red-50")}
                        disabled={busy}
                        onClick={async () => {
                            if (!window.confirm(`Leave “${room.name}”?${room.type === "private" ? " You'll need a group admin to add you back." : ""}`)) return;
                            try {
                                await chatService.leave(room.id);
                                toast.success("You left the group");
                                onLeft();
                            } catch (err) {
                                toast.error(apiError(err));
                            }
                        }}
                    >
                        Leave group
                    </button>
                )}
            </div>
        </aside>
    );
}

function MemberMenu({ p, busy, onRole, onRemove }) {
    return (
        <select
            aria-label={`Actions for ${p.name}`}
            value=""
            disabled={busy}
            onChange={(e) => {
                const v = e.target.value;
                e.target.value = "";
                if (v === "admin" || v === "member") onRole(v);
                if (v === "remove") onRemove();
            }}
            className="w-12 rounded-lg border border-slate-200 bg-surface px-1.5 py-1 text-small text-slate-600"
        >
            <option value="">⋯</option>
            {p.role === "admin" ? <option value="member">Remove as admin</option> : <option value="admin">Make group admin</option>}
            <option value="remove">Remove from group</option>
        </select>
    );
}
