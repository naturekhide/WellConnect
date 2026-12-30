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
    KeyboardAvoidingView,
    Platform,
    PanResponder,
    Animated,
    Modal,
    Image,
    Linking,
} from "react-native";
import { useLocalSearchParams, useRouter } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import EmojiPicker from "rn-emoji-keyboard";
import * as ImagePicker from "expo-image-picker";
import * as DocumentPicker from "expo-document-picker";
import EventSource from "react-native-sse";
import {
    getDMMessages,
    sendDM,
    getUserProfile,
    editDM,
    deleteDM,
    uploadImages,
    reactToMessage,
    getAuthToken,
    reportContent,
} from "../../src/api/client";
import { useColors, spacing, radius } from "../../src/theme";
import VoiceNoteButton from "../../components/VoiceNoteButton";
import AudioMessage from "../../components/AudioMessage";
import AttachmentButton from "../../components/AttachmentButton";
import ReportModal from "../../components/ReportModal";

var MY_BUBBLE = "#059669";
var THEIR_BUBBLE = "#132a25";
var BG_COLOR = "#0a0f0d";
var API_URL = "https://well-connect-web.vercel.app";

function formatDate(dateString: string) {
    var d = new Date(dateString);
    var today = new Date();
    var yesterday = new Date();
    yesterday.setDate(yesterday.getDate() - 1);

    if (d.toDateString() === today.toDateString()) return "Today";
    if (d.toDateString() === yesterday.toDateString()) return "Yesterday";
    return d.toLocaleDateString([], { month: "short", day: "numeric" });
}

