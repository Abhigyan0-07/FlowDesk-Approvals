import "./style.css";
import { Toaster } from "sonner";
export const metadata = { title: "FlowDesk • Request management" };
export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>
        {children}
        <Toaster richColors />
      </body>
    </html>
  );
}
