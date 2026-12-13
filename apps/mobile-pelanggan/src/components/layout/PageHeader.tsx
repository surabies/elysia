import * as React from "react";
import { View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import type { LucideIcon } from "lucide-react-native";
import { Icon } from "@/components/ui/icon";
import { Text } from "@/components/ui/text";

interface PageHeaderProps {
  title: string;
  subtitle: string;
  icon: LucideIcon;
  rightSlot?: React.ReactNode;
}

export function PageHeader({
  title,
  subtitle,
  icon,
  rightSlot,
}: PageHeaderProps) {
  const insets = useSafeAreaInsets();

  return (
    <View
      style={{ paddingTop: Math.max(insets.top, 12) + 8 }}
      className="border-b border-border bg-card px-4 pb-3.5"
    >
      <View className="flex-row items-center justify-between gap-3">
        <View className="flex-1 flex-row items-center gap-3">
          <View className="h-9 w-9 items-center justify-center rounded-xl border border-border bg-muted/65">
            <Icon as={icon} size={18} className="text-foreground" />
          </View>
          <View className="flex-1">
            <Text className="text-base font-bold tracking-tight text-foreground">
              {title}
            </Text>
            <Text
              numberOfLines={1}
              className="mt-0.5 text-xs text-muted-foreground"
            >
              {subtitle}
            </Text>
          </View>
        </View>
        {rightSlot}
      </View>
    </View>
  );
}
