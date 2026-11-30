/** Team Chat helpers (labels and times). */

export const ROLE_LABEL = {
    super_admin: "Super Admin",
    admin: "Admin",
    sub_admin: "Sub-Admin",
    consultant: "Consultant",
    exam_coordinator: "Exam Coordinator",
};

/** "10:42 am" today, "Yesterday", "Mon", or "12 Nov". */
export const shortTime = (value) => {
    if (!value) return "";
    const d = new Date(value);
    const now = new Date();
    const day = (x) => x.toLocaleDateString("en-IN", { year: "numeric", month: "2-digit", day: "2-digit" });
    if (day(d) === day(now)) return d.toLocaleTimeString("en-IN", { hour: "numeric", minute: "2-digit" });
    const y = new Date(now.getTime() - 864e5);
    if (day(d) === day(y)) return "Yesterday";
    if (now - d < 6 * 864e5) return d.toLocaleDateString("en-IN", { weekday: "short" });
    return d.toLocaleDateString("en-IN", { day: "numeric", month: "short" });
};

export const dayLabel = (value) => {
    const d = new Date(value);
    const now = new Date();
    const day = (x) => x.toLocaleDateString("en-IN", { year: "numeric", month: "2-digit", day: "2-digit" });
    if (day(d) === day(now)) return "Today";
    if (day(d) === day(new Date(now.getTime() - 864e5))) return "Yesterday";
    return d.toLocaleDateString("en-IN", { weekday: "long", day: "numeric", month: "long", year: d.getFullYear() === now.getFullYear() ? undefined : "numeric" });
};

export const fileSize = (n) => {
    const b = Number(n || 0);
    if (b >= 1024 * 1024) return `${(b / 1024 / 1024).toFixed(1)} MB`;
    if (b >= 1024) return `${Math.round(b / 1024)} KB`;
    return `${b} B`;
};

export const apiError = (err, fallback = "Something went wrong") => err?.response?.data?.message || err?.message || fallback;

/** A short line for the chat list (same as the server's). */
export const previewOf = (m) => {
    if (!m) return null;
    if (m.deleted) return "Message deleted";
    if (m.kind === "image") return `📷 ${m.body?.trim() || "Photo"}`;
    if (m.kind === "file") return `📎 ${m.body?.trim() || m.file?.name || "File"}`;
    return String(m.body ?? "").replace(/\s+/g, " ").slice(0, 140);
};
