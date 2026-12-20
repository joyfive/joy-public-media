import localFont from "next/font/local";
import "./style.css";

const wanted = localFont({
  src: "./fonts/WantedSansVariable.woff2",
  weight: "400 1000",
  display: "swap",
  variable: "--wanted",
  adjustFontFallback: false,
});
export const metadata = {
  title: "Viva Studio Media · 게시 관리",
  robots: { index: false, follow: false },
};
export default function Layout({ children }) {
  return (
    <html lang="ko" className={wanted.variable}>
      <body>{children}</body>
    </html>
  );
}
