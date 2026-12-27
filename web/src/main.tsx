import { createRoot, hydrateRoot } from 'react-dom/client'
import './index.css'
import App from './App.tsx'
import { validateDataset, validateSeparateEvidence } from './lib/dataset'
import { verifiedStaticIndex } from './lib/search'

const root=document.getElementById('root')!
async function enhance(){
 if(!root.hasChildNodes()){createRoot(root).render(<App/>);return}
 const base=import.meta.env.BASE_URL+'data/'
 const get=async (name:string)=>{const res=await fetch(base+name);if(!res.ok)throw new Error('Snapshot unavailable');return res}
 const [bytes, appendix, rawIndex]=await Promise.all([
   get('edu-cn-roots-whois-latest.json').then(r=>r.arrayBuffer()),
   get('cernic-registration-evidence-latest.json').then(r=>r.json()),
   get('directory-search-index.json').then(r=>r.json()).catch(()=>null),
 ])
 const digest=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),x=>x.toString(16).padStart(2,'0')).join('')
 if(digest!==document.querySelector('meta[name="snapshot-sha256"]')?.getAttribute('content'))throw new Error('Snapshot version mismatch')
 const dataset=validateDataset(JSON.parse(new TextDecoder().decode(bytes)))
 const evidence=validateSeparateEvidence(appendix,dataset.records)
 hydrateRoot(root,<App initialDataset={dataset} initialEvidence={evidence} initialIndex={verifiedStaticIndex(rawIndex,dataset.count,digest)}/>)
}
// During rolling deployments or request failures the complete static HTML
// and directory links remain usable; never replace them with a blank SPA.
enhance().catch(()=>{const notice=document.createElement('p');notice.className='static-notice';notice.textContent='交互检索暂不可用，仍可访问静态域名目录。';root.prepend(notice)})
