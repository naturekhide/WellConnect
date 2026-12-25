import React, { useEffect, useState, useRef } from "react";
import {
    View,
    Text,
    StyleSheet,
    ScrollView,
    TextInput,
    TouchableOpacity,
    ActivityIndicator,
    Alert,
    Image,
    KeyboardAvoidingView,
    Platform,
    PanResponder,
    Animated,
    Modal,
} from "react-native";
import { useRouter, useLocalSearchParams } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import * as ImagePicker from "expo-image-picker";
import * as ImageManipulator from "expo-image-manipulator";
import EventSource from "react-native-sse";
import {
    getCircle,
    joinCircle,
    getCirclePosts,
    getCircleMembers,
    getCircleMessages,
    sendCircleMessage,
    createFeedPost,
    uploadImages,
    reactToPost,
    editCircleMessage,
    deleteCircleMessage,
    getCircleMembersList,
    manageCircleMember,
    deleteCircle,
    updateCircle,
    kickCircleMember,
    getAuthToken,
    reactToCircleMessage,
    reportContent
} from "../../src/api/client";
import { useColors, spacing, radius } from "../../src/theme";
import AudioMessage from "../../components/AudioMessage";
import VoiceNoteButton from "../../components/VoiceNoteButton";
import ReportModal from "../../components/ReportModal";

var REACTIONS = [
    { type: "hug", emoji: "🤗" },
    { type: "growth", emoji: "🌱" },
    { type: "strength", emoji: "💪" },
    { type: "grateful", emoji: "🙏" },
];

var MAX_IMAGES = 4;

function timeAgo(d: string) {
    var diff = Date.now() - new Date(d).getTime();
    var mins = Math.floor(diff / 60000);
    var hrs = Math.floor(diff / 3600000);
    var days = Math.floor(diff / 86400000);
    if (mins < 1) return "now";
    if (mins < 60) return mins + "m";
    if (hrs < 24) return hrs + "h";
    return days + "d";
}

