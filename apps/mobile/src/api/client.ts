import { Platform } from "react-native";
import { fetch as expoFetch } from "expo/fetch";
import { getItem, setItem, removeItem } from "../storage";


var API_URL = "https://well-connect-web.vercel.app";

var tokenStorage: string | null = null;
var userStorage: any = null;

export async function loadToken() {
    try {
        var token = await getItem("wellconnect_token");
        var userJson = await getItem("wellconnect_user");
        tokenStorage = token;
        userStorage = userJson ? JSON.parse(userJson) : null;
    } catch (e) { }
}

export async function setAuthToken(token: string, user: any) {
    tokenStorage = token;
    userStorage = user;
    await setItem("wellconnect_token", token);
    await setItem("wellconnect_user", JSON.stringify(user));
}

export function getAuthToken(): string | null {
    return tokenStorage;
}

export function getStoredUser(): any {
    return userStorage;
}

export async function clearAuthToken() {
    tokenStorage = null;
    userStorage = null;
    await removeItem("wellconnect_token");
    await removeItem("wellconnect_user");
}

export async function apiFetch(path: string, options?: any) {
    if (!tokenStorage) {
        await loadToken();
    }

    var headers: any = {
        "Content-Type": "application/json",
        ...(options?.headers || {}),
    };

    if (tokenStorage) {
        headers["Authorization"] = "Bearer " + tokenStorage;
    }

    var res = await expoFetch(API_URL + path, {
        ...options,
        headers: headers,
    });

    if (!res.ok) {
        var error = await res.text();
        throw new Error(error || "API error: " + res.status);
    }

    return res.json();
}

export async function registerUser(name: string, username: string, email: string, password: string) {
    var res = await expoFetch(API_URL + "/api/mobile/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, username, email, password }),
    });
    if (!res.ok) {
        var err = await res.json();
        throw new Error(err.error || "Registration failed");
    }
    var data = await res.json();
    if (data.token) await setAuthToken(data.token, data.user);
    return data;
}

export async function login(identifier: string, password: string) {
    var res = await expoFetch(API_URL + "/api/mobile/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ identifier, password }),
    });
    if (!res.ok) {
        var err = await res.json();
        throw new Error(err.error || "Login failed");
    }
    var data = await res.json();
    await setAuthToken(data.token, data.user);
    return data;
}

export async function getSession() { return apiFetch("/api/auth/session"); }

// ━━━━━ Mood & Journal ━━━━━
export async function submitMood(score: number, label: string, note?: string) {
    return apiFetch("/api/mood", { method: "POST", body: JSON.stringify({ score, label, note }) });
}
export async function getMoodToday() { return apiFetch("/api/mood/today"); }
export async function getMoodStats() { return apiFetch("/api/mood/stats"); }
export async function getInsights() { return apiFetch("/api/insights"); }
export async function getJournal() { return apiFetch("/api/journal"); }
export async function saveJournal(content: string) { return apiFetch("/api/journal", { method: "POST", body: JSON.stringify({ content }) }); }
export async function getGoals() { return apiFetch("/api/goals"); }
export async function createGoal(title: string, frequency: string) { return apiFetch("/api/goals", { method: "POST", body: JSON.stringify({ title, frequency }) }); }
export async function toggleGoal(id: string) { return apiFetch("/api/goals/" + id + "/toggle", { method: "POST" }); }

// ━━━━━ Social Feed ━━━━━
export async function getFeed(tab?: string, cursor?: string) {
    var params: string[] = [];
    if (tab && tab !== "for-you") params.push("tab=" + tab);
    if (cursor) params.push("cursor=" + cursor);
    var path = "/api/feed" + (params.length ? "?" + params.join("&") : "");

    var data = await apiFetch(path);

    if (data && data.posts) {
        data.posts = data.posts.map(function (p: any) {
            return {
                ...p,
                imageUrls: Array.isArray(p.imageUrls) ? p.imageUrls : [],
                isMine: p.isMine || false
            };
        });
    }
    return data;
}

export async function createFeedPost(content: string, imageUrls: string[], anonymous: boolean, circleId?: string | null, originalPostId?: string | null) {
    return apiFetch("/api/feed", {
        method: "POST",
        body: JSON.stringify({ content, imageUrls, anonymous, circleId: circleId || null, originalPostId: originalPostId || null })
    });
}
export async function getFeedPost(id: string) { return apiFetch("/api/feed/" + id); }
export async function deleteFeedPost(id: string) { return apiFetch("/api/feed/" + id, { method: "DELETE" }); }
export async function reactToPost(id: string, type: string) {
    return apiFetch("/api/feed/" + id + "/react", { method: "POST", body: JSON.stringify({ type }) });
}
export async function replyToPost(id: string, content: string, anonymous: boolean, parentId?: string | null) {
    return apiFetch("/api/feed/" + id + "/reply", { method: "POST", body: JSON.stringify({ content, anonymous, parentId: parentId || null }) });
}

