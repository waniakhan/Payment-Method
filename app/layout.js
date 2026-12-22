export const metadata = {
  title: 'DigiMall Storefront',
  description: 'DigiMall Storefront Preview',
};

export default function RootLayout({ children }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}