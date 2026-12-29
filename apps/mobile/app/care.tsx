import React, { useEffect, useState } from "react";
import {
    View, Text, StyleSheet, ScrollView, TouchableOpacity, TextInput, Alert, Linking, ActivityIndicator, Modal,
} from "react-native";
import { useRouter } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useColors, spacing, radius } from "../src/theme";
import {
    getCareConsent, updateCareConsent,
    getTrustedContacts, addTrustedContact, deleteTrustedContact,
    getCareResources, requestSupportCheckIn,
} from "../src/api/client";

export default function CareScreen() {
    var router = useRouter();
    var colors = useColors();
    var insets = useSafeAreaInsets();
    var [loading, setLoading] = useState(true);
    var [consent, setConsent] = useState<any>({
        allowPatternScan: false,
        allowJournalScan: false,
        allowFeedScan: false,
    });
    var [contacts, setContacts] = useState<any[]>([]);
    var [resources, setResources] = useState<any[]>([]);
    var [showAdd, setShowAdd] = useState(false);
    var [newName, setNewName] = useState("");
    var [newPhone, setNewPhone] = useState("");
    var [newRelation, setNewRelation] = useState("");
    var [saving, setSaving] = useState(false);
    var [showSupportSheet, setShowSupportSheet] = useState(false);

    useEffect(function () { load(); }, []);

    var load = async function () {
        try {
            var [c, con, res] = await Promise.all([
                getCareConsent().catch(() => null),
                getTrustedContacts().catch(() => ({ contacts: [] })),
                getCareResources().catch(() => ({ resources: [] })),
            ]);
            if (c && typeof c === "object") {
                setConsent({
                    allowPatternScan: !!c.allowPatternScan,
                    allowJournalScan: !!c.allowJournalScan,
                    allowFeedScan: !!c.allowFeedScan,
                });
            }
            setContacts(con?.contacts || []);
            setResources(res?.resources || []);
        } catch (e) { }
        setLoading(false);
    };

    var toggleConsent = async function (key: string) {
        var prev = consent;
        var updated = { ...consent, [key]: !consent[key] };
        setConsent(updated);
        try {
            var saved = await updateCareConsent(updated);
            if (saved) {
                setConsent({
                    allowPatternScan: !!saved.allowPatternScan,
                    allowJournalScan: !!saved.allowJournalScan,
                    allowFeedScan: !!saved.allowFeedScan,
                });
            }
        } catch (e: any) {
            Alert.alert("Could not save", e?.message || "Please try again.");
            setConsent(prev);
        }
    };

    var handleAddContact = async function () {
        if (!newName.trim()) return;
        setSaving(true);
        try {
            var created = await addTrustedContact({
                name: newName.trim(),
                phone: newPhone.trim() || undefined,
                relation: newRelation.trim() || undefined,
            });
            setContacts([created, ...contacts]);
            setNewName(""); setNewPhone(""); setNewRelation("");
            setShowAdd(false);
        } catch (e: any) {
            Alert.alert("Error", e?.message || "Failed to add contact");
        }
        setSaving(false);
    };

    var handleDeleteContact = async function (id: string) {
        Alert.alert("Remove Contact", "Remove this trusted contact?", [
            { text: "Cancel", style: "cancel" },
            {
                text: "Remove", style: "destructive", onPress: async function () {
                    try {
                        await deleteTrustedContact(id);
                        setContacts(contacts.filter(function (c) { return c.id !== id; }));
                    } catch (e) { }
                }
            }
        ]);
    };

    var handleImmediateSupport = async function () {
        try {
            await requestSupportCheckIn("self_requested");
        } catch (e) { }
        setShowSupportSheet(true);
    };

    var dial = function (phone?: string) {
        if (!phone) return;
        Linking.openURL("tel:" + phone);
        setShowSupportSheet(false);
    };

    if (loading) {
        return (
            <View style={[styles.center, { backgroundColor: colors.background }]}>
                <ActivityIndicator size="large" color={colors.primary} />
            </View>
        );
    }

    var professionals = resources.filter(function (r) { return r.type === "professional"; });
    var emergencies = resources.filter(function (r) { return r.type === "emergency"; });

    return (
        <>
            <ScrollView style={{ flex: 1, backgroundColor: colors.background }} contentContainerStyle={{ padding: spacing.lg, paddingBottom: 100 }}>
                <View style={{ flexDirection: "row", alignItems: "center", marginBottom: spacing.lg }}>
                    <TouchableOpacity onPress={function () { router.back(); }} style={{ padding: spacing.sm }}>
                        <Ionicons name="chevron-back" size={26} color={colors.textPrimary} />
                    </TouchableOpacity>
                    <Text style={{ fontSize: 22, fontWeight: "700", color: colors.textPrimary, marginLeft: spacing.sm }}>
                        WellConnect Care
                    </Text>
                </View>

                <Text style={{ color: colors.textSecondary, fontSize: 14, marginBottom: spacing.lg, lineHeight: 20 }}>
                    A private, supportive space. WellConnect Care is not a medical diagnosis. If you are in immediate danger, use the Emergency button below.
                </Text>

                {/* Urgent Support */}
                <TouchableOpacity
                    onPress={handleImmediateSupport}
                    style={{ backgroundColor: "#ef4444", padding: spacing.lg, borderRadius: radius.lg, alignItems: "center", marginBottom: spacing.xl }}
                >
                    <Text style={{ color: "#fff", fontWeight: "700", fontSize: 16 }}>I need support now</Text>
                    <Text style={{ color: "rgba(255,255,255,0.85)", fontSize: 12, marginTop: 4 }}>See your options — call, text, or reach a trusted contact</Text>
                </TouchableOpacity>

                {/* Consent */}
                <Text style={[styles.sectionTitle, { color: colors.textSecondary }]}>Privacy & Monitoring</Text>
                <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
                    <Text style={{ color: colors.textSecondary, fontSize: 12, marginBottom: spacing.sm }}>
                        Choose what WellConnect Care is permitted to monitor for concerning patterns. You can change this anytime.
                    </Text>
                    {[
                        { key: "allowPatternScan", label: "Allow pattern monitoring" },
                        { key: "allowJournalScan", label: "Allow journal analysis" },
                        { key: "allowFeedScan", label: "Allow feed post analysis" },
                    ].map(function (item) {
                        var checked = !!consent[item.key];
                        return (
                            <TouchableOpacity
                                key={item.key}
                                activeOpacity={0.7}
                                onPress={function () { toggleConsent(item.key); }}
                                style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingVertical: spacing.sm, borderTopWidth: 1, borderTopColor: colors.borderLight }}
                            >
                                <Text style={{ color: colors.textPrimary, fontSize: 14 }}>{item.label}</Text>
                                <Ionicons name={checked ? "checkbox" : "square-outline"} size={24} color={checked ? colors.primary : colors.textTertiary} />
                            </TouchableOpacity>
                        );
                    })}
                </View>

                {/* Trusted Contacts */}
                <Text style={[styles.sectionTitle, { color: colors.textSecondary }]}>Trusted Contacts</Text>
                <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
                    {contacts.length === 0 ? (
                        <Text style={{ color: colors.textTertiary, fontSize: 13, marginBottom: spacing.sm }}>No trusted contacts yet.</Text>
                    ) : (
                        contacts.map(function (c) {
                            return (
                                <View key={c.id} style={{ flexDirection: "row", alignItems: "center", paddingVertical: spacing.sm, borderBottomWidth: 1, borderBottomColor: colors.borderLight }}>
                                    <View style={{ flex: 1 }}>
                                        <Text style={{ color: colors.textPrimary, fontWeight: "600", fontSize: 14 }}>{c.name}</Text>
                                        <Text style={{ color: colors.textSecondary, fontSize: 12 }}>{c.relation || "Contact"}{c.phone ? " · " + c.phone : ""}</Text>
                                    </View>
                                    {c.phone ? (
                                        <TouchableOpacity onPress={function () { dial(c.phone); }} style={{ paddingHorizontal: 6 }}>
                                            <Ionicons name="call-outline" size={20} color={colors.primary} />
                                        </TouchableOpacity>
                                    ) : null}
                                    <TouchableOpacity onPress={function () { handleDeleteContact(c.id); }}>
                                        <Ionicons name="trash-outline" size={20} color={colors.danger} />
                                    </TouchableOpacity>
                                </View>
                            );
                        })
                    )}

                    <TouchableOpacity onPress={function () { setShowAdd(!showAdd); }} style={{ marginTop: spacing.sm }}>
                        <Text style={{ color: colors.primary, fontWeight: "600" }}>{showAdd ? "Cancel" : "＋ Add trusted contact"}</Text>
                    </TouchableOpacity>

                    {showAdd && (
                        <View style={{ marginTop: spacing.sm, gap: spacing.sm }}>
                            <TextInput placeholder="Name" placeholderTextColor={colors.textTertiary} value={newName} onChangeText={setNewName} style={[styles.input, { backgroundColor: colors.background, color: colors.textPrimary, borderColor: colors.border }]} />
                            <TextInput placeholder="Phone (optional)" placeholderTextColor={colors.textTertiary} value={newPhone} onChangeText={setNewPhone} style={[styles.input, { backgroundColor: colors.background, color: colors.textPrimary, borderColor: colors.border }]} />
                            <TextInput placeholder="Relation (optional)" placeholderTextColor={colors.textTertiary} value={newRelation} onChangeText={setNewRelation} style={[styles.input, { backgroundColor: colors.background, color: colors.textPrimary, borderColor: colors.border }]} />
                            <TouchableOpacity onPress={handleAddContact} disabled={saving} style={{ backgroundColor: colors.primary, padding: spacing.md, borderRadius: radius.md, alignItems: "center" }}>
                                <Text style={{ color: "#fff", fontWeight: "600" }}>{saving ? "Saving..." : "Save Contact"}</Text>
                            </TouchableOpacity>
                        </View>
                    )}
                </View>

                {/* Emergency Directory */}
                <Text style={[styles.sectionTitle, { color: colors.textSecondary }]}>Emergency Directory</Text>
                <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
                    {emergencies.length === 0 ? (
                        <Text style={{ color: colors.textTertiary, fontSize: 13 }}>No emergency contacts configured yet.</Text>
                    ) : (
                        emergencies.map(function (r) {
                            return (
                                <TouchableOpacity
                                    key={r.id}
                                    onPress={function () { if (r.phone) dial(r.phone); }}
                                    style={{ paddingVertical: spacing.sm, borderBottomWidth: 1, borderBottomColor: colors.borderLight }}
                                >
                                    <Text style={{ color: colors.textPrimary, fontWeight: "600", fontSize: 14 }}>{r.name}</Text>
                                    <Text style={{ color: colors.textSecondary, fontSize: 12 }}>{r.phone || r.description}</Text>
                                </TouchableOpacity>
                            );
                        })
                    )}
                </View>

                {/* Professional Directory */}
                <Text style={[styles.sectionTitle, { color: colors.textSecondary }]}>Professional Support</Text>
                <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
                    {professionals.length === 0 ? (
                        <Text style={{ color: colors.textTertiary, fontSize: 13 }}>No verified professionals listed yet.</Text>
                    ) : (
                        professionals.map(function (r) {
                            return (
                                <TouchableOpacity
                                    key={r.id}
                                    onPress={function () { if (r.phone) dial(r.phone); }}
                                    style={{ paddingVertical: spacing.sm, borderBottomWidth: 1, borderBottomColor: colors.borderLight }}
                                >
                                    <Text style={{ color: colors.textPrimary, fontWeight: "600", fontSize: 14 }}>{r.name}</Text>
                                    <Text style={{ color: colors.textSecondary, fontSize: 12 }}>{r.description || r.location || ""}</Text>
                                </TouchableOpacity>
                            );
                        })
                    )}
                </View>
            </ScrollView>

            {/* 🆘 Support Options Sheet */}
            <Modal visible={showSupportSheet} transparent animationType="slide" onRequestClose={function () { setShowSupportSheet(false); }}>
                <View style={{ flex: 1, justifyContent: "flex-end" }}>
                    <TouchableOpacity activeOpacity={1} onPress={function () { setShowSupportSheet(false); }} style={{ position: "absolute", top: 0, left: 0, right: 0, bottom: 0, backgroundColor: "rgba(0,0,0,0.6)" }} />

                    <View style={{ backgroundColor: colors.surface, borderTopLeftRadius: 24, borderTopRightRadius: 24, padding: spacing.lg, paddingBottom: Math.max(insets.bottom, spacing.lg), maxHeight: "80%" }}>
                        <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: spacing.md }}>
                            <Text style={{ fontSize: 18, fontWeight: "700", color: colors.textPrimary }}>You're not alone</Text>
                            <TouchableOpacity onPress={function () { setShowSupportSheet(false); }}>
                                <Ionicons name="close" size={22} color={colors.textSecondary} />
                            </TouchableOpacity>
                        </View>

                        <Text style={{ color: colors.textSecondary, fontSize: 13, marginBottom: spacing.md, lineHeight: 19 }}>
                            Pick what would help you most right now. No option is chosen automatically.
                        </Text>

                        <ScrollView showsVerticalScrollIndicator={false}>
                            {/* Trusted contacts first */}
                            {contacts.length > 0 && (
                                <Text style={{ color: colors.textSecondary, fontSize: 12, fontWeight: "600", marginTop: spacing.sm, marginBottom: spacing.xs }}>
                                    TRUSTED CONTACTS
                                </Text>
                            )}
                            {contacts.filter(function (c) { return c.phone; }).map(function (c) {
                                return (
                                    <TouchableOpacity
                                        key={c.id}
                                        onPress={function () { dial(c.phone); }}
                                        style={{ flexDirection: "row", alignItems: "center", paddingVertical: spacing.md, borderBottomWidth: 1, borderBottomColor: colors.borderLight }}
                                    >
                                        <Ionicons name="person-circle-outline" size={24} color={colors.primary} style={{ marginRight: spacing.sm }} />
                                        <View style={{ flex: 1 }}>
                                            <Text style={{ color: colors.textPrimary, fontWeight: "600", fontSize: 15 }}>{c.name}</Text>
                                            <Text style={{ color: colors.textSecondary, fontSize: 12 }}>{c.relation || "Trusted contact"} · {c.phone}</Text>
                                        </View>
                                        <Ionicons name="call" size={20} color={colors.primary} />
                                    </TouchableOpacity>
                                );
                            })}

                            {/* Crisis / Emergency */}
                            {emergencies.length > 0 && (
                                <Text style={{ color: colors.textSecondary, fontSize: 12, fontWeight: "600", marginTop: spacing.lg, marginBottom: spacing.xs }}>
                                    CRISIS & EMERGENCY LINES
                                </Text>
                            )}
                            {emergencies.map(function (r) {
                                return (
                                    <TouchableOpacity
                                        key={r.id}
                                        onPress={function () { dial(r.phone); }}
                                        style={{ flexDirection: "row", alignItems: "center", paddingVertical: spacing.md, borderBottomWidth: 1, borderBottomColor: colors.borderLight }}
                                    >
                                        <Ionicons name="medkit-outline" size={22} color="#ef4444" style={{ marginRight: spacing.sm }} />
                                        <View style={{ flex: 1 }}>
                                            <Text style={{ color: colors.textPrimary, fontWeight: "600", fontSize: 15 }}>{r.name}</Text>
                                            <Text style={{ color: colors.textSecondary, fontSize: 12 }}>{r.description || r.phone || ""}</Text>
                                        </View>
                                        <Ionicons name="call" size={20} color="#ef4444" />
                                    </TouchableOpacity>
                                );
                            })}

                            {/* Professionals */}
                            {professionals.length > 0 && (
                                <Text style={{ color: colors.textSecondary, fontSize: 12, fontWeight: "600", marginTop: spacing.lg, marginBottom: spacing.xs }}>
                                    PROFESSIONAL SUPPORT
                                </Text>
                            )}
                            {professionals.map(function (r) {
                                return (
                                    <TouchableOpacity
                                        key={r.id}
                                        onPress={function () { dial(r.phone); }}
                                        style={{ flexDirection: "row", alignItems: "center", paddingVertical: spacing.md, borderBottomWidth: 1, borderBottomColor: colors.borderLight }}
                                    >
                                        <Ionicons name="chatbubbles-outline" size={22} color={colors.primary} style={{ marginRight: spacing.sm }} />
                                        <View style={{ flex: 1 }}>
                                            <Text style={{ color: colors.textPrimary, fontWeight: "600", fontSize: 15 }}>{r.name}</Text>
                                            <Text style={{ color: colors.textSecondary, fontSize: 12 }}>{r.description || r.location || ""}</Text>
                                        </View>
                                        {r.phone ? <Ionicons name="call" size={20} color={colors.primary} /> : null}
                                    </TouchableOpacity>
                                );
                            })}

                            <TouchableOpacity
                                onPress={function () { setShowSupportSheet(false); }}
                                style={{ marginTop: spacing.lg, padding: spacing.md, alignItems: "center", borderRadius: radius.md, borderWidth: 1, borderColor: colors.border }}
                            >
                                <Text style={{ color: colors.textSecondary, fontWeight: "600" }}>Close</Text>
                            </TouchableOpacity>
                        </ScrollView>
                    </View>
                </View>
            </Modal>
        </>
    );
}

var styles = StyleSheet.create({
    center: { flex: 1, justifyContent: "center", alignItems: "center" },
    sectionTitle: { fontSize: 13, fontWeight: "600", marginTop: spacing.lg, marginBottom: spacing.sm },
    card: { borderRadius: radius.lg, borderWidth: 1, padding: spacing.md },
    input: { padding: spacing.md, borderRadius: radius.md, borderWidth: 1, fontSize: 14 },
});