export type Status = 'full_record' | 'cn_status' | 'not_found' | 'unknown'
export type DnsStatus = 'positive' | 'nxdomain' | 'transient' | 'no_answer' | 'unchecked'
export interface Row {
  root_domain: string
  organization_or_record_name: string
  collected_from: string
  source_last_observed: string
  current_dns_status: string
  A_records: string
  AAAA_records: string
  NS_records: string
  CERNIC_WHOIS_status: string
  CERNET_address_list_association: string
  evidence_hostnames: string
  review_notes: string
  whois_result_type: string
  whois_org_cn: string
  whois_org_en: string
  whois_reg_date: string
  whois_network_name: string
  whois_admin_contact?: string
  whois_ns: string
  whois_queried: string
}
export interface Dataset {
  dataset: string
  schema_version: string
  updated: string
  whois_queried: string
  scope: string
  count: number
  source: string
  query_batches: {date:string,count:number}[]
  records: Row[]
}
export type Detail = {
  root_domain: string; schema_version: string; type: string; whois_queried: string;
  source_url: string; org_cn: string|null; org_en: string|null; domain_name: string|null;
  network_name: string|null; admin_contact: string|null; reg_date: string|null;
  nameservers: {host:string;ip?:string;ipv6?:string;addresses?:string[]}[];
  address: string[]; raw_note: string|null; raw_text: string|null;
  metadata: Record<string,string>
}
export const DOMAIN = /^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.edu\.cn$/
export const WHOIS: Record<Status,{label:string,color:string}> = {
  full_record:{label:'完整登记',color:'#0d9488'},
  cn_status:{label:'中文登记状态',color:'#2563eb'},
  not_found:{label:'登记库未匹配',color:'#ef8d24'},
  unknown:{label:'未知',color:'#94a3b8'}
}
export const DNS: Record<DnsStatus,{label:string,color:string}> = {
  positive:{label:'有解析记录证据',color:'#0d9488'},
  nxdomain:{label:'NXDOMAIN',color:'#e87932'},
  transient:{label:'异常或混合结果',color:'#8b5cf6'},
  no_answer:{label:'无记录证据',color:'#64748b'},
  unchecked:{label:'未检查／未知',color:'#cbd5e1'}
}
export const palette = ['#0d9488','#2563eb','#8b5cf6','#e87932','#d94685','#0891b2','#64748b','#84a93b']
export function status(r:Row):Status {
  return r.whois_result_type==='full_record'||r.whois_result_type==='cn_status'||r.whois_result_type==='not_found'?r.whois_result_type:'unknown'
}
export function dnsStatus(r:Row):DnsStatus {
  const raw=(r.current_dns_status||'').toLowerCase().trim()
  if (!raw||/not[ _-]checked|not[ _-]queried|未检查|未知/.test(raw)) return 'unchecked'
  if (/^(ns_present|public_address)\b/.test(raw)) return 'positive'
  if (/^nxdomain\b/.test(raw)) return 'nxdomain'
  if (/^no_public_answer|^non_public_answer/.test(raw)) return 'no_answer'
  if (/^resolver_error|^transport_error/.test(raw)) return 'transient'
  // A DNS NOERROR response alone can be NODATA. Require actual RR evidence.
  if (r.A_records?.trim()||r.AAAA_records?.trim()||r.NS_records?.trim()) return 'positive'
  const parts=raw.match(/(?:a|aaaa|ns)\s*=\s*([^;]+)/g)||[]
  if (parts.length && parts.every(p=>p.includes('nxdomain'))) return 'nxdomain'
  if (/nxdomain|servfail|timeout|dns status [1-9]|error/.test(raw.replace(/noerror/g,''))) return 'transient'
  if (raw.includes('noerror')) return 'no_answer'
  return 'unchecked'
}
export function splitSources(r:Row):string[] {
  return [...new Set((r.collected_from||'').split(';').map(s=>s.trim()).filter(Boolean))]
}
export function compactSource(value:string):string {
  // Source URL remains available in details; chart uses the label only.
  if(value.startsWith('Community-maintained Chinese university-domain index'))return '社区高校域名索引（GitHub）'
  if(value === 'crt.sh CT')return 'crt.sh 证书透明度'
  if(value.startsWith('Hipo/university-domains-list'))return 'Hipo 国际高校目录'
  if(value.startsWith('JetBrains/swot'))return 'JetBrains SWOT'
  return value.replace(/:?\s*https?:\/\/\S+/gi,'').trim() || value
}
export function org(r:Row):string {return r.whois_org_cn||r.whois_org_en||r.organization_or_record_name||'未知'}
export function organizationKind(r:Row):string {
  return r.whois_org_cn && r.whois_org_en ? '中英文名称' : r.whois_org_cn ? '中文名称' : r.whois_org_en ? '英文名称' : '无登记机构名'
}
export function registrationYear(r:Row):string {
  const d=r.whois_reg_date||''
  if (!/^\d{8}$/.test(d))return ''
  const yyyy=Number(d.slice(0,4)), mm=Number(d.slice(4,6)), dd=Number(d.slice(6,8))
  if (yyyy<1900||yyyy>2100||mm<1||mm>12||dd<1||dd>31)return ''
  const stamp=new Date(Date.UTC(yyyy,mm-1,dd))
  return stamp.getUTCFullYear()===yyyy && stamp.getUTCMonth()===mm-1&&stamp.getUTCDate()===dd?String(yyyy):''
}
export function displayDate(raw:string|null|undefined):string {
  return raw && /^\d{8}$/.test(raw) ? raw.replace(/^(\d{4})(\d{2})(\d{2})$/,'$1-$2-$3') : raw || '未知'
}
export type Filters={query:string;whois:Status|'all';dns:DnsStatus|'all';year:string;source:string;queryDate:string;orgKind:string;ns:string}
export const defaultFilters:Filters={query:'',whois:'all',dns:'all',year:'all',source:'all',queryDate:'all',orgKind:'all',ns:'all'}
export function searchableText(r:Row): string {
  // Do not index administrative contacts, addresses or raw response text.
  return [r.root_domain,r.organization_or_record_name,r.whois_org_cn,r.whois_org_en,r.whois_network_name,r.collected_from,r.source_last_observed,r.whois_queried,r.whois_reg_date,r.evidence_hostnames,r.A_records,r.AAAA_records,r.NS_records,r.whois_ns,r.current_dns_status].filter(Boolean).join(' ').toLowerCase()
}
export function filterRows(rows:Row[],f:Filters):Row[] {
  const tokens=f.query.trim().toLowerCase().split(/\s+/).filter(Boolean)
  return rows.filter(r=>{
    const text=tokens.length?searchableText(r):''
    return tokens.every(q=>text.includes(q))&&(f.whois==='all'||status(r)===f.whois)
      &&(f.dns==='all'||dnsStatus(r)===f.dns)&&(f.year==='all'||(registrationYear(r)||'unknown')===f.year)
      &&(f.source==='all'||splitSources(r).includes(f.source))&&(f.queryDate==='all'||r.whois_queried===f.queryDate)
      &&(f.orgKind==='all'||organizationKind(r)===f.orgKind)
      &&(f.ns==='all'||(r.whois_ns?.trim()?'present':'missing')===f.ns)
  })
}
export function countsBy<T extends string>(rows:Row[],key:(r:Row)=>T):Map<T,number> {
  const m=new Map<T,number>();for(const r of rows){const k=key(r);m.set(k,(m.get(k)||0)+1)}return m
}
export function derive(rows:Row[]){
  const whois=countsBy(rows,status),dns=countsBy(rows,dnsStatus),years=countsBy(rows,registrationYear),queries=countsBy(rows,r=>r.whois_queried||'未知'),organizations=countsBy(rows,organizationKind)
  const sources=new Map<string,number>()
  for(const r of rows) for(const x of splitSources(r)) sources.set(x,(sources.get(x)||0)+1)
  const registered=(whois.get('full_record')||0)+(whois.get('cn_status')||0)
  const fields=[['登记机构名称',rows.filter(r=>r.whois_org_cn||r.whois_org_en).length],['登记名称服务器',rows.filter(r=>r.whois_ns?.trim()).length],['登记网络名称',rows.filter(r=>r.whois_network_name?.trim()).length],['明确注册日期',rows.filter(r=>registrationYear(r)).length],['DNS 地址或 NS 证据',dns.get('positive')||0],['发现来源记录',rows.filter(r=>r.collected_from?.trim()).length]] as const
  return {whois,dns,years,queries,organizations,sources,registered,fields}
}
// EdgeOne treats dots in directory names as file extensions. Use a one-to-one
// extension-free slug for both CDNs' directory-index routing.
export function domainPageSlug(domain:string):string {
  if(!DOMAIN.test(domain))throw new Error('无效根域名')
  return domain.slice(0,-7)+'-edu-cn'
}
export function safeDetailPath(domain:string):string {
  if(!DOMAIN.test(domain))throw new Error('无效根域名')
  return 'data/whois-json/'+encodeURIComponent(domain)+'.json'
}
export function validateDataset(value:unknown):Dataset {
  const data=value as Dataset
  if(!data||data.schema_version!=='2.0'||!Array.isArray(data.records)||data.count!==data.records.length)throw new Error('数据集格式或计数不一致')
  const domains=new Set<string>()
  for(const row of data.records){
    if(!DOMAIN.test(row.root_domain)||domains.has(row.root_domain)||status(row)==='unknown')throw new Error('发现无效、重复或尚未核验的域名')
    domains.add(row.root_domain)
  }
  return data
}
export const formatNumber=(n:number)=>Intl.NumberFormat('zh-CN').format(n)

export type RegistrationEvidence = {schema_version:string;count:number;available?:boolean;records:{root_domain:string;registered_asserted:boolean;source_url:string}[]}
export function validateSeparateEvidence(value:unknown, canonical:Row[]):RegistrationEvidence {
  const data=value as RegistrationEvidence
  if(!data||data.schema_version!=='registration-evidence-1.0'||!Array.isArray(data.records)||data.count!==data.records.length)throw new Error('独立登记证据附表格式不一致')
  const known=new Set(canonical.map(r=>r.root_domain)),seen=new Set<string>()
  for(const row of data.records){
    if(!DOMAIN.test(row.root_domain)||known.has(row.root_domain)||seen.has(row.root_domain)||!row.registered_asserted||row.source_url!=='https://www.nic.edu.cn/cgi-bin/reg/otherobj?query='+row.root_domain)throw new Error('附表域名无效，或与规范集合重复')
    seen.add(row.root_domain)
  }
  return data
}