function SwipeableMessage({ m, colors, onReply, onLongPress }: any) {
    var translateX = useRef(new Animated.Value(0)).current;

    var panResponder = useRef(
        PanResponder.create({
            onMoveShouldSetPanResponder: (evt, gestureState) => {
                return gestureState.dx > 10 && Math.abs(gestureState.dy) < 20;
            },
            onPanResponderMove: (evt, gestureState) => {
                if (gestureState.dx > 0 && gestureState.dx < 70) {
                    translateX.setValue(gestureState.dx);
                }
            },
            onPanResponderRelease: (evt, gestureState) => {
                if (gestureState.dx > 40) {
                    onReply();
                }
                Animated.spring(translateX, { toValue: 0, useNativeDriver: true }).start();
            },
        })
    ).current;

    var isMine = m.isMine;

    var isVoice = m.content.startsWith("🎤 ");
    var isImage = m.content.startsWith("🖼️ ") || m.content.match(/https?:\/\/.*\.(jpeg|jpg|gif|png|webp)/i);
    var isDoc = m.content.startsWith("📎 ") || m.content.match(/https?:\/\/.*\.(pdf|doc|docx)/i);

    return (
        <View style={{ marginBottom: spacing.sm, position: "relative" }}>
            <View style={{ position: "absolute", left: isMine ? "auto" : 20, right: isMine ? 20 : "auto", top: 15, opacity: 0.5 }}>
                <Text style={{ fontSize: 18 }}>↩️</Text>
            </View>

            <Animated.View style={{ transform: [{ translateX: translateX }], alignItems: isMine ? "flex-end" : "flex-start" }} {...panResponder.panHandlers}>
                <TouchableOpacity activeOpacity={0.8} onLongPress={onLongPress} delayLongPress={300} style={{ maxWidth: "80%" }}>
                    {!isMine && <Text style={{ fontSize: 11, fontWeight: "600", color: colors.textSecondary, marginLeft: 4, marginBottom: 2 }}>{m.user?.name}</Text>}

                    <View style={[styles.bubble, { backgroundColor: isMine ? colors.primary : colors.surfaceAlt }]}>
                        {m.replyTo && (
                            <View style={[styles.quoteBox, { borderLeftColor: isMine ? "#fff" : colors.primary, backgroundColor: isMine ? "rgba(0,0,0,0.15)" : "rgba(0,0,0,0.05)" }]}>
                                <Text style={[styles.quoteName, { color: isMine ? "#fff" : colors.primary }]}>{m.replyTo.senderName}</Text>
                                <Text style={[styles.quoteText, { color: isMine ? "rgba(255,255,255,0.8)" : colors.textSecondary }]} numberOfLines={1}>{m.replyTo.content}</Text>
                            </View>
                        )}

                        {isVoice ? (
                            <AudioMessage url={m.content.replace("🎤 ", "")} isMine={isMine} />
                        ) : isImage ? (
                            <Image source={{ uri: m.content.replace("🖼️ ", "").split("\n")[0] }} style={{ width: 220, height: 260, borderRadius: radius.lg, marginVertical: 4 }} resizeMode="cover" />
                        ) : isDoc ? (
                            <Text style={{ fontSize: 15, lineHeight: 21, color: isMine ? "#fff" : colors.textPrimary }}>📄 Document</Text>
                        ) : (
                            <Text style={{ fontSize: 15, lineHeight: 21, color: isMine ? "#fff" : colors.textPrimary }}>{m.content}</Text>
                        )}

                        <Text style={[styles.time, { color: isMine ? "rgba(255,255,255,0.7)" : colors.textTertiary, textAlign: isMine ? "right" : "left" }]}>
                            {new Date(m.createdAt).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" })}
                        </Text>
                    </View>
                </TouchableOpacity>

                {m.reactions && m.reactions.length > 0 && (
                    <View style={{
                        flexDirection: "row",
                        gap: 4,
                        marginTop: 4,
                        alignSelf: isMine ? "flex-end" : "flex-start",
                        paddingRight: isMine ? 8 : 0,
                        paddingLeft: isMine ? 0 : 8
                    }}>
                        {m.reactions.map(function (r: any, i: number) {
                            return (
                                <View key={i} style={{ backgroundColor: colors.surface, borderRadius: 12, paddingHorizontal: 6, paddingVertical: 2, flexDirection: "row", alignItems: "center", gap: 2, borderWidth: 1, borderColor: colors.border }}>
                                    <Text style={{ fontSize: 12 }}>{r.emoji}</Text>
                                    <Text style={{ fontSize: 10, color: colors.textSecondary }}>{r.count}</Text>
                                </View>
                            );
                        })}
                    </View>
                )}
            </Animated.View>
        </View>
    );
}

export default function CircleDetailScreen() {
    var router = useRouter();
    var params = useLocalSearchParams();
    var circleId = params.id as string;
    var colors = useColors();
    var insets = useSafeAreaInsets();

    var [circle, setCircle] = useState<any>(null);
    var [loading, setLoading] = useState(true);
    var [tab, setTab] = useState("feed");
    var [joining, setJoining] = useState(false);

    var [showAdminMenu, setShowAdminMenu] = useState(false);
    var [pendingMembers, setPendingMembers] = useState<any[]>([]);
    var [activeMembers, setActiveMembers] = useState<any[]>([]);
    var [loadingMembers, setLoadingMembers] = useState(false);

    var [isEditing, setIsEditing] = useState(false);
    var [editName, setEditName] = useState("");
    var [editEmoji, setEditEmoji] = useState("");
    var [editDescription, setEditDescription] = useState("");
    var [savingEdit, setSavingEdit] = useState(false);

    // 👇 NEW: circle menu + report circle states
    var [circleMenuOpen, setCircleMenuOpen] = useState(false);
    var [reportCircleOpen, setReportCircleOpen] = useState(false);

    useEffect(function () { load(); }, [circleId]);

    var load = async function () {
        try {
            var data = await getCircle(circleId);
            setCircle(data);
        } catch (e) { }
        setLoading(false);
    };

    var handleJoin = async function () {
        if (joining) return;
        setJoining(true);
        try {
            var data = await joinCircle(circleId);
            setCircle({
                ...circle,
                myStatus: data.status,
                myRole: data.status === "approved" ? "member" : null,
                memberCount: data.memberCount,
            });
        } catch (e: any) {
            Alert.alert("Failed", e.message);
        }
        setJoining(false);
    };

    var handleOpenAdmin = async function () {
        setShowAdminMenu(true);
        setLoadingMembers(true);
        setIsEditing(false);

        setEditName(circle.name);
        setEditEmoji(circle.emoji || "🌿");
        setEditDescription(circle.description || "");

        try {
            var members = await getCircleMembersList(circleId);
            var list = Array.isArray(members) ? members : (members.members || []);

            setPendingMembers(list.filter((m: any) => m.status === "pending"));
            setActiveMembers(list.filter((m: any) => m.status === "approved" && m.role !== "creator"));
        } catch (e) {
            console.log("Failed to load members", e);
        }
        setLoadingMembers(false);
    };

    var handleApprove = async function (userId: string) {
        try {
            await manageCircleMember(circleId, userId, "approve");
            var approved = pendingMembers.find((m: any) => m.user.id === userId);
            setPendingMembers(pendingMembers.filter((m: any) => m.user.id !== userId));
            if (approved) setActiveMembers([...activeMembers, { ...approved, status: "approved" }]);
            setCircle({ ...circle, memberCount: circle.memberCount + 1 });
        } catch (e) { }
    };

    var handleSaveEdit = async function () {
        setSavingEdit(true);
        try {
            await updateCircle(circleId, { name: editName, emoji: editEmoji, description: editDescription });
            setCircle({ ...circle, name: editName, emoji: editEmoji, description: editDescription });
            setIsEditing(false);
        } catch (e) {
            Alert.alert("Error", "Failed to update circle");
        }
        setSavingEdit(false);
    };

    var handleKickMember = function (memberId: string, memberName: string) {
        Alert.alert(
            "Remove Member",
            `Are you sure you want to remove ${memberName} from the circle?`,
            [
                { text: "Cancel", style: "cancel" },
                {
                    text: "Remove",
                    style: "destructive",
                    onPress: async function () {
                        try {
                            await kickCircleMember(circleId, memberId);
                            setPendingMembers(pendingMembers.filter((m: any) => m.user.id !== memberId));
                            setActiveMembers(activeMembers.filter((m: any) => m.user.id !== memberId));
                            setCircle({ ...circle, memberCount: Math.max(0, circle.memberCount - 1) });
                        } catch (e) {
                            Alert.alert("Error", "Failed to remove member");
                        }
                    }
                }
            ]
        );
    };

    var handleDeleteCircle = function () {
        Alert.alert("Delete Circle", "Are you sure? All messages and posts will be lost forever.", [
            { text: "Cancel", style: "cancel" },
            {
                text: "Delete", style: "destructive", onPress: async function () {
                    try {
                        await deleteCircle(circleId);
                        router.replace("/(tabs)/connect");
                    } catch (e) { Alert.alert("Error", "Could not delete circle."); }
                }
            }
        ]);
    };

    if (loading) {
        return (
            <View style={[styles.center, { backgroundColor: colors.background }]}>
                <ActivityIndicator size="large" color={colors.primary} />
            </View>
        );
    }

    if (!circle) {
        return (
            <View style={[styles.center, { backgroundColor: colors.background }]}>
                <Text style={{ color: colors.textSecondary }}>Circle not found</Text>
            </View>
        );
    }

    var isMember = circle.myStatus === "approved";
    var isPending = circle.myStatus === "pending";
    var isCreator = circle.myRole === "creator";

    return (
        <KeyboardAvoidingView
            style={[styles.container, { backgroundColor: colors.background, flex: 1 }]}
            behavior={Platform.OS === "ios" ? "padding" : undefined}
            keyboardVerticalOffset={Platform.OS === "ios" ? 90 : 0}
        >
            <View style={[styles.topBar, { borderBottomColor: colors.border, paddingTop: insets.top + spacing.sm }]}>
                <TouchableOpacity onPress={function () { router.back(); }} style={styles.backBtn}>
                    <Text style={[styles.backText, { color: colors.textPrimary }]}>←</Text>
                </TouchableOpacity>
                <Text style={[styles.topTitle, { color: colors.textPrimary }]} numberOfLines={1}>
                    {circle.name}
                </Text>

                {isCreator ? (
                    <TouchableOpacity onPress={handleOpenAdmin} style={styles.backBtn}>
                        <Ionicons name="settings-outline" size={24} color={colors.textPrimary} />
                    </TouchableOpacity>
                ) : (
                    <TouchableOpacity onPress={function () { setCircleMenuOpen(true); }} style={styles.backBtn}>
                        <Ionicons name="ellipsis-vertical" size={24} color={colors.textPrimary} />
                    </TouchableOpacity>
                )}
            </View>

            {tab !== "chat" || !isMember ? (
                <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
                    <View style={[styles.header, { borderBottomColor: colors.border }]}>
                        <View style={styles.headerTop}>
                            <View style={[styles.headerEmoji, { backgroundColor: circle.coverColor || colors.primary }]}>
                                <Text style={{ fontSize: 32 }}>{circle.emoji || "🌿"}</Text>
                            </View>
                            <View style={{ flex: 1, minWidth: 0 }}>
                                <View style={{ flexDirection: "row", alignItems: "center", gap: spacing.sm }}>
                                    <Text style={[styles.title, { color: colors.textPrimary }]} numberOfLines={1}>
                                        {circle.name}
                                    </Text>
                                    {circle.isPrivate && (
                                        <Text style={[styles.badge, { color: colors.textSecondary, borderColor: colors.border }]}>private</Text>
                                    )}
                                </View>
                                <Text style={[styles.meta, { color: colors.textSecondary }]}>
                                    {circle.memberCount} {circle.memberCount === 1 ? "member" : "members"} · {circle.postCount} {circle.postCount === 1 ? "post" : "posts"}
                                </Text>
                            </View>
                        </View>
                        {circle.description ? (
                            <Text style={[styles.description, { color: colors.textSecondary }]}>{circle.description}</Text>
                        ) : null}

                        <View style={{ marginTop: spacing.md }}>
                            {isCreator ? (
                                <Text style={{ fontSize: 12, color: colors.textTertiary }}>You created this circle</Text>
                            ) : isMember ? (
                                <TouchableOpacity onPress={handleJoin} disabled={joining} style={[styles.leaveBtn, { borderColor: colors.border }]}>
                                    <Text style={[styles.leaveBtnText, { color: colors.textPrimary }]}>
                                        {joining ? "..." : "Leave circle"}
                                    </Text>
                                </TouchableOpacity>
                            ) : isPending ? (
                                <Text style={{ fontSize: 12, color: colors.textSecondary }}>⏳ Request pending</Text>
                            ) : (
                                <TouchableOpacity onPress={handleJoin} disabled={joining} style={[styles.joinBtn, { backgroundColor: colors.primary }]}>
                                    <Text style={styles.joinBtnText}>
                                        {joining ? "..." : (circle.isPrivate ? "Request to join" : "Join")}
                                    </Text>
                                </TouchableOpacity>
                            )}
                        </View>
                    </View>

                    {isMember && (
                        <View style={[styles.tabs, { borderBottomColor: colors.border }]}>
                            {["feed", "chat", "members"].map(function (t) {
                                var active = tab === t;
                                return (
                                    <TouchableOpacity
                                        key={t}
                                        onPress={function () { setTab(t); }}
                                        style={[styles.tabBtn, active && { borderBottomColor: colors.primary }]}
                                    >
                                        <Text style={[styles.tabLabel, { color: active ? colors.textPrimary : colors.textSecondary, fontWeight: active ? "700" : "500" }]}>
                                            {t.charAt(0).toUpperCase() + t.slice(1)}
                                        </Text>
                                    </TouchableOpacity>
                                );
                            })}
                        </View>
                    )}

                    {!isMember ? (
                        <View style={styles.lockedBox}>
                            <Text style={{ fontSize: 40, marginBottom: spacing.md }}>🔒</Text>
                            <Text style={[styles.lockedTitle, { color: colors.textPrimary }]}>
                                {isPending ? "Waiting for approval" : "Members only"}
                            </Text>
                            <Text style={[styles.lockedText, { color: colors.textSecondary }]}>
                                {isPending ? "The creator will approve your request soon." : "Join to see the feed and chat."}
                            </Text>
                        </View>
                    ) : (
                        <>
                            {tab === "feed" && <CircleFeed circleId={circleId} colors={colors} />}
                            {tab === "members" && <CircleMembersList circleId={circleId} colors={colors} />}
                        </>
                    )}
                </ScrollView>
            ) : (
                <View style={{ flex: 1 }}>
                    <View style={[styles.header, { borderBottomColor: colors.border }]}>
                        <View style={styles.headerTop}>
                            <View style={[styles.headerEmoji, { backgroundColor: circle.coverColor || colors.primary }]}>
                                <Text style={{ fontSize: 32 }}>{circle.emoji || "🌿"}</Text>
                            </View>
                            <View style={{ flex: 1, minWidth: 0 }}>
                                <View style={{ flexDirection: "row", alignItems: "center", gap: spacing.sm }}>
                                    <Text style={[styles.title, { color: colors.textPrimary }]} numberOfLines={1}>
                                        {circle.name}
                                    </Text>
                                </View>
                                <Text style={[styles.meta, { color: colors.textSecondary }]}>
                                    {circle.memberCount} {circle.memberCount === 1 ? "member" : "members"}
                                </Text>
                            </View>
                        </View>
                    </View>

                    <View style={[styles.tabs, { borderBottomColor: colors.border }]}>
                        {["feed", "chat", "members"].map(function (t) {
                            var active = tab === t;
                            return (
                                <TouchableOpacity
                                    key={t}
                                    onPress={function () { setTab(t); }}
                                    style={[styles.tabBtn, active && { borderBottomColor: colors.primary }]}
                                >
                                    <Text style={[styles.tabLabel, { color: active ? colors.textPrimary : colors.textSecondary, fontWeight: active ? "700" : "500" }]}>
                                        {t.charAt(0).toUpperCase() + t.slice(1)}
                                    </Text>
                                </TouchableOpacity>
                            );
                        })}
                    </View>

                    <CircleChat circleId={circleId} colors={colors} />
                </View>
            )}

            <Modal visible={showAdminMenu} animationType="slide" presentationStyle="pageSheet" onRequestClose={() => setShowAdminMenu(false)}>
                <View style={{ flex: 1, backgroundColor: colors.background, paddingTop: insets.top + 20 }}>
                    <View style={{ flexDirection: "row", justifyContent: "space-between", padding: spacing.lg, borderBottomWidth: 1, borderBottomColor: colors.border }}>
                        <Text style={{ fontSize: 20, fontWeight: "700", color: colors.textPrimary }}>
                            {isEditing ? "Edit Circle Details" : "Admin Settings"}
                        </Text>
                        <TouchableOpacity onPress={() => setShowAdminMenu(false)}>
                            <Text style={{ color: colors.primary, fontWeight: "600", fontSize: 16 }}>Done</Text>
                        </TouchableOpacity>
                    </View>

                    <ScrollView contentContainerStyle={{ padding: spacing.lg }}>
                        {isEditing ? (
                            <View>
                                <Text style={[styles.inputLabel, { color: colors.textSecondary }]}>Circle Name</Text>
                                <TextInput
                                    value={editName}
                                    onChangeText={setEditName}
                                    style={[styles.input, { color: colors.textPrimary, borderColor: colors.border, backgroundColor: colors.surface }]}
                                />

                                <Text style={[styles.inputLabel, { color: colors.textSecondary }]}>Emoji</Text>
                                <TextInput
                                    value={editEmoji}
                                    onChangeText={setEditEmoji}
                                    maxLength={2}
                                    style={[styles.input, { color: colors.textPrimary, borderColor: colors.border, backgroundColor: colors.surface }]}
                                />

                                <Text style={[styles.inputLabel, { color: colors.textSecondary }]}>Description</Text>
                                <TextInput
                                    value={editDescription}
                                    onChangeText={setEditDescription}
                                    multiline
                                    numberOfLines={3}
                                    style={[styles.input, { height: 100, textAlignVertical: "top", color: colors.textPrimary, borderColor: colors.border, backgroundColor: colors.surface }]}
                                />

                                <View style={{ flexDirection: "row", gap: spacing.md, marginTop: spacing.xl }}>
                                    <TouchableOpacity onPress={() => setIsEditing(false)} style={[styles.modalBtn, { backgroundColor: "transparent", borderColor: colors.border, borderWidth: 1 }]}>
                                        <Text style={{ color: colors.textPrimary, fontWeight: "600" }}>Cancel</Text>
                                    </TouchableOpacity>
                                    <TouchableOpacity onPress={handleSaveEdit} disabled={savingEdit} style={[styles.modalBtn, { backgroundColor: colors.primary }]}>
                                        <Text style={{ color: "#fff", fontWeight: "600" }}>{savingEdit ? "Saving..." : "Save"}</Text>
                                    </TouchableOpacity>
                                </View>
                            </View>
                        ) : (
                            <View>
                                <TouchableOpacity onPress={() => setIsEditing(true)} style={[styles.modalBtn, { backgroundColor: "transparent", borderColor: colors.border, borderWidth: 1, marginBottom: spacing.xl }]}>
                                    <Text style={{ color: colors.textPrimary, fontWeight: "600" }}>✏️ Edit Circle Details</Text>
                                </TouchableOpacity>

                                <Text style={{ fontSize: 16, fontWeight: "700", color: colors.textSecondary, marginBottom: spacing.md }}>
                                    Pending Requests
                                </Text>
                                {loadingMembers ? (
                                    <ActivityIndicator color={colors.primary} />
                                ) : pendingMembers.length === 0 ? (
                                    <Text style={{ color: colors.textTertiary, fontStyle: "italic", marginBottom: spacing.xl }}>No pending requests right now.</Text>
                                ) : (
                                    pendingMembers.map((m: any) => (
                                        <View key={m.id} style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingVertical: spacing.md, borderBottomWidth: 1, borderBottomColor: colors.borderLight }}>
                                            <View>
                                                <Text style={{ color: colors.textPrimary, fontWeight: "600", fontSize: 15 }}>{m.user.name}</Text>
                                                <Text style={{ color: colors.textSecondary, fontSize: 13 }}>@{m.user.username}</Text>
                                            </View>
                                            <View style={{ flexDirection: "row", gap: 8 }}>
                                                <TouchableOpacity onPress={() => handleApprove(m.user.id)} style={{ backgroundColor: colors.primary, paddingHorizontal: 12, paddingVertical: 6, borderRadius: radius.md }}>
                                                    <Text style={{ color: "#fff", fontWeight: "600", fontSize: 12 }}>Approve</Text>
                                                </TouchableOpacity>
                                                <TouchableOpacity onPress={() => handleKickMember(m.user.id, m.user.name)} style={{ backgroundColor: colors.dangerLight, paddingHorizontal: 12, paddingVertical: 6, borderRadius: radius.md }}>
                                                    <Text style={{ color: colors.danger, fontWeight: "600", fontSize: 12 }}>Reject</Text>
                                                </TouchableOpacity>
                                            </View>
                                        </View>
                                    ))
                                )}

                                <Text style={{ fontSize: 16, fontWeight: "700", color: colors.textSecondary, marginTop: spacing.xl, marginBottom: spacing.md }}>
                                    Current Members
                                </Text>
                                {activeMembers.length === 0 ? (
                                    <Text style={{ color: colors.textTertiary, fontStyle: "italic" }}>No active members yet.</Text>
                                ) : (
                                    activeMembers.map((m: any) => (
                                        <View key={m.id} style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingVertical: spacing.md, borderBottomWidth: 1, borderBottomColor: colors.borderLight }}>
                                            <View>
                                                <Text style={{ color: colors.textPrimary, fontWeight: "600", fontSize: 15 }}>{m.user.name}</Text>
                                                <Text style={{ color: colors.textSecondary, fontSize: 13 }}>@{m.user.username}</Text>
                                            </View>
                                            <TouchableOpacity onPress={() => handleKickMember(m.user.id, m.user.name)} style={{ backgroundColor: "transparent", borderColor: colors.danger, borderWidth: 1, paddingHorizontal: 12, paddingVertical: 6, borderRadius: radius.md }}>
                                                <Text style={{ color: colors.danger, fontWeight: "600", fontSize: 12 }}>Remove</Text>
                                            </TouchableOpacity>
                                        </View>
                                    ))
                                )}

                                <View style={{ marginTop: spacing.xxl, paddingTop: spacing.xl, borderTopWidth: 1, borderTopColor: colors.border }}>
                                    <TouchableOpacity onPress={handleDeleteCircle} style={{ backgroundColor: "#ef444420", padding: spacing.lg, borderRadius: radius.lg, alignItems: "center", borderWidth: 1, borderColor: "#ef4444" }}>
                                        <Text style={{ color: "#ef4444", fontWeight: "700", fontSize: 16 }}>Delete Circle</Text>
                                    </TouchableOpacity>
                                </View>
                            </View>
                        )}
                    </ScrollView>
                </View>
            </Modal>

            {/* 👇 Circle menu (non-creator) */}
            <Modal visible={circleMenuOpen} transparent animationType="fade" onRequestClose={function () { setCircleMenuOpen(false); }}>
                <TouchableOpacity style={{ flex: 1, backgroundColor: "rgba(0,0,0,0.5)", justifyContent: "flex-end" }} activeOpacity={1} onPress={function () { setCircleMenuOpen(false); }}>
                    <View style={{ backgroundColor: colors.surface, borderTopLeftRadius: 24, borderTopRightRadius: 24, paddingBottom: 40, paddingTop: 8 }}>
                        <TouchableOpacity
                            style={{ flexDirection: "row", alignItems: "center", padding: 16 }}
                            onPress={function () { setCircleMenuOpen(false); setReportCircleOpen(true); }}
                        >
                            <Ionicons name="flag-outline" size={22} color={colors.danger} style={{ marginRight: 16 }} />
                            <Text style={{ fontSize: 16, color: colors.danger, fontWeight: "500" }}>Report Circle</Text>
                        </TouchableOpacity>
                        <TouchableOpacity style={{ flexDirection: "row", alignItems: "center", padding: 16 }} onPress={function () { setCircleMenuOpen(false); }}>
                            <Ionicons name="close-outline" size={22} color={colors.textSecondary} style={{ marginRight: 16 }} />
                            <Text style={{ fontSize: 16, color: colors.textSecondary, fontWeight: "500" }}>Cancel</Text>
                        </TouchableOpacity>
                    </View>
                </TouchableOpacity>
            </Modal>

            <ReportModal
                visible={reportCircleOpen}
                onClose={function () { setReportCircleOpen(false); }}
                onSubmit={async function (reason) {
                    try {
                        await reportContent({ circleId: circleId, reason: reason });
                        setReportCircleOpen(false);
                        Alert.alert("Reported", "Thank you. Our moderators will review this circle.");
                    } catch (e) {
                        Alert.alert("Error", "Failed to submit report.");
                    }
                }}
            />
        </KeyboardAvoidingView>
    );
}

