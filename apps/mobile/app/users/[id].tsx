import React, { useEffect, useState } from "react";
import {
    View, Text, StyleSheet, ScrollView, TouchableOpacity, ActivityIndicator, Alert, Image,
} from "react-native";
import { useRouter, useLocalSearchParams } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { getUserProfile, toggleFollow, apiFetch } from "../../src/api/client";
import { useColors, spacing, radius } from "../../src/theme";

const API_URL = process.env.EXPO_PUBLIC_API_URL || "https://well-connect-web.vercel.app";

function getAvatarUrl(image?: string | null) {
    if (!image) return null;
    return image.startsWith("http") ? image : `${API_URL}${image}`;
}

function getPostImageUrl(image?: string | null) {
    if (!image) return null;
    if (image.startsWith("http")) return image;
    return `${API_URL}${image}`;
}

export default function UserProfileScreen() {
    var router = useRouter();
    var params = useLocalSearchParams();
    var userId = params.id as string;
    var colors = useColors();
    var [profile, setProfile] = useState<any>(null);
    var [loading, setLoading] = useState(true);
    var [followState, setFollowState] = useState({ isFollowing: false, followerCount: 0, followingCount: 0 });
    var [isBlocked, setIsBlocked] = useState(false);
    var [toggling, setToggling] = useState(false);

    useEffect(function () { load(); }, [userId]);

    var load = async function () {
        try {
            var data = await getUserProfile(userId);
            setProfile(data);
            setIsBlocked(data.isBlocked || false);
            setFollowState({
                isFollowing: data.isFollowing,
                followerCount: data.stats?.followers || 0,
                followingCount: data.stats?.following || 0,
            });
        } catch (e) { }
        setLoading(false);
    };

    var handleFollow = async function () {
        if (toggling) return;
        setToggling(true);
        try {
            var data = await toggleFollow(userId);
            setFollowState({
                isFollowing: data.isFollowing,
                followerCount: data.followerCount,
                followingCount: data.followingCount,
            });
        } catch (e: any) {
            Alert.alert("Failed", e.message);
        }
        setToggling(false);
    };

    var handleBlock = async function () {
        try {
            var res = await apiFetch("/api/users/" + userId + "/block", { method: "POST" });
            setIsBlocked(res.blocked);
            if (res.blocked) Alert.alert("Blocked", "You have blocked this user.");
        } catch (e: any) {
            Alert.alert("Error", "Could not block user.");
        }
    };

    var formatDate = function (d: string) {
        return new Date(d).toLocaleDateString("en-US", { year: "numeric", month: "long" });
    };

    if (loading) {
        return (
            <View style={[styles.center, { backgroundColor: colors.background }]}>
                <ActivityIndicator size="large" color={colors.primary} />
            </View>
        );
    }

    if (!profile) {
        return (
            <View style={[styles.center, { backgroundColor: colors.background }]}>
                <Text style={{ color: colors.textSecondary }}>User not found</Text>
            </View>
        );
    }

    var avatarUri = getAvatarUrl(profile.image);
    var posts = profile.posts || [];

    return (
        <View style={[styles.container, { backgroundColor: colors.background }]}>
            <View style={[styles.topBar, { borderBottomColor: colors.border, backgroundColor: colors.background }]}>
                <TouchableOpacity onPress={function () { router.back(); }} style={styles.backBtn}>
                    <Text style={[styles.backText, { color: colors.textPrimary }]}>←</Text>
                </TouchableOpacity>
                <Text style={[styles.topTitle, { color: colors.textPrimary }]}>
                    {profile.isMe ? "Your profile" : "Profile"}
                </Text>
                <View style={{ width: 32 }} />
            </View>

            <ScrollView contentContainerStyle={styles.content}>
                <View style={styles.headerBlock}>
                    <View style={{ position: "relative" }}>
                        <View style={styles.bigAvatar}>
                            {avatarUri ? (
                                <Image source={{ uri: avatarUri }} style={styles.bigAvatarImage} />
                            ) : (
                                <Text style={styles.bigAvatarText}>
                                    {profile?.name?.charAt(0) || "U"}
                                </Text>
                            )}
                        </View>
                        {profile.isOnline && (
                            <View style={[
                                styles.profileOnlineDot,
                                { backgroundColor: "#10b981", borderColor: colors.background }
                            ]} />
                        )}
                    </View>

                    <Text style={[styles.name, { color: colors.textPrimary }]}>{profile.name}</Text>
                    <Text style={[styles.username, { color: colors.textSecondary }]}>@{profile.username || "user"}</Text>

                    {profile.isOnline && (
                        <View style={{ flexDirection: "row", alignItems: "center", gap: 6, marginTop: spacing.sm }}>
                            <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: "#10b981" }} />
                            <Text style={{ fontSize: 12, color: "#10b981", fontWeight: "600" }}>Online</Text>
                        </View>
                    )}

                    <Text style={[styles.joined, { color: colors.textTertiary }]}>
                        Joined {profile.createdAt ? formatDate(profile.createdAt) : ""}
                    </Text>

                    {!profile.isMe && (
                        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: spacing.sm, marginTop: spacing.lg, justifyContent: "center" }}>
                            <TouchableOpacity
                                onPress={handleFollow}
                                disabled={toggling}
                                style={[
                                    styles.followBtn,
                                    { marginTop: 0 },
                                    followState.isFollowing
                                        ? { backgroundColor: "transparent", borderColor: colors.border, borderWidth: 1 }
                                        : { backgroundColor: colors.primary },
                                ]}
                            >
                                <Text style={[
                                    styles.followBtnText,
                                    { color: followState.isFollowing ? colors.textPrimary : "#fff" },
                                ]}>
                                    {followState.isFollowing ? "Following" : "Follow"}
                                </Text>
                            </TouchableOpacity>

                            <TouchableOpacity
                                onPress={function () { router.push("/messages/" + userId); }}
                                style={[
                                    styles.followBtn,
                                    { marginTop: 0, backgroundColor: "transparent", borderColor: colors.border, borderWidth: 1 },
                                ]}
                            >
                                <Text style={[styles.followBtnText, { color: colors.textPrimary }]}>
                                    Message
                                </Text>
                            </TouchableOpacity>

                            <TouchableOpacity
                                onPress={handleBlock}
                                style={[
                                    styles.followBtn,
                                    { marginTop: 0, backgroundColor: isBlocked ? "#ef4444" : "transparent", borderColor: "#ef4444", borderWidth: 1 },
                                ]}
                            >
                                <Text style={[styles.followBtnText, { color: isBlocked ? "#fff" : "#ef4444" }]}>
                                    {isBlocked ? "Unblock" : "Block"}
                                </Text>
                            </TouchableOpacity>
                        </View>
                    )}
                </View>

                <View style={styles.statsRow}>
                    <StatTile value={profile.stats?.posts || 0} label="Posts" colors={colors} />
                    <StatTile value={followState.followerCount} label="Followers" colors={colors} />
                    <StatTile value={followState.followingCount} label="Following" colors={colors} />
                </View>

                <Text style={[styles.sectionTitle, { color: colors.textSecondary }]}>Recent moments</Text>

                {posts.length === 0 ? (
                    <Text style={[styles.emptyText, { color: colors.textTertiary }]}>
                        Their posts will appear here soon.
                    </Text>
                ) : (
                    <View style={styles.grid}>
                        {posts.map(function (post: any) {
                            var firstImage = post.imageUrls && post.imageUrls.length > 0 ? getPostImageUrl(post.imageUrls[0]) : null;
                            return (
                                <TouchableOpacity
                                    key={post.id}
                                    activeOpacity={0.8}
                                    onPress={function () { router.push("/feed/" + post.id); }}
                                    style={[styles.gridItem, { backgroundColor: colors.surface, borderColor: colors.border }]}
                                >
                                    {firstImage ? (
                                        <Image source={{ uri: firstImage }} style={styles.gridImage} resizeMode="cover" />
                                    ) : (
                                        <Text numberOfLines={4} style={[styles.gridText, { color: colors.textSecondary }]}>
                                            {post.content}
                                        </Text>
                                    )}
                                </TouchableOpacity>
                            );
                        })}
                    </View>
                )}
            </ScrollView>
        </View>
    );
}

