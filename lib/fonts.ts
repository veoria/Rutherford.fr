import localFont from 'next/font/local';

// Inter, hosted by the site (SIL Open Font License 1.1, see lib/fonts/OFL.txt).
// The file is the latin subset Google Fonts served to next/font/google until 3 Dec 2026
// (Inter 4.001, variable weight axis), so pages render exactly as before. Same four weights,
// same unicode range and same CSS variable as the former
// Inter({ subsets: ['latin'], weight: ['400', '500', '600', '700'], variable: '--clh-font' }).
// next/font needs literal values, hence the path written four times.
export const inter = localFont({
  src: [
    { path: './fonts/inter-latin.woff2', weight: '400', style: 'normal' },
    { path: './fonts/inter-latin.woff2', weight: '500', style: 'normal' },
    { path: './fonts/inter-latin.woff2', weight: '600', style: 'normal' },
    { path: './fonts/inter-latin.woff2', weight: '700', style: 'normal' },
  ],
  declarations: [
    {
      prop: 'unicode-range',
      value:
        'U+0000-00FF, U+0131, U+0152-0153, U+02BB-02BC, U+02C6, U+02DA, U+02DC, U+0304, U+0308, U+0329, U+2000-206F, U+20AC, U+2122, U+2191, U+2193, U+2212, U+2215, U+FEFF, U+FFFD',
    },
  ],
  display: 'swap',
  variable: '--clh-font',
});