function CircleFeed({ circleId, colors }: any) {
    var [posts, setPosts] = useState<any[]>([]);
    var [loading, setLoading] = useState(true);
    var [content, setContent] = useState("");
    var [images, setImages] = useState<string[]>([]);
    var [posting, setPosting] = useState(false);
    var [lightboxImage, setLightboxImage] = useState<string | null>(null);

    var [menuPost, setMenuPost] = useState<any>(null);
    var [reportPost, setReportPost] = useState<any>(null);

    useEffect(function () { load(); }, []);

    var load = async function () {
        try {
            var data = await getCirclePosts(circleId);
            setPosts(data.posts || []);
        } catch (e) { }
        setLoading(false);
    };

    var handlePickImage = async function () {
        if (images.length >= MAX_IMAGES) { Alert.alert("Maximum " + MAX_IMAGES + " images"); return; }
        var result = await ImagePicker.launchImageLibraryAsync({
            mediaTypes: ImagePicker.MediaTypeOptions.Images,
            allowsMultipleSelection: true,
            selectionLimit: MAX_IMAGES - images.length,
            quality: 0.8,
        });
        if (!result.canceled) {
            var prepared: string[] = [];
            for (var i = 0; i < result.assets.length; i++) {
                var asset = result.assets[i];
                if (!asset || !asset.uri) continue;
                try {
                    var manipulated = await ImageManipulator.manipulateAsync(asset.uri, [{ resize: { width: 1024 } }], { compress: 0.75, format: ImageManipulator.SaveFormat.JPEG });
                    prepared.push(manipulated.uri);
                } catch (e) { prepared.push(asset.uri); }
            }
            if (prepared.length > 0) setImages(images.concat(prepared).slice(0, MAX_IMAGES));
        }
    };

    var handleRemoveImage = function (index: number) {
        setImages(images.filter(function (_: any, i: number) { return i !== index; }));
    };

    var handlePost = async function () {
        if (!content.trim() && images.length === 0) return;
        setPosting(true);
        try {
            var urls: string[] = [];
            if (images.length > 0) {
                var uploadResult = await uploadImages(images);
                urls = uploadResult.urls || [];
            }
            await createFeedPost(content.trim(), urls, false, circleId);
            await load();
            setContent("");
            setImages([]);
        } catch (e: any) { Alert.alert("Failed", e.message); }
        setPosting(false);
    };

    var handleReact = async function (postId: string, type: string) {
        try {
            var res = await reactToPost(postId, type);
            setPosts(posts.map(function (p: any) { return p.id === postId ? { ...p, reactions: res.reactions, myReaction: res.myReaction } : p; }));
        } catch (e) { }
    };

    var submitReport = async function (reason: string) {
        if (!reportPost) return;
        try {
            await reportContent({ postId: reportPost.id, reason: reason });
            Alert.alert("Reported", "Thank you. Our moderators will review this post.");
            setReportPost(null);
        } catch (e) {
            Alert.alert("Error", "Failed to submit report.");
        }
    };

    if (loading) return <ActivityIndicator style={{ marginTop: spacing.xl }} color={colors.primary} />;

    return (
        <View>
            <View style={[styles.composer, { borderBottomColor: colors.border }]}>
                <TextInput
                    style={[styles.composerInput, { backgroundColor: colors.surface, color: colors.textPrimary, borderColor: colors.border }]}
                    value={content} onChangeText={setContent} placeholder="Share something with the circle..." placeholderTextColor={colors.textTertiary} multiline maxLength={500}
                />
                {images.length > 0 && (
                    <View style={styles.imageGrid}>
                        {images.map(function (uri: string, i: number) {
                            return (
                                <View key={i} style={styles.imageWrapper}>
                                    <Image source={{ uri: uri }} style={styles.imageThumb} />
                                    <TouchableOpacity style={styles.imageRemove} onPress={function () { handleRemoveImage(i); }}>
                                        <Text style={styles.imageRemoveText}>✕</Text>
                                    </TouchableOpacity>
                                </View>
                            );
                        })}
                    </View>
                )}
                <View style={styles.composerActions}>
                    <TouchableOpacity style={[styles.imageBtn, { borderColor: colors.border }]} onPress={handlePickImage} disabled={images.length >= MAX_IMAGES}>
                        <Text style={{ fontSize: 16 }}>📷</Text>
                        <Text style={{ fontSize: 12, color: colors.textSecondary }}>{images.length}/{MAX_IMAGES}</Text>
                    </TouchableOpacity>
                    <TouchableOpacity onPress={handlePost} disabled={(!content.trim() && images.length === 0) || posting} style={[styles.postBtn, { backgroundColor: (content.trim() || images.length > 0) ? colors.primary : colors.border }]}>
                        <Text style={[styles.postBtnText, { color: (content.trim() || images.length > 0) ? "#fff" : colors.textTertiary }]}>{posting ? "Posting..." : "Post"}</Text>
                    </TouchableOpacity>
                </View>
            </View>
            {posts.length === 0 ? (
                <View style={styles.emptyBox}>
                    <Text style={{ fontSize: 40, marginBottom: spacing.md }}>🌿</Text>
                    <Text style={[styles.emptyText, { color: colors.textSecondary }]}>No posts yet. Be the first.</Text>
                </View>
            ) : (
                posts.map(function (post: any) {
                    return (
                        <View key={post.id} style={[styles.postCard, { borderBottomColor: colors.border }]}>
                            <View style={{ flexDirection: "row", gap: spacing.md }}>
                                <View style={[styles.postAvatar, { backgroundColor: post.anonymous ? colors.surfaceAlt : colors.primary }]}>
                                    <Text style={{ fontSize: 15, fontWeight: "700", color: post.anonymous ? colors.textSecondary : "#fff" }}>{post.anonymous ? "🎭" : (post.author?.name?.charAt(0) || "U")}</Text>
                                </View>
                                <View style={{ flex: 1, minWidth: 0 }}>
                                    <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "flex-start" }}>
                                        <Text style={[styles.postName, { color: colors.textPrimary }]}>
                                            {post.anonymous ? "Anonymous" : post.author?.name || "User"}
                                            <Text style={{ fontWeight: "400", color: colors.textTertiary }}>{" · " + timeAgo(post.createdAt)}</Text>
                                        </Text>
                                        <TouchableOpacity onPress={function () { setMenuPost(post); }}>
                                            <Text style={{ color: colors.textTertiary, fontSize: 20, fontWeight: "bold", paddingHorizontal: 4 }}>···</Text>
                                        </TouchableOpacity>
                                    </View>

                                    {post.content ? <Text style={[styles.postText, { color: colors.textPrimary }]}>{post.content}</Text> : null}

                                    {post.imageUrls && post.imageUrls.length > 0 && (
                                        <View style={{ marginTop: spacing.sm }}>
                                            <TouchableOpacity onPress={function () {
                                                setLightboxImage(post.imageUrls[0].startsWith("http")
                                                    ? post.imageUrls[0]
                                                    : "https://well-connect-web.vercel.app" + post.imageUrls[0]);
                                            }}>
                                                <Image
                                                    source={{
                                                        uri: post.imageUrls[0].startsWith("http")
                                                            ? post.imageUrls[0]
                                                            : "https://well-connect-web.vercel.app" + post.imageUrls[0]
                                                    }}
                                                    style={styles.postImage}
                                                    resizeMode="cover"
                                                />
                                            </TouchableOpacity>
                                        </View>
                                    )}

                                    <View style={styles.postActions}>
                                        {REACTIONS.map(function (r) {
                                            var isActive = post.myReaction === r.type;
                                            var count = post.reactions?.[r.type] || 0;
                                            return (
                                                <TouchableOpacity key={r.type} onPress={function () { handleReact(post.id, r.type); }} style={[styles.reactBtn, isActive && { backgroundColor: colors.primaryLight }]}>
                                                    <Text style={{ fontSize: 16 }}>{r.emoji}</Text>
                                                    {count > 0 && <Text style={{ fontSize: 13, fontWeight: "600", color: isActive ? colors.primary : colors.textSecondary }}>{count}</Text>}
                                                </TouchableOpacity>
                                            );
                                        })}
                                    </View>
                                </View>
                            </View>
                        </View>
                    );
                })
            )}

            <Modal visible={lightboxImage !== null} transparent animationType="fade" onRequestClose={function () { setLightboxImage(null); }}>
                <TouchableOpacity
                    style={{ flex: 1, backgroundColor: "rgba(0,0,0,0.95)", justifyContent: "center", alignItems: "center" }}
                    activeOpacity={1}
                    onPress={function () { setLightboxImage(null); }}
                >
                    {lightboxImage && (
                        <Image source={{ uri: lightboxImage }} style={{ width: "100%", height: "80%" }} resizeMode="contain" />
                    )}
                    <TouchableOpacity
                        style={{ position: "absolute", top: 60, right: 20, padding: 10 }}
                        onPress={function () { setLightboxImage(null); }}
                    >
                        <Ionicons name="close-circle" size={36} color="#fff" />
                    </TouchableOpacity>
                </TouchableOpacity>
            </Modal>

            <Modal visible={menuPost !== null} transparent animationType="fade" onRequestClose={function () { setMenuPost(null); }}>
                <TouchableOpacity style={{ flex: 1, backgroundColor: "rgba(0,0,0,0.5)", justifyContent: "flex-end" }} activeOpacity={1} onPress={function () { setMenuPost(null); }}>
                    <View style={{ backgroundColor: colors.surface, borderTopLeftRadius: 24, borderTopRightRadius: 24, paddingBottom: 40, paddingTop: 8 }}>
                        <TouchableOpacity
                            style={{ flexDirection: "row", alignItems: "center", padding: 16 }}
                            onPress={function () { setReportPost(menuPost); setMenuPost(null); }}
                        >
                            <Ionicons name="flag-outline" size={22} color={colors.danger} style={{ marginRight: 16 }} />
                            <Text style={{ fontSize: 16, color: colors.danger, fontWeight: "500" }}>Report Post</Text>
                        </TouchableOpacity>
                        <TouchableOpacity
                            style={{ flexDirection: "row", alignItems: "center", padding: 16 }}
                            onPress={function () { setMenuPost(null); }}
                        >
                            <Ionicons name="close-outline" size={22} color={colors.textSecondary} style={{ marginRight: 16 }} />
                            <Text style={{ fontSize: 16, color: colors.textSecondary, fontWeight: "500" }}>Cancel</Text>
                        </TouchableOpacity>
                    </View>
                </TouchableOpacity>
            </Modal>

            <Modal visible={reportPost !== null} transparent animationType="fade" onRequestClose={function () { setReportPost(null); }}>
                <View style={{ flex: 1, backgroundColor: "rgba(0,0,0,0.6)", justifyContent: "center", alignItems: "center" }}>
                    <View style={{ backgroundColor: colors.surface, width: 320, borderRadius: 16, padding: 24 }}>
                        <Text style={{ color: colors.textPrimary, fontSize: 18, fontWeight: "bold", marginBottom: 16 }}>Why are you reporting this post?</Text>

                        {["Spam", "Harassment", "Hate Speech", "Misinformation", "Other"].map(function (reason) {
                            return (
                                <TouchableOpacity
                                    key={reason}
                                    onPress={function () { submitReport(reason); }}
                                    style={{ paddingVertical: 14, borderBottomWidth: 1, borderBottomColor: colors.borderLight }}
                                >
                                    <Text style={{ color: colors.textPrimary, fontSize: 16 }}>{reason}</Text>
                                </TouchableOpacity>
                            );
                        })}

                        <TouchableOpacity onPress={function () { setReportPost(null); }} style={{ marginTop: 16, padding: 12, alignItems: "center" }}>
                            <Text style={{ color: colors.textSecondary, fontWeight: "600" }}>Cancel</Text>
                        </TouchableOpacity>
                    </View>
                </View>
            </Modal>
        </View>
    );
}

