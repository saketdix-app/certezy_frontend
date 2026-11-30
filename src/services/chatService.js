import axios from "axios";
import api from "./api";

/** Team Chat (team members only): /api/v1/chat */
const chatService = {
    rooms: () => api.get("/chat/rooms"),
    discover: () => api.get("/chat/rooms/discover"),
    unread: () => api.get("/chat/unread", { background: true }),
    people: (search) => api.get("/chat/people", { params: search ? { search } : {} }),
    room: (id) => api.get(`/chat/rooms/${id}`),
    createGroup: (data) => api.post("/chat/rooms", data),
    updateGroup: (id, data) => api.patch(`/chat/rooms/${id}`, data),
    openDirect: (userId) => api.post("/chat/direct", { user_id: userId }),
    join: (id) => api.post(`/chat/rooms/${id}/join`),
    leave: (id) => api.post(`/chat/rooms/${id}/leave`),
    addMembers: (id, userIds) => api.post(`/chat/rooms/${id}/members`, { user_ids: userIds }),
    removeMember: (id, userId) => api.delete(`/chat/rooms/${id}/members/${userId}`),
    setRole: (id, userId, role) => api.patch(`/chat/rooms/${id}/members/${userId}`, { role }),
    mute: (id, muted) => api.put(`/chat/rooms/${id}/mute`, { muted }),
    read: (id, messageId) => api.post(`/chat/rooms/${id}/read`, messageId ? { message_id: messageId } : {}, { background: true }),
    messages: (id, params) => api.get(`/chat/rooms/${id}/messages`, { params }),
    send: (id, data) => api.post(`/chat/rooms/${id}/messages`, data),
    edit: (messageId, body) => api.patch(`/chat/messages/${messageId}`, { body }),
    remove: (messageId) => api.delete(`/chat/messages/${messageId}`),
    fileLink: (messageId, download) => api.get(`/chat/messages/${messageId}/file`, { params: download ? { download: 1 } : {} }),

    /** Upload a file for this chat straight to storage; returns the attachment to send. */
    upload: async (roomId, file, onProgress) => {
        const { data } = await api.post(`/chat/rooms/${roomId}/attachments`, { file_name: file.name, mime: file.type, size: file.size });
        const { key, upload_url: url, headers } = data.data;
        await axios.put(url, file, {
            headers: { ...(headers || {}), "Content-Type": file.type },
            onUploadProgress: (e) => e.total && onProgress?.(Math.round((e.loaded / e.total) * 100)),
        });
        return { key, name: file.name, mime: file.type, size: file.size };
    },
};

export const CHAT_FILE_TYPES = [
    "image/jpeg",
    "image/png",
    "image/webp",
    "image/gif",
    "application/pdf",
    "application/msword",
    "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    "application/vnd.ms-excel",
    "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    "application/vnd.ms-powerpoint",
    "application/vnd.openxmlformats-officedocument.presentationml.presentation",
    "text/csv",
    "text/plain",
    "application/zip",
    "application/x-zip-compressed",
];
export const CHAT_MAX_FILE = 25 * 1024 * 1024;

export default chatService;
