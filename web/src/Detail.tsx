import { useEffect,useState } from 'react'
import { ArrowUpRight, FileText, ShieldCheck } from 'lucide-react'
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { Badge } from '@/components/ui/badge'
import { DOMAIN, WHOIS, DNS, displayDate, dnsStatus, safeDetailPath, status } from '@/lib/dataset'
import type { Row,Detail as DetailRecord } from '@/lib/dataset'

const base=import.meta.env.BASE_URL
function Field({label,value}:{label:string;value:string|null|undefined}) {
 return <div className="detail-field"><dt>{label}</dt><dd>{value?.trim()||<span className="text-muted-foreground">未知／未记录</span>}</dd></div>
}
function Block({title,children}:{title:string;children:React.ReactNode}) {
 return <section className="detail-block"><h3>{title}</h3><div>{children}</div></section>
}
function safeURLs(text:string):string[] {
 const matches=text.match(/https?:\/\/[^\s;，。<>]+/g)||[]
 return [...new Set(matches.map(s=>s.replace(/[),。.;]+$/,'')).filter(s=>{try{const u=new URL(s);return ['https:','http:'].includes(u.protocol)&&!u.username&&!u.password}catch{return false}}))]
}
export default function Detail({row,onClose}:{row:Row|null;onClose:()=>void}) {
 const [detail,setDetail]=useState<DetailRecord|null>(null),[error,setError]=useState('')
 const domain=row?.root_domain
 useEffect(()=>{
  if(!domain)return
  const ctl=new AbortController()
  fetch(base+safeDetailPath(domain),{signal:ctl.signal}).then(r=>{if(!r.ok)throw new Error('明细数据不可用');return r.json()}).then((r:DetailRecord)=>{
    if(r.root_domain!==domain||r.schema_version!=='2.0'||!DOMAIN.test(r.root_domain))throw new Error('记录标识校验失败')
    setDetail(r);setError('')
  }).catch(e=>{if(e.name!=='AbortError'){setError(String(e.message));setDetail(null)}})
  return()=>ctl.abort()
 },[domain])
 if(!row)return null
 const d=detail?.root_domain===domain?detail:null
 const reg=WHOIS[status(row)],dns=DNS[dnsStatus(row)]
 const urls=safeURLs(row.collected_from||'')
 return <Dialog open={!!row} onOpenChange={x=>{if(!x)onClose()}}>
   <DialogContent className="detail-dialog sm:max-w-3xl" aria-describedby="detail-desc">
     <DialogHeader className="detail-header">
       <Badge variant="outline" className="w-fit">{reg.label}</Badge>
       <DialogTitle className="font-mono text-xl break-all">{row.root_domain}</DialogTitle>
       <DialogDescription id="detail-desc">CERNIC 登记查询日期 {displayDate(row.whois_queried)} · DNS 证据分开记录</DialogDescription>
     </DialogHeader>
     <div className="detail-scroll" role="region" aria-label="登记详情内容（可滚动）" tabIndex={0}>
     <div className="detail-actions">
       <a className="external-button" href={'https://www.nic.edu.cn/cgi-bin/reg/otherobj?query='+encodeURIComponent(row.root_domain)} target="_blank" rel="noopener noreferrer"><ArrowUpRight size={15}/> CERNIC 查询原站</a>
       <a className="external-button" href={base+safeDetailPath(row.root_domain)} target="_blank" rel="noopener noreferrer"><FileText size={15}/> 本条 JSON</a>
     </div>
     <Block title="登记身份 · WHOIS">
       <dl className="detail-grid">
         <Field label="中文机构名" value={row.whois_org_cn}/><Field label="英文机构名" value={row.whois_org_en}/><Field label="登记网络名" value={row.whois_network_name}/><Field label="注册日期" value={displayDate(row.whois_reg_date)}/><Field label="登记域名（原文大小写）" value={d?.domain_name}/><Field label="查询日期" value={row.whois_queried}/>
         <Field label="CERNIC 返回状态" value={row.CERNIC_WHOIS_status}/><Field label="数据集参考名称（非登记证明）" value={row.organization_or_record_name}/>
       </dl>
       <dl className="detail-grid"><Field label="登记名称服务器（WHOIS 原文）" value={row.whois_ns}/></dl>
       {d?.nameservers?.length? <ul className="nameserver-list">{d.nameservers.map((ns,i)=><li key={i}><code>{ns.host}</code><span>{(ns.addresses?.length?ns.addresses:[ns.ip,ns.ipv6].filter(Boolean)).join(' · ')||'未返回地址'}</span></li>)}</ul>:null}
     </Block>
     <Block title="DNS 解析观测 · 与登记独立">
       <Badge variant="outline">{dns.label}</Badge>
       <dl className="detail-grid"><Field label="解析原始状态" value={row.current_dns_status}/><Field label="A 记录" value={row.A_records}/><Field label="AAAA 记录" value={row.AAAA_records}/><Field label="NS 记录" value={row.NS_records}/><Field label="CERNET 公布地址列表关联" value={row.CERNET_address_list_association}/></dl>
       <p className="tiny-note">DNS 结果可能来自较早的采集日期。NS 或 A/AAAA 证据不意味着当前站点可访问；NXDOMAIN 也不是注销证明。</p>
     </Block>
     <Block title="来源与证据">
       <dl className="detail-grid"><Field label="发现来源" value={row.collected_from}/><Field label="来源观测日期" value={row.source_last_observed}/><Field label="证据主机名" value={row.evidence_hostnames}/><Field label="备注" value={row.review_notes}/></dl>
       {urls.length>0&&<div className="source-link-list">{urls.map(url=><a key={url} href={url} target="_blank" rel="noopener noreferrer">{url}<ArrowUpRight size={13}/></a>)}</div>}
     </Block>
     <Block title="原始记录">
       {!d&&!error?<Skeleton className="h-20 w-full"/>:error?<p className="warning">{error}</p>:d?<details className="raw-disclosure"><summary><ShieldCheck size={16}/> 展开已公开的登记原文与联系信息</summary>
       <p className="tiny-note">以下是仓库原有公开返回内容，按纯文本显示。联系字段不用于页面搜索、统计或排名，请勿用于骚扰。</p>
       <dl className="detail-grid"><Field label="登记联系人（原始字段）" value={d.admin_contact}/><Field label="登记单位地址" value={d.address?.join(' · ')}/><Field label="原始说明" value={d.raw_note}/></dl><pre className="raw-text">{d.raw_text||'原始文本未知'}</pre></details>:null}
     </Block>
     </div>
     <div className="detail-footer"><Button variant="outline" onClick={onClose}>关闭详情</Button></div>
   </DialogContent>
 </Dialog>
}
