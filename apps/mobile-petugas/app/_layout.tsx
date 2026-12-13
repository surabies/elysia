import "../global.css";
import React, { useState } from "react";
import { Stack } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { ThemeProvider } from "@react-navigation/native";
import { PortalHost } from "@rn-primitives/portal";
import { useColorScheme } from "nativewind";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { NAV_THEME } from "@/lib/theme";

export default function RootLayout() {
  const [queryClient] = useState(() => new QueryClient());
  const { colorScheme } = useColorScheme();
  const activeScheme = colorScheme === "dark" ? "dark" : "light";

  return (
    <QueryClientProvider client={queryClient}>
      <SafeAreaProvider>
        <ThemeProvider value={NAV_THEME[activeScheme]}>
          <StatusBar style={activeScheme === "dark" ? "light" : "dark"} />
          <Stack
            screenOptions={{
              headerStyle: {
                backgroundColor:
                  activeScheme === "dark" ? "#111113" : "#0070f3",
              },
              headerTintColor: "#ffffff",
              headerTitleStyle: {
                fontWeight: "bold",
              },
            }}
          >
            <Stack.Screen
              name="index"
              options={{
                title: "Tirtawening · Cater Petugas",
              }}
            />
          </Stack>
          <PortalHost />
        </ThemeProvider>
      </SafeAreaProvider>
    </QueryClientProvider>
  );
}
