'use strict';
const $ = s => document.querySelector(s);
const esc = value => String(value ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const full = n => Number(n || 0).toLocaleString('en-US');
const compact = n => n >= 1e9 ? (n / 1e9).toFixed(2) + ' B' : n >= 1e6 ? (n / 1e6).toFixed(2) + ' M' : n >= 1e3 ? (n / 1e3).toFixed(1) + ' K' : full(n);
const pct = n => (100 * (n || 0)).toFixed(1) + '%';
const date = (n, detailed = false) => n ? new Date(n * 1000).toLocaleString('zh-CN', detailed ? {month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',second:'2-digit',hour12:false} : {month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hour12:false}) : '—';
const shortPath = p => p ? p.split('/').filter(Boolean).slice(-1)[0] : '未知项目';
const ratio = (a,b) => b ? a/b : 0;
const routeLink = (sid, tid) => '#session/' + encodeURIComponent(sid) + (tid ? '/turn/' + encodeURIComponent(tid) : '');
const state = {range:'7', from:null, to:null, page:0, sort:'total', unit:'tokens', data:null, kind:'overview', session:null, turn:null, execution:'', contextAgent:'', metricsExpanded:false, open:new Set(), request:0};
try{const unit=localStorage.getItem('token-lens-unit');if(Object.hasOwn(unitLabels,unit))state.unit=unit;}catch(e){/* Optional display preference. */}
let controller;
let refreshing=false;
const messageCache=new Map();
const treeDisclosure=new Map();
let sidebarCollapsed=false;
try {const saved=localStorage.getItem('token-lens-sidebar');sidebarCollapsed=saved?saved==='collapsed':matchMedia('(max-width:850px)').matches;} catch(e) { /* Storage may be disabled. */ }
function setSidebar(collapsed) {
  sidebarCollapsed=collapsed;
  document.body.classList.toggle('sidebar-collapsed',collapsed);
  const button=$('#sidebar-toggle');
  button.textContent=collapsed?'›':'‹';
  button.setAttribute('aria-expanded',String(!collapsed));
  button.setAttribute('aria-label',collapsed?'展开侧边栏':'收起侧边栏');
  button.title=collapsed?'展开侧边栏':'收起侧边栏';
  try {localStorage.setItem('token-lens-sidebar',collapsed?'collapsed':'expanded');} catch(e) { /* Optional preference only. */ }
}
$('#sidebar-toggle').addEventListener('click',()=>setSidebar(!sidebarCollapsed));
setSidebar(sidebarCollapsed);

function toolOutput(s) {
  return s.missing_results && !s.output_chars?'返回未记录':compact(s.output_chars)+' 字符'+(s.missing_results?' + 未记录':'');
}
function toolCell(s) {
  if(!s)return '<span class="tool-muted">待索引</span>';
  if(!s.calls)return `<span class="tool-muted">${s.unavailable_requests?'定位不可用':'未记录工具'}</span>`;
  const names=s.tools.map(t=>t.name);
  return `<div class="tool-cell" title="${esc(names.join(' · '))} · 返回文本 ${full(s.output_chars)} 字符 / ${full(s.output_bytes)} B"><span>${esc(names.slice(0,2).join(' · '))}${names.length>2?' …':''}</span><small>${full(s.calls)} 次 · ${toolOutput(s)}${s.unavailable_requests?' · 部分未知':''}</small></div>`;
}
function toolOverview(s) {
  if(!s)return '';
  return `<details class="tool-overview"><summary>工具 <b>${full(s.calls)} 次</b><span>返回文本 ${toolOutput(s)}${s.unavailable_requests?' · '+full(s.unavailable_requests)+' 条定位不可用':''}</span></summary><div class="tool-chips">${s.tools.map(t=>`<span title="${full(t.output_bytes)} B；${full(t.missing_results)} 次调用没有返回记录"><b>${esc(t.name)}</b> ${full(t.calls)} 次 · ${toolOutput(t)}</span>`).join('')||'<span>没有可关联的工具调用</span>'}</div><p>按可见返回文本统计字符和 UTF-8 字节，不含媒体原始数据。工具返回不等于模型输出 token；摘要按日志区间关联。</p></details>`;
}
function agentName(r) {return r.agent_label||(r.is_agent?(r.source==='guardian_review'?'自动审核':'子 Agent')+' · '+r.thread_id.slice(-8):'主 Agent');}
function visibleTurnRequests() {
  const rows=state.data?.requests||[];
  return state.contextAgent?rows.filter(r=>r.thread_id===state.contextAgent):rows;
}
function renderTurnNavigation() {
  const nav=$('#turn-navigation');
  nav.hidden=state.kind!=='turn';
  if(nav.hidden){nav.innerHTML='';return;}
  const requests=visibleTurnRequests(), rows=sliced(requests), groups=new Map(),scroll=nav.scrollTop;
  for(const row of rows){const key=row.thread_id+'/'+row.turn_id;if(!groups.has(key))groups.set(key,[]);groups.get(key).push(row);}
  const open=(key,defaultValue=false)=>(treeDisclosure.has(key)?treeDisclosure.get(key):defaultValue)?'open':'';
  const jump=(r,label,extra='')=>`<button data-jump-request="${esc(r.id)}" ${extra} title="定位请求 #${r.number} · 模型输出 ${full(r.output_tokens)} tokens">${label}</button>`;
  const node=r=>{
    const s=r.tools, tools=s?.tools||[], key='request:'+r.id;
    const label=`<span class="tree-request-number">#${r.number}</span><span class="tree-request-label">${s?.calls?full(s.calls)+' 次工具':s?.unavailable_requests?'定位不可用':s?'未记录工具':'待索引'}</span>`;
    const active=state.open.has(r.id)?' selected':'';
    if(!tools.length)return `<li class="tree-request${active}">${jump(r,label)}</li>`;
    return `<li class="tree-request${active}"><details data-tree-key="${esc(key)}" ${open(key)}><summary><span>${label}</span>${jump(r,'↗','class="tree-locate" aria-label="定位请求 #'+r.number+'"')}</summary><ul>${tools.map(t=>`<li>${jump(r,`<span class="tree-tool-name">${esc(t.name)}</span><small>${toolOutput(t)}</small>`,'class="tree-tool"')}</li>`).join('')}</ul></details></li>`;
  };
  nav.innerHTML=`<div class="tree-heading"><span>本轮导航</span><small>${full(requests.length)} 条请求</small></div><nav aria-label="本轮请求导航">${[...groups].map(([key,items])=>`<details class="tree-execution" data-tree-key="${esc(key)}" ${open(key,true)}><summary>${esc(agentName(items[0]))} <small>· ${esc(items[0].turn_id.slice(-6))}</small><span>${items.length}</span></summary><ul>${items.map(node).join('')}</ul></details>`).join('')||'<p class="tree-empty">当前筛选无请求</p>'}</nav><div class="tree-pager"><button data-page="prev" ${state.page===0?'disabled':''} aria-label="导航上一页">‹</button><span>${state.page+1} / ${Math.max(1,Math.ceil(requests.length/50))}</span><button data-page="next" ${(state.page+1)*50>=requests.length?'disabled':''} aria-label="导航下一页">›</button></div><p class="tree-note">展开查看工具，↗ 打开单条对话</p>`;
  nav.scrollTop=scroll;
}
function jumpRequest(id) {
  const requests=visibleTurnRequests(), index=requests.findIndex(r=>r.id===id);
  if(index<0)return;
  state.page=Math.floor(index/50);state.open.clear();state.open.add(id);render();
  document.getElementById('messages-'+requests[index].number)?.scrollIntoView({block:'start'});
}
document.addEventListener('toggle',e=>{if(e.target.id==='metric-details')state.metricsExpanded=e.target.open;if(e.target.dataset?.treeKey)treeDisclosure.set(e.target.dataset.treeKey,e.target.open);},true);

function query() {
  const q = new URLSearchParams();
  const now = new Date();
  let from = state.from, to = state.to;
  if (state.range !== 'custom') {
    from = null; to = null;
    if (state.range !== 'all') {
      const start = new Date(now.getFullYear(),now.getMonth(),now.getDate());
      if (state.range !== 'today') start.setDate(start.getDate()-Number(state.range)+1);
      from = start.getTime()/1000;
    }
  }
  if (from !== null) q.set('from',from);
  if (to !== null) q.set('to',to);
  ['project','model','scope'].forEach(id => { if ($('#'+id).value) q.set(id,$('#'+id).value); });
  if ($('#search').value.trim()) q.set('q',$('#search').value.trim());
  if (state.kind==='turn' && state.execution) q.set('execution',state.execution);
  return q.toString();
}

async function get(path, signal) {
  const r = await fetch(path, {signal});
  if (!r.ok) {
    const error=await r.json().catch(()=>({}));
    throw new Error(error.error||'本地服务暂时不可用（' + r.status + '）');
  }
  return r.json();
}

async function waitForSync(requestedAt, signal) {
  const deadline=Date.now()+30000;
  while(Date.now()<deadline) {
    const status=await get('/api/status',signal);
    if(status.scan?.started_at>=requestedAt)return status.scan;
    await new Promise(resolve=>setTimeout(resolve,350));
  }
  throw new Error('采集尚未完成，后台会继续处理，请稍后再试');
}

function metric(label, value, note, primary=false, symbol='◌', raw) {
  const pieces = String(value).split(' ');
  return `<div class="metric ${primary?'primary':''}"><div class="metric-label">${label}<span class="symbol" aria-hidden="true">${symbol}</span></div><div class="metric-value" title="${esc(raw === undefined ? value : full(raw))}">${esc(pieces[0])}${pieces[1]?`<small>${esc(pieces[1])}</small>`:''}</div><div class="metric-caption">${note}</div></div>`;
}
function metrics(s) {
  const costs=s.costs?['credits','usd'].map(unit=>metric(unit==='credits'?'Credits 估算（标价）':'美元估算（API）',amount(s.costs[unit].total,unit),(unit==='credits'?`<span class="credit-reference">占 ${full(creditReference().credits)}：${esc(creditsShare(referenceCredits(s.costs[unit])))}</span>`:'')+(s.costs[unit].unpriced_requests?`${full(s.costs[unit].unpriced_requests)} 条未定价 · 已知部分`:'按当前费率 · 非实际账单'),false,unit==='usd'?'$':'≋')).join(''):'';
  return unitToolbar()+`<section class="metrics ${s.costs?'has-costs':''}" aria-label="用量摘要">${metric('Token 总量', compact(s.total_tokens), `${full(s.sessions)} 个 session · ${full(s.turns)} 个 turn`,true,'◇',s.total_tokens)}${costs}</section><details id="metric-details" class="metric-details"${state.metricsExpanded?' open':''}><summary>更多 Token 指标</summary><section class="metrics has-costs" aria-label="其他 Token 指标">${metric('未缓存输入', compact(s.uncached_input_tokens), `占输入 ${pct(ratio(s.uncached_input_tokens,s.input_tokens))}` ,false,'↗',s.uncached_input_tokens)}${metric('缓存命中率', pct(s.cache_hit_rate), `${compact(s.cached_input_tokens)} 缓存输入 tokens`,false,'◷')}${metric('输出 Token',compact(s.output_tokens),`含 ${compact(s.reasoning_output_tokens)} 推理 tokens`,false,'↙',s.output_tokens)}</section></details>`+costSummary(s);
}
const legend = '<div class="legend"><span>未缓存输入</span><span class="cached">缓存输入</span><span class="output">输出</span></div>';
function dailyChart(daily) {
  const max = Math.max(.000001,...daily.map(x=>measured(x)||0)), labelValue=n=>state.unit==='tokens'?compact(n):amount(n,state.unit);
  return `<section class="panel"><div class="panel-heading"><h2>每日消耗 · ${unitLabels[state.unit]}</h2>${legend}</div><div class="daily-wrap"><div class="axis"><span>${labelValue(max)}</span><span>${labelValue(max/2)}</span><span>0</span></div><div class="daily" role="group" aria-label="每日 ${unitLabels[state.unit]} 消耗，点击可筛选日期">${daily.map((d,i)=>{
    const label = d.day.slice(5).replace('-','/');
    const cost=d.costs?.[state.unit], parts=cost?.breakdown, total=measured(d)||0;
    const segments=state.unit==='tokens'?[d.uncached_input_tokens,d.cached_input_tokens,d.output_tokens]:[parts?.input+parts?.cache_write||0,parts?.cached||0,parts?.output+parts?.reasoning||0];
    const description = `${d.day} · ${full(d.total_tokens)} tokens · ${cost?costHint(cost,state.unit):'缓存命中 '+pct(d.cache_hit_rate)}`;
    return `<button class="day" data-day="${d.day}" aria-label="${esc(description)}" title="${esc(description)}"><span class="bar" style="height:${(total/max)*84}%">${segments.map((v,j)=>`<i class="${j===1?'cache':j===2?'out':''}" style="height:${ratio(v,total)*100}%"></i>`).join('')}</span><span class="day-label">${daily.length<=14 || i%Math.ceil(daily.length/10)===0 ? label : ''}${cost?.unpriced_requests?'*':''}</span></button>`;
  }).join('') || '<div class="empty">当前范围暂无记录</div>'}</div></div></section>`;
}
function modelChart(models,total) {
  const items=[...models].sort((a,b)=>(measured(b)??-1)-(measured(a)??-1));
  return `<section class="panel"><div class="panel-heading"><h2>模型分布</h2><small>按 ${unitLabels[state.unit]}${state.unit==='tokens'?' 总量':' 已定价部分'}</small></div><div class="models">${items.map(m=>`<button class="model-item" data-model="${esc(m.model)}" title="筛选 ${esc(m.model)}"><div class="model-top"><span>${esc(m.model)}</span><b>${esc(measuredLabel(m))}</b></div><div class="track"><i style="width:${ratio(measured(m),total)*100}%"></i></div><div class="model-sub">${measured(m)===null?'未纳入估算':pct(ratio(measured(m),total))} · ${full(m.requests)} 次请求 / 记录${m.costs?.[state.unit]?.unpriced_requests?' · 含未定价':''}</div></button>`).join('') || '<div class="empty">暂无数据</div>'}</div></section>`;
}
function empty(message='试试扩大时间范围或重置筛选条件。') {return `<div class="panel empty"><h3>当前范围没有用量记录</h3><p>${esc(message)}</p><button class="button" data-action="reset">查看全部记录</button></div>`;}
function tablePanel(title, count, head, rows, foot, sortable=true) {
  const pages=Math.max(1,Math.ceil(count/50));
  return `<section class="panel table-panel"><div class="panel-heading"><div class="table-info"><h2>${title}</h2><span class="count-badge">${full(count)}</span></div>${sortable?`<select class="sort" aria-label="排序方式" id="table-sort"><option value="total" ${state.sort==='total'?'selected':''}>${unitLabels[state.unit]} 从高到低 ↓</option><option value="time" ${state.sort==='time'?'selected':''}>时间从新到旧 ↓</option><option value="chronological" ${state.sort==='chronological'?'selected':''}>时间从旧到新 ↑</option></select>`:'<span class="tag">按时间顺序</span>'}</div><div class="table-wrap"><table><thead><tr>${head.map(x=>`<th>${x}</th>`).join('')}</tr></thead><tbody>${rows.join('')}</tbody></table></div><div class="table-footer"><span>${foot}</span><span><button data-page="prev" ${state.page===0?'disabled':''}>←</button> ${state.page+1} / ${pages} <button data-page="next" ${state.page+1>=pages?'disabled':''}>→</button></span></div></section>`;
}
function sliced(items) {state.page=Math.min(state.page,Math.max(0,Math.ceil(items.length/50)-1));return items.slice(state.page*50,(state.page+1)*50);}
function sorted(items) {return [...items].sort((a,b)=>state.sort==='total'?(measured(b)??-1)-(measured(a)??-1):state.sort==='time'?b.first_at-a.first_at:a.first_at-b.first_at);}
function usageCell(n,max) {return `<td class="token-cell"><span class="cell-number" title="${full(n)}">${compact(n)}</span><div class="track"><i style="width:${100*ratio(n,max)}%"></i></div></td>`;}
function coverage(s) {return `${full(s.requests)} 次请求 / 记录 · ${full(s.exact_requests)} 条逐次记录 · ${full(s.requests-s.exact_requests-(s.telemetry_requests||0))} 条历史还原${s.telemetry_requests?' · '+full(s.telemetry_requests)+' 条遥测核对':''}${s.quality_warnings?` · ${full(s.quality_warnings)} 条需注意的记录`:''}`;}

let supplementalSessions=[];
function supplementalPanel(rows=[]) {
  if(!rows.length)return '';
  return `<details class="panel supplemental-panel"><summary>补充采集记录 <span class="count-badge">${full(rows.length)}</span><span class="tag warn">用量不完整</span></summary><p class="supplemental-note">以下记录来自本机诊断日志或遥测。缺失的 Token、Credits 和美元用量未知，未计入上方汇总；上下文观测不是消耗总量。可按关键词、时间、模型或项目筛选。</p><div class="supplemental-list">${rows.map(r=>`<details class="supplemental-record"><summary><span>${esc(r.preview||'未保留用户正文')}</span><small>${date(r.occurred_at,true)} · ${esc(r.model)} · 用量未知${r.measured_requests?'（部分请求已核对）':''}</small></summary><div class="supplemental-body"><pre>${esc(r.prompt||'没有可恢复的用户输入')}</pre>${r.truncated?'<p class="message-warning">用户输入超过 32 KiB，已截断。</p>':''}<p>${esc(shortPath(r.project))} · ${esc(r.thread_id)}</p><p>上下文观测：${r.context_samples.length?r.context_samples.map(s=>`<span title="${esc(date(s.occurred_at,true))}">${full(s.tokens)}</span>`).join(' → ')+' tokens':'未采集'}。${r.measured_requests?`已核对 ${r.measured_requests} 次请求，仍有 ${r.missing_samples} 次采样未核对。`:''}</p><p>工具：${r.tools.length?r.tools.map(t=>`${esc(t.name)} × ${full(t.calls)}`).join(' · '):'未采集到调用'}；工具返回正文未保留。</p><label class="supplemental-association">所属会话 <select aria-label="关联所属会话"><option value="">独立展示（未确认归属）</option>${supplementalSessions.map(s=>`<option value="${esc(s.id)}" ${r.session_id===s.id?'selected':''}>${esc(s.title||s.id)}</option>`).join('')}</select><button class="button" data-supplemental-link="${esc(r.thread_id)}">保存关联</button></label>${r.session_id?`<a href="${routeLink(r.session_id)}">打开所属会话 ↗</a>`:''}</div></details>`).join('')}</div></details>`;
}
function telemetryCard(d={}) {
  const enabled=d.config?.enabled;
  return `<section class="panel status-card"><h3>侧聊与临时会话补采</h3><p>历史诊断日志恢复用户输入和上下文观测。后续通过本机遥测收集计量；只有与采样日志唯一核对的请求才纳入估算。预热、缺失字段及无法确认的事件保持待核验。</p><div class="status-list"><div class="status-row"><span>本地遥测</span><b>${enabled?'已配置':'未开启'}</b></div><div class="status-row"><span>接收状态</span><b>${d.latest_telemetry?date(d.latest_telemetry,true):'等待首次遥测'}</b></div><div class="status-row"><span>已接收事件</span><b>${full(d.telemetry_events||0)}</b></div><div class="status-row"><span>已核对请求 / 待核验计量事件</span><b>${full(d.measured_requests||0)} / ${full(d.pending_events||0)}</b></div><div class="status-row"><span>已恢复 Turn / 本次扫描行数</span><b>${full(d.observed_turns||0)} / ${full(d.diagnostics?.rows||0)}</b></div></div><p>开启或关闭后需重新打开 Codex 才能加载配置。接收服务需保持运行；关闭或休眠期间，临时会话的用量可能无法补回。遥测未保存完整助手回复或工具结果。</p><button class="button" data-telemetry="${enabled?'off':'on'}">${enabled?'关闭本地遥测':'开启本地遥测'}</button><p role="status" id="telemetry-message"></p>${d.diagnostics?.errors?.length?`<pre>${esc(d.diagnostics.errors.join('\n'))}</pre>`:''}</section>`;
}
async function supplementalAction(button) {
  button.disabled=true;
  try {
    const telemetry=button.dataset.telemetry;
    const body=telemetry?{enabled:telemetry==='on'}:{thread_id:button.dataset.supplementalLink,session_id:button.closest('.supplemental-association').querySelector('select').value};
    const response=await fetch(telemetry?'/api/telemetry':'/api/supplemental/link',{method:'POST',headers:{'Content-Type':'application/json','X-Token-Lens':'1'},body:JSON.stringify(body)});
    const result=await response.json();if(!response.ok)throw new Error(result.error||'保存失败');
    await load(true);
    if(telemetry)$('#telemetry-message').textContent='配置已保存，请重新打开 Codex。';
  }catch(e){$('#error').textContent=e.message;$('#error').hidden=false;}
  finally {button.disabled=false;}
}

function overview(d) {
  const s=d.summary, items=sorted(d.sessions), max=Math.max(1,...items.map(x=>x.total_tokens));
  const rows=sliced(items).map((r,i)=>`<tr class="clickable" data-route="${routeLink(r.id)}"><td class="rank">${String(state.page*50+i+1).padStart(2,'0')}</td><td><div class="session-title"><a href="${routeLink(r.id)}">${esc(r.title)}</a></div><div class="row-subtitle" title="${esc(r.project)}">${esc(shortPath(r.project))} · ${r.threads} 个代理线程${r.archived?' · 已归档':''}</div></td><td><span class="tag">${esc(r.models[0])}</span>${r.models.length>1?` <span class="tag">+${r.models.length-1}</span>`:''}</td><td>${full(r.turns)}</td>${usageCell(r.total_tokens,max)}${costCell(r,'credits')}<td>${pct(r.cache_hit_rate)}</td><td class="row-subtitle">${date(r.last_at)}</td><td class="arrow">›</td></tr>`);
  return metrics(s)+`<div class="charts">${dailyChart(d.daily)}${modelChart(d.models,measured(s))}</div>`+(s.requests?`<div class="insight"><span aria-hidden="true">↳</span><div>子代理与自动审核消耗 <strong>${compact(s.agent_tokens)}</strong> tokens，占总量 <strong>${pct(ratio(s.agent_tokens,s.total_tokens))}</strong>。已计入所属会话。</div></div>`:'')+(items.length?tablePanel('会话明细',items.length,['#','Session','模型','Turns','Token 总量','Credits 估算','缓存命中','最近消耗',''],rows,coverage(s)):empty())+supplementalPanel(d.supplemental);
}
function sessionView(d) {
  const items=sorted(d.turns), max=Math.max(1,...items.map(x=>x.total_tokens));
  const top=[...items].filter(x=>measured(x)!==null).sort((a,b)=>(measured(b)||0)-(measured(a)||0))[0];
  const rows=sliced(items).map(r=>`<tr class="clickable" data-route="${routeLink(d.id,r.id)}"><td><span class="tag">Turn ${r.number}</span><div class="row-subtitle">${date(r.first_at)}</div></td><td class="turn-preview"><a href="${routeLink(d.id,r.id)}">${esc(r.preview||'此 turn 没有可用的用户摘要')}</a><div class="row-subtitle">${esc(r.models.join(' · '))} · 记录跨度 ${duration(r.duration_seconds)} · ${r.execution_turns} 个执行 turn</div></td><td>${full(r.requests)}</td>${usageCell(r.total_tokens,max)}${costCell(r,'credits')}<td>${pct(r.cache_hit_rate)}</td><td>${toolCell(r.tools)}</td><td>${statusBadge(r.status)}</td><td class="arrow">›</td></tr>`);
  return metrics(d.summary)+(top?`<div class="insight"><span aria-hidden="true">↗</span><div>消耗最高：<a href="${routeLink(d.id,top.id)}"><strong>Turn ${top.number}</strong></a>，${esc(measuredLabel(top))} ${unitLabels[state.unit]}，占当前会话${state.unit==='tokens'?'':'已定价部分'}的 <strong>${pct(ratio(measured(top),measured(d.summary)))}</strong>。</div></div>`:'')+(items.length?tablePanel('Turn 明细',items.length,['Turn','用户请求 / 摘要','请求 / 记录','Token 总量','Credits 估算','缓存命中','工具 / 返回文本','状态',''],rows,coverage(d.summary)):empty())+supplementalPanel(d.supplemental);
}
function duration(s) {return s<60?Math.round(s)+' 秒':s<3600?(s/60).toFixed(1)+' 分钟':(s/3600).toFixed(1)+' 小时';}
function statusBadge(s) {const labels={running:'未见结束事件',completed:'已完成',interrupted:'已中断',observed:'历史记录'};return `<span class="tag ${s==='interrupted'?'warn':''}">${labels[s]||esc(s)}</span>`;}
// Context belongs to a thread, even when that agent resumes across execution turns.
function contextAgents(rows) {
  const groups=new Map();
  for(const row of rows) {
    if(!groups.has(row.thread_id))groups.set(row.thread_id,[]);
    groups.get(row.thread_id).push(row);
  }
  return [...groups].map(([id,items])=>({id,items:[...items].sort((a,b)=>a.occurred_at-b.occurred_at||a.id.localeCompare(b.id))}))
    .sort((a,b)=>Number(Boolean(a.items[0].is_agent))-Number(Boolean(b.items[0].is_agent))||a.items[0].occurred_at-b.items[0].occurred_at||a.id.localeCompare(b.id));
}
const contextColors=new Map();
function contextColor(id) {
  const palette=['#207c57','#547aca','#b56827','#9564b5','#13818d','#c15f83','#737521','#835b48'];
  if(!contextColors.has(id)) {
    const n=contextColors.size;
    contextColors.set(id,palette[n]||`hsl(${Math.round(n*137.508)%360} 55% 40%)`);
  }
  return contextColors.get(id);
}
function requestChart(rows) {
  const agents=contextAgents(rows);
  if(!agents.length){state.contextAgent='';return '';}
  const selected=agents.find(a=>a.id===state.contextAgent);
  if(!selected)state.contextAgent='';
  const visible=selected?[selected]:agents, items=visible.flatMap(a=>a.items);
  const shortLabel=a=>agentName(a.items[0]);
  const label=a=>{
    const r=a.items[0], title=r.thread_title;
    if(r.agent_label)return r.agent_label;
    return shortLabel(a)+(title&&title!==a.id&&title!==r.source?' · '+title.slice(0,48):'');
  };
  agents.forEach(a=>contextColor(a.id));
  // Keep both axes fixed when selecting a series so comparisons remain meaningful.
  const peak=Math.max(...items.map(x=>x.input_tokens)), ceiling=Math.max(...rows.map(x=>x.input_tokens)), scale=Math.max(1,ceiling);
  const start=Math.min(...rows.map(r=>r.occurred_at)), end=Math.max(...rows.map(r=>r.occurred_at));
  const x=r=>20+(end>start?(r.occurred_at-start)/(end-start):.5)*960, y=r=>140-r.input_tokens/scale*130;
  const lines=visible.map(a=>{
    const color=contextColor(a.id), points=a.items.map(r=>`${x(r)},${y(r)}`).join(' ');
    return `<polyline data-context-series="${esc(a.id)}" points="${points}" fill="none" stroke="${color}" stroke-width="2" vector-effect="non-scaling-stroke"><title>${esc(label(a))}</title></polyline>${a.items.length===1?`<circle cx="${x(a.items[0])}" cy="${y(a.items[0])}" r="4" fill="${color}"/>`:''}`;
  }).join('');
  return `<section class="panel section-gap"><div class="panel-heading context-heading"><div><h2>Agent 输入上下文走势</h2><small>峰值 ${compact(peak)} tokens · 每次请求的输入量（含缓存）</small></div><div class="context-agent-picker"><label for="context-agent">Agent</label><select id="context-agent" aria-label="选择上下文 Agent" title="${esc(selected?.id||'显示全部 Agent')}"><option value="" ${!selected?'selected':''}>全部 Agent · ${agents.length} 个</option>${agents.map(a=>`<option value="${esc(a.id)}" ${a.id===state.contextAgent?'selected':''}>${esc(label(a))} · ${a.items.length} 条</option>`).join('')}</select></div></div><div class="request-chart"><div class="context-legend" aria-label="Agent 图例">${agents.map(a=>`<button type="button" data-context-agent="${esc(a.id)}" aria-pressed="${!selected||a.id===selected.id}" title="${esc(label(a))} · ${esc(a.id)} · ${a.items.length} 条请求；点击单独查看，再次点击恢复全部"><i style="background:${contextColor(a.id)}" aria-hidden="true"></i>${esc(shortLabel(a))}<small>${a.items.length} 条</small></button>`).join('')}</div><div class="context-plot"><div class="context-axis" aria-hidden="true"><span>${compact(ceiling)}</span><span>${compact(ceiling/2)}</span><span>0</span></div><svg viewBox="0 0 1000 155" preserveAspectRatio="none" role="img" aria-label="${items.length} 条记录的输入 token 趋势，峰值 ${full(peak)}，显示 ${visible.length} 个 Agent，共用时间与输入 token 坐标"><path d="M20 10H980 M20 75H980 M20 140H980" stroke="#edf1eb" fill="none"/>${lines}</svg></div><div class="chart-captions"><span>${date(start,true)}</span><span>${items.length} 条记录 · ${visible.length} 个 Agent</span><span>${date(end,true)}</span></div><p class="context-chart-note">横轴为请求时间，纵轴为输入 tokens。点击图例单独查看，再次点击恢复全部；请求明细与左侧导航同步筛选，顶部消耗仍为当前 Turn 汇总。</p></div></section>`;
}
function selectContextAgent(id, legend=false) {
  if(state.kind!=='turn')return;
  state.contextAgent=legend&&state.contextAgent===id?'':id;
  state.page=0;
  render();
  if(legend)[...document.querySelectorAll('[data-context-agent]')].find(b=>b.dataset.contextAgent===id)?.focus({preventScroll:true});
  else $('#context-agent')?.focus({preventScroll:true});
}
function messageCard(m, requestId) {
  const isCall=['function_call','custom_tool_call'].includes(m.kind);
  const role=isCall?'工具调用':({user:'用户',assistant:'助手',tool:'工具返回'}[m.role]||m.role);
  return `<article class="message-card" data-message-id="${esc(m.id)}"><header><strong>${esc(role)}${m.name?' · '+esc(m.name):''}</strong><time>${date(Date.parse(m.timestamp)/1000,true)}</time></header><pre class="message-text">${esc(m.text)}</pre>${m.call_id?`<div class="message-call-id">${esc(m.call_id)}</div>`:''}${m.next_offset!==null?`<div class="message-more"><span>已显示 ${full(m.next_offset)} / ${full(m.total_chars)} 字符</span><button class="button" data-more-message="${esc(m.id)}" data-message-request="${esc(requestId)}">继续加载</button></div>`:''}${m.error?`<p class="message-error">${esc(m.error)}</p>`:''}</article>`;
}
function messagesHTML(requestId) {
  const entry=messageCache.get(requestId);
  if(!entry||entry.loading)return '<p class="messages-placeholder" role="status">正在读取这条请求的对话…</p>';
  if(entry.error)return `<p class="message-error" role="alert">${esc(entry.error)}</p><button class="button" data-retry-messages="${esc(requestId)}">重新读取</button>`;
  const d=entry.data;
  const column=(label,items,empty)=>`<section class="message-column"><h3>${label} <span class="count-badge">${items.length}</span></h3>${items.map(m=>messageCard(m,requestId)).join('')||`<p class="messages-placeholder">${empty}</p>`}</section>`;
  return `<p class="messages-note">${esc(d.note)}</p>${d.warnings.map(w=>`<p class="message-warning">${esc(w)}</p>`).join('')}${d.context.length?`<details class="message-context"><summary>本轮用户消息（用于对照，未重复计为本次新增输入）</summary>${d.context.map(m=>messageCard(m,requestId)).join('')}</details>`:''}<div class="message-grid">${column('↑ 上行 · 新增输入',d.input,'此区间没有可还原的新增用户或工具消息。')}${column('↓ 下行 · 助手输出',d.output,d.is_compaction?'压缩响应没有保存为可见对话消息。':'日志未保存可见回复，可能只有内部推理或未落盘内容。')}</div>${d.tool_results.length?`<details class="message-tool-results"><summary>工具执行结果 · ${d.tool_results.length} 条（供后续请求使用，不属于模型输出 token）</summary>${d.tool_results.map(m=>messageCard(m,requestId)).join('')}</details>`:''}`;
}
function updateMessagesPanel(id) {
  const panel=[...document.querySelectorAll('.request-conversation')].find(el=>el.dataset.requestId===id);
  if(panel) {
    const opened=new Set([...panel.querySelectorAll('details[open]')].map(el=>el.className));
    const scrolls=new Map([...panel.querySelectorAll('.message-card')].map(el=>[el.dataset.messageId,el.querySelector('.message-text').scrollTop]));
    panel.innerHTML=messagesHTML(id);
    panel.querySelectorAll('details').forEach(el=>{if(opened.has(el.className))el.open=true;});
    panel.querySelectorAll('.message-card').forEach(el=>{if(scrolls.has(el.dataset.messageId))el.querySelector('.message-text').scrollTop=scrolls.get(el.dataset.messageId);});
  }
}
async function ensureMessages(id,force=false) {
  if(!force&&messageCache.has(id))return;
  const entry={loading:true};messageCache.set(id,entry);updateMessagesPanel(id);
  try{entry.data=await get('/api/requests/'+encodeURIComponent(id)+'/messages');}
  catch(e){entry.error=e.message;}
  entry.loading=false;updateMessagesPanel(id);
}
async function moreMessage(button) {
  const requestId=button.dataset.messageRequest,id=button.dataset.moreMessage;
  const d=messageCache.get(requestId)?.data;if(!d)return;
  const m=['context','input','output','tool_results'].flatMap(k=>d[k]).find(m=>m.id===id);
  if(!m||m.next_offset===null)return;
  button.disabled=true;delete m.error;
  try {
    const chunk=await get('/api/requests/'+encodeURIComponent(requestId)+'/messages?'+new URLSearchParams({message:id,offset:m.next_offset}));
    m.text+=chunk.text;m.next_offset=chunk.next_offset;m.total_chars=chunk.total_chars;
  }catch(e){m.error=e.message;}
  updateMessagesPanel(requestId);
}
function requestDetailsRow(r) {
  const open=state.open.has(r.id),panelId='messages-'+r.number;
  return `<tr><td><button class="request-toggle" data-request="${esc(r.id)}" aria-expanded="${open}" aria-controls="${panelId}">${open?'−':'＋'} #${r.number}<small>对话</small></button></td><td>${date(r.occurred_at,true)}</td><td><span class="tag ${r.is_agent?'agent':''}" title="${esc(agentName(r))} · ${esc(r.thread_id)}">${esc(agentName(r))}</span><div class="row-subtitle">${esc(r.model)}${r.effort?' · '+esc(r.effort):''}</div></td><td title="${full(r.input_tokens)}">${compact(r.input_tokens)}</td><td title="${full(r.cached_input_tokens)}">${compact(r.cached_input_tokens)}</td><td title="${full(r.output_tokens)}">${compact(r.output_tokens)}</td><td title="${full(r.reasoning_output_tokens)}">${compact(r.reasoning_output_tokens)}</td><td class="cell-number" title="${full(r.total_tokens)}">${compact(r.total_tokens)}</td>${costCell(r,'credits')}<td>${toolCell(r.tools)}</td><td><span class="tag ${r.quality?'warn':''}" title="${esc(r.quality)}">${r.kind==='exact'?'逐次记录':r.kind==='telemetry_verified'?'遥测核对':'历史还原'}${r.quality?' *':''}</span></td></tr>${open?`<tr class="conversation-row" id="${panelId}"><td colspan="11"><div class="request-conversation" data-request-id="${esc(r.id)}">${messagesHTML(r.id)}</div><details class="message-provenance"><summary>原始记录信息</summary><dl class="request-details"><dt>Response ID</dt><dd>${esc(r.response_id||'旧版记录无 response_id')}</dd><dt>Thread / Turn</dt><dd>${esc(r.thread_id)} / ${esc(r.turn_id)}</dd><dt>原始文件 · 字节偏移</dt><dd>${esc(r.path)} · ${r.byte_offset}</dd><dt>统计来源</dt><dd>${esc(r.kind)}${r.quality?' · '+esc(r.quality):''}</dd><dt>缓存写入（输入子集）</dt><dd>${full(r.cache_write_input_tokens)}</dd></dl></details></td></tr>`:''}`;
}

function turnView(d) {
  const previousAgent=state.contextAgent, chart=requestChart(d.requests);
  if(previousAgent!==state.contextAgent)state.page=0;
  const requests=visibleTurnRequests(), visibleIds=new Set(requests.map(r=>r.id));
  for(const id of state.open)if(!visibleIds.has(id))state.open.delete(id);
  state.page=Math.max(0,Math.min(state.page,Math.ceil(requests.length/50)-1));
  const rows=sliced(requests).map(requestDetailsRow);
  const executionPicker = `<div class="execution-picker"><label for="execution">执行 Turn</label><select id="execution" aria-label="筛选执行 Turn"><option value="">全部 ${d.executions.length} 个（含续跑 / 子代理）</option>${d.executions.map((r,i)=>`<option value="${esc(r.id)}" ${state.execution===r.id?'selected':''}>${i+1}. ${esc(agentName(r))} · ${r.id.slice(-8)} · ${compact(r.total_tokens)} tokens</option>`).join('')}</select><span>可单独查看每个执行 turn 的消耗</span></div>`;
  return executionPicker+toolOverview(d.tools)+metrics(d.summary)+`<div id="context-chart">${chart}</div>`+(rows.length?tablePanel('请求明细',requests.length,['记录','时间','来源 / 模型','输入','缓存输入','输出','推理','总量','Credits 估算','工具 / 返回文本','依据'],rows,'点击“对话”查看上下行消息；展开阅读时暂停自动刷新。缓存 / 推理已包含在输入 / 输出中。',false):empty());
}
function collectionView(d) {
  const scan=d.scan||{}, hook=d.latest_hook, files=d.files||{};
  const card=(title,rows,description)=>`<section class="panel status-card"><h3>${title}</h3><p>${description}</p><div class="status-list">${rows.map(([k,v])=>`<div class="status-row"><span>${k}</span><b>${v}</b></div>`).join('')}</div></section>`;
  return `<div class="status-grid">${telemetryCard(d.supplemental)}${card('历史导入与增量扫描',[['已索引日志文件',full(files.files)+' 份'],['最近扫描',date(scan.scanned_at,true)],['程序版本',esc(d.version||'dev')],['本次新增读取',compact(scan.bytes_read||0)+' B'],['本次扫描耗时',full(scan.duration_ms)+' ms'],['等待写完的日志',full(files.pending)],['异常行',full(files.malformed)],['没有用量记录的线程',full(d.unmeasured_threads)]],'服务运行时每 3 秒扫描新增日志，前端每 5 秒刷新。服务关闭期间的记录会在下次启动时补齐。')}${card('Codex 生命周期 Hook',[['已收到事件',full(d.hooks_received)],['最近事件',hook?esc(hook.event):'尚未收到'],['最近触发时间',hook?date(hook.occurred_at,true):'等待首次触发'],['处理方式','结束事件触发 · 后台增量入库']],'Stop / SubagentStop / Interrupt / SessionEnd 触发本地采集。Hook 本身不消耗模型 token。安装后请在终端运行 codex，进入 Codex CLI 后通过 /hooks 信任新增定义；桌面版入口可能不同。')}<section class="panel status-card"><h3>数据保留与边界</h3><p>索引保留 token 数量、关联 ID、模型、时间、项目路径和用户摘要；侧聊补采还保留最多 32 KiB 用户输入及工具名称。数据库目录：<code>${esc(d.data_dir||'开发目录下的 .data')}</code>。不复制完整上下行对话或工具输出，也不向外部发送历史记录。本机遥测鉴权密钥仅保存在本机配置中。</p><p>没有用量记录的线程可能为空会话或缺失统计信息，不能把它们理解成已确认的零消耗。</p><p>采集 hook 可独立工作；页面关闭不影响服务采集，电脑休眠时暂停，醒来后补齐日志。</p></section><section class="panel status-card"><h3>${scan.errors?.length?'需要处理的日志':'采集检查'}</h3>${scan.errors?.length?`<pre>${esc(scan.errors.join('\n'))}</pre>`:'<p>最近一次扫描未报告文件读取错误。</p>'}<p>原始日志格式由 Codex 控制，可能随版本变化。异常行与标记记录需要复核；当前统计只覆盖可读取的本机历史。</p><a href="https://learn.chatgpt.com/docs/hooks" target="_blank" rel="noreferrer">查看官方 Hooks 文档 ↗</a></section></div>`;
}

function parseRoute() {
  const parts=location.hash.slice(1).split('/').map(decodeURIComponent);
  state.kind=parts[0]==='pricing'?'pricing':parts[0]==='collection'?'collection':parts[0]==='session'&&parts[1]?(parts[2]==='turn'&&parts[3]?'turn':'session'):'overview';
  state.session=parts[1]||null;state.turn=parts[3]||null;
}
function render() {
  const d=state.data;if(!d)return;
  const title=state.kind==='pricing'?'套餐与费率配置':state.kind==='overview'?'用量与费用':state.kind==='collection'?'采集状态':state.kind==='session'?d.title:'Turn 用量';
  $('#page-title').textContent=title;
  $('#page-title').style.fontSize=state.kind==='session'?'25px':'';
  $('#eyebrow').textContent={overview:'USAGE OVERVIEW',session:'SESSION EXPLORER',turn:'REQUEST EXPLORER',collection:'COLLECTION HEALTH',pricing:'PRICING SETTINGS'}[state.kind];
  $('#page-subtitle').textContent={overview:'从会话到单次请求，找到消耗发生在哪里。',session:'按主请求归并续跑、子代理与自动审核；点击 turn 可查看每个执行 turn 和逐次消耗。',turn:state.turn,collection:'历史数据回填与后续记录，都在本机完成。',pricing:'设置套餐参考额度及模型费率，所有设置只保存在本机。'}[state.kind];
  $('#breadcrumb').innerHTML='<a href="#">工作空间</a><span>/</span>'+(state.kind==='pricing'?'费率设置':state.kind==='overview'?'用量总览':state.kind==='collection'?'采集状态':`<a href="#">用量总览</a><span>/</span>${state.kind==='turn'?`<a href="${routeLink(state.session)}">Session</a><span>/</span>Turn`:`<span class="crumb-title">${esc(d.title)}</span>`}`);
  const settingsPage=['collection','pricing'].includes(state.kind);
  $('#filters').hidden=settingsPage;$('.range-tabs').hidden=settingsPage;
  $('#custom-dates').hidden=state.range!=='custom'||settingsPage;
  $('#refresh').hidden=state.kind==='pricing';
  $('#nav-overview').classList.toggle('active',!settingsPage);$('#nav-pricing').classList.toggle('active',state.kind==='pricing');$('#nav-collection').classList.toggle('active',state.kind==='collection');
  $('#content').innerHTML=state.kind==='pricing'?pricingView(d):state.kind==='overview'?overview(d):state.kind==='session'?sessionView(d):state.kind==='turn'?turnView(d):collectionView(d);
  renderTurnNavigation();
  const execution=$('#execution');if(execution)execution.addEventListener('change',()=>{state.execution=execution.value;state.page=0;state.open.clear();load();});
  const sort=$('#table-sort');if(sort)sort.addEventListener('change',()=>{state.sort=sort.value;state.page=0;render();});
  document.querySelectorAll('.request-conversation').forEach(el=>ensureMessages(el.dataset.requestId));
}

async function load(silent=false) {
  const request=++state.request;
  if(controller)controller.abort();controller=new AbortController();
  parseRoute();
  let path=state.kind==='pricing'?'/api/pricing':state.kind==='collection'?'/api/status':state.kind==='overview'?'/api/overview':`/api/sessions/${encodeURIComponent(state.session)}${state.kind==='turn'?'/turns/'+encodeURIComponent(state.turn):''}`;
  if(!silent)$('#content').setAttribute('aria-busy','true');
  try {
    const d=await get(path+'?'+query(),controller.signal);
    if(request!==state.request)return;
    state.data=d;render();$('#error').hidden=true;
    const progress=(state.kind==='collection'?d:d.status)?.progress;
    const banner=$('#scan-progress');
    banner.hidden=!progress?.running;
    if(progress?.running)banner.textContent=progress.total?`正在导入历史：已处理 ${full(progress.completed)} / ${full(progress.total)} 份日志文件。完成后统计会自动更新。`:'正在查找历史日志，统计会自动更新…';
    $('#live-status').className='connected';$('#live-status').textContent='已连接 · '+new Date().toLocaleTimeString('zh-CN',{hour12:false});
  } catch(e) {
    if(e.name==='AbortError')return;
    $('#error').textContent=e.message+'。请通过 Token Lens 启动入口重新打开，或运行 token-lens doctor 检查；现有数据保留在本机。';$('#error').hidden=false;
    $('#live-status').className='';$('#live-status').textContent='连接中断';
  } finally {if(request===state.request)$('#content').removeAttribute('aria-busy');}
}
async function options() {
  try {
    const d=await get('/api/options');
    supplementalSessions=d.sessions||[];
    for(const [id,values,label] of [['model',d.models,'全部模型'],['project',d.projects,'全部项目']]) {
      const el=$('#'+id),old=el.value;
      el.innerHTML=`<option value="">${label}</option>`+values.map(v=>`<option value="${esc(v)}">${esc(id==='project'?shortPath(v):v)}</option>`).join('');
      if(values.includes(old))el.value=old;
    }
  }catch(e){/* Main request exposes connection errors. */}
}
function chooseRange(value) {
  state.range=value;state.page=0;
  document.querySelectorAll('[data-range]').forEach(b=>b.classList.toggle('selected',b.dataset.range===value));
  $('#custom-dates').hidden=value!=='custom';
  if(value!=='custom')load();
}
function reset(all=false) {
  ['search','model','project'].forEach(id=>$('#'+id).value='');$('#scope').value='all';
  state.from=null;state.to=null;state.execution='';chooseRange(all?'all':'7');
}
document.addEventListener('click',e=>{
  const supplemental=e.target.closest('[data-supplemental-link],[data-telemetry]');if(supplemental){supplementalAction(supplemental);return;}
  const agent=e.target.closest('[data-context-agent]');if(agent){selectContextAgent(agent.dataset.contextAgent,true);return;}
  const pricing=e.target.closest('[data-pricing-action]');if(pricing){pricingAction(pricing);return;}
  const unit=e.target.closest('[data-unit]');if(unit&&Object.hasOwn(unitLabels,unit.dataset.unit)){state.unit=unit.dataset.unit;state.page=0;try{localStorage.setItem('token-lens-unit',state.unit);}catch(e){}render();return;}
  const jump=e.target.closest('[data-jump-request]');if(jump){jumpRequest(jump.dataset.jumpRequest);return;}
  const toggle=e.target.closest('[data-request]');
  if(toggle){const id=toggle.dataset.request;state.open.has(id)?state.open.delete(id):state.open.add(id);render();[...document.querySelectorAll('[data-request]')].find(b=>b.dataset.request===id)?.focus({preventScroll:true});return;}
  const retry=e.target.closest('[data-retry-messages]');if(retry){ensureMessages(retry.dataset.retryMessages,true);return;}
  const more=e.target.closest('[data-more-message]');if(more){moreMessage(more);return;}

  const el=e.target.closest('[data-route],[data-range],[data-day],[data-model],[data-page],[data-action]');if(!el)return;
  if(el.dataset.route && !e.target.closest('a,button,details'))location.hash=el.dataset.route;
  if(el.dataset.range)chooseRange(el.dataset.range);
  if(el.dataset.model){$('#model').value=el.dataset.model;state.page=0;load();}
  if(el.dataset.day){const day=el.dataset.day;$('#date-from').value=day;$('#date-to').value=day;chooseRange('custom');applyDates();}
  if(el.dataset.page){state.page+=el.dataset.page==='next'?1:-1;state.open.clear();render();}
  if(el.dataset.action==='reset')reset(true);
});
document.addEventListener('input',e=>updatePricingInput(e.target));
document.addEventListener('change',e=>{if(e.target.id==='context-agent'){selectContextAgent(e.target.value);return;}if(e.target.dataset.priceMode!==undefined||e.target.dataset.creditPreset!==undefined)updatePricingInput(e.target);});
document.addEventListener('submit',e=>{if(e.target.id==='pricing-form'){e.preventDefault();savePricing();}});
['model','project','scope'].forEach(id=>$('#'+id).addEventListener('change',()=>{state.page=0;load();}));
let debounce;$('#search').addEventListener('input',()=>{clearTimeout(debounce);debounce=setTimeout(()=>{state.page=0;load();},250);});
$('#clear').addEventListener('click',()=>reset());
function applyDates(){
  const from=$('#date-from').value,to=$('#date-to').value;
  if(!from||!to||from>to){$('#date-message').textContent='请选择有效的起止日期';return;}
  state.from=new Date(from+'T00:00:00').getTime()/1000;
  const end=new Date(to+'T00:00:00');end.setDate(end.getDate()+1);state.to=end.getTime()/1000;
  $('#date-message').textContent='';state.page=0;load();
}
$('#apply-dates').addEventListener('click',applyDates);
$('#refresh').addEventListener('click',async()=>{
  const button=$('#refresh'),label=button.querySelector('span');
  const refreshController=new AbortController();
  const timeout=setTimeout(()=>refreshController.abort(),35000);
  button.disabled=true;refreshing=true;label.textContent='采集中…';
  try {
    const r=await fetch('/api/sync',{method:'POST',headers:{'X-Token-Lens':'1'},signal:refreshController.signal});
    if(!r.ok)throw new Error(r.status===403?'刷新请求被拒绝，请从本机地址打开页面':`刷新接口返回 HTTP ${r.status}`);
    const queued=await r.json();
    const scan=await waitForSync(queued.requested_at,refreshController.signal);
    messageCache.clear();
    await options();await load(true);
    if(scan.errors?.length){$('#error').textContent=`已更新，但有 ${scan.errors.length} 份日志读取失败，详见采集状态。`;$('#error').hidden=false;}
  } catch(e) {
    $('#error').textContent=e.name==='AbortError'?'刷新等待超时，请稍后重试。':e instanceof TypeError?'无法连接本地刷新接口，请确认服务仍在运行。':e.message;
    $('#error').hidden=false;
  } finally {
    clearTimeout(timeout);button.disabled=false;refreshing=false;label.textContent='刷新数据';
  }
});
$('#method-button').addEventListener('click',()=>$('#method').showModal());
$('#method').addEventListener('click',e=>{if(e.target===$('#method')){const r=e.target.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)e.target.close();}});
window.addEventListener('hashchange',()=>{state.page=0;state.execution='';state.contextAgent='';contextColors.clear();state.open.clear();messageCache.clear();load();window.scrollTo(0,0);});
options().then(()=>load());
setInterval(()=>{if(!document.hidden&&state.kind!=='pricing'&&!document.querySelector('.supplemental-panel[open]')&&!$('#method').open&&!refreshing&&!(state.kind==='turn'&&document.querySelector('.request-conversation')))load(true);},5000);
setInterval(()=>{if(!document.hidden&&!refreshing)options();},60000);
