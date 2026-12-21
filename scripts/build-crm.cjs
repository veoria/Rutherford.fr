// Static app shell only. The client never bundles a CRM export.
const esbuild = require('esbuild');
const fs = require('node:fs');
fs.mkdirSync('public/internal-crm', { recursive: true });
esbuild.buildSync({
  entryPoints: { main: 'crm-ui/main.jsx', team: 'crm-ui/team-workspace.jsx' },
  outdir: 'public/internal-crm',
  bundle: true,
  external: ['./inter.woff2'],
  minify: true,
  jsx: 'automatic',
  platform: 'browser',
  target: 'es2020',
  define: { 'process.env.NODE_ENV': '"production"' },
  legalComments: 'eof',
});
fs.copyFileSync('lib/fonts/inter-latin.woff2', 'public/internal-crm/inter.woff2');
