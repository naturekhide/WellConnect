import { useEffect, useState } from "react";
import { Stack, useRouter } from "expo-router";
import { StatusBar } from "expo-status-bar";
import * as Notifications from "expo-notifications";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { useAuthStore } from "../src/store/authStore";
import { useThemeStore } from "../src/store/themeStore";
import { loadToken } from "../src/api/client";
import { registerForPushNotifications } from "../src/push";

Notifications.setNotificationHandler({
    handleNotification: async () => ({
        shouldShowAlert: true,
        shouldPlaySound: true,
        shouldSetBadge: false,
        shouldShowBanner: true,
        shouldShowList: true,
    }),
});

export default function RootLayout() {
    var { checkAuth, isAuthenticated } = useAuthStore();
    var { mode, loadTheme } = useThemeStore();
    var router = useRouter();

    var [isReady, setIsReady] = useState(false);

    useEffect(function () {
        (async function () {
            await loadTheme();
            await loadToken();
            await checkAuth();

            var hasSeenOnboarding = await AsyncStorage.getItem("hasSeenOnboarding");

            if (isAuthenticated && !hasSeenOnboarding) {
                router.replace("/onboarding");
            }

            setIsReady(true);
        })();
    }, []);

    useEffect(function () {
        if (isAuthenticated) {
            registerForPushNotifications();
        }
    }, [isAuthenticated]);

    useEffect(function () {
        if (!isReady) return;

        // Cold start: app opened from a notification
        Notifications.getLastNotificationResponseAsync().then(function (response) {
            if (!response) return;
            var link = response.notification.request.content.data?.link;
            if (link && typeof link === "string") {
                router.push(link as any);
            }
        });

        // Warm start: app already open
        var subscription = Notifications.addNotificationResponseReceivedListener(function (response) {
            var link = response.notification.request.content.data?.link;
            if (link && typeof link === "string") {
                router.push(link as any);
            }
        });

        return function () { subscription.remove(); };
    }, [isReady]);

    if (!isReady) {
        return null;
    }

    return (
        <SafeAreaProvider>
            <StatusBar style={mode === "dark" ? "light" : "dark"} />
            <Stack screenOptions={{ headerShown: false }}>
                <Stack.Screen name="index" />
                <Stack.Screen name="auth/login" />
                <Stack.Screen name="auth/register" />
                <Stack.Screen name="onboarding" />
                <Stack.Screen name="(tabs)" />
                <Stack.Screen name="care" />
                <Stack.Screen name="achievements" />
                <Stack.Screen name="notifications" />
                <Stack.Screen name="privacy" />
                <Stack.Screen name="feed/[id]" />
                <Stack.Screen name="modal" options={{ presentation: "modal" }} />
            </Stack>
        </SafeAreaProvider>
    );
}