function SwipeableMessage({ m, onReply, onLongPress, showAvatar }: any) {
    var translateX = useRef(new Animated.Value(0)).current;

    var panResponder = useRef(
        PanResponder.create({
            onMoveShouldSetPanResponder: (evt, gestureState) => gestureState.dx > 10 && Math.abs(gestureState.dy) < 20,
            onPanResponderMove: (evt, gestureState) => {
                if (gestureState.dx > 0 && gestureState.dx < 70) translateX.setValue(gestureState.dx);
            },
            onPanResponderRelease: (evt, gestureState) => {
                if (gestureState.dx > 40) onReply();
                Animated.spring(translateX, { toValue: 0, useNativeDriver: true }).start();
            },
        })
    ).current;

    var isMine = m.isMine;
    var bubbleBg = isMine ? MY_BUBBLE : THEIR_BUBBLE;
    var textColor = isMine ? "#ffffff" : "#e2e8f0";

    var isVoice = m.content.startsWith("🎤 ");
    var isImage = m.content.startsWith("🖼️ ") || m.content.match(/https?:\/\/.*\.(jpeg|jpg|gif|png|webp)/i);
    var isDoc = m.content.startsWith("📎 ") || m.content.match(/https?:\/\/.*\.(pdf|doc|docx)/i);

    return (
        <View style={{ marginBottom: showAvatar ? spacing.md : 4, position: "relative" }}>
            <View style={{ position: "absolute", left: isMine ? "auto" : 20, right: isMine ? 20 : "auto", top: 15, opacity: 0.5 }}>
                <Text style={{ fontSize: 18 }}>↩️</Text>
            </View>

            <Animated.View style={{ transform: [{ translateX: translateX }], alignItems: isMine ? "flex-end" : "flex-start" }} {...panResponder.panHandlers}>
                <TouchableOpacity activeOpacity={0.8} onLongPress={onLongPress} delayLongPress={300} style={{ maxWidth: "80%" }}>
                    {!isMine && showAvatar && <Text style={{ fontSize: 11, fontWeight: "600", color: "#64748b", marginLeft: 12, marginBottom: 4 }}>{m.sender?.name}</Text>}

                    <View style={[styles.bubble, { backgroundColor: bubbleBg }]}>
                        {m.replyTo && (
                            <View style={[styles.quoteBox, { borderLeftColor: isMine ? "#34d399" : "#059669", backgroundColor: "rgba(0,0,0,0.2)" }]}>
                                <Text style={[styles.quoteName, { color: isMine ? "#34d399" : "#059669" }]}>{m.replyTo.senderName}</Text>
                                <Text style={[styles.quoteText, { color: "#94a3b8" }]} numberOfLines={1}>
                                    {m.replyTo.content.startsWith("🎤 ") ? "🎤 Voice message"
                                        : m.replyTo.content.startsWith("🖼️ ") || m.replyTo.content.match(/https?:\/\/.*\.(jpeg|jpg|gif|png|webp)/i) ? "📷 Photo"
                                            : m.replyTo.content.startsWith("📎 ") || m.replyTo.content.match(/https?:\/\/.*\.(pdf|doc|docx)/i) ? "📄 Document"
                                                : m.replyTo.content}
                                </Text>
                            </View>
                        )}

                        {isVoice ? (
                            <AudioMessage url={m.content.replace("🎤 ", "")} isMine={isMine} />
                        ) : isImage ? (
                            <Image source={{ uri: m.content.replace("🖼️ ", "").split("\n")[0] }} style={{ width: 220, height: 260, borderRadius: radius.lg, marginVertical: 4 }} resizeMode="cover" />
                        ) : isDoc ? (
                            <TouchableOpacity onPress={() => Linking.openURL(m.content.replace("📎 ", "").split("\n")[0])} style={{ flexDirection: "row", alignItems: "center", gap: 8, padding: 8, backgroundColor: "rgba(0,0,0,0.2)", borderRadius: radius.md, marginVertical: 4 }}>
                                <Text style={{ fontSize: 24 }}>📄</Text>
                                <Text style={{ color: textColor, fontWeight: "600" }}>Download File</Text>
                            </TouchableOpacity>
                        ) : (
                            <Text style={{ fontSize: 15, lineHeight: 22, color: textColor }}>{m.content}</Text>
                        )}

                        <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "flex-end", marginTop: 4, gap: 4 }}>
                            <Text style={{ fontSize: 10, color: isMine ? "rgba(255,255,255,0.7)" : "#64748b" }}>
                                {new Date(m.createdAt).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" })}
                            </Text>
                            {isMine && (
                                m.readAt ? (
                                    <Ionicons name="checkmark-done" size={14} color="#34d399" />
                                ) : (
                                    <Ionicons name="checkmark" size={14} color="rgba(255,255,255,0.7)" />
                                )
                            )}
                        </View>
                    </View>
                </TouchableOpacity>

                {m.reactions && m.reactions.length > 0 && (
                    <View style={{ flexDirection: "row", gap: 4, marginTop: 4, alignSelf: isMine ? "flex-end" : "flex-start", paddingRight: isMine ? 8 : 0, paddingLeft: isMine ? 0 : 8 }}>
                        {m.reactions.map(function (r: any, i: number) {
                            return (
                                <View key={i} style={{ backgroundColor: "#1e293b", borderRadius: 12, paddingHorizontal: 6, paddingVertical: 2, flexDirection: "row", alignItems: "center", gap: 2 }}>
                                    <Text style={{ fontSize: 12 }}>{r.emoji}</Text>
                                    <Text style={{ fontSize: 10, color: "#94a3b8" }}>{r.count}</Text>
                                </View>
                            );
                        })}
                    </View>
                )}
            </Animated.View>
        </View>
    );
}

