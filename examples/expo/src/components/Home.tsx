import { useFlag } from "@priemskiyyy/prism-react";
import { useNetwork } from "@priemskiyyy/reach-react";
import { Text } from "react-native";
import { Account } from "src/components/Account";
import { FirstScreen } from "src/components/FirstScreen";
import { Journal } from "src/components/Journal";
import { Parts } from "src/components/Parts";
import { Trial } from "src/components/Trial";
import { styles } from "src/styles";

export const Home = () => {
  const greeting = useFlag("greeting");
  const { connection } = useNetwork();

  return (
    <FirstScreen>
      <Text accessibilityRole="header" style={styles.title}>
        {greeting}
      </Text>
      <Text style={styles.text}>{`The network is ${connection.status}.`}</Text>
      <Account />
      <Parts />
      <Trial />
      <Journal />
    </FirstScreen>
  );
};