function CircleChat({ circleId, colors }: any) {
    var insets = useSafeAreaInsets();
    var [messages, setMessages] = useState<any[]>([]);
    var [loading, setLoading] = useState(true);
    var [text, setText] = useState("");
    var [sending, setSending] = useState(false);
    var [replyingTo, setReplyingTo] = useState<any>(null);
    var [editingMessage, setEditingMessage] = useState<any>(null);
    var [menuMessage, setMenuMessage] = useState<any>(null);
    var scrollRef = useRef<ScrollView>(null);
    var messagesRef = useRef<any[]>([]);

    // 👇 NEW: report message state
    var [reportTarget, setReportTarget] = useState<any>(null);

    useEffect(function () {
        loadInitial();

        var es: any;

        function connect() {
            var token = getAuthToken();
            es = new EventSource(`https://well-connect-web.vercel.app/api/circles/${circleId}/messages/stream`, {
                headers: {
                    Authorization: `Bearer ${token}`,
                },
            } as any);

            es.addEventListener("message", (event: any) => {
                if (event.data) {
                    try {
                        var newMessages = JSON.parse(event.data);

                        setMessages((prev) => {
                            var uniqueNew = newMessages.filter((nm: any) => !prev.some((pm: any) => pm.id === nm.id));

                            var formattedNew = uniqueNew.map((m: any) => ({
                                id: m.id,
                                content: m.content,
                                createdAt: m.createdAt,
                                isMine: m.isMine,
                                user: m.user,
                                replyTo: null,
                                reactions: []
                            }));

                            var updated = [...prev, ...formattedNew];
                            messagesRef.current = updated;

                            setTimeout(() => scrollRef.current?.scrollToEnd({ animated: true }), 100);

                            return updated;
                        });
                    } catch (e) {
                        console.error("Failed to parse SSE data", e);
                    }
                }
            });

            es.addEventListener("close", () => {
                setTimeout(connect, 1000);
            });
        }

        connect();

        return function () {
            if (es) es.close();
        };
    }, [circleId]);

    var loadInitial = async function () {
        try {
            var data = await getCircleMessages(circleId);
            setMessages(data.messages || []);
            messagesRef.current = data.messages || [];
        } catch (e) { }
        setLoading(false);
    };

    var handleSend = async function () {
        if (!text.trim() || sending) return;
        setSending(true);
        try {
            if (editingMessage) {
                var res = await editCircleMessage(circleId, editingMessage.id, text.trim());
                setMessages(messages.map(function (m) { return m.id === editingMessage.id ? { ...m, content: res.content || text.trim() } : m; }));
                setEditingMessage(null);
            } else {
                await sendCircleMessage(circleId, text.trim(), replyingTo?.id);
                setReplyingTo(null);
            }
            setText("");
        } catch (e: any) { Alert.alert("Failed to save", e.message); }
        setSending(false);
    };

    var handleReaction = async function (msgId: string, emoji: string) {
        setMenuMessage(null);
        try {
            console.log("Reacting to", msgId, "with", emoji);
            await reactToCircleMessage(circleId, msgId, emoji);
            loadInitial();
        } catch (e) {
            Alert.alert("Error", "Could not react to message");
            console.log("Reaction Error:", e);
        }
    };

    var confirmDelete = function (messageId: string) {
        Alert.alert("Delete message?", "This cannot be undone.", [
            { text: "Cancel", style: "cancel" },
            {
                text: "Delete", style: "destructive", onPress: async function () {
                    try {
                        await deleteCircleMessage(circleId, messageId);
                        setMessages(messages.filter(function (m) { return m.id !== messageId; }));
                    } catch (e: any) { Alert.alert("Failed", e.message); }
                }
            }
        ]);
    };

    if (loading) return <ActivityIndicator style={{ marginTop: spacing.xl }} color={colors.primary} />;

    return (
        <View style={{ flex: 1 }}>
            <ScrollView
                ref={scrollRef}
                showsVerticalScrollIndicator={false}
                style={{ flex: 1 }}
                contentContainerStyle={{ padding: spacing.lg }}
            >
                {messages.length === 0 ? (
                    <View style={styles.emptyBox}>
                        <Text style={{ fontSize: 40, marginBottom: spacing.md }}>💬</Text>
                        <Text style={[styles.emptyText, { color: colors.textSecondary }]}>No messages yet. Say hi.</Text>
                    </View>
                ) : (
                    messages.map(function (m: any) {
                        return <SwipeableMessage key={m.id} m={m} colors={colors} onReply={function () { setReplyingTo(m); setEditingMessage(null); setText(""); }} onLongPress={function () { setMenuMessage(m); }} />;
                    })
                )}
            </ScrollView>

            <View style={[styles.chatComposer, {
                borderTopColor: colors.border,
                backgroundColor: colors.background,
                paddingBottom: Math.max(insets.bottom, spacing.md)
            }]}>
                {replyingTo && (
                    <View style={[styles.replyPreview, { backgroundColor: colors.surfaceAlt, borderLeftColor: colors.primary }]}>
                        <View style={{ flex: 1 }}><Text style={{ fontSize: 12, fontWeight: "600", color: colors.primary }}>Replying to {replyingTo.isMine ? "yourself" : replyingTo.user?.name}</Text><Text style={{ fontSize: 12, color: colors.textSecondary }} numberOfLines={1}>{replyingTo.content}</Text></View>
                        <TouchableOpacity onPress={function () { setReplyingTo(null); }}><Text style={{ color: colors.textSecondary, fontSize: 16 }}>✕</Text></TouchableOpacity>
                    </View>
                )}
                {editingMessage && (
                    <View style={[styles.replyPreview, { backgroundColor: colors.surfaceAlt, borderLeftColor: colors.primary }]}>
                        <View style={{ flex: 1 }}><Text style={{ fontSize: 12, fontWeight: "600", color: colors.primary }}>Editing message</Text></View>
                        <TouchableOpacity onPress={function () { setEditingMessage(null); setText(""); }}><Text style={{ color: colors.textSecondary, fontSize: 16 }}>✕</Text></TouchableOpacity>
                    </View>
                )}
                <View style={{ flexDirection: "row", gap: spacing.sm, alignItems: "center" }}>
                    <TextInput
                        style={[styles.chatInput, { backgroundColor: colors.surfaceAlt, color: colors.textPrimary, borderColor: colors.border, flex: 1 }]}
                        value={text}
                        onChangeText={setText}
                        placeholder={editingMessage ? "Edit message..." : "Message the circle..."}
                        placeholderTextColor={colors.textTertiary}
                        multiline
                    />

                    {text.trim().length === 0 && !editingMessage ? (
                        <View style={{ width: 40, height: 40, justifyContent: 'center', alignItems: 'center' }}>
                            <VoiceNoteButton
                                circleId={circleId}
                                onSent={function () { }}
                            />
                        </View>
                    ) : (
                        <TouchableOpacity
                            onPress={handleSend}
                            disabled={!text.trim() || sending}
                            style={[styles.chatSend, { backgroundColor: text.trim() ? colors.primary : colors.border }]}
                        >
                            <Text style={{ color: text.trim() ? "#fff" : colors.textTertiary, fontSize: 16, fontWeight: "700" }}>
                                {sending ? "..." : (editingMessage ? "✓" : "→")}
                            </Text>
                        </TouchableOpacity>
                    )}
                </View>
            </View>

            <Modal visible={menuMessage !== null} transparent animationType="fade" onRequestClose={function () { setMenuMessage(null); }}>
                <TouchableOpacity style={{ flex: 1, backgroundColor: "rgba(0,0,0,0.6)", justifyContent: "flex-end" }} activeOpacity={1} onPress={function () { setMenuMessage(null); }}>
                    <View style={{ backgroundColor: colors.surface, borderTopLeftRadius: 24, borderTopRightRadius: 24, paddingBottom: 40 }}>
                        {menuMessage && (
                            <View>
                                <View style={{ flexDirection: "row", justifyContent: "space-around", paddingVertical: 16, borderBottomWidth: 1, borderBottomColor: colors.border }}>
                                    {["❤️", "😂", "👍", "😮", "😢"].map(function (emoji) {
                                        return (
                                            <TouchableOpacity key={emoji} onPress={function () { handleReaction(menuMessage.id, emoji); }}>
                                                <Text style={{ fontSize: 32 }}>{emoji}</Text>
                                            </TouchableOpacity>
                                        );
                                    })}
                                </View>

                                <TouchableOpacity
                                    style={{ flexDirection: "row", alignItems: "center", padding: 16, borderBottomWidth: 1, borderBottomColor: colors.borderLight }}
                                    onPress={function () { setReplyingTo(menuMessage); setEditingMessage(null); setText(""); setMenuMessage(null); }}
                                >
                                    <Ionicons name="arrow-undo-outline" size={22} color={colors.textPrimary} style={{ marginRight: 16 }} />
                                    <Text style={{ fontSize: 16, color: colors.textPrimary, fontWeight: "500" }}>Reply</Text>
                                </TouchableOpacity>

                                {menuMessage.isMine && (Date.now() - new Date(menuMessage.createdAt).getTime() < 15 * 60 * 1000) && (
                                    <TouchableOpacity
                                        style={{ flexDirection: "row", alignItems: "center", padding: 16, borderBottomWidth: 1, borderBottomColor: colors.borderLight }}
                                        onPress={function () { setEditingMessage(menuMessage); setReplyingTo(null); setText(menuMessage.content); setMenuMessage(null); }}
                                    >
                                        <Ionicons name="pencil-outline" size={22} color={colors.textPrimary} style={{ marginRight: 16 }} />
                                        <Text style={{ fontSize: 16, color: colors.textPrimary, fontWeight: "500" }}>Edit</Text>
                                    </TouchableOpacity>
                                )}

                                {menuMessage.isMine && (
                                    <TouchableOpacity
                                        style={{ flexDirection: "row", alignItems: "center", padding: 16, borderBottomWidth: 1, borderBottomColor: colors.borderLight }}
                                        onPress={function () { var idToDelete = menuMessage.id; setMenuMessage(null); setTimeout(function () { confirmDelete(idToDelete); }, 200); }}
                                    >
                                        <Ionicons name="trash-outline" size={22} color={colors.danger} style={{ marginRight: 16 }} />
                                        <Text style={{ fontSize: 16, color: colors.danger, fontWeight: "500" }}>Delete</Text>
                                    </TouchableOpacity>
                                )}

                                {/* 👇 Report (only if not mine) */}
                                {!menuMessage.isMine && (
                                    <TouchableOpacity
                                        style={{ flexDirection: "row", alignItems: "center", padding: 16, borderBottomWidth: 1, borderBottomColor: colors.borderLight }}
                                        onPress={function () { setReportTarget(menuMessage); setMenuMessage(null); }}
                                    >
                                        <Ionicons name="flag-outline" size={22} color={colors.danger} style={{ marginRight: 16 }} />
                                        <Text style={{ fontSize: 16, color: colors.danger, fontWeight: "500" }}>Report</Text>
                                    </TouchableOpacity>
                                )}

                                <TouchableOpacity
                                    style={{ flexDirection: "row", alignItems: "center", padding: 16 }}
                                    onPress={function () { setMenuMessage(null); }}
                                >
                                    <Ionicons name="close-outline" size={22} color={colors.textSecondary} style={{ marginRight: 16 }} />
                                    <Text style={{ fontSize: 16, color: colors.textSecondary, fontWeight: "500" }}>Cancel</Text>
                                </TouchableOpacity>
                            </View>
                        )}
                    </View>
                </TouchableOpacity>
            </Modal>

            {/* 👇 Report message modal */}
            <ReportModal
                visible={reportTarget !== null}
                onClose={function () { setReportTarget(null); }}
                onSubmit={async function (reason) {
                    try {
                        await reportContent({ messageId: reportTarget.id, reason: reason });
                        setReportTarget(null);
                        Alert.alert("Reported", "Thank you. Our moderators will review this message.");
                    } catch (e) {
                        Alert.alert("Error", "Failed to submit report.");
                    }
                }}
            />
        </View>
    );
}

