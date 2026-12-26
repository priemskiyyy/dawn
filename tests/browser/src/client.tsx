import { StrictMode } from "react";
import { createRoot, hydrateRoot } from "react-dom/client";
import { App } from "src/App";
import { app, quickApp } from "src/dawn";
import { world } from "src/world";

declare global {
  interface Window {
    app: typeof app;
    world: typeof world;
  }
}

const root = document.getElementById("root");

if (root === null) {
  throw new Error("The page has no root.");
}

const { pathname, search } = location;

world.content = new URLSearchParams(search).get("content") ?? "there";
window.world = world;
window.app = app;

if (pathname === "/from-server") {
  await quickApp.start();
  hydrateRoot(
    root,
    <StrictMode>
      <App app={quickApp} />
    </StrictMode>,
    {
      onRecoverableError: console.error,
    },
  );
} else if (pathname === "/early") {
  await quickApp.start();
  createRoot(root).render(
    <StrictMode>
      <App app={quickApp} />
    </StrictMode>,
  );
} else {
  createRoot(root).render(
    <StrictMode>
      <App app={app} />
    </StrictMode>,
  );
}
