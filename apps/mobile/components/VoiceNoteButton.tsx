import React, { useState, useEffect } from "react";
import { View, Text, StyleSheet, TouchableOpacity, Alert, Modal, Platform } from "react-native";
import { useAudioRecorder, RecordingPresets, AudioModule } from "expo-audio";
import { sendDM, sendCircleMessage, uploadImages } from "../src/api/client";
import { Ionicons } from "@expo/vector-icons";
import { useSafeAreaInsets } from "react-native-safe-area-context";

export default function VoiceNoteButton({ userId, circleId, onSent }: { userId?: string, circleId?: string, onSent: () => void }) {
    const recorder = useAudioRecorder(RecordingPresets.HIGH_QUALITY);
    const [isRecording, setIsRecording] = useState(false);
    const [isUploading, setIsUploading] = useState(false);
    const [seconds, setSeconds] = useState(0);
    const insets = useSafeAreaInsets();

    useEffect(() => {
        let interval: any;
        if (isRecording) {
            interval = setInterval(() => setSeconds((s) => s + 1), 1000);
        } else {
            setSeconds(0);
        }
        return () => clearInterval(interval);
    }, [isRecording]);

    const startRecording = async () => {
        const { granted } = await AudioModule.requestRecordingPermissionsAsync();
        if (!granted) {
            Alert.alert("Permission Denied", "We need microphone access to record voice notes.");
            return;
        }
        try {
            await recorder.prepareToRecordAsync();
            recorder.record();
            setIsRecording(true);
        } catch (err: any) {
            Alert.alert("Recording Failed", err.message);
        }
    };

    const cancelRecording = async () => {
        try {
            await recorder.stop();
            setIsRecording(false);
        } catch (e) { }
    };

    const stopAndSend = async () => {
        try {
            await recorder.stop();
            setIsRecording(false);
            setIsUploading(true);

            const uri = recorder.uri;
            if (!uri) throw new Error("No audio recorded");

            const uploadResult = await uploadImages([uri]);
            const audioUrl = uploadResult.urls[0];

            if (circleId) {
                await sendCircleMessage(circleId, `🎤 ${audioUrl}`);
            } else if (userId) {
                await sendDM(userId, `🎤 ${audioUrl}`);
            }

            if (onSent) onSent();
        } catch (err: any) {
            Alert.alert("Upload Failed", err.message);
        } finally {
            setIsUploading(false);
        }
    };

    const formatTime = (sec: number) => {
        const m = Math.floor(sec / 60);
        const s = sec % 60;
        return `${m}:${s < 10 ? "0" : ""}${s}`;
    };

    // Show mic button
    return (
        <>
            <TouchableOpacity onPress={startRecording} style={styles.iconBtn}>
                <Ionicons name="mic-outline" size={24} color="#94a3b8" />
            </TouchableOpacity>

            {/* 👇 RECORDING MODAL */}
            <Modal visible={isRecording} transparent animationType="fade">
                <View style={styles.modalOverlay}>
                    <View style={[styles.recordingBar, { paddingBottom: Math.max(insets.bottom, 20) }]}>
                        <TouchableOpacity onPress={cancelRecording} style={styles.cancelBtn}>
                            <Ionicons name="trash-outline" size={28} color="#ef4444" />
                        </TouchableOpacity>

                        <View style={styles.timerContainer}>
                            <View style={styles.redDot} />
                            <Text style={styles.timerText}>{formatTime(seconds)}</Text>
                        </View>

                        <TouchableOpacity onPress={stopAndSend} style={styles.sendAudioBtn} disabled={isUploading}>
                            <Ionicons name={isUploading ? "hourglass-outline" : "send"} size={20} color="#fff" />
                        </TouchableOpacity>
                    </View>
                </View>
            </Modal>
        </>
    );
}

const styles = StyleSheet.create({
    iconBtn: { padding: 8, justifyContent: "center", alignItems: "center" },

    modalOverlay: {
        flex: 1,
        backgroundColor: "rgba(0,0,0,0.5)",
        justifyContent: "flex-end",
    },
    recordingBar: {
        backgroundColor: "#132a25",
        flexDirection: "row",
        alignItems: "center",
        paddingHorizontal: 24,
        paddingTop: 20,
        borderTopLeftRadius: 24,
        borderTopRightRadius: 24,
        justifyContent: "space-between",
    },
    cancelBtn: { padding: 12 },
    timerContainer: { flexDirection: "row", alignItems: "center", gap: 12 },
    redDot: { width: 14, height: 14, borderRadius: 7, backgroundColor: "#ef4444" },
    timerText: { fontSize: 18, fontWeight: "700", color: "#fff", fontVariant: ["tabular-nums"] },
    sendAudioBtn: {
        width: 48, height: 48, borderRadius: 24,
        backgroundColor: "#059669", alignItems: "center", justifyContent: "center"
    },
});