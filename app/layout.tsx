import type { Metadata, Viewport } from "next";
import "./globals.css";
import ServiceWorkerRegistration from "@/components/ServiceWorkerRegistration";

export const metadata: Metadata = {
  title: "Matrix Todo",
  description: "Event and task management for Matrix student association",
  applicationName: "Matrix Todo",

  appleWebApp: {
    capable: true,
    title: "Matrix Todo",
    statusBarStyle: "default",
  },
};

export const viewport: Viewport = {
  themeColor: "#ffffff",
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body className="bg-neutral-50 text-neutral-900 antialiased">
        <ServiceWorkerRegistration />
        {children}
      </body>
    </html>
  );
}