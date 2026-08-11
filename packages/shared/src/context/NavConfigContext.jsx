import { createContext, useContext } from "react"

// Each of the three apps (farmer/buyer/admin) is its own role-fixed
// frontend with its own nav — set once at the app root (see each app's
// App.jsx) so every page, including pages shared verbatim across apps
// (Assistant, SearchPlayground, Settings), can keep calling plain
// <AppShell title="..."> without knowing which app it's running in.
const NavConfigContext = createContext({ navItems: [], secondaryItems: [], badge: undefined, settingsPath: "/app/settings" })

// settingsPath defaults on (the topbar avatar links there) since farmer/buyer
// both have a real Settings page. Admin passes settingsPath={null} — it has
// no Settings route (see apps/admin/src/nav.js for why), so the avatar
// should render as plain, non-clickable identity rather than a dead link.
export function NavConfigProvider({ navItems, secondaryItems = [], badge, settingsPath = "/app/settings", children }) {
  return <NavConfigContext.Provider value={{ navItems, secondaryItems, badge, settingsPath }}>{children}</NavConfigContext.Provider>
}

export function useNavConfig() {
  return useContext(NavConfigContext)
}
