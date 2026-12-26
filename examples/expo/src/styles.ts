import { StyleSheet } from "react-native";

export const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: "#ffffff", paddingTop: 56 },
  page: { gap: 16, padding: 16, paddingBottom: 48 },
  section: { gap: 8 },
  row: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  title: { color: "#431407", fontSize: 24, fontWeight: "700" },
  heading: { color: "#431407", fontSize: 16, fontWeight: "600" },
  text: { color: "#3f3f46", fontSize: 15 },
  record: { color: "#431407", fontFamily: "Courier", fontSize: 11 },
  button: {
    minHeight: 44,
    justifyContent: "center",
    borderRadius: 8,
    backgroundColor: "#ffedd5",
    paddingHorizontal: 14,
  },
  label: { color: "#431407", fontSize: 15 },
});
