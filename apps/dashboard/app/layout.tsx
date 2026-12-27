import type { ReactNode } from "react";
export const metadata = { title: "AEGIS AI Dashboard", description: "Autonomous Discord server manager" };
export default function RootLayout({ children }: { children: ReactNode }) {
  return <html lang="id"><body style={{ fontFamily: "system-ui, sans-serif", margin: 0, background: "#090914", color: "#F8FAFC" }}>{children}</body></html>;
}