// ━━━━━ UPLOAD (The correct way to upload from Expo) ━━━━━
export async function uploadImages(uris: string[]) {
    var formData = new FormData();

    for (var i = 0; i < uris.length; i++) {
        var rawUri = uris[i];
        var rawName = rawUri.split("/").pop() || ("file_" + i);

        // Determine the type based on the file extension
        var mimeType = "image/jpeg";
        var lowerName = rawName.toLowerCase();
        if (lowerName.endsWith(".png")) mimeType = "image/png";
        else if (lowerName.endsWith(".webm")) mimeType = "audio/webm";
        else if (lowerName.endsWith(".m4a")) mimeType = "audio/mp4";
        else if (lowerName.endsWith(".mp3")) mimeType = "audio/mpeg";
        else if (lowerName.endsWith(".pdf")) mimeType = "application/pdf";

        // 👇 Append the file using the standard React Native file descriptor
        formData.append("files", {
            uri: rawUri,
            name: rawName,
            type: mimeType
        } as any);
    }

    if (!tokenStorage) await loadToken();
    var headers: any = {};
    if (tokenStorage) headers["Authorization"] = "Bearer " + tokenStorage;

    // 👇 Use standard fetch, NOT expoFetch, for the upload
    var res = await fetch(API_URL + "/api/upload/multi", {
        method: "POST",
        headers: headers,
        body: formData,
    });

    if (!res.ok) {
        var error = await res.text();
        throw new Error(error || "Upload failed");
    }

    return res.json();
}

// ━━━━━ Users / Follow ━━━━━
export async function getUserProfile(id: string) { return apiFetch("/api/users/" + id); }
export async function toggleFollow(id: string) { return apiFetch("/api/users/" + id + "/follow", { method: "POST" }); }

// ━━━━━ Circles ━━━━━
export async function getCircles(q?: string) {
    var path = "/api/circles" + (q ? "?q=" + encodeURIComponent(q) : "");
    return apiFetch(path);
}
export async function createCircle(name: string, description: string, emoji: string, coverColor: string, isPrivate: boolean) {
    return apiFetch("/api/circles", { method: "POST", body: JSON.stringify({ name, description, emoji, coverColor, isPrivate }) });
}
export async function getCircle(id: string) { return apiFetch("/api/circles/" + id); }
export async function joinCircle(id: string) { return apiFetch("/api/circles/" + id + "/join", { method: "POST" }); }
export async function getCirclePosts(id: string) { return apiFetch("/api/circles/" + id + "/posts"); }
export async function getCircleMembers(id: string) { return apiFetch("/api/circles/" + id + "/members"); }
export async function getCircleMessages(id: string, since?: string) {
    var path = "/api/circles/" + id + "/messages" + (since ? "?since=" + encodeURIComponent(since) : "");
    return apiFetch(path);
}
export async function sendCircleMessage(id: string, content: string, replyToId?: string | null) {
    return apiFetch("/api/circles/" + id + "/messages", { method: "POST", body: JSON.stringify({ content, replyToId: replyToId || null }) });
}
export async function editCircleMessage(circleId: string, messageId: string, content: string) {
    return apiFetch("/api/circles/" + circleId + "/messages/edit?messageId=" + messageId, { method: "PATCH", body: JSON.stringify({ content }) });
}
export async function deleteCircleMessage(circleId: string, messageId: string) {
    return apiFetch("/api/circles/" + circleId + "/messages/" + messageId, { method: "DELETE" });
}

// 👇 NEW: Circle Management API
export async function getCircleMembersList(id: string) {
    return apiFetch("/api/circles/" + id + "/members");
}
export async function manageCircleMember(circleId: string, targetUserId: string, action: "approve" | "kick") {
    return apiFetch("/api/circles/" + circleId + "/members", { method: "PATCH", body: JSON.stringify({ targetUserId, action }) });
}
export async function deleteCircle(id: string) {
    return apiFetch("/api/circles/" + id, { method: "DELETE" });
}

