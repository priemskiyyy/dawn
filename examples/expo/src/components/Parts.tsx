import { waterfall } from "@priemskiyyy/dawn/testing";
import { useDawn, useDawnStatus } from "@priemskiyyy/dawn-react";
import { Text } from "react-native";
import { Button } from "src/components/Button";
import { Section } from "src/components/Section";
import { styles } from "src/styles";
import { ignore } from "src/utils/ignore";
import { match } from "ts-pattern";

export const Parts = () => {
  const app = useDawn();
  const now = useDawnStatus();

  return (
    <Section title="The start">
      {match(now)
        .with({ status: "ready", without: [] }, () => (
          <Text style={styles.text}>Everything is there.</Text>
        ))
        .with({ status: "ready" }, ({ without }) => (
          <>
            <Text
              style={styles.text}
            >{`Without ${without.join(" and ")}.`}</Text>
            <Button
              label="Ask for them again"
              onPress={() => {
                app.start().catch(ignore);
              }}
            />
          </>
        ))
        .with(
          { status: "idle" },
          { status: "starting" },
          { status: "failed" },
          { status: "ended" },
          () => undefined,
        )
        .exhaustive()}
      <Text style={styles.record}>{waterfall(app)}</Text>
    </Section>
  );
};
