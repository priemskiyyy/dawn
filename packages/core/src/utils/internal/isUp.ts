import type { Slot } from "src/types/internal/Slot";

export const isUp = ({ state }: Slot<string>) => state.status === "up";
