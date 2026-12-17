import type { Metadata } from "next";
import { Toaster } from "sonner";
import { StoreProvider } from "@/components/providers/store-provider";
import "./globals.css";

export const metadata: Metadata = {
  title: "StockPilot — Know your stock. Track your sales. Understand your profit.",
  description:
    "A Nigeria-first inventory, sales, and gross-profit management app for independent retailers.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className="h-full antialiased">
      <body className="min-h-full flex flex-col bg-[#F8FAFC] text-[#0F172A]">
        <StoreProvider>{children}</StoreProvider>
        <Toaster position="top-right" richColors closeButton />
      </body>
    </html>
  );
}
