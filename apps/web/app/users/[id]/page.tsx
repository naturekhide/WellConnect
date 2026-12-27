"use client";

import { useEffect, useState } from "react";
import { useRouter, useParams } from "next/navigation";
import { useColors, S, R } from "@/lib/theme";

export default function UserProfilePage() {
    var C = useColors();
    var router = useRouter();
    var params = useParams();
    var userId = params.id as string;

    var [profile, setProfile] = useState<any>(null);
    var [loading, setLoading] = useState(true);
    var [followState, setFollowState] = useState({ isFollowing: false, followerCount: 0, followingCount: 0 });
    var [isBlocked, setIsBlocked] = useState(false);
    var [toggling, setToggling] = useState(false);

    useEffect(function () {
        fetch("/api/health")
            .then(() => load())
            .catch(() => load());
    }, [userId]);

    var load = async function () {
        try {
            var r = await fetch("/api/users/" + userId);
            if (r.ok) {
                var data = await r.json();
                setProfile(data);
                setIsBlocked(data.isBlocked || false);
                setFollowState({
                    isFollowing: data.isFollowing,
                    followerCount: data.stats?.followers || 0,
                    followingCount: data.stats?.following || 0,
                });
            }
        } catch (e) { }
        setLoading(false);
    };

    var handleFollow = async function () {
        if (toggling) return;
        setToggling(true);
        try {
            var r = await fetch("/api/users/" + userId + "/follow", { method: "POST" });
            if (r.ok) {
                var data = await r.json();
                setFollowState({
                    isFollowing: data.isFollowing,
                    followerCount: data.followerCount,
                    followingCount: data.followingCount,
                });
            }
        } catch (e) { }
        setToggling(false);
    };

    var handleBlock = async function () {
        try {
            var r = await fetch("/api/users/" + userId + "/block", { method: "POST" });
            if (r.ok) {
                var data = await r.json();
                setIsBlocked(data.blocked);
                if (data.blocked) alert("User blocked. They can no longer message you.");
            }
        } catch (e) { }
    };

    var formatDate = function (d: string) {
        return new Date(d).toLocaleDateString("en-US", { year: "numeric", month: "long" });
    };

    if (loading) {
        return (
            <main style={{ display: "flex", alignItems: "center", justifyContent: "center", minHeight: "100vh", background: C.background }}>
                <p style={{ color: C.textSecondary }}>Loading...</p>
            </main>
        );
    }

    if (!profile) {
        return (
            <main style={{ display: "flex", alignItems: "center", justifyContent: "center", minHeight: "100vh", background: C.background }}>
                <p style={{ color: C.textSecondary }}>User not found</p>
            </main>
        );
    }

    return (
        <main style={{ background: C.background, minHeight: "100vh" }}>
            <div style={{ maxWidth: 600, margin: "0 auto", paddingBottom: 100 }}>

                <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", padding: S.lg, paddingTop: 60, paddingBottom: S.md, borderBottom: "1px solid " + C.border }}>
                    <button onClick={function () { router.back(); }} style={{ background: "none", border: "none", cursor: "pointer", width: 32, textAlign: "left", padding: 0 }}>
                        <span style={{ fontSize: 22, color: C.textPrimary }}>←</span>
                    </button>
                    <span style={{ fontSize: 16, fontWeight: 700, color: C.textPrimary }}>
                        {profile.isMe ? "Your profile" : "Profile"}
                    </span>
                    <div style={{ width: 32 }} />
                </div>

                <div style={{ padding: S.xl, textAlign: "center" }}>
                    <div style={{
                        width: 96, height: 96, borderRadius: R.full,
                        background: "linear-gradient(135deg, #10b981, #14b8a6)",
                        color: "#fff", display: "flex", alignItems: "center", justifyContent: "center",
                        fontSize: 38, fontWeight: 700, margin: "0 auto " + S.lg + "px",
                        overflow: "hidden",
                    }}>
                        {profile.image ? (
                            <img
                                src={profile.image}
                                alt={profile.name || "User"}
                                style={{ width: "100%", height: "100%", objectFit: "cover", display: "block" }}
                            />
                        ) : (
                            profile?.name?.charAt(0) || "U"
                        )}
                    </div>
                    <p style={{ fontWeight: 700, fontSize: 20, color: C.textPrimary, margin: 0 }}>{profile.name}</p>
                    <p style={{ color: C.textSecondary, fontSize: 14, marginTop: 4, margin: "4px 0 0 0" }}>
                        @{profile.username || "user"}
                    </p>
                    <p style={{ color: C.textTertiary, fontSize: 12, marginTop: S.sm, margin: S.sm + "px 0 0 0" }}>
                        Joined {profile.createdAt ? formatDate(profile.createdAt) : ""}
                    </p>

                    {!profile.isMe && (
                        <div style={{ display: "flex", gap: S.sm, justifyContent: "center", marginTop: S.lg }}>
                            <button
                                onClick={handleFollow}
                                disabled={toggling}
                                style={{
                                    padding: "10px " + S.xl + "px",
                                    borderRadius: R.full,
                                    background: followState.isFollowing ? "transparent" : C.primary,
                                    color: followState.isFollowing ? C.textPrimary : "#fff",
                                    border: followState.isFollowing ? "1px solid " + C.border : "none",
                                    fontSize: 14, fontWeight: 600,
                                    cursor: toggling ? "not-allowed" : "pointer",
                                    opacity: toggling ? 0.6 : 1,
                                }}
                            >
                                {followState.isFollowing ? "Following" : "Follow"}
                            </button>
                            <button
                                onClick={function () { router.push("/messages/" + userId); }}
                                style={{
                                    padding: "10px " + S.xl + "px",
                                    borderRadius: R.full,
                                    background: "transparent",
                                    border: "1px solid " + C.border,
                                    color: C.textPrimary,
                                    fontSize: 14, fontWeight: 600, cursor: "pointer",
                                }}
                            >
                                Message
                            </button>
                            <button
                                onClick={handleBlock}
                                style={{
                                    padding: "10px " + S.xl + "px",
                                    borderRadius: R.full,
                                    background: isBlocked ? "#ef4444" : "transparent",
                                    border: isBlocked ? "none" : "1px solid #ef4444",
                                    color: isBlocked ? "#fff" : "#ef4444",
                                    fontSize: 14, fontWeight: 600, cursor: "pointer",
                                }}
                            >
                                {isBlocked ? "Unblock" : "Block"}
                            </button>
                        </div>
                    )}
                </div>

                <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: S.sm, paddingLeft: S.lg, paddingRight: S.lg, paddingBottom: S.lg }}>
                    <StatTile value={profile.stats?.posts || 0} label="Posts" />
                    <StatTile value={followState.followerCount} label="Followers" />
                    <StatTile value={followState.followingCount} label="Following" />
                </div>

                {profile?.links && profile.links.length > 0 && (
                    <div style={{ paddingLeft: S.lg, paddingRight: S.lg, marginBottom: S.lg }}>
                        <h2 style={{ fontSize: 13, fontWeight: 600, color: C.textSecondary, marginBottom: S.sm }}>Links</h2>
                        <div style={{ display: "flex", flexDirection: "column", gap: S.sm }}>
                            {profile.links.map((link: any) => (
                                <a
                                    key={link.id}
                                    href={link.url}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    style={{
                                        display: "flex",
                                        alignItems: "center",
                                        background: C.surface,
                                        padding: S.md,
                                        borderRadius: R.lg,
                                        border: "1px solid " + C.border,
                                        textDecoration: "none",
                                    }}
                                >
                                    <span style={{ fontSize: 20, marginRight: S.md }}>{link.icon || "🔗"}</span>
                                    <span style={{ fontSize: 15, fontWeight: 600, color: C.textPrimary }}>
                                        {link.title}
                                    </span>
                                    <span style={{ marginLeft: "auto", color: C.textTertiary, fontSize: 16 }}>↗</span>
                                </a>
                            ))}
                        </div>
                    </div>
                )}

                <div style={{ paddingLeft: S.lg, paddingRight: S.lg, paddingBottom: S.sm }}>
                    <h2 style={{ fontSize: 13, fontWeight: 600, color: C.textSecondary, margin: 0 }}>Recent moments</h2>
                </div>

                <div style={{
                    display: "grid",
                    gridTemplateColumns: "1fr 1fr 1fr",
                    gap: S.sm,
                    padding: S.lg,
                    paddingTop: S.sm
                }}>
                    {profile.posts && profile.posts.length > 0 ? (
                        profile.posts.map((post: any) => {
                            var hasImage = post.imageUrls && post.imageUrls.length > 0;

                            return (
                                <div
                                    key={post.id}
                                    onClick={function () { router.push("/feed/" + post.id); }}
                                    style={{
                                        aspectRatio: "1/1",
                                        borderRadius: R.md,
                                        overflow: "hidden",
                                        background: C.surface,
                                        cursor: "pointer",
                                        position: "relative",
                                        border: "1px solid " + C.border,
                                        display: "flex",
                                        alignItems: "center",
                                        justifyContent: "center",
                                    }}
                                >
                                    {hasImage ? (
                                        <img
                                            src={`/api/image?url=${encodeURIComponent(post.imageUrls[0])}`}
                                            style={{ width: "100%", height: "100%", objectFit: "cover" }}
                                            alt="Moment"
                                        />
                                    ) : (
                                        <p style={{
                                            padding: S.sm,
                                            fontSize: 12,
                                            color: C.textSecondary,
                                            textAlign: "center",
                                            overflow: "hidden",
                                            display: "-webkit-box",
                                            WebkitLineClamp: 4,
                                            WebkitBoxOrient: "vertical",
                                            margin: 0
                                        }}>
                                            {post.content}
                                        </p>
                                    )}
                                </div>
                            );
                        })
                    ) : (
                        <div style={{ gridColumn: "span 3", padding: S.lg, textAlign: "center" }}>
                            <p style={{ fontSize: 14, color: C.textTertiary, margin: 0 }}>
                                No public moments yet.
                            </p>
                        </div>
                    )}
                </div>

            </div>
        </main>
    );
}

function StatTile({ value, label }: any) {
    var C = useColors();
    return (
        <div style={{ padding: S.md, borderRadius: R.lg, background: C.surface, textAlign: "center" }}>
            <div style={{ fontSize: 22, fontWeight: 700, color: C.primary }}>{value}</div>
            <div style={{ fontSize: 12, color: C.textSecondary, marginTop: 2 }}>{label}</div>
        </div>
    );
}