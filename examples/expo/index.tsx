import { registerRootComponent } from "expo";
import * as SplashScreen from "expo-splash-screen";
import { app } from "src/app";
import { Root } from "src/Root";
import { ignore } from "src/utils/ignore";

// It stays until the first screen is there, see FirstScreen.
SplashScreen.preventAutoHideAsync().catch(ignore);

// Before React, so that everything that waits for a phone waits together.
app.start().catch(ignore);

registerRootComponent(Root);
