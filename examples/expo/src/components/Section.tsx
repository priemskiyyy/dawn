import type { PropsWithChildren } from "react";
import { Text, View } from "react-native";
import { styles } from "src/styles";

type SectionProps = PropsWithChildren<{ title: string }>;

export const Section = ({ title, children }: SectionProps) => (
  <View style={styles.section}>
    <Text accessibilityRole="header" style={styles.heading}>
      {title}
    </Text>
    {children}
  </View>
);
