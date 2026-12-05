import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Morrow Billing · Recurring revenue, at a glance",
  description:
    "A local-only subscription billing reference dashboard with fictional demo data.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
