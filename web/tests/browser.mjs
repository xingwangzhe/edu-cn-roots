import { chromium } from 'playwright'
import { readFile, mkdir, stat } from 'node:fs/promises'
import { existsSync } from 'node:fs'
import { createServer } from 'node:http'
import path from 'node:path'
import assert from 'node:assert/strict'
import { fileURLToPath } from 'node:url'
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..')
const output=process.env.DASHBOARD_SCREENSHOT_DIR||path.resolve(root,'test-results')
await mkdir(output,{recursive:true})
const data=JSON.parse(await readFile(path.join(root,'dist/data/edu-cn-roots-whois-latest.json'),'utf8'))
const index=JSON.parse(await readFile(path.join(root,'dist/data/directory-search-index.json'),'utf8'))
const snapshot=JSON.parse(await readFile(path.join(root,'dist/data/snapshot.json'),'utf8'))
assert.equal(index.count,data.count)
assert.equal(index.snapshotSha256,snapshot.sha256)
const supplemental=JSON.parse(await readFile(path.join(root,'dist/data/cernic-registration-evidence-latest.json'),'utf8'))
const query='neu.edu.cn'
assert(data.records.some(x=>x.root_domain===query))
const origin=process.env.DASHBOARD_URL||'http://127.0.0.1:4491/'
const executablePath=process.env.CHROME_PATH||(!process.env.PLAYWRIGHT_USE_BUNDLED&&existsSync('/usr/bin/google-chrome')?'/usr/bin/google-chrome':undefined)
const browser=await chromium.launch({headless:true,...(executablePath?{executablePath}:{})})
const errors=[],external=[]
function monitor(page,host){
 page.on('pageerror',e=>errors.push(e.message))
 page.on('console',m=>{if(m.type()==='error'&&!m.text().includes('favicon.ico'))errors.push(m.text()+' '+m.location().url)})
 page.on('response',r=>{ if(r.status()>=400)errors.push('HTTP '+r.status()+' '+r.url()) })
 page.on('request',r=>{if(r.url().startsWith('http')&&new URL(r.url()).origin!==new URL(host).origin)external.push(r.url())})
}
async function verifyNeutral(page){
 const n=await page.evaluate(()=>{
  const gray=v=>{
    if(v==='transparent')return true;
    const m=v.match(/^rgba?\(([^)]+)\)$/);if(m){const q=m[1].split(/[, ]+/).filter(Boolean).slice(0,3).map(Number);return q.length===3&&Math.abs(q[0]-q[1])<1&&Math.abs(q[1]-q[2])<1}
    const o=v.match(/^oklch\(\S+\s+(\S+)/);if(o)return Math.abs(parseFloat(o[1]))<0.001;
    const lab=v.match(/^oklab\(\S+\s+(\S+)\s+(\S+)/);if(lab)return Math.abs(parseFloat(lab[1]))<.001&&Math.abs(parseFloat(lab[2]))<.001;
    const c=v.match(/^color\(srgb\s+(\S+)\s+(\S+)\s+(\S+)/);if(c)return Math.abs(parseFloat(c[1])-parseFloat(c[2]))<.001&&Math.abs(parseFloat(c[2])-parseFloat(c[3]))<.001
    return false
  }
  const selectors='body,.topbar,.hero,.brand-icon,.metric-card,.metric-icon,.dashboard-card,.domain-button,.state-badge,.repo-link,.theme-trigger,.filter-select,.section-heading h2,.search-line button';
  const violations=[];
  document.querySelectorAll(selectors).forEach(el=>{let x=getComputedStyle(el);for(const prop of ['color','backgroundColor','borderTopColor'])if(!gray(x[prop]))violations.push(el.tagName+' '+el.className.toString().slice(0,65)+' '+prop+' '+x[prop]);if(x.backgroundImage!=='none')violations.push(el.className+' backgroundImage '+x.backgroundImage)})
  return {violations,chartColors:[...document.querySelectorAll('.recharts-sector')].map(e=>e.getAttribute('fill')).filter(Boolean)}
 })
 assert.deepEqual(n.violations,[],'Non-chart colored decoration found')
 assert(n.chartColors.some(c=>c==='#0d9488')&&n.chartColors.some(c=>c==='#2563eb'),'Charts must remain colorful')
}
async function ready(page,url){
 await page.goto(url,{waitUntil:'networkidle'})
 await page.getByRole('heading',{name:'全量快照统计'}).waitFor()
 await page.locator('.recharts-surface').last().waitFor()
 await page.waitForFunction(()=>document.querySelectorAll('.recharts-surface').length>=7)
}
try{
 const noJS=await browser.newPage({javaScriptEnabled:false})
 await noJS.goto(origin)
 assert.equal(await noJS.locator('.metric-content>b').first().innerText(),new Intl.NumberFormat('zh-CN').format(data.count))
 await noJS.getByRole('link',{name:'浏览全部静态域名目录'}).click()
 assert((await noJS.locator('h1').innerText()).includes('第 1 页'))
 await noJS.goto(new URL('domains/'+query.replace(/\.edu\.cn$/,'-edu-cn')+'/',origin).href)
 assert((await noJS.locator('h1').innerText()).includes(query))
 assert.equal(await noJS.locator('link[rel=canonical]').getAttribute('href'),'https://edu-cn-roots.needhelp.icu/domains/'+query.replace(/\.edu\.cn$/,'-edu-cn')+'/')
 await noJS.getByRole('heading',{name:'CERNIC 登记快照'}).waitFor()
 assert.equal(await noJS.locator('a[href*="whois-json"]').count(),1)
 const robots=await (await noJS.request.get(new URL('robots.txt',origin).href)).text()
 assert(robots.includes('Allow: /')&&!robots.includes('Disallow:'))
 const sitemap=await (await noJS.request.get(new URL('sitemap.xml',origin).href)).text()
 assert.equal((sitemap.match(/<loc>/g)||[]).length,data.count+Math.ceil(data.count/100)+2)
 await noJS.close()
 const desktop=await browser.newPage({viewport:{width:1440,height:1000},deviceScaleFactor:1})
 monitor(desktop,origin)
 await desktop.emulateMedia({colorScheme:'light'})
 await ready(desktop,origin)
 assert.equal(await desktop.evaluate(()=>localStorage.getItem('edu-cn-dashboard-theme')),'system')
 assert.equal(await desktop.evaluate(()=>document.documentElement.classList.contains('dark')),false)
 assert.equal(await desktop.locator('.metric-content>b').first().innerText(),new Intl.NumberFormat('zh-CN').format(data.count))
 assert.equal(await desktop.locator('.metric-content>b').nth(1).innerText(),new Intl.NumberFormat('zh-CN').format(data.records.filter(x=>x.whois_result_type!=='not_found').length))
 assert(await desktop.locator('.recharts-surface').count()>=7)
 if(supplemental.count){await desktop.locator('.evidence-note').waitFor();assert((await desktop.locator('.evidence-note').innerText()).includes(String(supplemental.count)));assert.equal(await desktop.getByRole('link',{name:/查看登记证据附表/}).getAttribute('href'),'./data/cernic-registration-evidence-latest.json')}
 await verifyNeutral(desktop)
 await desktop.screenshot({path:path.join(output,'desktop-overview.png'),fullPage:false,animations:'disabled'})
 const chooseTheme=async label=>{await desktop.getByRole('combobox',{name:'主题模式'}).click();await desktop.getByRole('option',{name:label,exact:true}).click()}
 await desktop.emulateMedia({colorScheme:'dark'})
 await desktop.waitForFunction(()=>document.documentElement.classList.contains('dark'))
 await verifyNeutral(desktop)
 await desktop.screenshot({path:path.join(output,'desktop-dark.png'),fullPage:false,animations:'disabled'})
 await chooseTheme('浅色')
 await desktop.waitForFunction(()=>!document.documentElement.classList.contains('dark'))
 await ready(desktop,origin)
 assert.equal(await desktop.evaluate(()=>localStorage.getItem('edu-cn-dashboard-theme')),'light')
 assert.equal(await desktop.evaluate(()=>document.documentElement.classList.contains('dark')),false)
 await chooseTheme('深色')
 await desktop.emulateMedia({colorScheme:'light'})
 await desktop.waitForFunction(()=>document.documentElement.classList.contains('dark'))
 await ready(desktop,origin)
 assert.equal(await desktop.evaluate(()=>localStorage.getItem('edu-cn-dashboard-theme')),'dark')
 assert.equal(await desktop.evaluate(()=>document.documentElement.classList.contains('dark')),true)
 await chooseTheme('系统')
 await desktop.waitForFunction(()=>!document.documentElement.classList.contains('dark'))
 assert.equal(await desktop.evaluate(()=>localStorage.getItem('edu-cn-dashboard-theme')),'system')
 await verifyNeutral(desktop)
 await desktop.screenshot({path:path.join(output,'desktop-full.png'),fullPage:true,animations:'disabled'})
 await desktop.getByRole('link',{name:/域名检索/}).click()
 const tableScroll=desktop.getByRole('region',{name:/域名结果表/})
 await tableScroll.waitFor()
 assert(await tableScroll.evaluate(el=>el.scrollHeight>el.clientHeight),'Desktop list should scroll independently')
 await tableScroll.evaluate(el=>{el.scrollTop=300})
 assert(await tableScroll.evaluate(el=>el.scrollTop>0),'Table scroll position is not updated')
 assert.equal(await desktop.locator('.desktop-table thead').evaluate(el=>getComputedStyle(el).position),'sticky')
 await desktop.locator('body').press('/')
 assert(await desktop.getByLabel('搜索域名或机构').evaluate(el=>el===document.activeElement),'Search shortcut does not focus input')
 await desktop.getByLabel('搜索域名或机构').fill('neuu.edu.cn')
 await desktop.locator('.results-meta').getByText(/相似结果/).waitFor()
 await desktop.locator('.domain-button').getByText(query,{exact:true}).waitFor()
 await desktop.getByRole('button',{name:'清空关键词'}).click()
 await desktop.getByLabel('搜索域名或机构').fill(query)
 await desktop.locator('.domain-button').getByText(query,{exact:true}).waitFor()
 assert.equal(await desktop.locator('.domain-button .search-match').first().innerText(),query)
 await desktop.screenshot({path:path.join(output,'desktop-search.png'),animations:'disabled'})
 await desktop.locator('.domain-button').getByText(query,{exact:true}).click()
 const dialog=desktop.getByRole('dialog')
 await dialog.waitFor()
 await dialog.locator('.raw-disclosure').waitFor()
 const detailScroll=dialog.getByRole('region',{name:/登记详情内容/})
 assert(await detailScroll.evaluate(el=>el.scrollHeight>el.clientHeight),'Details should use one scroll region')
 await detailScroll.evaluate(el=>{el.scrollTop=100})
 assert(await detailScroll.evaluate(el=>el.scrollTop>0))
 assert(await dialog.getByRole('button',{name:'关闭详情'}).isVisible())
 await detailScroll.evaluate(el=>{el.scrollTop=0})
 assert.equal(await dialog.locator('.raw-disclosure').getAttribute('open'),null)
 assert((await dialog.innerText()).includes('DNS 解析观测'))
 await desktop.screenshot({path:path.join(output,'desktop-detail.png'),animations:'disabled'})
 await dialog.locator('.raw-disclosure>summary').click()
 const raw=await dialog.locator('.raw-text').innerText()
 assert(raw.toLowerCase().includes(query))
 await dialog.getByRole('button',{name:'关闭详情'}).click()
 await desktop.getByLabel('搜索域名或机构').fill('')
 await desktop.getByLabel('登记结果').selectOption('not_found')
 const negatives=data.records.filter(x=>x.whois_result_type==='not_found').length
 await desktop.waitForFunction(n=>Number(document.querySelector('.results-meta b')?.textContent?.replaceAll(',',''))===n,negatives)
 await desktop.getByLabel('登记结果').selectOption('all')
 await desktop.getByRole('button',{name:'更多筛选'}).click()
 await desktop.getByLabel('注册年份',{exact:true}).selectOption('unknown')
 assert(await desktop.locator('.results-meta b').innerText()!=='')
 await desktop.getByRole('button',{name:/清除/}).click()
 await desktop.getByLabel('每页行数').selectOption('20')
 const first=await desktop.locator('.domain-button').first().innerText()
 await desktop.getByRole('button',{name:'下一页'}).click()
 assert.notEqual(await desktop.locator('.domain-button').first().innerText(),first)
 await desktop.getByLabel('跳转页码').fill('1')
 await desktop.getByRole('button',{name:'跳转',exact:true}).click()
 assert.equal(await desktop.locator('.domain-button').first().innerText(),first)
 await desktop.close()
 const mobile=await browser.newPage({viewport:{width:390,height:844},deviceScaleFactor:1,isMobile:true,hasTouch:true})
 monitor(mobile,origin)
 await mobile.emulateMedia({colorScheme:'light'})
 await ready(mobile,origin)
 assert.equal(await mobile.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth),true,'Mobile horizontal overflow')
 await verifyNeutral(mobile)
 await mobile.screenshot({path:path.join(output,'mobile-overview.png'),animations:'disabled'})
 await mobile.screenshot({path:path.join(output,'mobile-full.png'),fullPage:true,animations:'disabled'})
 await mobile.getByLabel('搜索域名或机构').fill(query)
 await mobile.locator('.mobile-row').filter({hasText:query}).first().click()
 await mobile.getByRole('dialog').locator('.raw-disclosure').waitFor()
 await mobile.screenshot({path:path.join(output,'mobile-detail.png'),animations:'disabled'})
 await mobile.close()
 // Emulate a GitHub Pages project path. No external deployment.
 const types={'.html':'text/html','.js':'text/javascript','.css':'text/css','.json':'application/json','.woff2':'font/woff2','.csv':'text/csv','.svg':'image/svg+xml'}
 const prefix='/edu-cn-roots/'
 const server=createServer(async(req,res)=>{
  try{
   const u=new URL(req.url,'http://localhost')
   if(!u.pathname.startsWith(prefix)){res.writeHead(404);res.end();return}
   let f=path.resolve(root,'dist',decodeURIComponent(u.pathname.slice(prefix.length)||'index.html'))
   if((await stat(f)).isDirectory())f=path.join(f,'index.html')
   if(!f.startsWith(path.join(root,'dist')+path.sep)||(await stat(f)).isDirectory()){res.writeHead(404);res.end();return}
   res.writeHead(200,{'content-type':types[path.extname(f)]||'application/octet-stream'});res.end(await readFile(f))
  }catch{res.writeHead(404);res.end()}
 })
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve))
 const sub='http://127.0.0.1:'+server.address().port+prefix
 const subPage=await browser.newPage({viewport:{width:1100,height:850}})
 try{monitor(subPage,sub);await ready(subPage,sub);assert.equal(await subPage.locator('.metric-content>b').first().innerText(),new Intl.NumberFormat('zh-CN').format(data.count))}finally{await subPage.close();await new Promise(resolve=>server.close(resolve))}
 assert.deepEqual(external,[],'Dashboard tried to access external network while rendering')
 assert.deepEqual(errors,[],'Browser JS or CSP errors')
 console.log(JSON.stringify({tested:executablePath?'Real Google Chrome':'Playwright Chromium',actual_records:data.count,static_no_javascript:true,sitemap_complete:true,separate_registration_evidence:supplemental.count,desktop_charts:7,search:true,prebuilt_search_index:true,related_fuzzy_match:true,keyboard_search:true,sticky_scroll_table:true,detail_single_scroll:true,page_jump:true,detail:true,raw_on_demand:true,filters:true,pagination:true,mobile_no_overflow:true,neutral_light_and_dark:true,system_theme_live:true,manual_theme_persisted:true,charts_remain_colored:true,pages_relative_prefix:true,no_external_requests:true,no_browser_errors:true,screenshots:output},null,2))
}finally{await browser.close()}
