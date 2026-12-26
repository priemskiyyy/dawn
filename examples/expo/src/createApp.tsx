import { AnchorProvider } from "@priemskiyyy/anchor-react";
import { Dawn } from "@priemskiyyy/dawn";
import { Flare } from "@priemskiyyy/flare";
import { console } from "@priemskiyyy/flare-console";
import { PrismProvider } from "@priemskiyyy/prism-react";
import { Pulse } from "@priemskiyyy/pulse";
import { reactNative } from "@priemskiyyy/pulse/react-native";
import { Reach } from "@priemskiyyy/reach";
import { expoNetwork } from "@priemskiyyy/reach-expo-network";
import { ReachProvider } from "@priemskiyyy/reach-react";
import { SiloProvider } from "@priemskiyyy/silo-react";
import AsyncStorage from "@react-native-async-storage/async-storage";
import * as Network from "expo-network";
import { AppState, Platform } from "react-native";
import { createAccount } from "src/createAccount";
import { createAnchor } from "src/createAnchor";
import { createFlags } from "src/createFlags";
import { createSilo } from "src/createSilo";
import { LabContext } from "src/LabContext";
import { startSession } from "src/startSession";
import { createJournal } from "src/utils/createJournal";
import { createTrial } from "src/utils/createTrial";

/** A new app with everything in it, so that a test gets one of its own each time. */
export const createApp = () => {
  const journal = createJournal();
  const trial = createTrial(AsyncStorage);
  const flare = new Flare({ destinations: { console: console() } });
  const silo = createSilo(trial.storage);
  const anchor = createAnchor(silo.value("user"));
  const flags = createFlags();

  const network = new Reach({
    adapter: expoNetwork({ sdk: Network, platform: Platform.OS }),
  });

  const pulse = new Pulse({
    adapter: reactNative({ appState: AppState, platform: Platform.OS }),
  });

  pulse.on("background", () => journal.say("somebody left the app"));
  pulse.on("foreground", () => journal.say("somebody is back"));

  const account = createAccount({
    anchor,
    each: (id) => ({
      start: () => {
        flare.user({ id });
        journal.say(`${id} came`);
      },
      dispose: () => {
        flare.user(null);
        journal.say(`what belongs to ${id} ended`);
      },
    }),
    left: () => {
      silo.value("draft").remove();
      journal.say("the draft is gone, because they signed out");
    },
    // Their session can have ended while the app was closed.
    nobody: () => {
      silo.value("draft").remove();
    },
    onError: (error) => flare.capture(error),
  });

  return new Dawn({
    parts: {
      lab: {
        part: { journal, choose: trial.choose },
        provide: (children, lab) => (
          <LabContext value={lab}>{children}</LabContext>
        ),
      },
      flare: { part: flare },
      pulse: { part: pulse },
      silo: {
        part: { start: silo.ready, dispose: silo.dispose },
        provide: (children) => (
          <SiloProvider silo={silo}>{children}</SiloProvider>
        ),
      },
      session: {
        part: { start: () => startSession(anchor), dispose: anchor.dispose },
        needs: ["silo"],
        within: "5s",
        provide: (children) => (
          <AnchorProvider anchor={anchor}>{children}</AnchorProvider>
        ),
      },
      flags: {
        part: {
          start: async () => {
            await trial.breakFlags();
            await flags.start({ context: { platform: Platform.OS } });
          },
          dispose: () => flags.dispose(),
        },
        optional: "1s",
        provide: (children) => (
          <PrismProvider flags={flags}>{children}</PrismProvider>
        ),
      },
      network: {
        part: { start: () => network.start().ready, dispose: network.dispose },
        optional: "0s",
        provide: (children) => (
          <ReachProvider network={network}>{children}</ReachProvider>
        ),
      },
      account: { part: account, needs: ["flare", "session"], optional: "1s" },
    },
    onError: ({ part, error, during }) => {
      journal.say(
        `${part} ${during === "start" ? "did not start" : "did not end well"}: ${String(error)}`,
      );
      flare.capture(error, { tags: { part, during } });
    },
  });
};