// ━━━━━ Direct Messages ━━━━━
export async function getConversations() { return apiFetch("/api/dm/conversations"); }
export async function getDMMessages(userId: string, since?: string) {
    var path = "/api/dm/" + userId + (since ? "?since=" + encodeURIComponent(since) : "");
    return apiFetch(path);
}
export async function sendDM(userId: string, content: string, replyToId?: string | null) {
    return apiFetch("/api/dm/" + userId, { method: "POST", body: JSON.stringify({ content, replyToId: replyToId || null }) });
}
export async function getDMUnreadCount() { return apiFetch("/api/dm/unread-count"); }
export async function editDM(userId: string, messageId: string, content: string) {
    return apiFetch("/api/dm/" + userId + "/edit?messageId=" + messageId, { method: "PATCH", body: JSON.stringify({ content }) });
}
export async function deleteDM(userId: string, messageId: string) {
    return apiFetch("/api/dm/" + userId + "/delete?messageId=" + messageId, { method: "DELETE" });
}

export async function reactToMessage(userId: string, messageId: string, emoji: string) {
    return apiFetch("/api/dm/" + userId + "/react", {
        method: "POST",
        body: JSON.stringify({ messageId, emoji })
    });
}

// ━━━━━ Search ━━━━━
export async function searchAll(q: string) { return apiFetch("/api/search?q=" + encodeURIComponent(q)); }

export async function getNotifications() {
    return apiFetch("/api/notifications");
}

// ━━━━━ Blocking ━━━━━
export async function getBlockedUsers() {
    return apiFetch("/api/users/blocked");
}

export async function unblockUser(id: string) {
    return apiFetch("/api/users/" + id + "/block", { method: "DELETE" });
}

export async function blockUser(id: string) {
    return apiFetch("/api/users/" + id + "/block", { method: "POST" });
}

// Edit Circle Details
export async function updateCircle(circleId: string, data: { name?: string, emoji?: string, description?: string }) {
    const res = await fetch(`/api/circles/${circleId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data),
    });
    if (!res.ok) throw new Error("Failed to update circle");
    return res.json();
}

// Kick a Member
export async function kickCircleMember(circleId: string, memberId: string) {
    const res = await fetch(`/api/circles/${circleId}/members/${memberId}`, {
        method: "DELETE",
    });
    if (!res.ok) throw new Error("Failed to remove member");
    return res.json();
}

export async function reactToDM(messageId: string, emoji: string, userId: string) {
    return apiFetch(`/api/dm/${userId}/react`, {
        method: "POST",
        body: JSON.stringify({ messageId, emoji })
    });
}

export async function reactToCircleMessage(circleId: string, messageId: string, emoji: string) {
    return apiFetch(`/api/circles/${circleId}/messages/${messageId}/react`, {
        method: "POST",
        body: JSON.stringify({ emoji })
    });
}

export async function reportContent(data: {
    postId?: string;
    circleId?: string;
    messageId?: string;
    directMessageId?: string;
    reason: string;
}) {
    return apiFetch("/api/reports", {
        method: "POST",
        body: JSON.stringify(data),
    });
}

// ━━━━━ Profile ━━━━━
export async function getProfile() {
    return apiFetch("/api/profile");
}

export async function updateProfile(data: { name?: string; username?: string; image?: string | null }) {
    return apiFetch("/api/profile", {
        method: "PUT",
        body: JSON.stringify(data),
    });
}


// ━━━━━ WellConnect Care ━━━━━
export async function getCareConsent() {
    return apiFetch("/api/care/consent");
}

export async function updateCareConsent(data: {
    allowPatternScan?: boolean;
    allowJournalScan?: boolean;
    allowFeedScan?: boolean;
}) {
    return apiFetch("/api/care/consent", {
        method: "PUT",
        body: JSON.stringify(data),
    });
}

export async function getTrustedContacts() {
    return apiFetch("/api/care/contacts");
}

export async function addTrustedContact(data: {
    name: string;
    phone?: string;
    email?: string;
    relation?: string;
}) {
    return apiFetch("/api/care/contacts", {
        method: "POST",
        body: JSON.stringify(data),
    });
}

export async function deleteTrustedContact(id: string) {
    return apiFetch("/api/care/contacts?id=" + id, { method: "DELETE" });
}

export async function getCareResources(type?: string) {
    return apiFetch("/api/care/resources" + (type ? "?type=" + type : ""));
}

export async function requestSupportCheckIn(reason?: string) {
    return apiFetch("/api/care/checkin", {
        method: "POST",
        body: JSON.stringify({ reason: reason || "self_requested" }),
    });
}

export async function updateSupportCheckIn(id: string, status: string) {
    return apiFetch("/api/care/checkin", {
        method: "PATCH",
        body: JSON.stringify({ id, status }),
    });
}