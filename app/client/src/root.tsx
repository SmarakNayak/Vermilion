import { useEffect, type ReactNode } from "react";
import {
  Links, Outlet, Scripts, ScrollRestoration, isRouteErrorResponse,
  useLocation, useMatches, useRouteError
} from "react-router";
import isPropValid from "@emotion/is-prop-valid";
import { StyleSheetManager, ThemeProvider } from "styled-components";
import { Toaster } from "sonner";
import { PostHogProvider } from "posthog-js/react";
import PostHogPageView from "../PostHogPageView";
import useStore from "./store/zustand";
import TopBar from "./components/navigation/TopBar";
import NotFound from "./pages/NotFound";
import { DocumentMeta, Pagination, type PageInfo } from "./navigation/Document";
import theme from "./styles/theme";
import "./styles/fonts.css";
import "./styles/global.css";

const options = { api_host: "https://us.i.posthog.com", capture_pageview: false, capture_pageleave: true };

export function Layout({ children }: { children: ReactNode }) {
  return <html lang="en">
    <head>
      <meta charSet="utf-8" />
      <meta name="viewport" content="width=device-width, initial-scale=1" />
      <meta name="theme-color" content="#000000" />
      <link rel="icon" href="/verm-black.ico" />
      <link rel="apple-touch-icon" href="/verm-black-192.png" />
      <link rel="manifest" href="/manifest.json" />
      <Links />
      <script type="module" src="https://unpkg.com/@google/model-viewer/dist/model-viewer.min.js" />
    </head>
    <body>
      <StyleSheetManager shouldForwardProp={(name, target) => name !== "isActive" && (typeof target !== "string" || isPropValid(name))}>
        <div id="root"><Shell>{children}</Shell></div>
      </StyleSheetManager>
      <ScrollRestoration />
      <Scripts />
    </body>
  </html>;
}

function Shell({ children }: { children: ReactNode }) {
  const location = useLocation();
  const legal = ["/privacy", "/terms"].includes(location.pathname);
  useEffect(() => {
    void useStore.persist?.rehydrate();
    void import("react-ga4").then(({ default: ga }) => ga.initialize("G-R5ZRQ7E8Q3"));
  }, []);
  return (
    <ThemeProvider theme={theme}>
      <PostHogProvider apiKey="phc_kjp6iXdDozXqygUNEMlUjLckwOcHvewazUvCOU05Ng9" options={options}>
        <PostHogPageView />
        {!legal && <TopBar />}
        {children}
        <Toaster />
      </PostHogProvider>
    </ThemeProvider>
  );
}

export default function App() {
  const location = useLocation();
  const page = useMatches().at(-1)?.data as PageInfo;
  return <>
    <DocumentMeta page={page} />
    <main key={location.pathname + location.search}>
      <Outlet />
      <Pagination page={page} />
    </main>
  </>;
}

export function ErrorBoundary() {
  const error = useRouteError();
  const missing = isRouteErrorResponse(error) && error.status === 404;
  const title = missing ? "Page not found" : "Unable to load this page";
  return <main className={missing ? undefined : "route-error"}>
    <title>{title + " | Vermilion"}</title>
    <meta name="robots" content="noindex" />
    {missing ? <NotFound /> : <>
      <h1>{title}</h1>
      <p>Please try again shortly.</p>
      <a href="/">Return to Vermilion</a>
    </>}
  </main>;
}
