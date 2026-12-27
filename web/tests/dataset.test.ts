import { describe, expect, test } from 'bun:test'
import { readFileSync } from 'node:fs'
import { defaultFilters, derive, dnsStatus, filterRows, registrationYear, searchableText, safeDetailPath, splitSources, validateDataset, validateSeparateEvidence } from '../src/lib/dataset'
import type { Row } from '../src/lib/dataset'
const file = new URL('../../data/edu-cn-roots-whois-latest.json', import.meta.url)
const dataset=validateDataset(JSON.parse(readFileSync(file,'utf8')))
const base:Row={root_domain:'demo.edu.cn',organization_or_record_name:'示例大学',collected_from:'A; A; B',source_last_observed:'2026-10-01',current_dns_status:'A=NOERROR; AAAA=NOERROR; NS=NOERROR',A_records:'',AAAA_records:'',NS_records:'',CERNIC_WHOIS_status:'registered',CERNET_address_list_association:'',evidence_hostnames:'demo.edu.cn',review_notes:'confidential-test-raw-note',whois_result_type:'cn_status',whois_org_cn:'示例大学',whois_org_en:'',whois_reg_date:'20240229',whois_network_name:'DEMO',whois_admin_contact:'PRIVATE-CONTACT-SENTINEL',whois_ns:'ns.demo.edu.cn',whois_queried:'2026-12-27'}
describe('Actual published CERNIC schema',()=>{
 test('aggregates count from real records, not a fixed number',()=>{expect(dataset.records.length).toBe(dataset.count);const s=derive(dataset.records);expect([...s.whois.values()].reduce((a,b)=>a+b,0)).toBe(dataset.count);expect([...s.dns.values()].reduce((a,b)=>a+b,0)).toBe(dataset.count);expect(s.registered+(s.whois.get('not_found')||0)).toBe(dataset.count)})
 test('query dates sum to total',()=>{const s=derive(dataset.records);expect([...s.queries.values()].reduce((a,b)=>a+b,0)).toBe(dataset.count)})
 test('filters match each real result type',()=>{for(const kind of ['full_record','cn_status','not_found'] as const) {const r=filterRows(dataset.records,{...defaultFilters,whois:kind});expect(r.every(x=>x.whois_result_type===kind)).toBe(true);expect(r.length).toBe(derive(dataset.records).whois.get(kind)||0)}})
 test('invalid candidate or aggregate mismatch is rejected',()=>{expect(()=>validateDataset({...dataset,count:dataset.count+1})).toThrow();expect(()=>validateDataset({...dataset,count:1,records:[{...base,whois_result_type:'not_queried'}]})).toThrow()})
})
describe('Registration and DNS are independent',()=>{
 test('NOERROR with no DNS RRs means no record evidence',()=>expect(dnsStatus(base)).toBe('no_answer'))
 test('NS evidence is positive even if DNS status is mixed',()=>expect(dnsStatus({...base,NS_records:'ns.demo.edu.cn',current_dns_status:'A=DNS status 2; NS=NOERROR'})).toBe('positive'))
 test('NXDOMAIN is recognized without changing WHOIS result',()=>{const r={...base,current_dns_status:'A=NXDOMAIN; AAAA=NXDOMAIN; NS=NXDOMAIN'};expect(dnsStatus(r)).toBe('nxdomain');expect(filterRows([r],{...defaultFilters,whois:'cn_status',dns:'nxdomain'})).toHaveLength(1)})
 test('transient and not checked remain distinct',()=>{expect(dnsStatus({...base,current_dns_status:'A=DNS status 2; NS=DNS status 2'})).toBe('transient');expect(dnsStatus({...base,current_dns_status:'Not checked in earlier update'})).toBe('unchecked')})
 test('new DNS status preserves no-answer and positive flags',()=>{expect(dnsStatus({...base,current_dns_status:'public_address (Google DNS)'})).toBe('positive');expect(dnsStatus({...base,current_dns_status:'resolver_error (Google DNS)'})).toBe('transient');expect(dnsStatus({...base,current_dns_status:'no_public_answer (Google DNS)'})).toBe('no_answer')})
})
describe('Search, formatting, security',()=>{
 test('actual metadata search covers root, org, network and NS but not sensitive text',()=>{const t=searchableText(base);expect(t).toContain('demo.edu.cn');expect(t).toContain('示例大学');expect(t).not.toContain('private-contact-sentinel');expect(t).not.toContain('confidential-test-raw-note');expect(filterRows([base],{...defaultFilters,query:'demo 示例大学'})).toHaveLength(1);expect(filterRows([base],{...defaultFilters,query:'PRIVATE-CONTACT-SENTINEL'})).toHaveLength(0)})
 test('source labels deduplicate per domain',()=>expect(splitSources(base)).toEqual(['A','B']))
 test('calendar date cannot invent invalid year',()=>{expect(registrationYear(base)).toBe('2024');expect(registrationYear({...base,whois_reg_date:'20230229'})).toBe('');expect(registrationYear({...base,whois_reg_date:''})).toBe('')})
 test('detail paths block traversal and non-root domains',()=>{expect(safeDetailPath('neu.edu.cn')).toBe('data/whois-json/neu.edu.cn.json');expect(()=>safeDetailPath('../a.edu.cn')).toThrow();expect(()=>safeDetailPath('www.neu.edu.cn')).toThrow();expect(()=>safeDetailPath('https://evil.edu.cn')).toThrow()})
 test('combined multiaxis filters match expected row only',()=>{expect(filterRows([base],{...defaultFilters,source:'B',year:'2024',queryDate:'2026-12-27',orgKind:'中文名称',ns:'present'})).toHaveLength(1);expect(filterRows([base],{...defaultFilters,ns:'missing'})).toHaveLength(0)})
})

test('separate registration evidence remains distinct from canonical metrics',()=>{
  const supplement=JSON.parse(readFileSync(new URL('../../data/cernic-registration-evidence-latest.json',import.meta.url),'utf8'))
  const s=validateSeparateEvidence(supplement,dataset.records)
  expect(s.count).toBe(s.records.length)
  expect(s.records.every(x=>!dataset.records.some(r=>r.root_domain===x.root_domain))).toBe(true)
  expect(()=>validateSeparateEvidence({...s,count:1,records:[{...s.records[0],root_domain:dataset.records[0].root_domain}]},dataset.records)).toThrow()
})
