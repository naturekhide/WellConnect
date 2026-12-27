"use client";

import { useEffect, useState, useRef } from "react";
import { useParams, useRouter } from "next/navigation";
import WebAudioPlayer from "@/components/WebAudioPlayer";
import EmojiPicker from "emoji-picker-react";

var MY_BUBBLE = "#059669";
var THEIR_BUBBLE = "#132a25";
var BG_COLOR = "#0a0f0d";

function formatDate(dateString: string) {
    var d = new Date(dateString);
    var today = new Date();
    var yesterday = new Date();
    yesterday.setDate(yesterday.getDate() - 1);
    if (d.toDateString() === today.toDateString()) return "Today";
    if (d.toDateString() === yesterday.toDateString()) return "Yesterday";
    return d.toLocaleDateString([], { month: "short", day: "numeric" });
}

function getMessagePreview(content: string) {
    if (!content) return "";
    if (content.startsWith("🎤 ")) return "🎤 Voice Note";
    if (content.startsWith("🖼️ ")) return "🖼️ Photo";
    if (content.startsWith("📎 ")) {
        var url = content.replace("📎 ", "").toLowerCase();
        if (url.includes(".pdf")) return "📄 PDF Document";
        if (url.includes(".doc") || url.includes(".docx")) return "📝 Word Document";
        return "📎 File Attachment";
    }
    if (content.match(/https?:\/\/.*\.(jpeg|jpg|gif|png|webp)/i)) return "🖼️ Photo";
    if (content.match(/https?:\/\/.*\.(webm|mp4|m4a|mp3)/i)) return "🎤 Voice Note";
    if (content.match(/https?:\/\/.*\.(pdf|doc|docx)/i)) return "📄 Document";
    if (content.startsWith("http")) return "📎 File Attachment";
    return content;
}

