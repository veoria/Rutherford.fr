// Run with Node 20+ against a running site. Canonicals always use rutherford.fr.
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'

const origin = process.argv[2] || 'https://rutherford.fr'
const copy = JSON.parse(await readFile(new URL('../components/colorconnect-tour.json', import.meta.url)))
const paths = Object.keys(copy).map(lang => [lang, (lang === 'en' ? '' : '/' + lang) + '/colorconnect'])
const canonical = path => 'https://rutherford.fr' + path

async function page(path) {
  const response = await fetch(new URL(path, origin), { redirect: 'manual', signal: AbortSignal.timeout(25000) })
  assert.equal(response.status, 200, path)
  return response
}

const sitemap = await (await page('/sitemap.xml')).text()
const urls = [...sitemap.matchAll(/<loc>(.*?)<\/loc>/g)].map(match => match[1])
assert.equal(new Set(urls).size, urls.length, 'Duplicate URL in sitemap')
assert(!urls.some(url => url.includes('/colorconnect-demo/')))
for (const [lang, path] of paths) {
  const url = canonical(path)
  assert(urls.includes(url), 'Missing sitemap entry for ' + url)
  const response = await page(path)
  const html = await response.text()
  const head = html.split('</head>')[0]
  assert(head.includes('lang="' + lang + '"'), path)
  assert(head.includes('rel="canonical" href="' + url + '"'), path)
  assert(head.includes('property="og:url" content="' + url + '"'), path)
  assert(!/<meta name="robots"[^>]+noindex/i.test(head), path)
  for (const [code, other] of [...paths, ['x-default', '/colorconnect']]) {
    assert(head.toLowerCase().includes('hreflang="' + code + '" href="' + canonical(other) + '"'), path + ' → ' + code)
  }
  const visible = html.replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, '')
  assert(visible.includes('Néroli') && visible.includes('120') && visible.includes('DeltaOne'), path)
  const graph = [...html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)]
    .flatMap(m => JSON.parse(m[1])['@graph'] || [])
  const web = graph.find(n => n['@type'] === 'WebPage' && n.url === url && n.inLanguage === lang)
  assert(web && graph.some(n => n['@type'] === 'SoftwareApplication' && n['@id'] === web.mainEntity['@id']), path)
}
assert.match((await page('/colorconnect-demo/view')).headers.get('x-robots-tag') || '', /noindex/i)
console.log('Verified', paths.length, 'ColorConnect locales and', urls.length, 'distinct sitemap entries')
