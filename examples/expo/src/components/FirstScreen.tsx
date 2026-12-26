import * as SplashScreen from "expo-splash-screen";
import type { PropsWithChildren } from "react";
import { ScrollView, View } from "react-native";
import { styles } from "src/styles";

/** Takes the native splash away when it is laid out. After `app.start()` would be too early: React has drawn nothing by then, and the screen would be white for a moment. */
const hideSplash = () => {
  SplashScreen.hide();
};

/** Around whatever somebody can see first: the app, or what failed. Without the second one, a failure would be a splash for ever. */
export const FirstScreen = ({ children }: PropsWithChildren) => (
  <View testID="first screen" style={styles.screen} onLayout={hideSplash}>
    <ScrollView contentContainerStyle={styles.page}>{children}</ScrollView>
  </View>
);
