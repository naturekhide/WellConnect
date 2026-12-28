"use client";

import { useEffect, useState, useRef } from "react";
import { useRouter } from "next/navigation";
import { useColors, S, R } from "@/lib/theme";

export default function WebProfilePage() {
    var C = useColors();
    var router = useRouter();

    var [profile, setProfile] = useState<any>(null);
    var [loading, setLoading] = useState(true);
    var [editing, setEditing] = useState(false);
    var [editName, setEditName] = useState("");
    var [editUsername, setEditUsername] = useState("");
    var [saving, setSaving] = useState(false);
    var [uploadingAvatar, setUploadingAvatar] = useState(false);

    // Linktree states
    var [links, setLinks] = useState<any[]>([]);
    var [showAddLink, setShowAddLink] = useState(false);
    var [newLinkTitle, setNewLinkTitle] = useState("");
    var [newLinkUrl, setNewLinkUrl] = useState("");
    var [savingLink, setSavingLink] = useState(false);

    // Download / Logout states
    var [downloadingPdf, setDownloadingPdf] = useState(false);
    var [downloadingJson, setDownloadingJson] = useState(false);

    var fileInputRef = useRef<HTMLInputElement>(null);

    useEffect(function () {
        loadAll();
    }, []);

    var loadAll = async function () {
        try {
            var r = await fetch("/api/profile");
            if (r.ok) {
                var data = await r.json();
                setProfile(data);
                setEditName(data.name || "");
                setEditUsername(data.username || "");
                if (data.id) fetchLinks(data.id);
            }
        } catch (e) { }
        setLoading(false);
    };

    var fetchLinks = async function (userId: string) {
        try {
            var r = await fetch(`/api/users/${userId}/links`);
            if (r.ok) {
                var data = await r.json();
                setLinks(data.links || []);
            }
        } catch (e) { }
    };

    var handleAvatarPick = async function (e: React.ChangeEvent<HTMLInputElement>) {
        var file = e.target.files?.[0];
        if (!file) return;
        setUploadingAvatar(true);
        try {
            var formData = new FormData();
            formData.append("files", file);

            var uploadRes = await fetch("/api/upload/multi", {
                method: "POST",
                body: formData,
            });
            var uploadData = await uploadRes.json();
            var url = uploadData?.urls?.[0];
            if (!url) throw new Error("Upload did not return a URL");

            var saveRes = await fetch("/api/profile", {
                method: "PUT",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ image: url }),
            });
            if (!saveRes.ok) throw new Error("Failed to save avatar");

            var updated = await saveRes.json();
            setProfile(updated);
        } catch (err: any) {
            alert(err?.message || "Could not upload avatar");
        }
        setUploadingAvatar(false);
        e.target.value = "";
    };

    var handleSaveProfile = async function () {
        if (!editName.trim()) {
            alert("Name cannot be empty");
            return;
        }
        setSaving(true);
        try {
            var r = await fetch("/api/profile", {
                method: "PUT",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    name: editName.trim(),
                    username: editUsername.trim() || undefined,
                }),
            });
            if (!r.ok) {
                var err = await r.json();
                throw new Error(err.error || "Failed to update profile");
            }
            var updated = await r.json();
            setProfile(updated);
            setEditing(false);
        } catch (err: any) {
            alert(err?.message || "Could not save profile");
        }
        setSaving(false);
    };

    var handleAddLink = async function () {
        if (!newLinkTitle.trim() || !newLinkUrl.trim() || !profile?.id) return;
        setSavingLink(true);
        try {
            var r = await fetch(`/api/users/${profile.id}/links`, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ title: newLinkTitle, url: newLinkUrl }),
            });
            if (r.ok) {
                var newLink = await r.json();
                setLinks([...links, newLink]);
                setNewLinkTitle("");
                setNewLinkUrl("");
                setShowAddLink(false);
            } else {
                var err = await r.json();
                alert(err.error || "Failed to add link");
            }
        } catch (e) {
            alert("Something went wrong");
        }
        setSavingLink(false);
    };

    var handleDeleteLink = async function (linkId: string) {
        if (!confirm("Delete this link?")) return;
        try {
            var r = await fetch(`/api/users/${profile?.id}/links?linkId=${linkId}`, {
                method: "DELETE",
            });
            if (r.ok) {
                setLinks(links.filter((l) => l.id !== linkId));
            }
        } catch (e) { }
    };

    var handleDownloadPdf = async function () {
        setDownloadingPdf(true);
        try {
            window.open("/api/users/export-pdf", "_blank");
        } catch (e) { }
        setDownloadingPdf(false);
    };

    var handleDownloadJson = async function () {
        setDownloadingJson(true);
        try {
            window.open("/api/users/export", "_blank");
        } catch (e) { }
        setDownloadingJson(false);
    };

    var handleSignOut = async function () {
        try {
            await fetch("/api/auth/signout", { method: "POST" });
        } catch (e) { }
        router.replace("/login");
    };

    if (loading) {
        return (
            <main style={{ display: "flex", alignItems: "center", justifyContent: "center", minHeight: "100vh", background: C.background }}>
                <p style={{ color: C.textSecondary }}>Loading profile...</p>
            </main>
        );
    }

    if (!profile) {
        return (
            <main style={{ display: "flex", alignItems: "center", justifyContent: "center", minHeight: "100vh", background: C.background }}>
                <p style={{ color: C.textSecondary }}>Profile not found</p>
            </main>
        );
    }

    return (
        <main style={{ background: C.background, minHeight: "100vh" }}>
            <div style={{ maxWidth: 600, margin: "0 auto", paddingBottom: 100 }}>

                {/* HEADER */}
                <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", padding: S.lg, paddingTop: 60, paddingBottom: S.md, borderBottom: "1px solid " + C.border }}>
                    <button onClick={function () { router.back(); }} style={{ background: "none", border: "none", cursor: "pointer", width: 32, textAlign: "left", padding: 0 }}>
                        <span style={{ fontSize: 22, color: C.textPrimary }}>←</span>
                    </button>
                    <span style={{ fontSize: 16, fontWeight: 700, color: C.textPrimary }}>Your profile</span>
                    <div style={{ width: 32 }} />
                </div>

                {/* PROFILE HEADER */}
                <div style={{ padding: S.xl, textAlign: "center" }}>
                    <input
                        type="file"
                        accept="image/*"
                        ref={fileInputRef}
                        style={{ display: "none" }}
                        onChange={handleAvatarPick}
                    />

                    <div style={{ position: "relative", width: 96, margin: "0 auto " + S.lg + "px" }}>
                        <div
                            onClick={function () { fileInputRef.current?.click(); }}
                            style={{
                                width: 96, height: 96, borderRadius: R.full,
                                background: "linear-gradient(135deg, #10b981, #14b8a6)",
                                color: "#fff", display: "flex", alignItems: "center", justifyContent: "center",
                                fontSize: 38, fontWeight: 700, overflow: "hidden", cursor: "pointer",
                            }}
                        >
                            {uploadingAvatar ? (
                                <span style={{ fontSize: 14 }}>...</span>
                            ) : profile.image ? (
                                <img
                                    src={profile.image}
                                    alt={profile.name || "User"}
                                    style={{ width: "100%", height: "100%", objectFit: "cover", display: "block" }}
                                />
                            ) : (
                                profile?.name?.charAt(0) || "U"
                            )}
                        </div>
                        <div
                            onClick={function () { fileInputRef.current?.click(); }}
                            style={{
                                position: "absolute", bottom: 0, right: 0,
                                width: 30, height: 30, borderRadius: "50%",
                                background: C.surface, border: "1px solid " + C.border,
                                display: "flex", alignItems: "center", justifyContent: "center",
                                cursor: "pointer", fontSize: 14,
                            }}
                        >
                            📷
                        </div>
                    </div>

                    <p style={{ fontWeight: 700, fontSize: 20, color: C.textPrimary, margin: 0 }}>{profile.name}</p>
                    <p style={{ color: C.textSecondary, fontSize: 14, margin: "4px 0 0 0" }}>@{profile.username || "user"}</p>
                    <p style={{ color: C.textTertiary, fontSize: 12, margin: "8px 0 0 0" }}>{profile.email}</p>

                    <button
                        onClick={function () { setEditing(!editing); }}
                        style={{
                            marginTop: S.md,
                            padding: "8px 16px",
                            borderRadius: R.full,
                            border: "1px solid " + C.border,
                            background: C.surface,
                            color: C.primary,
                            fontSize: 13,
                            fontWeight: 600,
                            cursor: "pointer",
                        }}
                    >
                        {editing ? "Cancel" : "Edit Profile"}
                    </button>
                </div>

                {editing && (
                    <div style={{ margin: S.lg, marginTop: 0, padding: S.lg, borderRadius: R.lg, background: C.surface, border: "1px solid " + C.border }}>
                        <label style={{ display: "block", fontSize: 12, fontWeight: 600, color: C.textSecondary, marginBottom: 4 }}>Name</label>
                        <input
                            value={editName}
                            onChange={function (e) { setEditName(e.target.value); }}
                            style={{
                                width: "100%", padding: S.md, borderRadius: R.md,
                                border: "1px solid " + C.border, background: C.background,
                                color: C.textPrimary, fontSize: 14, boxSizing: "border-box",
                                outline: "none", marginBottom: S.md,
                            }}
                        />

                        <label style={{ display: "block", fontSize: 12, fontWeight: 600, color: C.textSecondary, marginBottom: 4 }}>Username</label>
                        <input
                            value={editUsername}
                            onChange={function (e) { setEditUsername(e.target.value); }}
                            style={{
                                width: "100%", padding: S.md, borderRadius: R.md,
                                border: "1px solid " + C.border, background: C.background,
                                color: C.textPrimary, fontSize: 14, boxSizing: "border-box",
                                outline: "none", marginBottom: S.md,
                            }}
                        />

                        <button
                            onClick={handleSaveProfile}
                            disabled={saving}
                            style={{
                                width: "100%", padding: S.md, borderRadius: R.md,
                                background: C.primary, border: "none", color: "#fff",
                                fontSize: 15, fontWeight: 600, cursor: saving ? "not-allowed" : "pointer",
                                opacity: saving ? 0.7 : 1,
                            }}
                        >
                            {saving ? "Saving..." : "Save Changes"}
                        </button>
                    </div>
                )}

                {/* STATS */}
                <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: S.sm, paddingLeft: S.lg, paddingRight: S.lg, paddingBottom: S.lg }}>
                    <StatTile value={profile.stats?.checkIns || 0} label="Check-ins" />
                    <StatTile value={profile.stats?.journalEntries || 0} label="Journal" />
                    <StatTile value={profile.stats?.goals || 0} label="Goals" />
                </div>

                {/* YOUR LINKS */}
                <div style={{ paddingLeft: S.lg, paddingRight: S.lg, marginBottom: S.lg }}>
                    <h2 style={{ fontSize: 13, fontWeight: 600, color: C.textSecondary, marginBottom: S.sm }}>Your Links</h2>
                    <div style={{ borderRadius: R.lg, background: C.surface, border: "1px solid " + C.border, overflow: "hidden" }}>
                        {links.map(function (link: any) {
                            return (
                                <div key={link.id} style={{ display: "flex", alignItems: "center", gap: S.md, padding: S.md, borderBottom: "1px solid " + C.border }}>
                                    <span style={{ fontSize: 20 }}>{link.icon || "🔗"}</span>
                                    <a href={link.url} target="_blank" rel="noopener noreferrer" style={{ flex: 1, textDecoration: "none", minWidth: 0 }}>
                                        <div style={{ fontSize: 15, fontWeight: 600, color: C.textPrimary }}>{link.title}</div>
                                        <div style={{ fontSize: 12, color: C.textTertiary, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{link.url}</div>
                                    </a>
                                    <button onClick={function () { handleDeleteLink(link.id); }} style={{ background: "none", border: "none", color: C.danger, fontSize: 18, cursor: "pointer", padding: 4 }}>✕</button>
                                </div>
                            );
                        })}

                        <div style={{ padding: S.md }}>
                            <button
                                onClick={function () { setShowAddLink(!showAddLink); }}
                                style={{ background: "none", border: "none", color: C.primary, fontSize: 15, fontWeight: 600, cursor: "pointer", padding: 0 }}
                            >
                                {showAddLink ? "Cancel" : "➕ Add Link"}
                            </button>

                            {showAddLink && (
                                <div style={{ marginTop: S.md, display: "flex", flexDirection: "column", gap: S.sm }}>
                                    <input
                                        placeholder="Title (e.g., My Portfolio)"
                                        value={newLinkTitle}
                                        onChange={function (e) { setNewLinkTitle(e.target.value); }}
                                        style={{ padding: S.md, borderRadius: R.md, border: "1px solid " + C.border, background: C.background, color: C.textPrimary, fontSize: 14, outline: "none" }}
                                    />
                                    <input
                                        placeholder="URL (e.g., mywebsite.com)"
                                        value={newLinkUrl}
                                        onChange={function (e) { setNewLinkUrl(e.target.value); }}
                                        style={{ padding: S.md, borderRadius: R.md, border: "1px solid " + C.border, background: C.background, color: C.textPrimary, fontSize: 14, outline: "none" }}
                                    />
                                    <button
                                        onClick={handleAddLink}
                                        disabled={savingLink}
                                        style={{ padding: S.md, borderRadius: R.md, background: C.primary, border: "none", color: "#fff", fontWeight: 600, cursor: "pointer" }}
                                    >
                                        {savingLink ? "Saving..." : "Save Link"}
                                    </button>
                                </div>
                            )}
                        </div>
                    </div>
                </div>

                {/* ACCOUNT MENU */}
                <div style={{ paddingLeft: S.lg, paddingRight: S.lg }}>
                    <h2 style={{ fontSize: 13, fontWeight: 600, color: C.textSecondary, marginBottom: S.sm }}>Account</h2>
                    <div style={{ borderRadius: R.lg, background: C.surface, border: "1px solid " + C.border, overflow: "hidden" }}>
                        <button onClick={function () { router.push("/achievements"); }} style={{ width: "100%", display: "flex", alignItems: "center", gap: S.md, padding: S.md, background: "none", border: "none", borderBottom: "1px solid " + C.border, color: C.textPrimary, fontSize: 15, cursor: "pointer", textAlign: "left" }}>
                            <span>🏆</span> Achievements
                        </button>
                        <button onClick={function () { router.push("/notifications"); }} style={{ width: "100%", display: "flex", alignItems: "center", gap: S.md, padding: S.md, background: "none", border: "none", borderBottom: "1px solid " + C.border, color: C.textPrimary, fontSize: 15, cursor: "pointer", textAlign: "left" }}>
                            <span>🔔</span> Notifications
                        </button>
                        <button onClick={handleDownloadJson} disabled={downloadingJson} style={{ width: "100%", display: "flex", alignItems: "center", gap: S.md, padding: S.md, background: "none", border: "none", borderBottom: "1px solid " + C.border, color: C.textPrimary, fontSize: 15, cursor: "pointer", textAlign: "left" }}>
                            <span>📥</span> {downloadingJson ? "Preparing..." : "Download Data (JSON)"}
                        </button>
                        <button onClick={handleDownloadPdf} disabled={downloadingPdf} style={{ width: "100%", display: "flex", alignItems: "center", gap: S.md, padding: S.md, background: "none", border: "none", borderBottom: "1px solid " + C.border, color: C.textPrimary, fontSize: 15, cursor: "pointer", textAlign: "left" }}>
                            <span>📄</span> {downloadingPdf ? "Generating..." : "Download Report (PDF)"}
                        </button>
                        <button onClick={function () { router.push("/privacy"); }} style={{ width: "100%", display: "flex", alignItems: "center", gap: S.md, padding: S.md, background: "none", border: "none", borderBottom: "1px solid " + C.border, color: C.textPrimary, fontSize: 15, cursor: "pointer", textAlign: "left" }}>
                            <span>🔒</span> Privacy Policy
                        </button>
                        <button onClick={function () { router.push("/settings"); }} style={{ width: "100%", display: "flex", alignItems: "center", gap: S.md, padding: S.md, background: "none", border: "none", color: C.textPrimary, fontSize: 15, cursor: "pointer", textAlign: "left" }}>
                            <span>⚙️</span> Settings
                        </button>
                    </div>

                    <button
                        onClick={handleSignOut}
                        style={{ width: "100%", marginTop: S.lg, padding: S.md, borderRadius: R.lg, background: C.surface, border: "1px solid " + C.danger, color: C.danger, fontSize: 15, fontWeight: 600, cursor: "pointer" }}
                    >
                        Sign Out
                    </button>
                </div>
            </div>
        </main>
    );
}

function StatTile({ value, label }: any) {
    var C = useColors();
    return (
        <div style={{ padding: S.md, borderRadius: R.lg, background: C.surface, textAlign: "center", border: "1px solid " + C.border }}>
            <div style={{ fontSize: 22, fontWeight: 700, color: C.primary }}>{value}</div>
            <div style={{ fontSize: 12, color: C.textSecondary, marginTop: 2 }}>{label}</div>
        </div>
    );
}