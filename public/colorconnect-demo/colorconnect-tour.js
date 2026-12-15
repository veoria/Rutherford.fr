// Serve this module next to index.html on the same origin as the host page.
const endpoint=new URL('view',import.meta.url)
const languages=new Set(['fr','de','en','it','es','pt','pt-br','pl','zh','th'])
function language(name) {
 const code=(name||'').trim().toLowerCase().replaceAll('_','-')
 const primary=code==='pt-br'?code:code.split('-')[0]
 return languages.has(primary)?primary:'en'
}
class Tour extends HTMLElement {
 static observedAttributes=['lang','data-role']
 connectedCallback() {
  if(this.frame)return
  this.style.display='block'
  this.style.minHeight='320px'
  this.watch=new MutationObserver(()=>this.refresh())
  this.watch.observe(document.documentElement,{attributes:true,attributeFilter:['lang']})
  this.near=new IntersectionObserver(events=>{
   if(!events.some(e=>e.isIntersecting))return
   this.near.disconnect()
   this.mount()
  },{rootMargin:'350px 0px'})
  this.near.observe(this)
 }
 attributeChangedCallback(){this.refresh()}
 disconnectedCallback(){
  for(const obs of [this.near,this.watch,this.resize])obs?.disconnect()
  this.frame?.remove()
  this.frame=null
  this.last=''
 }
 mount(){
  if(!this.isConnected||this.frame)return
  const f=this.frame=document.createElement('iframe')
  f.title=this.getAttribute('aria-label')||'ColorConnect'
  f.style.cssText='display:block;width:100%;height:800px;border:0;max-width:none;'
  f.addEventListener('load',()=>{
   this.resize?.disconnect()
   const doc=f.contentDocument,m=doc?.querySelector('main')
   if(!m||!doc.querySelector('#teams,#color'))return
   const measure=()=>{const h=Math.ceil(m.getBoundingClientRect().height)
    if(h>0&&parseInt(f.style.height)!==h)f.style.height=h+'px'}
   this.resize=new ResizeObserver(measure)
   this.resize.observe(m)
   measure()
  })
  this.refresh()
  this.append(f)
 }
 refresh(){
  if(!this.frame)return
  const url=new URL(endpoint)
  url.searchParams.set('lang',language(this.lang||document.documentElement.lang))
  url.searchParams.set('embed',this.dataset.view==='analyses'?'analyses':'metiers')
  const params=new URLSearchParams(location.search)
  for(const key of (this.dataset.view==='analyses'?['vue','tirage']:['role'])){
   const value=params.get(key)||this.dataset[key]
   if(value && /^[a-z-]+$/.test(value))url.searchParams.set(key,value)
  }
  if(this.last===url.href)return
  this.last=url.href
  this.frame.src=url.href
 }
}
if(!customElements.get('colorconnect-tour'))customElements.define('colorconnect-tour',Tour)
