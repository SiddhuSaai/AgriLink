import React from "react"
import ReactDOM from "react-dom/client"
import { BrowserRouter } from "react-router-dom"
import App from "./App.jsx"
import { AuthProvider } from "@shared/context/AuthContext.jsx"
import { ToastProvider } from "@shared/context/ToastContext.jsx"
import { I18nProvider, LanguageGate } from "@shared/i18n/index.js"
import "@shared/styles/index.css"

// I18nProvider is the OUTERMOST provider on purpose: ToastProvider renders
// translated copy, AuthProvider's error paths surface translated messages,
// and every page below both of them needs t(). Nothing above it needs a
// language, so putting it first costs nothing.
//
// LanguageGate shows a one-time full-screen language chooser to a visitor who
// has never picked one, and never again afterwards (see LanguagePicker.jsx).
// It wraps the router rather than living inside a route because the choice
// has to come before any content — someone who can't read English can't be
// expected to navigate to a language setting buried behind English copy.
ReactDOM.createRoot(document.getElementById("root")).render(
  <React.StrictMode>
    <I18nProvider>
      <LanguageGate>
        <BrowserRouter>
          <ToastProvider>
            <AuthProvider>
              <App />
            </AuthProvider>
          </ToastProvider>
        </BrowserRouter>
      </LanguageGate>
    </I18nProvider>
  </React.StrictMode>
)
