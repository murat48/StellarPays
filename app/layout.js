import "./globals.css";

export const metadata = {
  title: "StellarPay — Stellar Payment dApp",
  description:
    "A simple and modern Stellar payment dApp built on testnet. Connect your Freighter wallet, check your XLM balance, and send payments.",
};

export default function RootLayout({ children }) {
  return (
    <html lang="en">
      <body className="antialiased">{children}</body>
    </html>
  );
}
