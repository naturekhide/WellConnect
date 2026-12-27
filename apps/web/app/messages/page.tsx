"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useColors, S, R } from "@/lib/theme";

export default function MessagesPage() {
    var C = useColors();
    var router = useRouter();
    var [conversations, setConversations] = useState<any[]>([]);
    var [loading, setLoading] = useState(true);

    useEffect(function () {
        loadConversations();
    }, []);

    var loadConversations = async function () {
        try {
            var r = await fetch("/api/dm/conversations");
            if (r.ok) {
                var data = await r.json();
                setConversations(data.conversations || []);
            }
        } catch (e) { }
        setLoading(false);
    };

    return (
        <main style={{ background: C.background, minHeight: "100vh", display: "flex" }}>
            <aside style={{ width: 320, borderRight: "1px solid " + C.border, padding: S.lg }}>
                <button
                    onClick={function () { router.back(); }}
                    style={{ background: "none", border: "none", color: C.textSecondary, cursor: "pointer", padding: 0, marginBottom: S.sm }}
                >
                    ← Back
                </button>
                <h1 style={{ fontSize: 20, fontWeight: 700, color: C.textPrimary, margin: "0 0 " + S.lg + "px 0" }}>Chats</h1>

                {loading ? (
                    <p style={{ color: C.textSecondary }}>Loading...</p>
                ) : conversations.length === 0 ? (
                    <p style={{ color: C.textSecondary }}>No conversations yet.</p>
                ) : (
                    conversations.map(function (c: any) {
                        var u = c.user || {};
                        return (
                            <div
                                key={u.id}
                                onClick={function () { router.push("/messages/" + u.id); }}
                                style={{
                                    display: "flex", alignItems: "center", gap: S.md,
                                    padding: S.md, borderRadius: R.md, cursor: "pointer",
                                    borderBottom: "1px solid " + C.border,
                                }}
                            >
                                <div style={{
                                    width: 44, height: 44, borderRadius: R.full, background: C.primary,
                                    display: "flex", alignItems: "center", justifyContent: "center",
                                    overflow: "hidden", flexShrink: 0, position: "relative",
                                }}>
                                    {u.image ? (
                                        <img
                                            src={u.image}
                                            alt={u.name || "User"}
                                            style={{ width: "100%", height: "100%", objectFit: "cover", display: "block" }}
                                        />
                                    ) : (
                                        <span style={{ color: "#fff", fontWeight: 700, fontSize: 16 }}>
                                            {u.name?.charAt(0) || "U"}
                                        </span>
                                    )}
                                </div>
                                <div style={{ flex: 1, minWidth: 0 }}>
                                    <div style={{ fontWeight: 600, color: C.textPrimary, fontSize: 15 }}>{u.name || "User"}</div>
                                    <div style={{ fontSize: 13, color: C.textSecondary, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
                                        {c.lastMessage?.content || "No messages yet"}
                                    </div>
                                </div>
                            </div>
                        );
                    })
                )}
            </aside>

            <section style={{ flex: 1, display: "flex", alignItems: "center", justifyContent: "center", flexDirection: "column" }}>
                <div style={{ fontSize: 48, marginBottom: S.md }}>💬</div>
                <h2 style={{ color: C.textPrimary, margin: 0 }}>Direct Messages</h2>
                <p style={{ color: C.textSecondary, marginTop: S.sm }}>Select a chat to start messaging</p>
            </section>
        </main>
    );
}