export default function ChatScreen() {
    var params = useLocalSearchParams();
    var router = useRouter();
    var insets = useSafeAreaInsets();
    var otherId = params.userId as string;

    var [messages, setMessages] = useState<any[]>([]);
    var messagesRef = useRef<any[]>([]);
    var [messagesLoaded, setMessagesLoaded] = useState(false);
    var [text, setText] = useState("");
    var [sending, setSending] = useState(false);
    var [other, setOther] = useState<any>(null);
    var [otherIsOnline, setOtherIsOnline] = useState(false);
    var [pendingAttachment, setPendingAttachment] = useState<{ uri: string, type: "image" | "file", name: string } | null>(null);
    var [replyingTo, setReplyingTo] = useState<any>(null);
    var [editingMessage, setEditingMessage] = useState<any>(null);
    var [menuMessage, setMenuMessage] = useState<any>(null);
    var [isEmojiPickerOpen, setIsEmojiPickerOpen] = useState(false);
    var [showAttachmentMenu, setShowAttachmentMenu] = useState(false);
    var [isBlocked, setIsBlocked] = useState(false);
    var [otherIsTyping, setOtherIsTyping] = useState(false);
    var typingTimeout = useRef<any>(null);
    var scrollRef = useRef<ScrollView>(null);
    var [reportTarget, setReportTarget] = useState<any>(null);

    useEffect(function () {
        loadInitial();

        var es = new EventSource(`${API_URL}/api/dm/${otherId}/stream`, {
            headers: { Authorization: "Bearer " + getAuthToken() },
        } as any);

        es.addEventListener("message", (event: any) => {
            if (event.data) {
                try {
                    var newMessages = JSON.parse(event.data);
                    setMessages((prev) => {
                        var uniqueNew = newMessages.filter((nm: any) => !prev.some((pm: any) => pm.id === nm.id));
                        var updated = [...prev, ...uniqueNew];
                        messagesRef.current = updated;
                        return updated;
                    });
                } catch (e) { console.error("Failed to parse SSE data", e); }
            }
        });

        var typingInterval = setInterval(async function () {
            try {
                var res = await fetch(`${API_URL}/api/dm/${otherId}/typing`, {
                    headers: { Authorization: "Bearer " + getAuthToken() }
                });
                if (res.ok) {
                    var data = await res.json();
                    setOtherIsTyping(data.isTyping);
                }
            } catch (e) { }
        }, 2000);

        return function () {
            es.close();
            clearInterval(typingInterval);
        };
    }, [otherId]);

    useEffect(function () {
        setTimeout(function () { scrollRef.current?.scrollToEnd({ animated: true }); }, 100);
    }, [messages, replyingTo]);

    var loadInitial = async function () {
        try {
            var results = await Promise.all([
                getUserProfile(otherId).catch(() => null),
                getDMMessages(otherId).catch((err) => {
                    if (err.message && err.message.includes("403")) setIsBlocked(true);
                    return null;
                }),
            ]);
            var profileRes = results[0];
            var msgRes = results[1];
            if (profileRes) {
                setOther(profileRes);
                setOtherIsOnline(profileRes.isOnline || false);
            }
            if (msgRes) {
                setMessages(msgRes.messages || []);
                messagesRef.current = msgRes.messages || [];
                if (typeof msgRes.otherIsOnline === "boolean") setOtherIsOnline(msgRes.otherIsOnline);
            }
        } catch (e) { }
        setMessagesLoaded(true);
    };

    var handleTyping = function () {
        if (typingTimeout.current) return;
        fetch(`${API_URL}/api/dm/${otherId}/typing`, {
            method: "POST",
            headers: { Authorization: "Bearer " + getAuthToken() }
        });
        typingTimeout.current = setTimeout(function () { typingTimeout.current = null; }, 2000);
    };

    var handleSend = async function () {
        if ((!text.trim() && !pendingAttachment) || sending) return;
        setSending(true);
        try {
            var finalContent = text.trim();
            if (pendingAttachment) {
                var uploadResult = await uploadImages([pendingAttachment.uri]);
                var url = uploadResult.urls[0];
                var prefix = pendingAttachment.type === "image" ? "🖼️ " : "📎 ";
                finalContent = `${prefix}${url}`;
                if (text.trim()) finalContent += `\n${text.trim()}`;
            }

            if (editingMessage) {
                await editDM(otherId, editingMessage.id, text.trim());
                var updatedMsgs = messagesRef.current.map(function (m) {
                    return m.id === editingMessage.id ? { ...m, content: text.trim() } : m;
                });
                setMessages(updatedMsgs);
                messagesRef.current = updatedMsgs;
                setEditingMessage(null);
            } else {
                var sent = await sendDM(otherId, finalContent, replyingTo?.id);
                var optimistic = {
                    id: sent?.id || ("temp-" + Date.now()),
                    content: finalContent,
                    createdAt: sent?.createdAt || new Date().toISOString(),
                    readAt: null,
                    isMine: true,
                    sender: sent?.sender || {},
                    replyTo: replyingTo ? {
                        id: replyingTo.id,
                        content: replyingTo.content,
                        senderName: replyingTo.isMine ? "You" : (other?.name || "User"),
                    } : null,
                    reactions: [],
                };
                var nextMsgs = messagesRef.current.concat([optimistic]);
                setMessages(nextMsgs);
                messagesRef.current = nextMsgs;
                setReplyingTo(null);
            }
            setText("");
            setPendingAttachment(null);
        } catch (e: any) {
            Alert.alert("Failed", e.message || "Could not send message.");
        }
        setSending(false);
    };

    var handleReaction = async function (msgId: string, emoji: string) {
        setMenuMessage(null);
        try {
            await reactToMessage(otherId, msgId, emoji);
            loadInitial();
        } catch (e) { }
    };

    var confirmDelete = function (messageId: string) {
        Alert.alert("Delete message?", "This cannot be undone.", [
            { text: "Cancel", style: "cancel" },
            {
                text: "Delete", style: "destructive", onPress: async function () {
                    try {
                        await deleteDM(otherId, messageId);
                        var filtered = messagesRef.current.filter(function (m) { return m.id !== messageId; });
                        setMessages(filtered);
                        messagesRef.current = filtered;
                    } catch (e: any) { Alert.alert("Failed", e.message); }
                }
            }
        ]);
    };

    var handlePickImage = async function () {
        var result = await ImagePicker.launchImageLibraryAsync({
            mediaTypes: ImagePicker.MediaTypeOptions.Images,
            quality: 0.8,
        });
        if (!result.canceled && result.assets[0].uri) {
            setPendingAttachment({ uri: result.assets[0].uri, type: "image", name: "Photo" });
        }
    };

    var handlePickFile = async function () {
        var result = await DocumentPicker.getDocumentAsync({ type: "*/*", copyToCacheDirectory: true });
        if (!result.canceled && result.assets[0].uri) {
            setPendingAttachment({ uri: result.assets[0].uri, type: "file", name: result.assets[0].name || "File" });
        }
    };

    return (
        <View style={[styles.container, { backgroundColor: BG_COLOR }]}>
            {/* HEADER — fixed at top, outside KeyboardAvoidingView */}
            <View style={[styles.header, { backgroundColor: BG_COLOR, paddingTop: insets.top + spacing.sm }]}>
                <TouchableOpacity onPress={function () { router.back(); }} style={{ padding: spacing.sm }}>
                    <Ionicons name="chevron-back" size={28} color="#fff" />
                </TouchableOpacity>

                <TouchableOpacity
                    onPress={function () { if (other) router.push("/users/" + otherId); }}
                    style={{ flexDirection: "row", alignItems: "center", flex: 1, justifyContent: "center", marginRight: 40 }}
                >
                    <View style={[styles.avatarSmall, { backgroundColor: MY_BUBBLE }]}>
                        {other?.image ? (
                            <Image source={{ uri: other.image.startsWith("http") ? other.image : `${API_URL}${other.image}` }} style={{ width: "100%", height: "100%", borderRadius: 20 }} />
                        ) : (
                            <Text style={styles.avatarSmallText}>{other?.name?.charAt(0) || "…"}</Text>
                        )}
                    </View>
                    <View>
                        <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
                            <Text style={[styles.headerName, { color: "#fff" }]}>{other?.name || "Loading..."}</Text>
                            {otherIsOnline && (
                                <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: "#10b981" }} />
                            )}
                        </View>
                        <Text style={[styles.headerStatus, { color: "#64748b" }]}>
                            {otherIsOnline ? "Online" : (other ? `@${other.username || "user"}` : "")}
                        </Text>
                    </View>
                </TouchableOpacity>

                <TouchableOpacity style={{ padding: spacing.sm }}>
                    <Ionicons name="ellipsis-vertical" size={24} color="#fff" />
                </TouchableOpacity>
            </View>

            {/* Android: native adjustResize handles it → behavior undefined.
                iOS: padding with offset so header stays visible. */}
            <KeyboardAvoidingView
                style={{ flex: 1 }}
                behavior={Platform.OS === "ios" ? "padding" : undefined}
                keyboardVerticalOffset={Platform.OS === "ios" ? insets.top + 44 : 0}
            >
                <ScrollView
                    ref={scrollRef}
                    style={{ flex: 1 }}
                    contentContainerStyle={styles.messagesContent}
                    keyboardShouldPersistTaps="handled"
                    showsVerticalScrollIndicator={false}
                >
                    {messagesLoaded && isBlocked && (
                        <View style={{ padding: spacing.md, backgroundColor: "#ef444420", borderRadius: radius.md, marginBottom: spacing.md, borderWidth: 1, borderColor: "#ef4444" }}>
                            <Text style={{ color: "#ef4444", fontWeight: "600", textAlign: "center" }}>You cannot interact with this user right now.</Text>
                        </View>
                    )}

                    {!messagesLoaded ? (
                        <View style={styles.emptyBox}>
                            <ActivityIndicator size="large" color={MY_BUBBLE} />
                        </View>
                    ) : messages.length === 0 && !isBlocked ? (
                        <View style={styles.emptyBox}>
                            <Text style={{ fontSize: 40, marginBottom: spacing.md }}>💬</Text>
                            <Text style={{ color: "#64748b" }}>Say hi to start the conversation.</Text>
                        </View>
                    ) : (
                        messages.map(function (m: any, index: number) {
                            var showDate = false;
                            if (index === 0) showDate = true;
                            else {
                                var prevDate = new Date(messages[index - 1].createdAt).toDateString();
                                var currDate = new Date(m.createdAt).toDateString();
                                if (prevDate !== currDate) showDate = true;
                            }
                            var showAvatar = false;
                            if (index === 0) showAvatar = true;
                            else {
                                var prev = messages[index - 1];
                                var timeDiff = new Date(m.createdAt).getTime() - new Date(prev.createdAt).getTime();
                                if (prev.isMine !== m.isMine || timeDiff > 5 * 60 * 1000) showAvatar = true;
                            }
                            return (
                                <React.Fragment key={m.id}>
                                    {showDate && (
                                        <View style={styles.dateSeparator}>
                                            <Text style={styles.dateText}>{formatDate(m.createdAt)}</Text>
                                        </View>
                                    )}
                                    <SwipeableMessage
                                        m={m}
                                        showAvatar={showAvatar}
                                        onReply={function () { setReplyingTo(m); setEditingMessage(null); setText(""); }}
                                        onLongPress={function () { setMenuMessage(m); }}
                                    />
                                </React.Fragment>
                            );
                        })
                    )}
                </ScrollView>

                {!isBlocked && (
                    <View style={[styles.composerWrapper, { paddingBottom: Math.max(insets.bottom, spacing.md) }]}>
                        {otherIsTyping && (
                            <View style={{ paddingHorizontal: spacing.md, paddingBottom: 4 }}>
                                <Text style={{ fontSize: 12, fontStyle: "italic", color: "#94a3b8" }}>
                                    {other?.name || "Someone"} is typing...
                                </Text>
                            </View>
                        )}
                        {replyingTo && (
                            <View style={[styles.replyPreview, { backgroundColor: THEIR_BUBBLE, borderLeftColor: MY_BUBBLE }]}>
                                <View style={{ flex: 1 }}>
                                    <Text style={{ fontSize: 12, fontWeight: "600", color: "#34d399" }}>Replying to {replyingTo.isMine ? "yourself" : other?.name}</Text>
                                    <Text style={{ fontSize: 12, color: "#94a3b8" }} numberOfLines={1}>{replyingTo.content}</Text>
                                </View>
                                <TouchableOpacity onPress={function () { setReplyingTo(null); }}><Text style={{ color: "#94a3b8", fontSize: 16 }}>✕</Text></TouchableOpacity>
                            </View>
                        )}
                        {editingMessage && (
                            <View style={[styles.replyPreview, { backgroundColor: THEIR_BUBBLE, borderLeftColor: MY_BUBBLE }]}>
                                <View style={{ flex: 1 }}>
                                    <Text style={{ fontSize: 12, fontWeight: "600", color: "#34d399" }}>Editing message</Text>
                                </View>
                                <TouchableOpacity onPress={function () { setEditingMessage(null); setText(""); }}><Text style={{ color: "#94a3b8", fontSize: 16 }}>✕</Text></TouchableOpacity>
                            </View>
                        )}
                        {pendingAttachment && (
                            <View style={[styles.previewBox, { backgroundColor: THEIR_BUBBLE }]}>
                                {pendingAttachment.type === "image" ? (
                                    <Image source={{ uri: pendingAttachment.uri }} style={styles.previewImage} />
                                ) : (
                                    <View style={styles.previewFile}>
                                        <Ionicons name="document-text" size={32} color={MY_BUBBLE} />
                                        <Text style={{ color: "#e2e8f0", marginLeft: 8, flex: 1 }} numberOfLines={1}>{pendingAttachment.name}</Text>
                                    </View>
                                )}
                                <TouchableOpacity onPress={function () { setPendingAttachment(null); }} style={styles.closePreview}>
                                    <Ionicons name="close-circle" size={24} color="#ef4444" />
                                </TouchableOpacity>
                            </View>
                        )}

                        <View style={[styles.composerRow, { backgroundColor: THEIR_BUBBLE }]}>
                            <AttachmentButton onPress={function () { setShowAttachmentMenu(true); }} />
                            <TouchableOpacity onPress={function () { setIsEmojiPickerOpen(true); }} style={styles.iconBtn}>
                                <Ionicons name="happy-outline" size={24} color="#94a3b8" />
                            </TouchableOpacity>
                            <TextInput
                                style={styles.input}
                                value={text}
                                onChangeText={function (t) { setText(t); handleTyping(); }}
                                placeholder={editingMessage ? "Edit message..." : "Message..."}
                                placeholderTextColor="#64748b"
                                multiline
                            />
                            {text.trim().length === 0 && !pendingAttachment && !editingMessage ? (
                                <VoiceNoteButton userId={otherId} onSent={loadInitial} />
                            ) : (
                                <TouchableOpacity onPress={handleSend} disabled={(!text.trim() && !pendingAttachment) || sending} style={[styles.sendBtn, { backgroundColor: (text.trim() || pendingAttachment) ? MY_BUBBLE : "#1e293b" }]}>
                                    <Ionicons name="arrow-up" size={20} color={(text.trim() || pendingAttachment) ? "#fff" : "#64748b"} />
                                </TouchableOpacity>
                            )}
                        </View>
                    </View>
                )}
            </KeyboardAvoidingView>

            <Modal visible={showAttachmentMenu} transparent animationType="slide" onRequestClose={function () { setShowAttachmentMenu(false); }}>
                <TouchableOpacity style={{ flex: 1, backgroundColor: "rgba(0,0,0,0.6)" }} activeOpacity={1} onPress={function () { setShowAttachmentMenu(false); }}>
                    <View style={{ flex: 1, justifyContent: "flex-end" }}>
                        <View style={{ backgroundColor: "#132a25", borderTopLeftRadius: 24, borderTopRightRadius: 24, padding: spacing.xl, paddingBottom: Platform.OS === "ios" ? 40 : spacing.xl }}>
                            <View style={{ width: 40, height: 4, backgroundColor: "#64748b", borderRadius: 2, alignSelf: "center", marginBottom: spacing.xl }} />
                            <Text style={{ fontSize: 18, fontWeight: "700", color: "#fff", marginBottom: spacing.lg }}>Attach</Text>
                            <View style={{ flexDirection: "row", gap: spacing.xl }}>
                                <TouchableOpacity style={{ alignItems: "center", gap: spacing.sm }} onPress={function () { setShowAttachmentMenu(false); handlePickImage(); }}>
                                    <View style={{ width: 60, height: 60, borderRadius: 30, backgroundColor: "rgba(16, 185, 129, 0.15)", alignItems: "center", justifyContent: "center" }}>
                                        <Text style={{ fontSize: 28 }}>📷</Text>
                                    </View>
                                    <Text style={{ fontSize: 13, fontWeight: "500", color: "#fff" }}>Photo</Text>
                                </TouchableOpacity>
                                <TouchableOpacity style={{ alignItems: "center", gap: spacing.sm }} onPress={function () { setShowAttachmentMenu(false); handlePickFile(); }}>
                                    <View style={{ width: 60, height: 60, borderRadius: 30, backgroundColor: "rgba(16, 185, 129, 0.15)", alignItems: "center", justifyContent: "center" }}>
                                        <Text style={{ fontSize: 28 }}>📄</Text>
                                    </View>
                                    <Text style={{ fontSize: 13, fontWeight: "500", color: "#fff" }}>Document</Text>
                                </TouchableOpacity>
                            </View>
                        </View>
                    </View>
                </TouchableOpacity>
            </Modal>

            <EmojiPicker open={isEmojiPickerOpen} onClose={() => setIsEmojiPickerOpen(false)} onEmojiSelected={(emojiObject) => setText((prev) => prev + emojiObject.emoji)} theme={{ backdrop: "#0a0f0d", container: "#132a25", header: "#fff", skinTonesContainer: "#1e293b", category: { icon: "#64748b", iconActive: MY_BUBBLE }, search: { text: "#fff", placeholder: "#64748b", icon: "#64748b" } }} />

            <Modal visible={menuMessage !== null} transparent animationType="fade" onRequestClose={function () { setMenuMessage(null); }}>
                <TouchableOpacity style={{ flex: 1, backgroundColor: "rgba(0,0,0,0.6)", justifyContent: "flex-end" }} activeOpacity={1} onPress={function () { setMenuMessage(null); }}>
                    <View style={{ backgroundColor: "#132a25", borderTopLeftRadius: 24, borderTopRightRadius: 24, paddingBottom: Platform.OS === "ios" ? 40 : spacing.xl }}>
                        {menuMessage && (
                            <View>
                                <View style={{ flexDirection: "row", justifyContent: "space-around", paddingVertical: 16, borderBottomWidth: 1, borderBottomColor: "#1e293b" }}>
                                    {["❤️", "😂", "👍", "😮", "😢"].map(function (emoji) {
                                        return (
                                            <TouchableOpacity key={emoji} onPress={function () { handleReaction(menuMessage.id, emoji); }}>
                                                <Text style={{ fontSize: 32 }}>{emoji}</Text>
                                            </TouchableOpacity>
                                        );
                                    })}
                                </View>

                                <TouchableOpacity
                                    style={{ flexDirection: "row", alignItems: "center", padding: 16, borderBottomWidth: 1, borderBottomColor: "#1e293b" }}
                                    onPress={function () { setReplyingTo(menuMessage); setEditingMessage(null); setText(""); setMenuMessage(null); }}
                                >
                                    <Ionicons name="arrow-undo-outline" size={22} color="#fff" style={{ marginRight: 16 }} />
                                    <Text style={{ fontSize: 16, color: "#fff", fontWeight: "500" }}>Reply</Text>
                                </TouchableOpacity>

                                {menuMessage.isMine && (Date.now() - new Date(menuMessage.createdAt).getTime() < 15 * 60 * 1000) && (
                                    <TouchableOpacity
                                        style={{ flexDirection: "row", alignItems: "center", padding: 16, borderBottomWidth: 1, borderBottomColor: "#1e293b" }}
                                        onPress={function () { setEditingMessage(menuMessage); setReplyingTo(null); setText(menuMessage.content); setMenuMessage(null); }}
                                    >
                                        <Ionicons name="pencil-outline" size={22} color="#fff" style={{ marginRight: 16 }} />
                                        <Text style={{ fontSize: 16, color: "#fff", fontWeight: "500" }}>Edit</Text>
                                    </TouchableOpacity>
                                )}

                                {menuMessage.isMine && (
                                    <TouchableOpacity
                                        style={{ flexDirection: "row", alignItems: "center", padding: 16, borderBottomWidth: 1, borderBottomColor: "#1e293b" }}
                                        onPress={function () { var idToDelete = menuMessage.id; setMenuMessage(null); setTimeout(function () { confirmDelete(idToDelete); }, 200); }}
                                    >
                                        <Ionicons name="trash-outline" size={22} color="#ef4444" style={{ marginRight: 16 }} />
                                        <Text style={{ fontSize: 16, color: "#ef4444", fontWeight: "500" }}>Delete</Text>
                                    </TouchableOpacity>
                                )}

                                {!menuMessage.isMine && (
                                    <TouchableOpacity
                                        style={{ flexDirection: "row", alignItems: "center", padding: 16, borderBottomWidth: 1, borderBottomColor: "#1e293b" }}
                                        onPress={function () { setReportTarget(menuMessage); setMenuMessage(null); }}
                                    >
                                        <Ionicons name="flag-outline" size={22} color="#ef4444" style={{ marginRight: 16 }} />
                                        <Text style={{ fontSize: 16, color: "#ef4444", fontWeight: "500" }}>Report</Text>
                                    </TouchableOpacity>
                                )}

                                <TouchableOpacity
                                    style={{ flexDirection: "row", alignItems: "center", padding: 16 }}
                                    onPress={function () { setMenuMessage(null); }}
                                >
                                    <Ionicons name="close-outline" size={22} color="#64748b" style={{ marginRight: 16 }} />
                                    <Text style={{ fontSize: 16, color: "#64748b", fontWeight: "500" }}>Cancel</Text>
                                </TouchableOpacity>
                            </View>
                        )}
                    </View>
                </TouchableOpacity>
            </Modal>

            <ReportModal
                visible={reportTarget !== null}
                onClose={function () { setReportTarget(null); }}
                onSubmit={async function (reason) {
                    try {
                        await reportContent({ directMessageId: reportTarget.id, reason: reason });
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

var styles = StyleSheet.create({
    container: { flex: 1, backgroundColor: BG_COLOR },
    header: { flexDirection: "row", alignItems: "center", paddingBottom: spacing.md, borderBottomWidth: 1, borderBottomColor: "#1e293b" },
    avatarSmall: { width: 40, height: 40, borderRadius: 20, alignItems: "center", justifyContent: "center", marginRight: 12, overflow: "hidden" },
    avatarSmallText: { color: "#fff", fontSize: 16, fontWeight: "800" },
    headerName: { fontSize: 16, fontWeight: "700" },
    headerStatus: { fontSize: 12, fontWeight: "600" },
    messagesContent: { padding: spacing.lg, paddingBottom: 100 },
    emptyBox: { alignItems: "center", paddingVertical: spacing.xxl * 2 },
    bubble: { paddingHorizontal: 16, paddingVertical: 10, borderRadius: 22 },
    quoteBox: { padding: 8, borderRadius: 12, marginBottom: 8, borderLeftWidth: 3 },
    quoteName: { fontSize: 11, fontWeight: "800", marginBottom: 2 },
    quoteText: { fontSize: 12 },
    dateSeparator: { alignItems: "center", marginVertical: 16 },
    dateText: { fontSize: 12, fontWeight: "600", color: "#64748b", backgroundColor: "#132a25", paddingHorizontal: 12, paddingVertical: 4, borderRadius: 12, overflow: "hidden" },
    composerWrapper: { padding: spacing.md, backgroundColor: BG_COLOR, borderTopWidth: 1, borderTopColor: "#1e293b" },
    replyPreview: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", padding: 12, borderRadius: 16, marginBottom: 8, borderLeftWidth: 3 },
    composerRow: { flexDirection: "row", alignItems: "center", borderRadius: 30, paddingHorizontal: 8, paddingVertical: 6 },
    iconBtn: { padding: 8 },
    input: { flex: 1, paddingHorizontal: 12, paddingVertical: 10, fontSize: 15, color: "#fff", maxHeight: 100, minHeight: 40 },
    sendBtn: { width: 40, height: 40, borderRadius: 20, alignItems: "center", justifyContent: "center", marginLeft: 4 },
    previewBox: { padding: 12, borderTopLeftRadius: 16, borderTopRightRadius: 16, marginBottom: 8, flexDirection: "row", alignItems: "center" },
    previewImage: { width: 60, height: 60, borderRadius: 8 },
    previewFile: { flexDirection: "row", alignItems: "center", flex: 1 },
    closePreview: { position: "absolute", top: -8, right: -8, backgroundColor: "#0a0f0d", borderRadius: 12 },
});