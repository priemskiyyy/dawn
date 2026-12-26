import { createContext } from "react";
import type { RegisteredDawn } from "src/types/RegisteredDawn";

export const DawnContext = createContext<RegisteredDawn | undefined>(undefined);
