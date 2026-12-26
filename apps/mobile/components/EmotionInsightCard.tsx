import React, { useEffect, useState } from "react";
import { View, Text, ActivityIndicator } from "react-native";
import { useColors, spacing, radius } from "../src/theme";
import { getAuthToken } from "../src/api/client";

var API_URL = "https://well-connect-web.vercel.app";

export default function EmotionInsightCard() {
    var colors = useColors();
    var [insight, setInsight] = useState<any>(null);
    var [loading, setLoading] = useState(true);

    useEffect(function () {
        var token = getAuthToken();
        fetch(API_URL + "/api/insights/emotion", {
            headers: { Authorization: "Bearer " + (token || "") },
        })
            .then(function (r) { return r.json(); })
            .then(function (data) {
                if (data.hasInsight) setInsight(data);
            })
            .catch(function () { })
            .finally(function () { setLoading(false); });
    }, []);

    if (loading) return null; // no skeleton flash
    if (!insight) return null; // not enough data → don't clutter Home

    var isNegative = insight.support !== null;

    return (
        <View style={{
            backgroundColor: colors.surface,
            borderRadius: radius.lg,
            padding: spacing.lg,
            borderWidth: 1,
            borderColor: colors.border,
            marginBottom: spacing.md,
        }}>
            <View style={{ flexDirection: "row", alignItems: "center", gap: spacing.sm, marginBottom: spacing.sm }}>
                <Text style={{ fontSize: 16 }}>{isNegative ? "🫂" : "✨"}</Text>
                <Text style={{ fontSize: 13, fontWeight: "600", color: colors.textSecondary }}>
                    From your journal this week
                </Text>
            </View>

            <Text style={{ fontSize: 20, fontWeight: "700", color: colors.textPrimary, marginBottom: 4 }}>
                {insight.message}
            </Text>

            <Text style={{ fontSize: 12, color: colors.textTertiary, marginBottom: spacing.sm }}>
                {insight.share}% of your last {insight.breakdown.reduce((a: number, b: any) => a + b.count, 0)} entries
            </Text>

            {insight.support && (
                <View style={{
                    backgroundColor: colors.surfaceAlt,
                    borderRadius: radius.md,
                    padding: spacing.md,
                    marginTop: spacing.xs,
                }}>
                    <Text style={{ fontSize: 13, color: colors.textSecondary, lineHeight: 19 }}>
                        {insight.support}
                    </Text>
                </View>
            )}
        </View>
    );
}