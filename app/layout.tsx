import "@fontsource-variable/inter";
import "driver.js/dist/driver.css";
import { TooltipProvider } from "@/components/ui/tooltip";
import "./globals.css";

export const metadata = { title: "Testora · Pruebas web" };

export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="es">
      <body>
        <TooltipProvider>{children}</TooltipProvider>
      </body>
    </html>
  );
}
