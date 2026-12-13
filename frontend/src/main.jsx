import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { Provider } from "react-redux";
import { store } from "./redux/Store/Store";
import { BrowserRouter } from "react-router-dom";
import App from "./App.jsx";
import "./index.css";
import "./i18n";
import { registerServiceWorker } from "./pwa/registerServiceWorker";
import { setupNativeApp } from "./native/nativeSetup";

// Installable app (home-screen icon, offline page).
registerServiceWorker();

// Android app: status bar, splash screen, back button.
setupNativeApp();

createRoot(document.getElementById("root")).render(
    <StrictMode>
        <Provider store={store}>
                <App />
        </Provider>
    </StrictMode>
);