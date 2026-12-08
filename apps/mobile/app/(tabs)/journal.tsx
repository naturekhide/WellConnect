import { useEffect, useState } from "react";
import { View, Text, StyleSheet, TextInput, ScrollView, RefreshControl, Modal, TouchableOpacity, Alert, KeyboardAvoidingView, Platform } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { getJournal, saveJournal, getAuthToken } from "../../src/api/client";
import { Button, EmptyState, Skeleton } from "../../src/components";
import { useColors, spacing, radius, shadow } from "../../src/theme";

export default function JournalScreen() {
    var colors = useColors();
    var insets = useSafeAreaInsets();
    var [entries, setEntries] = useState<any[]>([]);
    var [content, setContent] = useState("");
    var [loading, setLoading] = useState(true);
    var [saving, setSaving] = useState(false);
    var [refreshing, setRefreshing] = useState(false);

    // 👇 Action Sheet & Modal States
    var [menuEntry, setMenuEntry] = useState<any>(null);
    var [isEditing, setIsEditing] = useState(false);
    var [editText, setEditText] = useState("");
    var [entryToDelete, setEntryToDelete] = useState<any>(null);

    useEffect(function () { loadEntries(); }, []);

    var loadEntries = async function () {
        try {
            var data = await getJournal();
            setEntries(data);
        } catch (e) { }
        setLoading(false);
    };

    var onRefresh = async function () {
        setRefreshing(true);
        await loadEntries();
        setRefreshing(false);
    };

    var handleSave = async function () {
        if (!content.trim()) return;
        setSaving(true);
        try {
            var entry = await saveJournal(content.trim());
            setEntries([entry, ...entries]);
            setContent("");
        } catch (e) { }
        setSaving(false);
    };

    var handleDelete = async function () {
        if (!entryToDelete) return;
        try {
            await fetch(`https://well-connect-web.vercel.app/api/journal/${entryToDelete.id}`, {
                method: "DELETE",
                headers: { "Authorization": "Bearer " + getAuthToken() }
            });
            setEntryToDelete(null);
            setMenuEntry(null);
            loadEntries();
        } catch (e) {
            Alert.alert("Error", "Failed to delete entry.");
        }
    };

    var handleSaveEdit = async function () {
        if (!menuEntry) return;
        try {
            await fetch(`https://well-connect-web.vercel.app/api/journal/${menuEntry.id}`, {
                method: "PATCH",
                headers: {
                    "Content-Type": "application/json",
                    "Authorization": "Bearer " + getAuthToken()
                },
                body: JSON.stringify({ content: editText })
            });
            setIsEditing(false);
            setMenuEntry(null);
            loadEntries();
        } catch (e) {
            Alert.alert("Error", "Failed to update entry.");
        }
    };

    var getSentimentEmoji = function (sentiment: string | null) {
        if (sentiment === "positive") return "🟢";
        if (sentiment === "low") return "🟠";
        return "⚪";
    };

    var formatDate = function (d: string) {
        return new Date(d).toLocaleDateString("en-US", { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" });
    };

    if (loading) {
        return (
            <View style={[styles.container, { backgroundColor: colors.background }]}>
                <View style={[styles.content, { paddingTop: insets.top + spacing.lg }]}>
                    <Skeleton width={180} height={28} />
                    <Skeleton width={220} height={16} style={{ marginTop: 8 }} />
                    <Skeleton width="100%" height={180} style={{ marginTop: 16 }} />
                    <Skeleton width={120} height={14} style={{ marginTop: 16 }} />
                    <Skeleton width="100%" height={80} style={{ marginTop: 8 }} />
                    <Skeleton width="100%" height={80} style={{ marginTop: 8 }} />
                </View>
            </View>
        );
    }

    return (
        <View style={[styles.container, { backgroundColor: colors.background }]}>
            <ScrollView
                contentContainerStyle={[
                    styles.content,
                    { paddingTop: insets.top + spacing.lg },
                ]}
                refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} colors={[colors.primary]} tintColor={colors.primary} />}
                keyboardShouldPersistTaps="handled"
            >
                <Text style={[styles.title, { color: colors.textPrimary }]}>💭 Your thoughts</Text>
                <Text style={[styles.subtitle, { color: colors.textSecondary }]}>Private. Just you and your words.</Text>

                <View style={[styles.composerCard, { backgroundColor: colors.surface, borderColor: colors.border }]}>
                    <TextInput
                        style={[styles.textArea, { backgroundColor: colors.surfaceAlt, color: colors.textPrimary }]}
                        placeholder="What's on your mind today?"
                        placeholderTextColor={colors.textTertiary}
                        multiline
                        value={content}
                        onChangeText={setContent}
                        textAlignVertical="top"
                    />
                    <View style={{ marginTop: spacing.md }}>
                        <Button label={saving ? "Saving..." : "Save Entry"} onPress={handleSave} loading={saving} disabled={!content.trim()} />
                    </View>
                </View>

                <Text style={[styles.sectionTitle, { color: colors.textSecondary }]}>Previous entries</Text>

                {entries.length === 0 ? (
                    <EmptyState emoji="📝" title="No entries yet" subtitle="Start writing — your thoughts are safe here." />
                ) : (
                    entries.map(function (entry: any) {
                        return (
                            <View key={entry.id} style={[styles.entryCard, { backgroundColor: colors.surface, borderColor: colors.border }]}>
                                <View style={styles.entryHeader}>
                                    <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
                                        <Text style={styles.entryEmoji}>{getSentimentEmoji(entry.sentiment)}</Text>
                                        <Text style={[styles.entryDate, { color: colors.textTertiary }]}>{formatDate(entry.createdAt)}</Text>
                                    </View>
                                    <TouchableOpacity onPress={() => { setMenuEntry(entry); setEditText(entry.content); }}>
                                        <Text style={{ color: colors.textTertiary, fontSize: 20, fontWeight: "bold", paddingHorizontal: 4 }}>···</Text>
                                    </TouchableOpacity>
                                </View>
                                <Text style={[styles.entryText, { color: colors.textPrimary }]}>{entry.content}</Text>
                            </View>
                        );
                    })
                )}
            </ScrollView>

            {/* 👇 ACTION SHEET MODAL (With Keyboard Avoiding View) */}
            <Modal visible={menuEntry !== null && entryToDelete === null} transparent animationType="fade">
                <KeyboardAvoidingView
                    style={{ flex: 1 }}
                    behavior={Platform.OS === "ios" ? "padding" : "height"}
                >
                    <TouchableOpacity style={{ flex: 1, backgroundColor: "rgba(0,0,0,0.5)", justifyContent: "flex-end" }} activeOpacity={1} onPress={() => { setMenuEntry(null); setIsEditing(false); }}>
                        <View style={{ backgroundColor: colors.surface, borderTopLeftRadius: 24, borderTopRightRadius: 24, padding: 24, paddingBottom: Math.max(insets.bottom, 40) }}>
                            {isEditing ? (
                                <View>
                                    <Text style={{ color: colors.textPrimary, fontWeight: "bold", marginBottom: 12, fontSize: 18 }}>Edit Entry</Text>
                                    <TextInput
                                        value={editText}
                                        onChangeText={setEditText}
                                        multiline
                                        autoFocus
                                        style={{ backgroundColor: colors.surfaceAlt, color: colors.textPrimary, padding: 12, borderRadius: 8, minHeight: 100, textAlignVertical: "top", borderWidth: 1, borderColor: colors.border }}
                                    />
                                    <TouchableOpacity onPress={handleSaveEdit} style={{ backgroundColor: colors.primary, padding: 12, borderRadius: 8, alignItems: "center", marginTop: 12 }}>
                                        <Text style={{ color: "#fff", fontWeight: "bold" }}>Save Changes</Text>
                                    </TouchableOpacity>
                                </View>
                            ) : (
                                <View>
                                    <TouchableOpacity style={{ flexDirection: "row", alignItems: "center", paddingVertical: 16, borderBottomWidth: 1, borderBottomColor: colors.borderLight }} onPress={() => { setMenuEntry(null); }}>
                                        <Text style={{ color: colors.textPrimary, fontSize: 16 }}>👁️ View Entry</Text>
                                    </TouchableOpacity>
                                    <TouchableOpacity style={{ flexDirection: "row", alignItems: "center", paddingVertical: 16, borderBottomWidth: 1, borderBottomColor: colors.borderLight }} onPress={() => setIsEditing(true)}>
                                        <Text style={{ color: colors.textPrimary, fontSize: 16 }}>✏️ Edit Entry</Text>
                                    </TouchableOpacity>
                                    <TouchableOpacity style={{ flexDirection: "row", alignItems: "center", paddingVertical: 16 }} onPress={() => setEntryToDelete(menuEntry)}>
                                        <Text style={{ color: colors.danger, fontSize: 16 }}>🗑️ Delete Entry</Text>
                                    </TouchableOpacity>
                                </View>
                            )}
                        </View>
                    </TouchableOpacity>
                </KeyboardAvoidingView>
            </Modal>

            {/* 👇 DELETE CONFIRMATION MODAL */}
            <Modal visible={entryToDelete !== null} transparent animationType="fade">
                <View style={{ flex: 1, backgroundColor: "rgba(0,0,0,0.5)", justifyContent: "center", alignItems: "center" }}>
                    <View style={{ backgroundColor: colors.surface, width: 300, borderRadius: 16, padding: 24, alignItems: "center" }}>
                        <Text style={{ color: colors.textPrimary, fontSize: 18, fontWeight: "bold", marginBottom: 8 }}>Delete Entry?</Text>
                        <Text style={{ color: colors.textSecondary, fontSize: 14, textAlign: "center", marginBottom: 24 }}>This action cannot be undone.</Text>
                        <View style={{ flexDirection: "row", gap: 12 }}>
                            <TouchableOpacity onPress={() => setEntryToDelete(null)} style={{ flex: 1, padding: 12, borderRadius: 8, backgroundColor: colors.surfaceAlt, alignItems: "center" }}>
                                <Text style={{ color: colors.textPrimary, fontWeight: "600" }}>Cancel</Text>
                            </TouchableOpacity>
                            <TouchableOpacity onPress={handleDelete} style={{ flex: 1, padding: 12, borderRadius: 8, backgroundColor: colors.danger, alignItems: "center" }}>
                                <Text style={{ color: "#fff", fontWeight: "600" }}>Delete</Text>
                            </TouchableOpacity>
                        </View>
                    </View>
                </View>
            </Modal>
        </View>
    );
}

var styles = StyleSheet.create({
    container: { flex: 1 },
    content: { padding: spacing.lg, gap: spacing.md, paddingBottom: spacing.xxl },
    title: { fontSize: 24, fontWeight: "700" },
    subtitle: { fontSize: 14, marginBottom: spacing.sm },
    composerCard: {
        borderRadius: radius.lg,
        padding: spacing.lg,
        borderWidth: 1,
        ...shadow.sm,
    },
    textArea: {
        borderRadius: radius.md,
        padding: spacing.md,
        fontSize: 15,
        minHeight: 130,
    },
    sectionTitle: { fontSize: 13, fontWeight: "600", marginTop: spacing.sm },
    entryCard: {
        borderRadius: radius.lg,
        padding: spacing.lg,
        borderWidth: 1,
        ...shadow.sm,
    },
    entryHeader: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: spacing.sm },
    entryEmoji: { fontSize: 14 },
    entryDate: { fontSize: 11 },
    entryText: { fontSize: 14, lineHeight: 20 },
});