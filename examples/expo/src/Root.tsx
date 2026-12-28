import { DawnProvider } from "@priemskiyyy/dawn-react";
import type { RegisteredDawn } from "@priemskiyyy/dawn-react";
import { Text, View } from "react-native";
import { app as theApp } from "src/app";
import { Failed } from "src/components/Failed";
import { Home } from "src/components/Home";
import { styles } from "src/styles";

type RootProps = { app?: RegisteredDawn };

const splash = (
  <View style={styles.screen}>
    <Text style={styles.text}>One moment</Text>
  </View>
);

/** The native splash covers `splash` at the start. It is gone when somebody tries again, and then these words are all there is. */
export const Root = ({ app = theApp }: RootProps) => (
  <DawnProvider app={app} splash={splash} failed={Failed}>
    <Home />
  </DawnProvider>
);