function StatTile({ value, label, colors }: any) {
    return (
        <View style={[styles.statTile, { backgroundColor: colors.surface, borderColor: colors.border }]}>
            <Text style={[styles.statValue, { color: colors.primary }]}>{value}</Text>
            <Text style={[styles.statLabel, { color: colors.textSecondary }]}>{label}</Text>
        </View>
    );
}

var styles = StyleSheet.create({
    container: { flex: 1 },
    center: { flex: 1, justifyContent: "center", alignItems: "center" },
    topBar: {
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "space-between",
        paddingHorizontal: spacing.lg,
        paddingTop: 60,
        paddingBottom: spacing.md,
        borderBottomWidth: 1,
    },
    backBtn: { width: 32, height: 32, justifyContent: "center" },
    backText: { fontSize: 22 },
    topTitle: { fontSize: 16, fontWeight: "700" },
    content: { paddingBottom: spacing.xxl },
    headerBlock: { alignItems: "center", padding: spacing.xl },
    bigAvatar: {
        width: 96,
        height: 96,
        borderRadius: 48,
        backgroundColor: "#10b981",
        alignItems: "center",
        justifyContent: "center",
        marginBottom: spacing.lg,
        overflow: "hidden",
    },
    bigAvatarImage: { width: "100%", height: "100%" },
    bigAvatarText: { fontSize: 38, fontWeight: "700", color: "#fff" },
    profileOnlineDot: {
        position: "absolute",
        bottom: 14,
        right: 2,
        width: 20,
        height: 20,
        borderRadius: 10,
        borderWidth: 3,
    },
    name: { fontSize: 20, fontWeight: "700" },
    username: { fontSize: 14, marginTop: 4 },
    joined: { fontSize: 12, marginTop: spacing.sm },
    followBtn: {
        marginTop: spacing.lg,
        paddingHorizontal: spacing.xl,
        paddingVertical: 10,
        borderRadius: radius.full,
    },
    followBtnText: { fontSize: 14, fontWeight: "600" },
    statsRow: {
        flexDirection: "row",
        gap: spacing.sm,
        paddingHorizontal: spacing.lg,
        marginBottom: spacing.lg,
    },
    statTile: {
        flex: 1,
        padding: spacing.md,
        borderRadius: radius.lg,
        alignItems: "center",
        borderWidth: 1,
    },
    statValue: { fontSize: 22, fontWeight: "700" },
    statLabel: { fontSize: 12, marginTop: 2 },
    sectionTitle: {
        fontSize: 13,
        fontWeight: "600",
        paddingHorizontal: spacing.lg,
        marginBottom: spacing.sm,
    },
    emptyText: {
        fontSize: 14,
        textAlign: "center",
        padding: spacing.lg,
    },
    grid: {
        flexDirection: "row",
        flexWrap: "wrap",
        paddingHorizontal: spacing.lg,
        gap: spacing.sm,
    },
    gridItem: {
        width: "31.5%",
        aspectRatio: 1,
        borderRadius: radius.md,
        borderWidth: 1,
        overflow: "hidden",
        alignItems: "center",
        justifyContent: "center",
        padding: 6,
    },
    gridImage: { width: "100%", height: "100%" },
    gridText: { fontSize: 11, textAlign: "center", lineHeight: 15 },
});