export default function WebChatPage() {
    const params = useParams();
    const router = useRouter();
    const otherId = params.userId as string;

    const [messages, setMessages] = useState<any[]>([]);
    const [text, setText] = useState("");
    const [other, setOther] = useState<any>(null);
    const [loading, setLoading] = useState(true);
    const [showEmoji, setShowEmoji] = useState(false);

    const [otherIsTyping, setOtherIsTyping] = useState(false);
    const typingTimeout = useRef<any>(null);

    const [isRecording, setIsRecording] = useState(false);
    const [mediaRecorder, setMediaRecorder] = useState<MediaRecorder | null>(null);
    const [recordingTime, setRecordingTime] = useState(0);
    const timerRef = useRef<NodeJS.Timeout | null>(null);

    const [pendingFile, setPendingFile] = useState<File | null>(null);
    const [pendingAudio, setPendingAudio] = useState<Blob | null>(null);

    const [editingId, setEditingId] = useState<string | null>(null);
    const [editText, setEditText] = useState("");
    const [menuOpenId, setMenuOpenId] = useState<string | null>(null);
    const [deleteConfirmId, setDeleteConfirmId] = useState<string | null>(null);
    const [replyingTo, setReplyingTo] = useState<any>(null);
    const [showAttachmentMenu, setShowAttachmentMenu] = useState(false);

    const messagesEndRef = useRef<HTMLDivElement>(null);
    const scrollContainerRef = useRef<HTMLDivElement>(null);
    const fileInputRef = useRef<HTMLInputElement>(null);

    useEffect(() => {
        loadChat();
        const interval = setInterval(loadChat, 3000);

        const typingInterval = setInterval(async () => {
            try {
                const res = await fetch(`/api/dm/${otherId}/typing`);
                if (res.ok) {
                    const data = await res.json();
                    setOtherIsTyping(data.isTyping);
                }
            } catch (e) { }
        }, 2000);

        return () => {
            clearInterval(interval);
            clearInterval(typingInterval);
        };
    }, [otherId]);

    useEffect(() => {
        const handleClickOutside = () => {
            if (menuOpenId) setMenuOpenId(null);
            if (showAttachmentMenu) setShowAttachmentMenu(false);
        };
        document.addEventListener("click", handleClickOutside);
        return () => document.removeEventListener("click", handleClickOutside);
    }, [menuOpenId, showAttachmentMenu]);

    const scrollToBottom = (force: boolean = false) => {
        if (!scrollContainerRef.current) return;
        const { scrollTop, scrollHeight, clientHeight } = scrollContainerRef.current;
        const isNearBottom = scrollHeight - scrollTop - clientHeight < 150;
        if (force || isNearBottom) {
            messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
        }
    };

    useEffect(() => {
        if (messages.length > 0 && loading === false) scrollToBottom(true);
    }, [loading]);

    useEffect(() => {
        scrollToBottom();
    }, [messages]);

    const loadChat = async () => {
        try {
            const [msgRes, profileRes] = await Promise.all([
                fetch(`/api/dm/${otherId}`),
                fetch(`/api/users/${otherId}`)
            ]);
            if (msgRes.ok) {
                const data = await msgRes.json();
                setMessages(data.messages || []);
            }
            if (profileRes.ok) setOther(await profileRes.json());
        } catch (e) { }
        setLoading(false);
    };

    const handleTyping = () => {
        if (typingTimeout.current) return;
        fetch(`/api/dm/${otherId}/typing`, { method: "POST" });
        typingTimeout.current = setTimeout(() => {
            typingTimeout.current = null;
        }, 2000);
    };

    const startRecording = async () => {
        try {
            const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
            const recorder = new MediaRecorder(stream);
            const chunks: BlobPart[] = [];

            recorder.ondataavailable = (e) => chunks.push(e.data);
            recorder.onstop = () => {
                const blob = new Blob(chunks, { type: "audio/webm" });
                setPendingAudio(blob);
                setRecordingTime(0);
                if (timerRef.current) clearInterval(timerRef.current);
            };

            recorder.start();
            setMediaRecorder(recorder);
            setIsRecording(true);

            timerRef.current = setInterval(() => {
                setRecordingTime(prev => prev + 1);
            }, 1000);

        } catch (err) { alert("Microphone access denied."); }
    };

    const stopRecording = () => {
        if (mediaRecorder && isRecording) {
            mediaRecorder.stop();
            mediaRecorder.stream.getTracks().forEach(track => track.stop());
            setIsRecording(false);
        }
    };

    const cancelRecording = () => {
        stopRecording();
        setPendingAudio(null);
    };

    const handleSend = async (e?: React.FormEvent) => {
        e?.preventDefault();
        if (!text.trim() && !pendingFile && !pendingAudio) return;
        let content = text.trim();

        if (pendingAudio) {
            const formData = new FormData();
            formData.append("files", pendingAudio, "voice-note.webm");
            try {
                const res = await fetch("/api/upload/multi", { method: "POST", body: formData });
                const data = await res.json();
                if (data.urls && data.urls.length > 0) {
                    content = `🎤 ${data.urls[0]}\n${content}`;
                }
            } catch (err) { alert("Audio upload failed"); return; }
        }
        else if (pendingFile) {
            const formData = new FormData();
            formData.append("files", pendingFile);
            try {
                const res = await fetch("/api/upload/multi", { method: "POST", body: formData });
                const data = await res.json();
                if (data.urls && data.urls.length > 0) {
                    const isAudio = pendingFile.type.startsWith("audio/") || pendingFile.name.endsWith(".m4a") || pendingFile.name.endsWith(".webm");
                    const prefix = pendingFile.type.startsWith("image/") ? "🖼️ " : (isAudio ? "🎤 " : "📎 ");
                    content = `${prefix}${data.urls[0]}\n${content}`;
                }
            } catch (err) { alert("File upload failed"); return; }
        }

        setText("");
        setPendingFile(null);
        setPendingAudio(null);
        setReplyingTo(null);

        try {
            await fetch(`/api/dm/${otherId}`, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ content, replyToId: replyingTo?.id || null }),
            });
            loadChat();
            setTimeout(() => scrollToBottom(true), 100);
        } catch (error) { }
    };

    const handleReaction = async (messageId: string, emoji: string) => {
        setMenuOpenId(null);
        try {
            await fetch(`/api/dm/${otherId}/react`, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ messageId, emoji })
            });
            loadChat();
        } catch (e) { }
    };

    const handleEditSave = async (msgId: string) => {
        if (!editText.trim()) return;
        try {
            await fetch(`/api/dm/${otherId}/edit?messageId=${msgId}`, {
                method: "PATCH",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ content: editText.trim() })
            });
            setEditingId(null);
            loadChat();
        } catch (e) { alert("Edit failed"); }
    };

    const handleDelete = async (msgId: string) => {
        try {
            await fetch(`/api/dm/${otherId}/delete?messageId=${msgId}`, {
                method: "DELETE"
            });
            setDeleteConfirmId(null);
            loadChat();
        } catch (e) { alert("Delete failed"); }
    };

    if (loading) return <div style={{ color: "white", textAlign: "center", marginTop: "100px" }}>Loading...</div>;

    return (
        <div style={{ display: "flex", flexDirection: "column", height: "100%", background: BG_COLOR, color: "#fff", fontFamily: "sans-serif" }}>

            <div style={{ padding: "20px 24px", borderBottom: "1px solid #1e293b", display: "flex", alignItems: "center", gap: "12px", flexShrink: 0 }}>
                <div onClick={() => router.push(`/users/${otherId}`)} style={{ display: "flex", alignItems: "center", gap: "12px", cursor: "pointer" }}>
                    <div style={{ width: "40px", height: "40px", borderRadius: "20px", background: MY_BUBBLE, display: "flex", alignItems: "center", justifyContent: "center", fontWeight: "bold", overflow: "hidden", flexShrink: 0 }}>
                        {other?.image ? (
                            <img
                                src={other.image}
                                alt={other?.name || "User"}
                                style={{ width: "100%", height: "100%", objectFit: "cover", display: "block" }}
                            />
                        ) : (
                            other?.name?.charAt(0) || "U"
                        )}
                    </div>
                    <div>
                        <div style={{ fontWeight: "bold", fontSize: "16px" }}>{other?.name}</div>
                        <div style={{ fontSize: "12px", color: "#64748b" }}>@{other?.username}</div>
                    </div>
                </div>
            </div>

            <div ref={scrollContainerRef} className="no-scrollbar" style={{ flex: 1, overflowY: "auto", padding: "24px", display: "flex", flexDirection: "column" }}>
                {messages.map((m: any, index: number) => {
                    const isMine = m.isMine;
                    const showDate = index === 0 || new Date(messages[index - 1].createdAt).toDateString() !== new Date(m.createdAt).toDateString();
                    const isEditing = editingId === m.id;
                    const isEditable = (Date.now() - new Date(m.createdAt).getTime()) < 15 * 60 * 1000;

                    return (
                        <div key={m.id}>
                            {showDate && (
                                <div style={{ textAlign: "center", margin: "20px 0" }}>
                                    <span style={{ fontSize: "12px", fontWeight: "600", color: "#64748b", background: "#132a25", padding: "4px 12px", borderRadius: "12px" }}>{formatDate(m.createdAt)}</span>
                                </div>
                            )}

                            <div style={{ display: "flex", justifyContent: isMine ? "flex-end" : "flex-start", marginBottom: "4px" }}>

                                {!isEditing && (
                                    <div style={{ position: "relative", display: "flex", alignItems: "center", marginRight: isMine ? "8px" : "0", marginLeft: isMine ? "0" : "8px", order: isMine ? 1 : 2 }}>
                                        <button
                                            onClick={(e) => {
                                                e.stopPropagation();
                                                setMenuOpenId(menuOpenId === m.id ? null : m.id);
                                            }}
                                            style={{ background: "none", border: "none", color: "#64748b", cursor: "pointer", fontSize: "20px" }}
                                        >
                                            ···
                                        </button>

                                        {menuOpenId === m.id && (
                                            <div
                                                onClick={(e) => e.stopPropagation()}
                                                style={{ position: "absolute", bottom: "100%", left: isMine ? "auto" : 0, right: isMine ? 0 : "auto", background: "#1e293b", border: "1px solid #334155", borderRadius: "8px", padding: "8px", display: "flex", flexDirection: "column", zIndex: 10, minWidth: "160px" }}
                                            >
                                                <div style={{ display: "flex", gap: "4px", borderBottom: "1px solid #334155", paddingBottom: "8px", marginBottom: "8px", justifyContent: "space-between" }}>
                                                    {["❤️", "😂", "👍", "😮", "😢"].map(emoji => (
                                                        <button key={emoji} onClick={() => handleReaction(m.id, emoji)} style={{ background: "none", border: "none", fontSize: "18px", cursor: "pointer", padding: "2px" }}>
                                                            {emoji}
                                                        </button>
                                                    ))}
                                                </div>

                                                <button onClick={() => { setReplyingTo(m); setMenuOpenId(null); }} style={{ background: "none", border: "none", color: "#fff", padding: "8px 16px", textAlign: "left", cursor: "pointer", borderRadius: "4px" }}>Reply</button>
                                                {isMine && isEditable && (
                                                    <button onClick={() => { setEditingId(m.id); setEditText(m.content); setMenuOpenId(null); }} style={{ background: "none", border: "none", color: "#fff", padding: "8px 16px", textAlign: "left", cursor: "pointer", borderRadius: "4px" }}>Edit</button>
                                                )}
                                                {isMine && (
                                                    <button onClick={() => { setDeleteConfirmId(m.id); setMenuOpenId(null); }} style={{ background: "none", border: "none", color: "#ef4444", padding: "8px 16px", textAlign: "left", cursor: "pointer", borderRadius: "4px" }}>Delete</button>
                                                )}
                                            </div>
                                        )}
                                    </div>
                                )}

                                <div style={{ maxWidth: "70%", background: isMine ? MY_BUBBLE : THEIR_BUBBLE, padding: "12px 16px", borderRadius: "20px", order: isMine ? 0 : 1 }}>

                                    {m.replyTo && (
                                        <div style={{ background: "rgba(0,0,0,0.2)", padding: "8px", borderRadius: "8px", marginBottom: "8px", borderLeft: "3px solid #34d399" }}>
                                            <div style={{ fontSize: "11px", fontWeight: "bold", color: "#34d399" }}>{m.replyTo.senderName}</div>
                                            <div style={{ fontSize: "12px", color: "#94a3b8", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{getMessagePreview(m.replyTo.content)}</div>
                                        </div>
                                    )}

                                    {isEditing ? (
                                        <div style={{ display: "flex", flexDirection: "column", gap: "8px" }}>
                                            <textarea value={editText} onChange={(e) => setEditText(e.target.value)} style={{ width: "100%", background: "rgba(0,0,0,0.2)", border: "1px solid #059669", borderRadius: "8px", padding: "8px", color: "#fff", outline: "none", resize: "none" }} />
                                            <div style={{ display: "flex", justifyContent: "flex-end", gap: "8px" }}>
                                                <button onClick={() => setEditingId(null)} style={{ background: "none", border: "none", color: "#94a3b8", cursor: "pointer" }}>Cancel</button>
                                                <button onClick={() => handleEditSave(m.id)} style={{ background: "#059669", border: "none", color: "#fff", padding: "4px 12px", borderRadius: "4px", cursor: "pointer" }}>Save</button>
                                            </div>
                                        </div>
                                    ) : (
                                        <>
                                            {m.content.startsWith("🎤 ") ? (
                                                <WebAudioPlayer url={m.content.replace("🎤 ", "").split("\n")[0]} isMine={isMine} />
                                            ) : m.content.startsWith("🖼️ ") ? (
                                                <img src={m.content.replace("🖼️ ", "").split("\n")[0]} style={{ maxWidth: "100%", borderRadius: "12px", marginTop: "8px" }} />
                                            ) : m.content.startsWith("📎 ") ? (
                                                (() => {
                                                    var rawText = m.content.replace("📎 ", "").trim();
                                                    var url = rawText.split("\n")[0].trim();
                                                    var lowerUrl = url.toLowerCase();

                                                    if (lowerUrl.includes(".webm") || lowerUrl.includes(".mp3") || lowerUrl.includes(".m4a") || lowerUrl.includes(".wav")) {
                                                        return <WebAudioPlayer url={url} isMine={isMine} />;
                                                    }
                                                    if (lowerUrl.includes(".png") || lowerUrl.includes(".jpg") || lowerUrl.includes(".jpeg")) {
                                                        return <img src={url} style={{ maxWidth: "100%", borderRadius: "12px", marginTop: "8px" }} />;
                                                    }

                                                    return (
                                                        <a href={`/api/upload/download?url=${encodeURIComponent(url)}`} style={{ display: "flex", alignItems: "center", gap: "8px", color: "#fff", textDecoration: "none", background: "rgba(0,0,0,0.2)", padding: "12px", borderRadius: "12px" }}>
                                                            <span style={{ fontSize: "24px" }}>📄</span>
                                                            <span style={{ fontWeight: "600" }}>Download File</span>
                                                        </a>
                                                    );
                                                })()
                                            ) : (
                                                <div style={{ fontSize: "15px", lineHeight: "1.5" }}>{m.content}</div>
                                            )}
                                        </>
                                    )}

                                    <div style={{ display: "flex", justifyContent: "flex-end", alignItems: "center", gap: "4px", marginTop: "4px" }}>
                                        <span style={{ fontSize: "10px", color: isMine ? "rgba(255,255,255,0.7)" : "#64748b" }}>
                                            {new Date(m.createdAt).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })}
                                        </span>
                                        {isMine && (
                                            <span style={{ color: m.readAt ? "#34d399" : "rgba(255,255,255,0.7)", fontSize: "12px" }}>
                                                {m.readAt ? "✓✓" : "✓"}
                                            </span>
                                        )}
                                    </div>
                                </div>
                            </div>

                            {m.reactions && m.reactions.length > 0 && (
                                <div style={{ display: "flex", gap: "4px", marginTop: "-8px", marginBottom: "12px", zIndex: 5, justifyContent: isMine ? "flex-end" : "flex-start", paddingRight: isMine ? "16px" : "0", paddingLeft: isMine ? "0" : "16px" }}>
                                    {m.reactions.map((r: any, i: number) => (
                                        <div key={i} style={{ background: "#1e293b", border: "1px solid #334155", borderRadius: "12px", padding: "2px 6px", fontSize: "12px", display: "flex", alignItems: "center", gap: "2px" }}>
                                            {r.emoji} <span style={{ color: "#94a3b8", fontSize: "10px" }}>{r.count}</span>
                                        </div>
                                    ))}
                                </div>
                            )}
                        </div>
                    );
                })}
                <div ref={messagesEndRef} />
            </div>

            <div style={{ padding: "20px 24px", borderTop: "1px solid #1e293b", position: "relative", flexShrink: 0 }}>

                {otherIsTyping && (
                    <div style={{ padding: "8px 16px", fontSize: "12px", color: "#94a3b8", fontStyle: "italic" }}>
                        {other?.name || "Someone"} is typing...
                    </div>
                )}

                {replyingTo && (
                    <div style={{ background: "#132a25", padding: "12px", borderRadius: "12px", marginBottom: "12px", display: "flex", justifyContent: "space-between", borderLeft: "4px solid #34d399" }}>
                        <div style={{ flex: 1, minWidth: 0 }}>
                            <span style={{ fontSize: "12px", fontWeight: "bold", color: "#34d399" }}>Replying to {replyingTo.isMine ? "yourself" : other?.name}</span>
                            <div style={{ fontSize: "13px", color: "#94a3b8", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
                                {getMessagePreview(replyingTo.content)}
                            </div>
                        </div>
                        <button onClick={() => setReplyingTo(null)} style={{ background: "none", border: "none", color: "#94a3b8", cursor: "pointer", padding: "0 8px" }}>✕</button>
                    </div>
                )}

                {pendingFile && (
                    <div style={{ background: "#132a25", padding: "12px", borderRadius: "12px", marginBottom: "12px", display: "flex", justifyContent: "space-between" }}>
                        <span>📎 {pendingFile.name}</span>
                        <button onClick={() => setPendingFile(null)} style={{ background: "none", border: "none", color: "#ef4444", cursor: "pointer" }}>✕</button>
                    </div>
                )}

                {pendingAudio && !isRecording && (
                    <div style={{ background: "#132a25", padding: "12px", borderRadius: "12px", marginBottom: "12px", display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                        <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                            <span>🎤 Voice Note ready</span>
                        </div>
                        <button onClick={() => setPendingAudio(null)} style={{ background: "none", border: "none", color: "#ef4444", cursor: "pointer", fontSize: "16px" }}>🗑️</button>
                    </div>
                )}

                <form onSubmit={handleSend} style={{ display: "flex", gap: "12px", background: "#132a25", padding: "8px 16px", borderRadius: "30px", alignItems: "center", position: "relative" }}>

                    {isRecording ? (
                        <div style={{ flex: 1, display: "flex", alignItems: "center", justifyContent: "space-between", padding: "0 8px" }}>
                            <div style={{ display: "flex", alignItems: "center", gap: "8px", color: "#ef4444" }}>
                                <div style={{ width: 10, height: 10, borderRadius: 5, background: "#ef4444", animation: "pulse 1.5s infinite" }}></div>
                                <span>{Math.floor(recordingTime / 60)}:{String(recordingTime % 60).padStart(2, '0')}</span>
                            </div>

                            <div style={{ display: "flex", gap: "12px", alignItems: "center" }}>
                                <button type="button" onClick={cancelRecording} style={{ background: "none", border: "none", color: "#ef4444", fontSize: "20px", cursor: "pointer" }} title="Delete recording">🗑️</button>
                                <button type="button" onClick={stopRecording} style={{ background: "#059669", border: "none", color: "#fff", borderRadius: "50%", width: "32px", height: "32px", cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center" }} title="Stop recording">⏸</button>
                            </div>
                        </div>
                    ) : (
                        <>
                            <button type="button" onClick={(e) => { e.preventDefault(); setShowAttachmentMenu(!showAttachmentMenu); }} style={{ background: "none", border: "none", color: showAttachmentMenu ? "#059669" : "#94a3b8", fontSize: "20px", cursor: "pointer" }}>📎</button>

                            {showAttachmentMenu && (
                                <div onClick={(e) => e.stopPropagation()} style={{ position: "absolute", bottom: "60px", left: 0, background: "#1e293b", border: "1px solid #334155", borderRadius: "12px", padding: "8px", display: "flex", flexDirection: "column", gap: "4px", zIndex: 50, minWidth: "150px", boxShadow: "0 4px 12px rgba(0,0,0,0.5)" }}>
                                    <button type="button" onClick={() => { fileInputRef.current?.setAttribute('accept', 'image/*'); fileInputRef.current?.click(); setShowAttachmentMenu(false); }} style={{ display: "flex", alignItems: "center", gap: "8px", background: "none", border: "none", color: "#fff", padding: "10px", cursor: "pointer", borderRadius: "8px", textAlign: "left" }}>🖼️ Photo</button>
                                    <button type="button" onClick={() => { fileInputRef.current?.setAttribute('accept', '*/*'); fileInputRef.current?.click(); setShowAttachmentMenu(false); }} style={{ display: "flex", alignItems: "center", gap: "8px", background: "none", border: "none", color: "#fff", padding: "10px", cursor: "pointer", borderRadius: "8px", textAlign: "left" }}>📄 Document</button>
                                </div>
                            )}

                            <input type="file" ref={fileInputRef} style={{ display: "none" }} onChange={(e) => { if (e.target.files && e.target.files[0]) setPendingFile(e.target.files[0]); e.target.value = ""; }} />

                            <button type="button" onClick={(e) => { e.preventDefault(); setShowEmoji(!showEmoji); }} style={{ background: "none", border: "none", color: "#94a3b8", fontSize: "20px", cursor: "pointer" }}>😊</button>
                            {showEmoji && (
                                <div onClick={(e) => e.stopPropagation()} style={{ position: "absolute", bottom: "80px", right: "20px", zIndex: 10 }}>
                                    <EmojiPicker onEmojiClick={(e) => setText(prev => prev + e.emoji)} theme="dark" />
                                </div>
                            )}

                            <input
                                type="text"
                                value={text}
                                onChange={(e) => { setText(e.target.value); handleTyping(); }}
                                placeholder="Message..."
                                style={{ flex: 1, background: "none", border: "none", color: "#fff", fontSize: "15px", outline: "none" }}
                            />

                            {!text.trim() && !pendingFile && !pendingAudio ? (
                                <button type="button" onClick={startRecording} style={{ background: "none", border: "none", color: "#94a3b8", fontSize: "20px", cursor: "pointer" }}>🎤</button>
                            ) : (
                                <button type="submit" style={{ width: "36px", height: "36px", borderRadius: "18px", background: MY_BUBBLE, border: "none", color: "#fff", cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center" }}>↑</button>
                            )}
                        </>
                    )}
                </form>
            </div>

            {deleteConfirmId && (
                <div style={{ position: "fixed", inset: 0, background: "rgba(0,0,0,0.8)", display: "flex", alignItems: "center", justifyContent: "center", zIndex: 100 }}>
                    <div style={{ background: "#132a25", padding: "24px", borderRadius: "16px", width: "320px", textAlign: "center", border: "1px solid #1e293b" }}>
                        <h3 style={{ marginTop: 0, color: "#fff" }}>Delete Message?</h3>
                        <p style={{ color: "#94a3b8", fontSize: "14px", marginBottom: "24px" }}>This action cannot be undone.</p>
                        <div style={{ display: "flex", gap: "12px" }}>
                            <button onClick={() => setDeleteConfirmId(null)} style={{ flex: 1, padding: "10px", background: "none", border: "1px solid #1e293b", color: "#fff", borderRadius: "8px", cursor: "pointer" }}>Cancel</button>
                            <button onClick={() => handleDelete(deleteConfirmId)} style={{ flex: 1, padding: "10px", background: "#ef4444", border: "none", color: "#fff", borderRadius: "8px", cursor: "pointer", fontWeight: "bold" }}>Delete</button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}