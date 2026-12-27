import { Bar, BarChart, CartesianGrid, Pie, PieChart, XAxis, YAxis, Area, AreaChart } from 'recharts'
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card'
import { ChartContainer, ChartTooltip, ChartTooltipContent } from '@/components/ui/chart'
import { WHOIS, DNS, derive, palette, compactSource, formatNumber } from '@/lib/dataset'
import type { Row } from '@/lib/dataset'
type Slice = {label:string;value:number;fill:string}
const config = {value:{label:'域名数',color:'#2563eb'},known:{label:'已记录',color:'#0d9488'},missing:{label:'未记录',color:'#a3a3a3'}}
function PiePanel({title,subtitle,data,total}:{title:string;subtitle:string;data:Slice[];total:number}) {
  return <Card className="dashboard-card">
    <CardHeader><CardTitle>{title}</CardTitle><CardDescription>{subtitle}</CardDescription></CardHeader>
    <CardContent>
      <div className="donut-frame">
        <ChartContainer config={config} className="h-[205px] aspect-auto w-full" role="img" aria-label={title}>
          <PieChart accessibilityLayer>
            <ChartTooltip content={<ChartTooltipContent nameKey="label" hideLabel/>}/>
            <Pie data={data.filter(d=>d.value>0)} dataKey="value" nameKey="label" innerRadius={58} outerRadius={91} strokeWidth={2} stroke="var(--card)" paddingAngle={2} isAnimationActive={false}/>
          </PieChart>
        </ChartContainer>
        <div className="donut-center"><b>{formatNumber(total)}</b><small>全部记录</small></div>
      </div>
      <div className="chart-legend">{data.map(d=><div key={d.label} className="legend-line"><span className="legend-label"><i style={{background:d.fill}}/>{d.label}</span><strong>{formatNumber(d.value)} <small>{total?Math.round(1000*d.value/total)/10:0}%</small></strong></div>)}</div>
    </CardContent>
  </Card>
}
function Horizontal({title,subtitle,data}:{title:string;subtitle:string;data:Slice[]}) {
  return <Card className="dashboard-card">
    <CardHeader><CardTitle>{title}</CardTitle><CardDescription>{subtitle}</CardDescription></CardHeader>
    <CardContent>
      {data.length?<ChartContainer config={config} className="w-full aspect-auto h-[260px]" role="img" aria-label={title}>
        <BarChart data={data} layout="vertical" margin={{left:0,right:10,top:3,bottom:0}} accessibilityLayer>
          <CartesianGrid horizontal={false} strokeDasharray="3 3"/>
          <XAxis type="number" allowDecimals={false} tickLine={false} axisLine={false}/>
          <YAxis dataKey="label" type="category" width={112} tickLine={false} axisLine={false} tick={{fontSize:11}} tickFormatter={v=>v.length>10?v.slice(0,9)+'…':v}/>
          <Bar dataKey="value" radius={[0,5,5,0]} maxBarSize={24} isAnimationActive={false}/>
          <ChartTooltip cursor={{fill:'var(--muted)'}} content={<ChartTooltipContent/>}/>
        </BarChart>
      </ChartContainer>:<div className="empty-chart">尚无已记录的数据</div>}
      <div className="chart-legend horizontal-legend">{data.slice(0,6).map(d=><div key={d.label} className="legend-line"><span className="legend-label" title={d.label}><i style={{background:d.fill}}/><span className="truncate">{d.label}</span></span><strong>{formatNumber(d.value)}</strong></div>)}</div>
    </CardContent>
  </Card>
}
export default function Charts({rows}:{rows:Row[]}) {
  const stats=derive(rows),total=rows.length
  const whoisData=Object.entries(WHOIS).map(([k,v])=>({label:v.label,value:stats.whois.get(k as keyof typeof WHOIS)||0,fill:v.color}))
  const dnsData=Object.entries(DNS).map(([k,v])=>({label:v.label,value:stats.dns.get(k as keyof typeof DNS)||0,fill:v.color}))
  const orgData=[...stats.organizations].sort((a,b)=>b[1]-a[1]).map(([label,value],i)=>({label,value,fill:palette[i%palette.length]}))
  const sources=[...stats.sources].sort((a,b)=>b[1]-a[1]).slice(0,8).map(([label,value],i)=>({label:compactSource(label),value,fill:palette[i%palette.length]}))
  // Distinguish identically abbreviated source names by combining only for presentation.
  const uniqueSources=Object.values(sources.reduce<Record<string,Slice>>((acc,c,index)=>({...acc,[c.label+' '+index]:{...c,label:c.label+(sources.filter(s=>s.label===c.label).length>1?' #'+(index+1):'')}}),{}))
  const years=[...stats.years].filter(([year])=>year).sort(([a],[b])=>a.localeCompare(b)).map(([label,value],i)=>({label,value,fill:palette[i%palette.length]}))
  const queryData=[...stats.queries].sort(([a],[b])=>a.localeCompare(b)).map(([label,value])=>({label,value,fill:'#2563eb'}))
  const missingYear=stats.years.get('')||0
  const fieldData=stats.fields.map(([label,known])=>({label,known,missing:total-known}))
  return <section className="charts-grid" aria-label="全量快照图表">
    <PiePanel title="WHOIS 登记分类" subtitle="CERNIC 实际返回的登记结果" data={whoisData} total={total}/>
    <PiePanel title="DNS 观测状态" subtitle="历史/现有 DNS 证据，不代表登记或实时在线" data={dnsData} total={total}/>
    <Horizontal title="发现来源 TOP 8" subtitle="按独立来源标签统计，同一域可出现多次" data={uniqueSources}/>
    <Horizontal title="登记机构名称" subtitle="仅统计 WHOIS 中明确返回的机构字段" data={orgData}/>
    <Card className="dashboard-card">
      <CardHeader><CardTitle>注册年份分布</CardTitle><CardDescription>只统计确切日期；{formatNumber(missingYear)} 条没有返回注册日期</CardDescription></CardHeader>
      <CardContent>{years.length?<ChartContainer config={config} className="h-[270px] aspect-auto w-full" role="img" aria-label="注册年份分布">
        <BarChart accessibilityLayer data={years} margin={{top:4,right:8,left:-22,bottom:2}}>
          <CartesianGrid vertical={false} strokeDasharray="3 3"/><XAxis dataKey="label" tickLine={false} axisLine={false} minTickGap={16} tick={{fontSize:11}}/><YAxis allowDecimals={false} tickLine={false} axisLine={false}/>
          <ChartTooltip content={<ChartTooltipContent/>}/><Bar dataKey="value" radius={[4,4,0,0]} isAnimationActive={false}/>
        </BarChart>
      </ChartContainer>:<div className="empty-chart">本批未返回明确注册日期</div>}</CardContent>
    </Card>
    <Card className="dashboard-card">
      <CardHeader><CardTitle>实际 WHOIS 查询批次</CardTitle><CardDescription>按记录查询日期计数，不推断历史增长速度</CardDescription></CardHeader>
      <CardContent><ChartContainer config={config} className="h-[270px] aspect-auto w-full" role="img" aria-label="查询日期统计">
        {queryData.length>1?<AreaChart data={queryData} accessibilityLayer margin={{left:-14,right:12,top:8}}>
          <CartesianGrid vertical={false} strokeDasharray="3 3"/><XAxis dataKey="label" tickLine={false} axisLine={false} minTickGap={18}/><YAxis allowDecimals={false} tickLine={false} axisLine={false}/>
          <ChartTooltip content={<ChartTooltipContent/>}/><Area dataKey="value" type="linear" fill="#2563eb33" stroke="#2563eb" strokeWidth={2.5} isAnimationActive={false}/>
        </AreaChart>:<BarChart data={queryData} accessibilityLayer margin={{left:-14,right:12,top:8}}>
          <CartesianGrid vertical={false} strokeDasharray="3 3"/><XAxis dataKey="label" tickLine={false} axisLine={false}/><YAxis allowDecimals={false} tickLine={false} axisLine={false}/>
          <ChartTooltip content={<ChartTooltipContent/>}/><Bar dataKey="value" radius={[6,6,0,0]} maxBarSize={70} isAnimationActive={false}/>
        </BarChart>}
      </ChartContainer></CardContent>
    </Card>
    <Card className="dashboard-card chart-span">
      <CardHeader><CardTitle>关键字段覆盖率</CardTitle><CardDescription>空字段就是未知，不填补猜测值。联系人字段不参与聚合。</CardDescription></CardHeader>
      <CardContent>
        <ChartContainer config={config} className="h-[240px] aspect-auto w-full" role="img" aria-label="关键字段覆盖率">
          <BarChart data={fieldData} accessibilityLayer layout="vertical" margin={{left:3,right:10}}>
            <CartesianGrid horizontal={false} strokeDasharray="3 3"/><XAxis type="number" allowDecimals={false} tickLine={false} axisLine={false}/><YAxis dataKey="label" type="category" width={125} tickLine={false} axisLine={false} tick={{fontSize:11}}/>
            <ChartTooltip content={<ChartTooltipContent/>}/><Bar dataKey="known" stackId="coverage" fill="var(--color-known)" radius={[0,0,0,0]} isAnimationActive={false}/><Bar dataKey="missing" stackId="coverage" fill="var(--color-missing)" radius={[0,4,4,0]} isAnimationActive={false}/>
          </BarChart>
        </ChartContainer>
        <div className="coverage-legend"><span><i style={{background:'#0d9488'}}/> 已记录</span><span><i style={{background:'#a3a3a3'}}/> 未记录</span></div>
      </CardContent>
    </Card>
  </section>
}
