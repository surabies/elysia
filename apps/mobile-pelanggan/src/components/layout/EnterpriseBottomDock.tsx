import * as React from "react";
import { Platform, Pressable, View } from "react-native";
import { Tabs } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withSpring,
} from "react-native-reanimated";
import { Icon } from "@/components/ui/icon";
import { Text } from "@/components/ui/text";
import { DOCK_TABS, type DockTabConfig } from "@/config/navigation";
import { cn } from "@/lib/utils";
import { usePelangganStore } from "@/stores/use-pelanggan-store";

interface DockItemButtonProps {
  tab: DockTabConfig;
  isFocused: boolean;
  showBadgeDot?: boolean;
  onPress: () => void;
  onLongPress: () => void;
}

function DockItemButton({
  tab,
  isFocused,
  showBadgeDot = false,
  onPress,
  onLongPress,
}: DockItemButtonProps) {
  const scale = useSharedValue(1);

  const animatedStyle = useAnimatedStyle(() => ({
    transform: [{ scale: scale.value }],
  }));

  const handlePressIn = () => {
    scale.value = withSpring(0.92, { damping: 16, stiffness: 320 });
  };

  const handlePressOut = () => {
    scale.value = withSpring(1, { damping: 14, stiffness: 280 });
  };

  if (tab.isPrimaryAction) {
    return (
      <Pressable
        onPress={onPress}
        onLongPress={onLongPress}
        onPressIn={handlePressIn}
        onPressOut={handlePressOut}
        accessibilityRole="tab"
        accessibilityState={{ selected: isFocused }}
        accessibilityLabel={tab.label}
        className="flex-1 items-center justify-center py-0.5"
      >
        <Animated.View style={animatedStyle} className="items-center">
          <View
            className={cn(
              "h-10 w-12 items-center justify-center rounded-2xl border",
              isFocused
                ? "border-brand bg-brand dark:border-brand-sky dark:bg-brand-sky"
                : "border-foreground/15 bg-primary"
            )}
          >
            <Icon
              as={tab.icon}
              size={18}
              className={cn(
                isFocused
                  ? "text-white dark:text-zinc-950"
                  : "text-primary-foreground"
              )}
            />
          </View>
          <Text
            numberOfLines={1}
            className={cn(
              "mt-1 text-[10px] tracking-tight",
              isFocused
                ? "font-bold text-brand dark:text-brand-sky"
                : "font-semibold text-foreground"
            )}
          >
            {tab.label}
          </Text>
        </Animated.View>
      </Pressable>
    );
  }

  return (
    <Pressable
      onPress={onPress}
      onLongPress={onLongPress}
      onPressIn={handlePressIn}
      onPressOut={handlePressOut}
      accessibilityRole="tab"
      accessibilityState={{ selected: isFocused }}
      accessibilityLabel={tab.label}
      className="flex-1 items-center justify-center py-1"
    >
      <Animated.View style={animatedStyle} className="items-center">
        <View
          className={cn(
            "relative h-8 w-12 items-center justify-center rounded-full",
            isFocused
              ? "bg-brand/12 dark:bg-brand-sky/18"
              : "bg-transparent"
          )}
        >
          <Icon
            as={tab.icon}
            size={18}
            className={cn(
              isFocused
                ? "text-brand dark:text-brand-sky"
                : "text-muted-foreground"
            )}
          />
          {showBadgeDot ? (
            <View className="absolute top-1 right-2.5 h-2 w-2 rounded-full bg-amber-500 ring-2 ring-card" />
          ) : null}
        </View>
        <Text
          numberOfLines={1}
          className={cn(
            "mt-0.5 text-[10px] tracking-tight",
            isFocused
              ? "font-bold text-brand dark:text-brand-sky"
              : "font-medium text-muted-foreground"
          )}
        >
          {tab.label}
        </Text>
      </Animated.View>
    </Pressable>
  );
}

export type EnterpriseTabBarProps = Parameters<
  NonNullable<React.ComponentProps<typeof Tabs>["tabBar"]>
>[0];

export function EnterpriseBottomDock({
  state,
  navigation,
}: EnterpriseTabBarProps) {
  const insets = useSafeAreaInsets();
  const daftarSambungan = usePelangganStore((s) => s.daftarSambungan);
  const activeNolg = usePelangganStore((s) => s.activeNolg);

  const hasUnpaidBill = React.useMemo(() => {
    const active =
      daftarSambungan.find((item) => item.nolg === activeNolg) ??
      daftarSambungan[0];
    return active?.statusBayar === "BELUM_BAYAR";
  }, [daftarSambungan, activeNolg]);

  return (
    <View
      pointerEvents="box-none"
      style={{
        position: "absolute",
        left: 12,
        right: 12,
        bottom: Math.max(insets.bottom, 10),
      }}
    >
      <View
        style={Platform.select({
          ios: {
            shadowColor: "#000000",
            shadowOffset: { width: 0, height: 8 },
            shadowOpacity: 0.12,
            shadowRadius: 20,
          },
          android: {
            elevation: 10,
          },
        })}
        className="flex-row items-center justify-between rounded-[24px] border border-border bg-card px-2 py-1.5"
      >
        {state.routes.map((route, index) => {
          const tabMeta =
            DOCK_TABS.find((t) => t.name === route.name) ?? DOCK_TABS[0]!;
          const isFocused = state.index === index;

          const onPress = () => {
            const event = navigation.emit({
              type: "tabPress",
              target: route.key,
              canPreventDefault: true,
            });

            if (!isFocused && !event.defaultPrevented) {
              navigation.navigate(route.name, route.params);
            }
          };

          const onLongPress = () => {
            navigation.emit({
              type: "tabLongPress",
              target: route.key,
            });
          };

          return (
            <DockItemButton
              key={route.key}
              tab={tabMeta}
              isFocused={isFocused}
              showBadgeDot={route.name === "tagihan" && hasUnpaidBill}
              onPress={onPress}
              onLongPress={onLongPress}
            />
          );
        })}
      </View>
    </View>
  );
}
