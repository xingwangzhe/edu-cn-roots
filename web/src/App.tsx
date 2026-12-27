import { useEffect,useMemo,useState,useDeferredValue,lazy,Suspense,useLayoutEffect,useRef } from 'react'
import { ArrowUpRight, ChevronLeft, ChevronRight, Database, Download, Globe2, Search, ShieldCheck, CalendarDays, Network, CircleAlert, SlidersHorizontal, MapPin, ChartNoAxesCombined, RefreshCw, Moon, Sun, Monitor, X } from 'lucide-react'
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Table,TableHeader,TableBody,TableHead,TableRow,TableCell } from '@/components/ui/table'
import { Skeleton } from '@/components/ui/skeleton'
import { Select, SelectTrigger, SelectValue, SelectContent, SelectItem } from '@/components/ui/select'
import { WHOIS,DNS,status,dnsStatus,derive,registrationYear,filterRows,defaultFilters,org,compactSource,formatNumber,validateDataset,validateSeparateEvidence,domainPageSlug } from '@/lib/dataset'
import type { Dataset,Filters,Row,RegistrationEvidence } from '@/lib/dataset'
import {createDirectorySearch,verifiedStaticIndex} from '@/lib/search'
import type {StaticDirectoryIndex} from '@/lib/search'
const Charts=lazy(()=>import('./Charts'))
const Detail=lazy(()=>import('./Detail'))
import './App.css'
const base='./'
type ThemeMode='system'|'light'|'dark'
const themes=[{value:'system',label:'系统'},{value:'light',label:'浅色'},{value:'dark',label:'深色'}] as const
const THEME_KEY='edu-cn-dashboard-theme'
type Option={value:string;label:string}
function SelectField({label,value,options,onChange}:{label:string;value:string;options:Option[];onChange:(v:string)=>void}){
 return <label className="filter-field"><span>{label}</span><select aria-label={label} className="filter-select" value={value} onChange={e=>onChange(e.target.value)}>{options.map(x=><option value={x.value} key={x.value}>{x.label}</option>)}</select></label>
}
function SearchHighlight({text,query}:{text:string;query:string}){
 const terms=query.trim().split(/\s+/).filter(Boolean).slice(0,12)
 if(!terms.length)return <>{text}</>
 const escaped=terms.map(v=>v.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')).join('|')
 const matcher=new RegExp('('+escaped+')','giu')
 return <>{text.split(matcher).map((part,i)=>i%2?<mark className="search-match" key={i}>{part}</mark>:part)}</>
}
function StatusBadge({item}:{item:{label:string;color:string}}){return <Badge variant="outline" className="state-badge">{item.label}</Badge>}
function Metric({label,value,subtitle,icon:Icon}:{label:string;value:number;subtitle:string;icon:typeof Database}){
 return <Card className="metric-card"><CardContent className="metric-content"><div className="metric-top"><span>{label}</span><span className="metric-icon"><Icon size={20}/></span></div><b>{formatNumber(value)}</b><p>{subtitle}</p></CardContent></Card>
}
export type AppProps={initialDataset?:Dataset;initialEvidence?:RegistrationEvidence;initialIndex?:StaticDirectoryIndex|null}
function App({initialDataset,initialEvidence,initialIndex}:AppProps) {
 const [dataset,setDataset]=useState<Dataset|null>(initialDataset??null),[evidence,setEvidence]=useState<RegistrationEvidence|null>(initialEvidence??null),[error,setError]=useState(''),[reload,setReload]=useState(0)
 const [filters,setFilters]=useState<Filters>(defaultFilters),[page,setPage]=useState(1),[pageSize,setPageSize]=useState(20),[sort,setSort]=useState('relevance'),[detail,setDetail]=useState<Row|null>(null)
 const [advanced,setAdvanced]=useState(false)
 const [jump,setJump]=useState('1')
 const [staticSearch,setStaticSearch]=useState<StaticDirectoryIndex|null>(initialIndex??null)
 const [theme,setTheme]=useState<ThemeMode>('system')
 const themeReady=useRef(false)
 const [mounted,setMounted]=useState(false)
 useEffect(()=>setMounted(true),[])
 useLayoutEffect(()=>{
   if(!themeReady.current){themeReady.current=true;const saved=localStorage.getItem(THEME_KEY);if(saved==='light'||saved==='dark'){setTheme(saved);if(saved!==theme)return}}
   const media=window.matchMedia('(prefers-color-scheme: dark)')
   const apply=()=>document.documentElement.classList.toggle('dark',theme==='dark'||(theme==='system'&&media.matches))
   apply();localStorage.setItem(THEME_KEY,theme)
   if(theme==='system')media.addEventListener('change',apply)
   return()=>media.removeEventListener('change',apply)
 },[theme])
 const deferredQuery=useDeferredValue(filters.query)
 const queryInput=useRef<HTMLInputElement>(null)
 const resultsRegion=useRef<HTMLDivElement>(null)
 useEffect(()=>{
   const onKey=(event:KeyboardEvent)=>{
     const target=event.target as HTMLElement|null
     if(event.isComposing||target?.closest('input,textarea,select,[contenteditable], [role=dialog]'))return
     if((event.key.toLowerCase()==='k'&&(event.ctrlKey||event.metaKey))||event.key==='/'){event.preventDefault();queryInput.current?.focus();queryInput.current?.scrollIntoView({block:'center',behavior:'instant'})}
   }; window.addEventListener('keydown',onKey);return()=>window.removeEventListener('keydown',onKey)
 },[])
 useEffect(()=>{
   if(initialDataset&&reload===0)return
   const ctl=new AbortController()
   const get=(file:string)=>fetch(base+'data/'+file,{signal:ctl.signal,cache:'no-store'}).then(r=>{if(!r.ok)throw new Error('无法读取数据快照 ('+r.status+')');return r})
   const indexPromise=get('directory-search-index.json').then(r=>r.json()).catch(()=>null)
   Promise.all([get('edu-cn-roots-whois-latest.json').then(r=>r.arrayBuffer()),get('cernic-registration-evidence-latest.json').then(r=>r.json())]).then(async ([bytes,appendix])=>{
     const data=validateDataset(JSON.parse(new TextDecoder().decode(bytes)))
     if(ctl.signal.aborted)return
     setEvidence(validateSeparateEvidence(appendix,data.records));setStaticSearch(null);setDataset(data);setError('')
     // Fetch the prebuilt fuzzy index in parallel without delaying the exact
     // directory or charts. Reject mismatched snapshots after rolling deployments.
     const raw=await indexPromise
     if(ctl.signal.aborted||!raw||!crypto.subtle)return
     try{const digest=await crypto.subtle.digest('SHA-256',bytes);if(!ctl.signal.aborted)setStaticSearch(verifiedStaticIndex(raw,data.count,Array.from(new Uint8Array(digest),x=>x.toString(16).padStart(2,'0')).join('')))}catch{/* Exact search remains available. */}
   }).catch(e=>{if(e.name!=='AbortError')setError(e.message||'数据载入失败')})
   return()=>ctl.abort()
 },[reload,initialDataset])
 const rows=useMemo(()=>dataset?.records||[],[dataset])
 const stats=useMemo(()=>derive(rows),[rows])
 const searchIndex=useMemo(()=>createDirectorySearch(rows,staticSearch),[rows,staticSearch])
 const facetRows=useMemo(()=>filterRows(rows,{...filters,query:''}),[rows,filters.whois,filters.dns,filters.year,filters.source,filters.queryDate,filters.orgKind,filters.ns])
 const searchResult=useMemo(()=>searchIndex.search(deferredQuery,facetRows),[searchIndex,deferredQuery,facetRows])
 const filtered=useMemo(()=>{
   const found=searchResult.rows
   if(sort==='relevance'&&deferredQuery.trim())return found
   return [...found].sort((a,b)=>sort==='newest'?(b.whois_queried||'').localeCompare(a.whois_queried||'')||a.root_domain.localeCompare(b.root_domain):sort==='registration'?(b.whois_reg_date||'').localeCompare(a.whois_reg_date||'')||a.root_domain.localeCompare(b.root_domain):sort==='organization'?org(a).localeCompare(org(b),'zh-CN')||a.root_domain.localeCompare(b.root_domain):a.root_domain.localeCompare(b.root_domain))
 },[searchResult,deferredQuery,sort])
 const pages=Math.max(1,Math.ceil(filtered.length/pageSize)),cur=Math.min(page,pages),shown=filtered.slice((cur-1)*pageSize,cur*pageSize)
 useEffect(()=>{const container=resultsRegion.current?.querySelector('[data-slot="table-container"]');if(container)container.scrollTop=0},[cur,deferredQuery,pageSize,sort])
 function navigatePage(next:number){setPage(Math.max(1,Math.min(pages,next)));if(window.matchMedia('(max-width:760px)').matches)resultsRegion.current?.scrollIntoView({block:'start',behavior:'instant'})}
 useEffect(()=>setJump(String(cur)),[cur])
 const activeFilters=Object.entries(filters).filter(([k,v])=>k==='query'?v.trim()!=='' : v!=='all').length
 const registered=stats.registered
 const positive=stats.dns.get('positive')||0
 const knownDates=rows.filter(r=>registrationYear(r)).length
 const pct=(n:number)=>rows.length?(100*n/rows.length).toFixed(1)+'%':'0%'
 function update<K extends keyof Filters>(k:K,v:Filters[K]){setFilters(f=>({...f,[k]:v}));setPage(1)}
 function reset(){setFilters(defaultFilters);setPage(1);setSort('relevance')}
 const opts=(map:Map<string,number>,label='全部')=>[{value:'all',label},...[...map.entries()].sort((a,b)=>b[1]-a[1]).map(([value,n])=>({value,label:value+'（'+n+'）'}))]
 const sourceOpts=[{value:'all',label:'全部来源'},...[...stats.sources].sort((a,b)=>b[1]-a[1]).map(([value,n])=>({value,label:compactSource(value)+'（'+n+'）'}))]
 return <div className="app-shell">
 <header className="topbar"><div className="topbar-inner">
   <a href="#top" className="brand"><span className="brand-icon"><Globe2 size={23}/></span><span><strong>edu.cn 域名图谱</strong><small>CERNIC WHOIS · ROOT DOMAINS</small></span></a>
   <nav aria-label="页面导航"><a href="#overview" className="nav-link"><ChartNoAxesCombined size={16}/> 数据概览</a><a href="#directory" className="nav-link"><Search size={16}/> 域名检索</a></nav>
   <div className="topbar-actions"><Select items={themes.map(x=>({...x}))} value={theme} onValueChange={v=>{if(v==='system'||v==='light'||v==='dark')setTheme(v)}}><SelectTrigger aria-label="主题模式" className="theme-trigger">{theme==='system'?<Monitor size={15}/>:theme==='light'?<Sun size={15}/>:<Moon size={15}/>}<SelectValue/></SelectTrigger><SelectContent>{themes.map(option=><SelectItem key={option.value} value={option.value}>{option.label}</SelectItem>)}</SelectContent></Select><a className="repo-link" href="https://github.com/xingwangzhe/edu-cn-roots" target="_blank" rel="noopener noreferrer">GitHub <ArrowUpRight size={15}/></a></div>
 </div></header>
 <main id="top" className="main">
 <section className="hero" id="overview">
   <div className="hero-content">
     <div className="eyebrow">公开数据集 · CERNIC 登记快照</div>
     <h1>中国教育网根域名观察台</h1>
     <p>探索 <b>.edu.cn</b> 下直接一级根域的登记证据、域名解析和发现来源。每一条记录均来自 CERNIC 的实际查询快照。</p>
     <div className="hero-footer"><Badge variant="outline" className="hero-badge"><ShieldCheck size={14}/> CERNIC，不是 ICANN WHOIS</Badge><span><CalendarDays size={15}/> {dataset?.updated||'读取快照中'}</span></div>
   </div>
   <div className="hero-aside">

     <div className="hero-download"><a href={base+'data/edu-cn-roots-whois-latest.csv'} download><Download size={16}/> CSV</a><a href={base+'data/edu-cn-roots-whois-latest.json'} download><Download size={16}/> JSON</a></div>
   </div>
 </section>
 {error?<Card className="dashboard-card error-card"><CardContent><CircleAlert size={24}/><div><h3>无法读取当前数据</h3><p>{error}。请重新构建真实数据快照，不会显示虚构统计。</p></div><Button onClick={()=>{setError('');setReload(r=>r+1)}}><RefreshCw size={15}/> 重试</Button></CardContent></Card>:
 !dataset?<div className="loading-grid">{Array.from({length:8},(_,i)=><Skeleton className="h-40 w-full" key={i}/>)}</div>:<>
 <section className="metric-grid" aria-label="数据总览">
  <Metric label="WHOIS 查询记录" value={rows.length} subtitle="唯一 edu.cn 根域（含未匹配）" icon={Database}/>
  <Metric label="有登记返回的域名" value={registered} subtitle={pct(registered)+' · 完整 + 中文登记状态'} icon={ShieldCheck}/>
  <Metric label="DNS 有记录证据" value={positive} subtitle={pct(positive)+' · 非实时在线率'} icon={Network}/>
  <Metric label="明确注册日期" value={knownDates} subtitle={pct(knownDates)+' · 其余返回未知'} icon={CalendarDays}/>
 </section>
 {evidence&&evidence.count>0&&<div className="evidence-note" aria-label="独立登记证据附表"><div><strong>登记结果独立口径</strong><p><b>{formatNumber(rows.length)}</b> 条规范 WHOIS 查询记录（其中 <b>{formatNumber(stats.whois.get('not_found')||0)}</b> 条明确未匹配），另有 <b>{formatNumber(evidence.count)}</b> 个已明确登记但缺字段的根域，仅保留证据附表，不计入本页规范记录和图表。</p></div><a className="external-button" href={base+'data/cernic-registration-evidence-latest.json'} target="_blank" rel="noopener noreferrer">查看登记证据附表 <ArrowUpRight size={15}/></a></div>}
 <div className="section-heading"><div><div className="section-kicker">ANALYTICS</div><h2>全量快照统计</h2><p>以实际 {formatNumber(rows.length)} 条查询记录计算，按登记字段与 DNS 观测证据分别统计。</p></div><Badge variant="outline" className="section-tag">Schema {dataset.schema_version}</Badge></div>
 {mounted?<Suspense fallback={<div className="loading-grid"><Skeleton className="h-52 w-full"/><Skeleton className="h-52 w-full"/></div>}><Charts rows={rows}/></Suspense>:<section className="static-stats" aria-label="统计摘要"><h3>登记与 DNS 观测分布</h3><ul>{Object.entries(WHOIS).map(([key,value])=><li key={key}>{value.label}：{formatNumber(stats.whois.get(key as keyof typeof WHOIS)||0)}</li>)}</ul><ul>{Object.entries(DNS).map(([key,value])=><li key={key}>{value.label}：{formatNumber(stats.dns.get(key as keyof typeof DNS)||0)}</li>)}</ul></section>}
 <section className="directory" id="directory">
  <div className="section-heading"><div><div className="section-kicker">DIRECTORY</div><h2>根域名检索</h2><p>按域名、机构、网络名、发现来源、DNS 字段或日期精确检索；无精确结果时支持相似名称建议。联系信息不加入索引。</p></div><Badge variant="outline" className="section-tag">共 {formatNumber(rows.length)} 条</Badge></div>
  <Card className="dashboard-card directory-card">
   <CardHeader className="directory-header"><CardTitle>域名目录</CardTitle><CardDescription>点击根域名查看已公开的登记原文及独立 DNS 证据。 <a className="static-link" href="./domains/">浏览全部静态域名目录</a></CardDescription></CardHeader>
   <CardContent>
    <div className="search-line"><div className="search-input"><Search size={19}/><Input ref={queryInput} type="search" aria-label="搜索域名或机构" placeholder="输入域名、机构、网络名、NS、来源…" value={filters.query} onChange={e=>update('query',e.target.value)} className="search-box"/>{filters.query?<button className="search-clear" aria-label="清空关键词" onClick={()=>{update('query','');queryInput.current?.focus()}}><X size={16}/></button>:<kbd className="search-shortcut" aria-hidden="true">/</kbd>}</div><Button variant={advanced?'default':'outline'} onClick={()=>setAdvanced(!advanced)}><SlidersHorizontal size={17}/> 更多筛选</Button><Button variant="ghost" onClick={reset} disabled={!activeFilters}>清除 {activeFilters?activeFilters:''}</Button></div>
    <div className="filters-basic">
     <SelectField label="登记结果" value={filters.whois} onChange={v=>update('whois',v as Filters['whois'])} options={[{value:'all',label:'全部登记结果'},...Object.entries(WHOIS).map(([value,v])=>({value,label:v.label}))]}/>
     <SelectField label="DNS 状态" value={filters.dns} onChange={v=>update('dns',v as Filters['dns'])} options={[{value:'all',label:'全部 DNS 状态'},...Object.entries(DNS).map(([value,v])=>({value,label:v.label}))]}/>
     <SelectField label="排序" value={sort} onChange={v=>{setSort(v);setPage(1)}} options={[{value:'relevance',label:'相关度（无关键词时 A–Z）'},{value:'domain',label:'域名 A–Z'},{value:'newest',label:'查询日期（新到旧）'},{value:'registration',label:'注册日期（新到旧）'},{value:'organization',label:'机构名称'}]}/>
    </div>
    {advanced&&<div className="advanced-filters">
     <SelectField label="注册年份" value={filters.year} onChange={v=>update('year',v)} options={[{value:'all',label:'全部年份'},{value:'unknown',label:'未知'},...[...stats.years.keys()].filter(Boolean).sort().map(value=>({value,label:value}))]}/>
     <SelectField label="查询日期" value={filters.queryDate} onChange={v=>update('queryDate',v)} options={opts(stats.queries,'全部日期')}/>
     <SelectField label="发现来源" value={filters.source} onChange={v=>update('source',v)} options={sourceOpts}/>
     <SelectField label="机构名称类型" value={filters.orgKind} onChange={v=>update('orgKind',v)} options={opts(stats.organizations,'全部机构类型')}/>
     <SelectField label="登记 NS" value={filters.ns} onChange={v=>update('ns',v)} options={[{value:'all',label:'全部 NS 状态'},{value:'present',label:'有登记 NS'},{value:'missing',label:'未返回登记 NS'}]}/>
    </div>}
    <div className="results-meta" aria-live="polite"><span><b>{formatNumber(filtered.length)}</b> 条{searchResult.fuzzy?'相似结果（无精确匹配）':'匹配'}{activeFilters>0?' · 已应用 '+activeFilters+' 项筛选':''}</span><label>每页 <select className="filter-select compact-select" value={pageSize} aria-label="每页行数" onChange={e=>{setPageSize(Number(e.target.value));setPage(1)}}>{[20,50,100].map(n=><option key={n}>{n}</option>)}</select></label></div>
    <div ref={resultsRegion} className="directory-results" aria-busy={filters.query!==deferredQuery}>
    {shown.length?<>
      <div className="desktop-table"><Table containerProps={{tabIndex:0,role:'region','aria-label':'域名结果表（可滚动）'}}><TableHeader><TableRow><TableHead>根域名</TableHead><TableHead>机构／名称</TableHead><TableHead>WHOIS 结果</TableHead><TableHead>DNS 证据</TableHead><TableHead>查询日期</TableHead><TableHead>详情</TableHead></TableRow></TableHeader>
      <TableBody>{shown.map(row=><TableRow key={row.root_domain}>
       <TableCell><a className="domain-button" href={'./domains/'+domainPageSlug(row.root_domain)+'/'} onClick={e=>{if(!e.ctrlKey&&!e.metaKey&&!e.shiftKey&&!e.altKey){e.preventDefault();setDetail(row)}}}><SearchHighlight text={row.root_domain} query={searchResult.fuzzy?'':deferredQuery}/></a></TableCell>
       <TableCell className="org-cell" title={org(row)}><SearchHighlight text={org(row)} query={searchResult.fuzzy?'':deferredQuery}/></TableCell>
       <TableCell><StatusBadge item={WHOIS[status(row)]}/></TableCell><TableCell><StatusBadge item={DNS[dnsStatus(row)]}/></TableCell>
       <TableCell className="date-cell">{row.whois_queried||'未知'}</TableCell>
       <TableCell><Button variant="ghost" size="sm" onClick={()=>setDetail(row)} aria-label={'查看 '+row.root_domain}>查看 <ArrowUpRight size={14}/></Button></TableCell>
      </TableRow>)}</TableBody></Table></div>
      <div className="mobile-list">{shown.map(row=><a key={row.root_domain} className="mobile-row" href={'./domains/'+domainPageSlug(row.root_domain)+'/'} onClick={e=>{if(!e.ctrlKey&&!e.metaKey&&!e.shiftKey&&!e.altKey){e.preventDefault();setDetail(row)}}}>
        <div className="mobile-row-heading"><strong><SearchHighlight text={row.root_domain} query={searchResult.fuzzy?'':deferredQuery}/></strong><ArrowUpRight size={17}/></div><div className="mobile-org"><MapPin size={14}/><span><SearchHighlight text={org(row)} query={searchResult.fuzzy?'':deferredQuery}/></span></div><div className="mobile-row-bottom"><StatusBadge item={WHOIS[status(row)]}/><StatusBadge item={DNS[dnsStatus(row)]}/><time>{row.whois_queried}</time></div>
       </a>)}</div>
    </>:<div className="empty-results"><Search size={32}/><strong>没有匹配的域名</strong><p>尝试替换关键词或清除筛选条件。</p><Button variant="outline" onClick={reset}>清除筛选</Button></div>}
    </div>
    <div className="pagination"><span>第 {cur} / {pages} 页 · {shown.length?((cur-1)*pageSize+1)+'–'+((cur-1)*pageSize+shown.length):'0'} 条</span><div><Button variant="outline" size="sm" disabled={cur<=1} onClick={()=>navigatePage(cur-1)}><ChevronLeft size={16}/> 上一页</Button><Button variant="outline" size="sm" disabled={cur>=pages} onClick={()=>navigatePage(cur+1)}>下一页 <ChevronRight size={16}/></Button><form className="page-jump" onSubmit={e=>{e.preventDefault();const n=Number(jump);if(Number.isSafeInteger(n))navigatePage(n)}}><Input type="number" min={1} max={pages} step={1} value={jump} onChange={e=>setJump(e.target.value)} aria-label="跳转页码" className="page-jump-input"/><Button variant="outline" size="sm" type="submit" disabled={!jump||Number(jump)<1||Number(jump)>pages}>跳转</Button></form></div></div>
   </CardContent>
  </Card>
 </section>
 </>}
 <section className="static-stats" aria-labelledby="about-dataset"><h2 id="about-dataset">关于 edu.cn WHOIS 数据</h2><p>本项目整理中国教育和科研计算机网（CERNET）下直接一级 edu.cn 根域名，使用 CERNIC 查询登记结果，并独立记录 DNS 观测。非官方注册数据库，也不是实时 WHOIS。未匹配不代表域名可注册，DNS 状态不代表网站可访问。</p><p><a className="static-link" href="./domains/">全部域名详情</a> · <a className="static-link" href="./evidence/">独立登记证据</a> · <a className="static-link" href="https://needhelp.icu/">needhelp.icu</a> · <a className="static-link" href="https://xingwangzhe.fun/posts/whois-for-edu-cn/">查询方法与来源说明</a></p></section>
 <footer className="footer"><div><Globe2 size={20}/><strong>edu-cn-roots</strong></div><p>数据来自 CERNIC 公开查询结果及公开发现来源。非官方注册库，不能用来证明域名可注册。DNS 与登记时间独立，个人联系人不参与聚合。</p><a href="https://github.com/xingwangzhe/edu-cn-roots" target="_blank" rel="noopener noreferrer">查看仓库 <ArrowUpRight size={14}/></a></footer>
 </main>
 {detail&&<Suspense fallback={null}><Detail key={detail.root_domain} row={detail} onClose={()=>setDetail(null)}/></Suspense>}
 </div>
}
export default App
