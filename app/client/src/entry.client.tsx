import { startTransition } from "react";
import { hydrateRoot } from "react-dom/client";
import { HydratedRouter } from "react-router/dom";
import { RegistryProvider } from "@effect-atom/atom-react";

startTransition(() => {
  hydrateRoot(document, <RegistryProvider><HydratedRouter /></RegistryProvider>);
});
