import React from "react"
import ReactDOM from "react-dom/client"
import { BrowserRouter } from "react-router-dom"
import App from "./App.jsx"
import { AuthProvider } from "@shared/context/AuthContext.jsx"
import { ToastProvider } from "@shared/context/ToastContext.jsx"
import { I18nProvider, LanguageGate } from "@shared/i18n/index.js"
import "@shared/styles/index.css"

// Same provider order as the buyer and admin apps — see apps/buyer/src/main.jsx
// for the reasoning. It matters most here: the smallholder farmer is the user
// least likely to read English, and the one facing the longest form in the
// whole product (the Crop Passport).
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
