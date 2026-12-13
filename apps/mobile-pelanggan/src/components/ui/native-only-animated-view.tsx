import * as React from "react";
import { Platform, Pressable } from "react-native";
import Animated from "react-native-reanimated";

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

type NativeOnlyAnimatedViewProps =
  | (Omit<React.ComponentProps<typeof Animated.View>, "key"> & { as?: "View" })
  | (Omit<React.ComponentProps<typeof AnimatedPressable>, "key"> & {
      as: "Pressable";
    });

function NativeOnlyAnimatedView(props: NativeOnlyAnimatedViewProps) {
  if (Platform.OS === "web") {
    return <>{props.children as React.ReactNode}</>;
  }
  if (props.as === "Pressable") {
    const { as: _as, ...rest } = props;
    return <AnimatedPressable {...rest} />;
  }
  const { as: _as, ...rest } = props;
  return <Animated.View {...rest} />;
}

export { NativeOnlyAnimatedView };
