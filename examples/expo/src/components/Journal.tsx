import { useSyncExternalStore } from "react";
import { Text } from "react-native";
import { Section } from "src/components/Section";
import { useLab } from "src/LabContext";
import { styles } from "src/styles";

export const Journal = () => {
  const { journal } = useLab();
  const lines = useSyncExternalStore(journal.subscribe, journal.get);

  return (
    <Section title="What happened">
      <Text style={styles.record}>{lines.join("\n") || "Nothing yet."}</Text>
    </Section>
  );
};
