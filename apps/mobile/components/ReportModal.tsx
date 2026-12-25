import React from "react";
import { View, Text, TouchableOpacity, Modal } from "react-native";
import { useColors, spacing } from "../src/theme";

const REASONS = ["Spam", "Harassment", "Hate Speech", "Misinformation", "Other"];

type Props = {
    visible: boolean;
    onClose: () => void;
    onSubmit: (reason: string) => void;
};

export default function ReportModal({ visible, onClose, onSubmit }: Props) {
    var colors = useColors();

    return (
        <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
            <View style={{ flex: 1, backgroundColor: "rgba(0,0,0,0.6)", justifyContent: "center", alignItems: "center" }}>
                <View style={{ backgroundColor: colors.surface, width: 320, borderRadius: 16, padding: 24 }}>
                    <Text style={{ color: colors.textPrimary, fontSize: 18, fontWeight: "bold", marginBottom: 16 }}>
                        Why are you reporting this?
                    </Text>

                    {REASONS.map(function (reason) {
                        return (
                            <TouchableOpacity
                                key={reason}
                                onPress={function () { onSubmit(reason); }}
                                style={{ paddingVertical: 14, borderBottomWidth: 1, borderBottomColor: colors.borderLight }}
                            >
                                <Text style={{ color: colors.textPrimary, fontSize: 16 }}>{reason}</Text>
                            </TouchableOpacity>
                        );
                    })}

                    <TouchableOpacity onPress={onClose} style={{ marginTop: 16, padding: 12, alignItems: "center" }}>
                        <Text style={{ color: colors.textSecondary, fontWeight: "600" }}>Cancel</Text>
                    </TouchableOpacity>
                </View>
            </View>
        </Modal>
    );
}