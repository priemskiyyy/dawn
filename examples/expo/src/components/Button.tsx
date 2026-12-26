import { Pressable, Text } from "react-native";
import { styles } from "src/styles";

type ButtonProps = { label: string; onPress: () => void };

export const Button = ({ label, onPress }: ButtonProps) => (
  <Pressable accessibilityRole="button" style={styles.button} onPress={onPress}>
    <Text style={styles.label}>{label}</Text>
  </Pressable>
);
