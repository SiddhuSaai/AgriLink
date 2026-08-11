import React from "react"
import ReactDOM from "react-dom/client"
import { BrowserRouter } from "react-router-dom"
import App from "./App.jsx"
import { AuthProvider } from "@shared/context/AuthContext.jsx"
import { ToastProvider } from "@shared/context/ToastContext.jsx"
import { I18nProvider, LanguageGate } from "@shared/i18n/index.js"
import "@shared/styles/index.css"

// Same provider order as the other two apps — see apps/buyer/src/main.jsx.
// The admin app is an internal ops tool, but it gets the same treatment: a
// district-level operator moderating listings is exactly as likely to prefer
// Tamil as the farmers whose listings they're reviewing.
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
