import React from "react";
import ReactDOM from "react-dom/client";
import { QueryClientProvider } from "@tanstack/react-query";
import { Toaster } from "sonner";
import App from "./App";
import { queryClient } from "./lib/query";
import { ThemeProvider, useTheme } from "./lib/theme";
import "./i18n";
import "./styles/globals.css";

// Wrapper to use theme in Toaster
function ToasterWithTheme() {
  const { resolvedTheme } = useTheme();
  return (
    <Toaster
      position="bottom-right"
      richColors
      closeButton
      theme={resolvedTheme}
    />
  );
}

ReactDOM.createRoot(document.getElementById("root") as HTMLElement).render(
  <React.StrictMode>
    <QueryClientProvider client={queryClient}>
      <ThemeProvider>
        <App />
        <ToasterWithTheme />
      </ThemeProvider>
    </QueryClientProvider>
  </React.StrictMode>
);
