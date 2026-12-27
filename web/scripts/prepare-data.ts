import { readFile, writeFile, mkdir, readdir, copyFile, rename, rm } from 'node:fs/promises'
import { createHash } from 'node:crypto'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import {buildStaticDirectoryIndex} from '../src/lib/search'
const here = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const source = resolve(here, '../data')
const target = resolve(here, 'public/data')
const temp = resolve(here, 'public/.data-preparing')
const latestName = 'edu-cn-roots-whois-latest.json'
const evidenceName = 'cernic-registration-evidence-latest.json'
const rootDomain = /^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.edu\.cn$/
const latestBytes = await readFile(resolve(source, latestName))
const latest = JSON.parse(latestBytes.toString('utf8'))
if (latest.schema_version !== '2.0' || !Array.isArray(latest.records) || latest.count !== latest.records.length) throw new Error('Invalid published aggregate schema/count')
const all = new Set<string>()
const allowed = new Set(['full_record','cn_status','not_found'])
for (const row of latest.records) {
  if (!rootDomain.test(row.root_domain) || all.has(row.root_domain) || !allowed.has(row.whois_result_type)) throw new Error('Invalid or duplicated canonical domain')
  if (!/^\d{4}-\d{2}-\d{2}$/.test(row.whois_queried)) throw new Error('No verified query date')
  all.add(row.root_domain)
}
// Only generated copies inside public/data are ever removed; source data is read-only.
await rm(temp, {recursive:true, force:true})
await mkdir(resolve(temp, 'whois-json'), {recursive:true})
try {
  const existing = new Set((await readdir(resolve(source,'whois-json'))).filter(p=>p.endsWith('.json')))
  for (const row of latest.records) {
    const name = row.root_domain+'.json'
    if (!existing.has(name)) throw new Error('Details missing: '+row.root_domain)
    const bytes = await readFile(resolve(source,'whois-json',name))
    const record = JSON.parse(bytes.toString('utf8'))
    if (record.root_domain !== row.root_domain || record.schema_version !== '2.0' || record.type !== row.whois_result_type || record.whois_queried !== row.whois_queried || record.source_url !== 'https://www.nic.edu.cn/cgi-bin/reg/otherobj?query='+row.root_domain) {
      throw new Error('The aggregate/detail snapshot has changed; retry after data generation: '+row.root_domain)
    }
    await writeFile(resolve(temp,'whois-json',name),bytes)
  }
  // Recheck the aggregate after copying to reject an inconsistent concurrent update.
  const current = await readFile(resolve(source,latestName))
  if (!latestBytes.equals(current)) throw new Error('Latest data changed during build; retry')
  await writeFile(resolve(temp,latestName),latestBytes)
  let evidenceBytes: Buffer
  try { evidenceBytes = await readFile(resolve(source,evidenceName)) }
  catch (err) { if ((err as NodeJS.ErrnoException).code !== 'ENOENT') throw err
    evidenceBytes = Buffer.from(JSON.stringify({schema_version:'registration-evidence-1.0', count:0,records:[],available:false}))
  }
  const evidence = JSON.parse(evidenceBytes.toString('utf8'))
  if (evidence.schema_version !== 'registration-evidence-1.0' || !Array.isArray(evidence.records) || evidence.count !== evidence.records.length) throw new Error('Invalid separate registration-evidence table')
  const separate = new Set<string>()
  for (const row of evidence.records) {
    if (!rootDomain.test(row.root_domain)||all.has(row.root_domain)||separate.has(row.root_domain)||row.registered_asserted!==true||row.source_url!=='https://www.nic.edu.cn/cgi-bin/reg/otherobj?query='+row.root_domain) throw new Error('Invalid or overlapping noncanonical evidence row')
    separate.add(row.root_domain)
  }
  await writeFile(resolve(temp,evidenceName),evidenceBytes)
  await copyFile(resolve(source,'edu-cn-roots-whois-latest.csv'),resolve(temp,'edu-cn-roots-whois-latest.csv'))
  const sha256=createHash('sha256').update(latestBytes).digest('hex')
  await writeFile(resolve(temp,'snapshot.json'),JSON.stringify({schema_version:latest.schema_version,count:latest.count,updated:latest.updated,source:latest.source,separate_registration_evidence_count:separate.size,sha256},null,2)+'\n')
  await writeFile(resolve(temp,'directory-search-index.json'),JSON.stringify(buildStaticDirectoryIndex(latest.records,sha256)))
  await rm(target,{recursive:true,force:true})
  await rename(temp,target)
  console.log('Read-only published snapshot copied:',all.size,'records; updated',latest.updated)
} catch (error) {
  await rm(temp,{recursive:true,force:true})
  throw error
}
