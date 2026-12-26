import { useAnchor, useSession } from "@priemskiyyy/anchor-react";
import { useValue } from "@priemskiyyy/silo-react";
import { Text, TextInput, View } from "react-native";
import { Button } from "src/components/Button";
import { Section } from "src/components/Section";
import { styles } from "src/styles";
import type { User } from "src/types/User";
import { ignore } from "src/utils/ignore";
import { match } from "ts-pattern";

const PEOPLE: User[] = [
  { id: "ada", name: "Ada" },
  { id: "bob", name: "Bob" },
];

/** Changes who is there. What belongs to an account ends and starts by itself. */
export const Account = () => {
  const { native } = useAnchor();
  const state = useSession();
  const [draft, setDraft] = useValue("draft");

  return (
    <Section title="Who is there">
      {match(state)
        .with({ status: "signed-in" }, ({ session }) => (
          <>
            <Text style={styles.text}>{`Hello ${session.user.name}`}</Text>
            <TextInput
              accessibilityLabel="Draft"
              placeholder="A draft, which goes when you sign out"
              style={styles.text}
              value={draft}
              onChangeText={setDraft}
            />
            <Button
              label="Sign out"
              onPress={() => {
                session.end().catch(ignore);
              }}
            />
          </>
        ))
        .with({ status: "signed-out" }, () => (
          <Text style={styles.text}>Nobody is signed in.</Text>
        ))
        .with(
          { status: "initializing" },
          { status: "unavailable" },
          { status: "action-required" },
          ({ status }) => <Text style={styles.text}>{status}</Text>,
        )
        .exhaustive()}
      <View style={styles.row}>
        {PEOPLE.map((user) => (
          <Button
            key={user.id}
            label={`I am ${user.name}`}
            onPress={() => {
              native.set(user);
            }}
          />
        ))}
      </View>
    </Section>
  );
};
