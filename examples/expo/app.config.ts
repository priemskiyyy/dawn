import type { ExpoConfig } from "expo/config";

const config: ExpoConfig = {
  name: "Dawn",
  slug: "dawn-example",
  version: "0.1.0",
  platforms: ["ios", "android"],
  userInterfaceStyle: "light",
  ios: { bundleIdentifier: "dev.dawn.example" },
  android: { package: "dev.dawn.example" },
  plugins: [
    [
      "expo-splash-screen",
      {
        image: "./assets/splash.png",
        imageWidth: 160,
        backgroundColor: "#431407",
      },
    ],
  ],
};

export default config;
