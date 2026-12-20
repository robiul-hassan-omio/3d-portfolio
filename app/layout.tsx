import Consent from "@/components/Consent";
import "./globals.css";
import type { Metadata, Viewport } from "next";
export const metadata: Metadata = {
  title: "Robiul Hassan Omio — Creative Developer",
  description:
    "Selected projects and skills by Robiul Hassan Omio. Explore the showroom or drive the F-100.",
};
export const viewport: Viewport = {
  themeColor: "#090a0d",
  width: "device-width",
  initialScale: 1,
};
export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>
        {children}
        <Consent />
      </body>
    </html>
  );
}
