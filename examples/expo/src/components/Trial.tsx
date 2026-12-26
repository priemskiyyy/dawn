import { Text, View } from "react-native";
import { Button } from "src/components/Button";
import { Section } from "src/components/Section";
import { useLab } from "src/LabContext";
import { styles } from "src/styles";
import { FAULTS } from "src/utils/constants/faults";

export const Trial = () => {
  const { choose, journal } = useLab();

  return (
    <Section title="What goes wrong next time">
      <Text style={styles.text}>
        Choose one, close the app and open it again.
      </Text>
      <View style={styles.row}>
        {FAULTS.map((fault) => (
          <Button
            key={fault}
            label={fault}
            onPress={() => {
              choose(fault).then(
                () => journal.say(`next time: ${fault}`),
                (error: unknown) => journal.say(String(error)),
              );
            }}
          />
        ))}
      </View>
    </Section>
  );
};
