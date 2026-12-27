import { readFile, writeFile, mkdir } from 'node:fs/promises'
import { resolve } from 'node:path'
import { createHash } from 'node:crypto'
import assert from 'node:assert/strict'
import { validateDataset, validateSeparateEvidence, status, dnsStatus, WHOIS, DNS, org, displayDate, derive, formatNumber, splitSources, domainPageSlug } from '../src/lib/dataset'
import { verifiedStaticIndex } from '../src/lib/search'

const dist=resolve('dist')
const site='https://edu-cn-roots.needhelp.icu'
const name='中国教育网根域名观察台'
const repo='https://github.com/xingwangzhe/edu-cn-roots'
const blog='https://xingwangzhe.fun/posts/whois-for-edu-cn/'
const bytes=await readFile(resolve(dist,'data/edu-cn-roots-whois-latest.json'))
const sha=createHash('sha256').update(bytes).digest('hex')
const dataset=validateDataset(JSON.parse(bytes.toString()))
const evidence=validateSeparateEvidence(JSON.parse(await readFile(resolve(dist,'data/cernic-registration-evidence-latest.json'),'utf8')),dataset.records)
const index=verifiedStaticIndex(JSON.parse(await readFile(resolve(dist,'data/directory-search-index.json'),'utf8')),dataset.count,sha)
assert(index,'Search index must describe the same snapshot')
const {renderHome}=await import('../dist-ssr/entry-server.js')
const template=await readFile(resolve(dist,'index.html'),'utf8')
const escape=(v:unknown)=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]!))
const json=(value:unknown)=>JSON.stringify(value).replace(/</g,'\\u003c')
const stats=derive(dataset.records)
const description='查询中国教育网 edu.cn 根域名的 CERNIC WHOIS 登记快照、DNS 观测与公开来源。收录 '+formatNumber(dataset.count)+' 条规范查询记录，其中 '+formatNumber(stats.registered)+' 条有登记返回。非官方实时注册库。'
const css=Array.from(template.matchAll(/<link\b[^>]*rel="stylesheet"[^>]*href="([^"]+)"[^>]*>/g),m=>m[1].replace(/^\.\//,''))
assert(css.length,'Missing built CSS')
const csp=template.match(/<meta http-equiv="Content-Security-Policy"[^>]*>/)?.[0]||''
const routes=new Map<string,string>()
const metadata=(title:string,desc:string,path:string,structured:unknown)=>[
 '<title>'+escape(title)+'</title>',
 '<meta name="description" content="'+escape(desc)+'">',
 '<meta name="robots" content="index, follow, max-snippet:-1, max-image-preview:large, max-video-preview:-1">',
 '<link rel="canonical" href="'+site+path+'">',
 ...Object.entries({'og:title':title,'og:description':desc,'og:url':site+path,'og:site_name':name,'og:type':'website','og:locale':'zh_CN'}).map(([key,value])=>'<meta property="'+key+'" content="'+escape(value)+'">'),
 '<meta name="twitter:card" content="summary">',
 '<meta name="twitter:title" content="'+escape(title)+'">',
 '<meta name="twitter:description" content="'+escape(desc)+'">',
 '<script type="application/ld+json">'+json(structured)+'</script>'
].join('\n')
const top='edu.cn 域名图谱 | '+name+' · CERNIC WHOIS'
const graph={'@context':'https://schema.org','@graph':[
 {'@type':'WebSite','@id':site+'/#website',name,url:site+'/',inLanguage:'zh-CN'},
 {'@type':'Dataset','@id':site+'/#dataset',name:'中国教育网 edu.cn 根域名 WHOIS 与 DNS 快照',description,url:site+'/',dateModified:dataset.updated,inLanguage:'zh-CN',creator:{'@type':'Person',name:'姓王者',url:'https://xingwangzhe.fun/'},isBasedOn:'https://www.nic.edu.cn/',sameAs:repo,keywords:['edu.cn','CERNIC','WHOIS','CERNET','DNS'],distribution:[{'@type':'DataDownload',encodingFormat:'application/json',contentUrl:site+'/data/edu-cn-roots-whois-latest.json'},{'@type':'DataDownload',encodingFormat:'text/csv',contentUrl:site+'/data/edu-cn-roots-whois-latest.csv'}]}
]}
const validDay=(s:string)=>/^\d{4}-\d{2}-\d{2}$/.test(s)?s:dataset.updated
const home=template.replace(/<title>[^<]*<\/title>/,()=>metadata(top,description,'/',graph)).replace(/<meta name="description"[^>]*>\s*/,'' ).replace('</head>','<meta name="snapshot-sha256" content="'+sha+'">\n</head>').replace('<div id="root"></div>',()=>'<div id="root">'+renderHome({initialDataset:dataset,initialEvidence:evidence,initialIndex:index})+'</div><noscript><p class="static-notice">JavaScript 已关闭，您仍可浏览完整的 <a href="./domains/">静态域名目录</a> 与每个域名详情。</p></noscript>')
assert(home.includes('浏览全部静态域名目录')&&!home.includes('读取快照中'))
await writeFile(resolve(dist,'index.html'),home)
routes.set('/',validDay(dataset.updated))

