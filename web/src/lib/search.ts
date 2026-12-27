import Fuse from 'fuse.js'
import { searchableText } from './dataset'
import type { Row } from './dataset'

const normalize = (value: string) => value.normalize('NFKC').trim().toLowerCase()
function editDistance(a:string,b:string):number {
  let prev=Array.from({length:b.length+1},(_,i)=>i)
  for(let i=0;i<a.length;i++){
    const next=[i+1]
    for(let j=0;j<b.length;j++)next.push(Math.min(next[j]+1,prev[j+1]+1,prev[j]+(a[i]===b[j]?0:1)))
    prev=next
  }
  return prev[b.length]
}
type Entry = { row: Row; text: string; domain: string; label: string; names: string[]; network: string }
export type SearchResult = { rows: Row[]; fuzzy: boolean }
const keys = [{name:'label',weight:0.5},{name:'names',weight:0.4},{name:'network',weight:0.1}]
type SerializedFuse = ReturnType<ReturnType<typeof Fuse.createIndex<Entry>>['toJSON']>
export type StaticDirectoryIndex = {version:1;count:number;snapshotSha256:string;fuse:SerializedFuse}
const makeEntries = (rows:Row[]):Entry[] => rows.map(row => ({
  row, text: normalize(searchableText(row)), domain: normalize(row.root_domain),
  label: normalize(row.root_domain).replace(/\.edu\.cn$/, ''),
  names: [row.whois_org_cn,row.whois_org_en,row.organization_or_record_name].filter(Boolean).map(normalize),
  network: normalize(row.whois_network_name||''),
}))
export function buildStaticDirectoryIndex(rows:Row[], snapshotSha256:string):StaticDirectoryIndex {
  return {version:1,count:rows.length,snapshotSha256,fuse:Fuse.createIndex(keys,makeEntries(rows)).toJSON()}
}
export function verifiedStaticIndex(raw:unknown,count:number,sha256:string):StaticDirectoryIndex|null {
  const value=raw as StaticDirectoryIndex|null
  if(!value||value.version!==1||value.count!==count||!sha256||value.snapshotSha256!==sha256||!Array.isArray(value.fuse?.keys)||!Array.isArray(value.fuse?.records)||value.fuse.records.length!==count)return null
  return value
}

// Build once for each snapshot. Only the public metadata whitelist is indexed;
// raw WHOIS, administrative contacts, addresses and notes are never indexed.
export function createDirectorySearch(rows: Row[], prepared?:StaticDirectoryIndex|null) {
  const entries = makeEntries(rows)
  const indexed = new Map(entries.map(entry => [entry.row, entry]))
  // Fuzzy suggestions are only for identity fields, not machine identifiers like
  // IPs, nameservers, dates or evidence URLs, where approximate matches mislead.
  let fuzzy: Fuse<Entry> | undefined
  return {
    search(query: string, eligible: Row[] = rows): SearchResult {
      const q = normalize(query)
      if (!q) return { rows: eligible, fuzzy: false }
      const tokens = q.split(/\s+/).filter(Boolean)
      const matching = eligible.map(row => indexed.get(row)).filter((entry): entry is Entry => Boolean(entry))
        .filter(entry => tokens.every(token => entry.text.includes(token)))
      if (matching.length) {
        const score = (entry: Entry) => {
          if (entry.domain === q || entry.label === q) return 0
          if (entry.domain.startsWith(q) || entry.label.startsWith(q)) return 1
          if (entry.names.some(name => name === q)) return 2
          if (entry.names.some(name => name.includes(q))) return 3
          if (entry.domain.includes(q) || entry.network.includes(q)) return 4
          return 5
        }
        matching.sort((a,b) => score(a)-score(b) || a.domain.localeCompare(b.domain))
        return { rows: matching.map(entry => entry.row), fuzzy: false }
      }

      // Keep multi-keyword filters AND-exact; approximate matching is a clearly
      // labelled fallback only for a single plausible name or domain token.
      const term = q.replace(/\.edu\.cn$/, '')
      const letters = /^[\p{L}\p{N}-]+$/u.test(term)
      if (tokens.length !== 1 || !letters || term.length > 64 || term.length < (/\p{Script=Han}/u.test(term) ? 3 : 4) || /^\d+$/.test(term)) {
        return { rows: [], fuzzy: false }
      }
      if(!fuzzy){
        const options={keys,includeScore:true,ignoreLocation:true,threshold:0.28,minMatchCharLength:3}
        try{fuzzy=new Fuse(entries,options,prepared?Fuse.parseIndex<Entry>(prepared.fuse):undefined)}
        catch{fuzzy=new Fuse(entries,options)}
      }
      const allowed = new Set(eligible)
      const domainQuery=q.endsWith('.edu.cn')
      const ranked = fuzzy.search(domainQuery?{label:term}:term).filter(result => allowed.has(result.item.row))
      if(domainQuery)ranked.sort((a,b)=>editDistance(a.item.label,term)-editDistance(b.item.label,term)||(a.score??1)-(b.score??1)||a.item.domain.localeCompare(b.item.domain))
      const results = ranked.map(result => result.item.row)
      return { rows: results, fuzzy: results.length > 0 }
    },
  }
}
