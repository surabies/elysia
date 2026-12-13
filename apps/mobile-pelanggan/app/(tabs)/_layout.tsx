import * as React from "react";
import { Tabs } from "expo-router";
import { EnterpriseBottomDock } from "@/components/layout/EnterpriseBottomDock";

export default function PelangganTabsLayout() {
  return (
    <Tabs
      tabBar={(props) => <EnterpriseBottomDock {...props} />}
      screenOptions={{
        headerShown: false,
      }}
    >
      <Tabs.Screen name="index" options={{ title: "Beranda" }} />
      <Tabs.Screen name="tagihan" options={{ title: "Tagihan" }} />
      <Tabs.Screen name="lapor-meter" options={{ title: "Lapor Meter" }} />
      <Tabs.Screen name="pengaduan" options={{ title: "Pengaduan" }} />
      <Tabs.Screen name="akun" options={{ title: "Layanan" }} />
    </Tabs>
  );
}
