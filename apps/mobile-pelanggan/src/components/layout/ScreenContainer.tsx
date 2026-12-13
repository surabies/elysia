import * as React from "react";
import { ScrollView, View, type ScrollViewProps } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { cn } from "@/lib/utils";

/** Ruang ekstra di bawah konten layar agar tidak tertutup floating EnterpriseBottomDock. */
export const DOCK_CLEARANCE_HEIGHT = 104;

interface ScreenContainerProps extends ScrollViewProps {
  header?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
  contentClassName?: string;
  withTopInset?: boolean;
}

export function ScreenContainer({
  header,
  children,
  className,
  contentClassName,
  withTopInset = false,
  ...scrollProps
}: ScreenContainerProps) {
  const insets = useSafeAreaInsets();

  return (
    <View
      className={cn("flex-1 bg-background", className)}
      style={withTopInset ? { paddingTop: insets.top } : undefined}
    >
      {header}
      <ScrollView
        className="flex-1"
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{
          paddingBottom: DOCK_CLEARANCE_HEIGHT + insets.bottom,
        }}
        {...scrollProps}
      >
        <View className={cn("gap-4 px-4 pt-4", contentClassName)}>
          {children}
        </View>
      </ScrollView>
    </View>
  );
}