function CircleMembersList({ circleId, colors }: any) {
    var [members, setMembers] = useState<any[]>([]);
    var [loading, setLoading] = useState(true);

    useEffect(function () { load(); }, []);

    var load = async function () {
        try {
            var data = await getCircleMembers(circleId);
            var list = Array.isArray(data) ? data : (data.members || []);
            setMembers(list);
        } catch (e) {
            console.log("Error loading members", e);
        }
        setLoading(false);
    };

    if (loading) {
        return <ActivityIndicator style={{ marginTop: spacing.xl }} color={colors.primary} />;
    }

    if (members.length === 0) {
        return (
            <View style={{ alignItems: "center", paddingVertical: spacing.xxl }}>
                <Text style={{ fontSize: 40, marginBottom: spacing.md }}>👥</Text>
                <Text style={{ fontSize: 14, color: colors.textSecondary, margin: 0 }}>No members yet.</Text>
            </View>
        );
    }

    return (
        <View style={{ padding: spacing.lg }}>
            {members.map(function (m: any) {
                var isCreator = m.role === "creator";

                return (
                    <View key={m.id} style={[styles.memberRow, { backgroundColor: colors.surface }]}>
                        <View style={{ position: "relative" }}>
                            <View style={[styles.memberAvatar, { backgroundColor: colors.primary }]}>
                                <Text style={{ color: "#fff", fontWeight: "700" }}>
                                    {m.user?.name?.charAt(0) || "U"}
                                </Text>
                            </View>
                            {m.isOnline && (
                                <View style={[
                                    styles.memberOnlineDot,
                                    { backgroundColor: "#10b981", borderColor: colors.surface }
                                ]} />
                            )}
                        </View>

                        <View style={{ flex: 1, minWidth: 0 }}>
                            <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
                                <Text style={{ fontSize: 14, fontWeight: "600", color: colors.textPrimary }}>
                                    {m.user?.name || "User"}
                                </Text>
                            </View>
                            <Text style={{ fontSize: 12, color: colors.textSecondary, marginTop: 2 }}>
                                @{m.user?.username || "user"}
                            </Text>
                        </View>
                        {isCreator && (
                            <Text style={[styles.creatorBadge, { backgroundColor: colors.primaryLight, color: colors.primary }]}>
                                creator
                            </Text>
                        )}
                    </View>
                );
            })}
        </View>
    );
}

