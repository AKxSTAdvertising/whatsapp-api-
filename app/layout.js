import './globals.css';

export const metadata = {
  title: 'Avnor Media — WhatsApp Dashboard',
  description: 'WhatsApp Cloud API dashboard',
};

export default function RootLayout({ children }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
