import { useEffect, useState } from "react";
import { io } from "socket.io-client";

import { API_BASE_URL } from "@/config/app";
import { getAccessToken } from "@/services/api";
import chatService from "@/services/chatService";

/**
 * One live Team Chat connection for the whole site (Socket.io at /api/socket.io).
 * Signs in with the in-memory access token (or the cookie). When the token has
 * expired, a normal API call refreshes it and the connection tries again.
 */
let socket = null;

const origin = () => {
    try {
        return new URL(API_BASE_URL).origin;
    } catch {
        return window.location.origin;
    }
};

export function getChatSocket() {
    if (socket) return socket;
    socket = io(origin(), {
        path: "/api/socket.io",
        transports: ["websocket"],
        withCredentials: true,
        auth: (cb) => cb({ token: getAccessToken() }),
        reconnectionDelay: 2000,
        reconnectionDelayMax: 20000,
    });
    let refreshing = false;
    socket.on("connect_error", async (err) => {
        const code = err?.data?.code;
        if (code === "NOT_TEAM") {
            socket.disconnect();
            return;
        }
        // Expired token: any API call refreshes it; then connect again
        if ((code === "TOKEN_EXPIRED" || code === "NO_TOKEN" || code === "BAD_TOKEN") && !refreshing) {
            refreshing = true;
            try {
                await chatService.unread();
                if (!socket.connected) socket.connect();
            } catch {
                /* signed out */
            } finally {
                refreshing = false;
            }
        }
    });
    return socket;
}

/**
 * The live connection (one for the whole visit; signing out reloads the page).
 * `connected` is false while it is (re)connecting.
 */
export function useChatSocket(enabled = true) {
    const [s] = useState(() => (enabled ? getChatSocket() : null));
    const [connected, setConnected] = useState(() => Boolean(s?.connected));
    useEffect(() => {
        if (!s) return undefined;
        const on = () => setConnected(true);
        const off = () => setConnected(false);
        s.on("connect", on);
        s.on("disconnect", off);
        if (!s.connected) s.connect();
        return () => {
            s.off("connect", on);
            s.off("disconnect", off);
        };
    }, [s]);
    return { socket: s, connected };
}

export const CHAT_READ_EVENT = "chat:read-local";

/** Unread Team Chat messages, for the menu badge. Live while the page is open. */
export function useChatUnread(enabled = true) {
    const [count, setCount] = useState(0);
    const { socket: sock } = useChatSocket(enabled);
    useEffect(() => {
        if (!enabled) return undefined;
        let alive = true;
        let t = null;
        const load = () =>
            chatService
                .unread()
                .then(({ data }) => alive && setCount(Number(data?.data?.unread ?? 0)))
                .catch(() => {});
        // Wait for a burst of messages to settle: one request, not one per message
        const soon = () => {
            clearTimeout(t);
            t = setTimeout(load, 2500);
        };
        load();
        const poll = setInterval(load, 60 * 1000);
        window.addEventListener("focus", soon);
        window.addEventListener(CHAT_READ_EVENT, soon);
        sock?.on("chat:message", soon);
        sock?.on("chat:read", soon);
        sock?.on("chat:room", soon);
        sock?.on("chat:room_removed", soon);
        sock?.on("connect", soon);
        return () => {
            alive = false;
            clearTimeout(t);
            clearInterval(poll);
            window.removeEventListener("focus", soon);
            window.removeEventListener(CHAT_READ_EVENT, soon);
            sock?.off("chat:message", soon);
            sock?.off("chat:read", soon);
            sock?.off("chat:room", soon);
            sock?.off("chat:room_removed", soon);
            sock?.off("connect", soon);
        };
    }, [enabled, sock]);
    return count;
}