function breadcrumb(path:string,title:string,section?:string){
 const items=[{'@type':'ListItem',position:1,name:'首页',item:site+'/'}]
 if(section)items.push({'@type':'ListItem',position:2,name:'域名目录',item:site+'/domains/'})
 if(path!=='/')items.push({'@type':'ListItem',position:items.length+1,name:title,item:site+path})
 return {'@context':'https://schema.org','@graph':[{'@type':'WebPage','@id':site+path+'#page',name:title,url:site+path,inLanguage:'zh-CN',isPartOf:{'@id':site+'/#website'}},{'@type':'BreadcrumbList',itemListElement:items}]}
}
async function page(path:string,title:string,desc:string,body:string,lastmod=dataset.updated,section=false){
 assert(!routes.has(path)&&path.startsWith('/')&&path.endsWith('/'))
 const depth=path.split('/').filter(Boolean).length,prefix='../'.repeat(depth)
 const head=metadata(title,desc,path,breadcrumb(path,title,section?'domains':undefined))
 const html='<!doctype html><html lang="zh-CN"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="color-scheme" content="light dark">'+csp+head+'<link rel="icon" href="'+prefix+'favicon.svg">'+css.map(file=>'<link rel="stylesheet" href="'+prefix+file+'">').join('')+'<script defer src="'+prefix+'static-theme.js"></script></head><body><main class="static-page"><nav aria-label="面包屑"><a href="'+prefix+'">首页 · '+name+'</a><a href="'+prefix+'domains/">全部域名</a><a href="'+prefix+'evidence/">独立登记证据</a></nav>'+body+'<footer><p>公开历史快照，非官方实时登记信息。<a href="'+repo+'">数据仓库与来源</a> · <a href="'+blog+'">查询方法</a> · <a href="https://needhelp.icu/">needhelp.icu</a></p></footer></main></body></html>'
 const dir=resolve(dist,'.'+path)
 await mkdir(dir,{recursive:true})
 await writeFile(resolve(dir,'index.html'),html)
 routes.set(path,validDay(lastmod))
}
const rows=[...dataset.records].sort((a,b)=>a.root_domain.localeCompare(b.root_domain))
const pageSize=100,pages=Math.ceil(rows.length/pageSize)
const listPath=(n:number)=>n===1?'/domains/':'/domains/page/'+n+'/'
for(let n=1;n<=pages;n++){
 const route=listPath(n),prefix='../'.repeat(route.split('/').filter(Boolean).length)
 const chunk=rows.slice((n-1)*pageSize,n*pageSize)
 const nav='<nav class="static-pagination" aria-label="目录分页">'+Array.from({length:pages},(_,i)=>i+1).map(p=>p===n?'<strong aria-current="page">'+p+'</strong>':'<a href="'+prefix+listPath(p).slice(1)+'">'+p+'</a>').join(' ')+'</nav>'
 const table='<div class="static-table-wrap"><table><thead><tr><th>根域名</th><th>机构／名称</th><th>登记结果</th><th>DNS 观测</th><th>查询日期</th></tr></thead><tbody>'+chunk.map(r=>'<tr><td><a href="'+prefix+'domains/'+domainPageSlug(r.root_domain)+'/">'+r.root_domain+'</a></td><td>'+escape(org(r))+'</td><td>'+WHOIS[status(r)].label+'</td><td>'+DNS[dnsStatus(r)].label+'</td><td>'+escape(r.whois_queried||'未知')+'</td></tr>').join('')+'</tbody></table></div>'
 const title='edu.cn 根域名目录 · 第 '+n+' 页'
 await page(route,title+' | '+name,'第 '+n+' 页，共 '+pages+' 页；'+chunk[0].root_domain+' 至 '+chunk.at(-1)!.root_domain+' 的 CERNIC WHOIS 公开登记与 DNS 快照。','<h1>'+title+'</h1><p>共 '+formatNumber(rows.length)+' 条规范查询记录，每页 '+pageSize+' 条。此目录可在禁用 JavaScript 时阅读。</p>'+nav+table+nav)
}
const field=(label:string,value:unknown)=>'<dt>'+escape(label)+'</dt><dd>'+escape(value||'原始记录未提供')+'</dd>'
for(let i=0;i<rows.length;i++){
 const r=rows[i],domain=r.root_domain
 const title=domain+' WHOIS 登记与 DNS 观测'
 const desc=domain+' 的 CERNIC WHOIS 查询结果：'+WHOIS[status(r)].label+'；'+(r.whois_org_cn||r.whois_org_en?'登记机构：'+(r.whois_org_cn||r.whois_org_en)+'；':'')+'查询日期：'+(r.whois_queried||'未知')+'。DNS 观测：'+DNS[dnsStatus(r)].label+'。'
 const source='https://www.nic.edu.cn/cgi-bin/reg/otherobj?query='+domain
 const nearby='<nav aria-label="相邻域名">'+(i?'<a href="../'+domainPageSlug(rows[i-1].root_domain)+'/">上一条：'+rows[i-1].root_domain+'</a>':'')+(i+1<rows.length?'<a href="../'+domainPageSlug(rows[i+1].root_domain)+'/">下一条：'+rows[i+1].root_domain+'</a>':'')+'<a href="../../'+listPath(Math.floor(i/pageSize)+1).slice(1)+'">返回所在目录页</a></nav>'
 const body='<h1>'+title+'</h1><p>'+escape(desc)+'</p><section class="static-panel"><h2>CERNIC 登记快照</h2><dl>'+field('根域名',domain)+field('登记结果',WHOIS[status(r)].label)+field('查询日期',r.whois_queried)+field('中文登记机构',r.whois_org_cn)+field('英文登记机构',r.whois_org_en)+field('登记日期',r.whois_reg_date?displayDate(r.whois_reg_date):'')+field('登记网络名',r.whois_network_name)+field('登记名称服务器',r.whois_ns)+'</dl><p><a href="'+source+'">CERNIC 官方查询</a> · <a href="../../data/whois-json/'+domain+'.json">原始公开结构化记录（JSON）</a></p></section><section class="static-panel"><h2>独立 DNS 观测</h2><dl>'+field('状态',DNS[dnsStatus(r)].label)+field('A',r.A_records)+field('AAAA',r.AAAA_records)+field('NS',r.NS_records)+field('发现来源最近观测',r.source_last_observed)+'</dl><p>DNS 观测与 WHOIS 登记是不同证据，不表示当前站点在线。</p></section><section class="static-panel"><h2>发现来源</h2><dl>'+field('候选机构／记录名',r.organization_or_record_name)+field('来源',splitSources(r).join('\n'))+'</dl><p>未匹配不代表未注册或可注册。本站不推断缺失字段，不展示联系人或原始地址文本。</p></section>'+nearby
 await page('/domains/'+domainPageSlug(domain)+'/',title+' | '+name,desc,body,dataset.updated,true)
}
await page('/evidence/','独立登记证据 | '+name,'CERNIC 已明确登记但缺失规范字段的 '+evidence.count+' 条独立证据，不计入规范数据集。','<h1>独立登记证据</h1><p>下列 '+evidence.count+' 个根域有明确登记证据，但字段不完整，不与规范记录混合统计。</p><ul>'+evidence.records.map(r=>'<li><strong>'+r.root_domain+'</strong> · <a href="'+escape(r.source_url)+'">CERNIC 查询</a></li>').join('')+'</ul><p><a href="../data/cernic-registration-evidence-latest.json">下载独立证据 JSON</a></p>')
await writeFile(resolve(dist,'static-theme.js'),"(()=>{const m=matchMedia('(prefers-color-scheme: dark)');const apply=()=>{let t='system';try{t=localStorage.getItem('edu-cn-dashboard-theme')||'system'}catch{}document.documentElement.classList.toggle('dark',t==='dark'||(t==='system'&&m.matches))};apply();m.addEventListener('change',apply)})();\n")
// IndexNow ownership proof is a public, purpose-specific verification file.
 // Keep the value out of source control and only emit it into release artifacts.
 const indexNowKey=process.env.INDEXNOW_KEY?.trim()
 if(indexNowKey){
   assert(/^[a-f0-9]{32,128}$/.test(indexNowKey),'Invalid IndexNow key')
   await writeFile(resolve(dist,indexNowKey+'.txt'),indexNowKey)
 }
await writeFile(resolve(dist,'robots.txt'),'User-agent: *\nAllow: /\nSitemap: '+site+'/sitemap.xml\n')
await writeFile(resolve(dist,'sitemap.xml'),'<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n'+[...routes].map(([path,date])=>'<url><loc>'+escape(site+path)+'</loc><lastmod>'+escape(date)+'</lastmod></url>').join('\n')+'\n</urlset>\n')
// Check every output, not just the homepage or sitemap count.
assert.equal(routes.size,rows.length+pages+2)
for(const route of routes.keys()){
 const html=await readFile(resolve(dist,'.'+route,'index.html'),'utf8')
 assert(html.includes('<link rel="canonical" href="'+site+route+'">'),route)
 assert(html.includes('<h1'),route)
 assert(!html.includes('name="robots" content="noindex'),route)
}
console.log('Static HTML verified:',routes.size,'canonical routes;',rows.length,'domain pages;',pages,'directory pages; robots and sitemap cover every route.')