var styles = StyleSheet.create({
    container: { flex: 1 },
    center: { flex: 1, justifyContent: "center", alignItems: "center" },
    topBar: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingHorizontal: spacing.lg, paddingBottom: spacing.md, borderBottomWidth: 1 },
    backBtn: { width: 32, height: 32, justifyContent: "center" },
    backText: { fontSize: 22 },
    topTitle: { fontSize: 16, fontWeight: "700", flex: 1, textAlign: "center" },
    content: { paddingBottom: spacing.xxl },
    header: { padding: spacing.lg, borderBottomWidth: 1 },
    headerTop: { flexDirection: "row", alignItems: "center", gap: spacing.md },
    headerEmoji: { width: 64, height: 64, borderRadius: radius.md, alignItems: "center", justifyContent: "center" },
    title: { fontSize: 20, fontWeight: "700" },
    meta: { fontSize: 13, marginTop: 2 },
    description: { fontSize: 13, marginTop: spacing.md, lineHeight: 19 },
    badge: { fontSize: 10, fontWeight: "600", paddingHorizontal: 6, paddingVertical: 1, borderRadius: 4, borderWidth: 1 },
    joinBtn: { paddingHorizontal: spacing.lg, paddingVertical: 8, borderRadius: radius.full, alignSelf: "flex-start" },
    joinBtnText: { color: "#fff", fontSize: 13, fontWeight: "600" },
    leaveBtn: { paddingHorizontal: spacing.lg, paddingVertical: 8, borderRadius: radius.full, borderWidth: 1, alignSelf: "flex-start" },
    leaveBtnText: { fontSize: 13, fontWeight: "600" },
    tabs: { flexDirection: "row", paddingHorizontal: spacing.lg, borderBottomWidth: 1 },
    tabBtn: { paddingVertical: spacing.md, marginRight: spacing.xl, borderBottomWidth: 2, borderBottomColor: "transparent" },
    tabLabel: { fontSize: 15 },
    lockedBox: { alignItems: "center", paddingVertical: spacing.xxl * 2 },
    lockedTitle: { fontSize: 15, fontWeight: "600", marginBottom: spacing.sm },
    lockedText: { fontSize: 14, textAlign: "center" },
    composer: { padding: spacing.lg, borderBottomWidth: 1 },
    composerInput: { padding: spacing.md, borderRadius: radius.md, borderWidth: 1, fontSize: 14, minHeight: 80, textAlignVertical: "top" },
    imageGrid: { flexDirection: "row", flexWrap: "wrap", gap: spacing.sm, marginTop: spacing.sm },
    imageWrapper: { width: "48%", position: "relative" },
    imageThumb: { width: "100%", height: 120, borderRadius: radius.md },
    imageRemove: { position: "absolute", top: 6, right: 6, backgroundColor: "rgba(0,0,0,0.7)", width: 24, height: 24, borderRadius: 12, alignItems: "center", justifyContent: "center" },
    imageRemoveText: { color: "#fff", fontSize: 12, fontWeight: "700" },
    composerActions: { flexDirection: "row", alignItems: "center", gap: spacing.sm, marginTop: spacing.md },
    imageBtn: { flexDirection: "row", alignItems: "center", gap: 6, paddingHorizontal: spacing.md, paddingVertical: spacing.sm, borderRadius: radius.md, borderWidth: 1 },
    postBtn: { marginLeft: "auto", paddingHorizontal: spacing.lg, paddingVertical: spacing.sm, borderRadius: radius.full },
    postBtnText: { fontSize: 13, fontWeight: "600" },
    emptyBox: { alignItems: "center", paddingVertical: spacing.xxl },
    emptyText: { fontSize: 14 },
    postCard: { padding: spacing.lg, borderBottomWidth: 1 },
    postAvatar: { width: 40, height: 40, borderRadius: 20, alignItems: "center", justifyContent: "center" },
    postName: { fontSize: 15, fontWeight: "700" },
    postText: { fontSize: 15, marginTop: 4, lineHeight: 21 },
    postImage: { width: "100%", height: 200, borderRadius: radius.md },
    postActions: { flexDirection: "row", gap: spacing.sm, marginTop: spacing.sm },
    reactBtn: { flexDirection: "row", alignItems: "center", gap: 4, paddingHorizontal: spacing.sm, paddingVertical: 6, borderRadius: radius.full },
    chatComposer: { padding: spacing.md, borderTopWidth: 1 },
    chatInput: { flex: 1, paddingHorizontal: spacing.md, paddingVertical: spacing.sm, borderRadius: radius.md, borderWidth: 1, fontSize: 14, maxHeight: 100 },
    chatSend: { width: 40, height: 40, borderRadius: 20, alignItems: "center", justifyContent: "center" },
    memberRow: { flexDirection: "row", alignItems: "center", gap: spacing.md, padding: spacing.md, borderRadius: radius.md, marginBottom: spacing.sm },
    memberAvatar: { width: 36, height: 36, borderRadius: 18, alignItems: "center", justifyContent: "center" },
    creatorBadge: { fontSize: 10, fontWeight: "600", paddingHorizontal: 6, paddingVertical: 2, borderRadius: 4 },
    bubble: { paddingHorizontal: spacing.md, paddingVertical: spacing.sm, borderRadius: radius.lg },
    time: { fontSize: 10, opacity: 0.7, marginTop: 4 },
    quoteBox: { padding: 6, borderRadius: 6, marginBottom: 6, borderLeftWidth: 3 },
    quoteName: { fontSize: 11, fontWeight: "700", marginBottom: 2 },
    quoteText: { fontSize: 12 },
    replyPreview: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", padding: spacing.sm, borderRadius: radius.md, marginBottom: spacing.sm, borderLeftWidth: 3 },
    inputLabel: { fontSize: 13, marginBottom: 6, marginTop: spacing.md },
    input: { borderWidth: 1, borderRadius: radius.md, padding: spacing.md, fontSize: 15 },
    modalBtn: { flex: 1, padding: spacing.md, borderRadius: radius.md, alignItems: "center" },
    memberOnlineDot: { position: "absolute", bottom: 0, right: 0, width: 12, height: 12, borderRadius: 6, borderWidth: 2 }
});