import type { FailedProps } from "@priemskiyyy/dawn-react";
import { Text } from "react-native";
import { Button } from "src/components/Button";
import { FirstScreen } from "src/components/FirstScreen";
import { Journal } from "src/components/Journal";
import { Trial } from "src/components/Trial";
import { styles } from "src/styles";

export const Failed = ({ problems, retry }: FailedProps) => (
  <FirstScreen>
    <Text accessibilityRole="header" style={styles.title}>
      This phone does not answer
    </Text>
    {problems.map(({ part, error }) => (
      <Text key={part} style={styles.text}>{`${part}: ${String(error)}`}</Text>
    ))}
    <Button label="Try again" onPress={retry} />
    <Trial />
    <Journal />
  </FirstScreen>
);
