import type { ReactNode } from "react";
export const metadata = { title: "AEGIS AI Dashboard", description: "Autonomous Discord server manager" };
export default function RootLayout({ children }: { children: ReactNode }) {
  return <html lang="id"><body style={{ fontFamily: "system-ui, sans-serif", margin: 0, background: "radial-gradient(900px 500px at 15% -10%, #D946EF33, transparent 60%), radial-gradient(900px 500px at 90% 0%, #7C3AED33, transparent 60%), radial-gradient(700px 500px at 50% 110%, #FF6E6B26, transparent 60%), #090914", minHeight: "100vh", color: "#F8FAFC" }}>{children}</body></html>;
}
