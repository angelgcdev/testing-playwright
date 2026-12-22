import "@fontsource-variable/inter";
import "./globals.css";
export const metadata = { title: "Testora · Pruebas web" };
export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="es">
      <body>{children}</body>
    </html>
  );
}
