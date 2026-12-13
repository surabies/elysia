import * as React from "react";
import { Pressable, View } from "react-native";
import { ChevronRight } from "lucide-react-native";
import { Icon } from "@/components/ui/icon";
import { Text } from "@/components/ui/text";
import { cn } from "@/lib/utils";

interface SectionHeaderProps {
  title: string;
  subtitle?: string;
  actionLabel?: string;
  onActionPress?: () => void;
  className?: string;
}

export function SectionHeader({
  title,
  subtitle,
  actionLabel,
  onActionPress,
  className,
}: SectionHeaderProps) {
  return (
    <View className={cn("flex-row items-end justify-between gap-3", className)}>
      <View className="flex-1">
        <Text className="text-base font-bold tracking-tight text-foreground">
          {title}
        </Text>
        {subtitle ? (
          <Text className="mt-0.5 text-xs text-muted-foreground">
            {subtitle}
          </Text>
        ) : null}
      </View>

      {actionLabel && onActionPress ? (
        <Pressable
          onPress={onActionPress}
          hitSlop={8}
          className="flex-row items-center gap-0.5 py-0.5 active:opacity-70"
        >
          <Text className="text-xs font-semibold text-brand dark:text-brand-sky">
            {actionLabel}
          </Text>
          <Icon
            as={ChevronRight}
            size={14}
            className="text-brand dark:text-brand-sky"
          />
        </Pressable>
      ) : null}
    </View>
  );
}
