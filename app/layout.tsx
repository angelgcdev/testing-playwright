import { Google_Sans, Google_Sans_Code } from "next/font/google";
import "driver.js/dist/driver.css";
import { ConfirmProvider } from "@/components/ui/confirm-dialog";
import { Toaster } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import "./globals.css";

const googleSans = Google_Sans({
  subsets: ["latin"],
  variable: "--font-google-sans",
  display: "swap",
});

const googleSansCode = Google_Sans_Code({
  subsets: ["latin"],
  variable: "--font-google-sans-code",
  display: "swap",
});

export const metadata = { title: "Testing Playwright · Pruebas web" };

export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html
      lang="es"
      className={`${googleSans.variable} ${googleSansCode.variable}`}
    >
      <body>
        <TooltipProvider>
          <ConfirmProvider>{children}</ConfirmProvider>
        </TooltipProvider>
        <Toaster position="bottom-right" />
      </body>
    </html>
  );
}
