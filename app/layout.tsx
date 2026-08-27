import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Matrix",
  description: "Event and task management for Matrix student association",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body className="bg-neutral-50 text-neutral-900 antialiased">
        {children}
      </body>
    </html>
  );
}