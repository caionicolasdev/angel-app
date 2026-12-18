'use strict';
// Skills e Executor do Angel. Carregado antes de app.js; usa as funções de interface de app.js só quando chamadas.
// O código executado vem sempre da resposta salva no servidor: o navegador só informa mensagem e número do bloco.
let manualSkills=new Set();
const LANG_NAME={python:'Python',powershell:'PowerShell',javascript:'JavaScript'};
const RUN_RE=/```(python|powershell|javascript)[ \t]+angel-run[^\n]*\n([\s\S]*?)```/g;
function runBlocks(body){return [...String(body||'').matchAll(RUN_RE)].map(x=>({lang:x[1],code:x[2]}))}
function skillList(){return Array.isArray(data?.skills)?data.skills:[]}
function skillName(id){return skillList().find(s=>s.id===id)?.name||id}
function renderSkillPicker(g,q){
 const list=skillList().filter(s=>!q||(s.name+' '+s.id+' '+s.summary).toLocaleLowerCase().includes(q));
 for(const s of list){const has=manualSkills.has(s.id);const b=button('',()=>{if(has)manualSkills.delete(s.id);else{if(manualSkills.size>=6){toast('Escolha no máximo 6 skills.');return}manualSkills.add(s.id)}renderSelected();renderModels()},'picker-model skill-option');
  b.setAttribute('role','switch');b.setAttribute('aria-checked',String(has));b.setAttribute('aria-label',s.name);b.dataset.model='skill:'+s.id;b.title=s.summary;
  let name=el('span',s.name,'picker-model-label');name.append(el('small',s.available?s.summary:'Indisponível no Angel: '+s.unavailable_reason));
  b.append(el('span',undefined,'dot skill'),name,el('span',undefined,'model-switch'+(has?' on':'')));g.append(b)}
 if(!list.length)g.append(el('p','Nenhuma skill encontrada.','muted'))}
function renderSkillChips(s){for(const id of manualSkills){const chip=button('Skill · '+skillName(id)+' ×',()=>{manualSkills.delete(id);renderSelected()},'skill-chip');chip.prepend(el('span',undefined,'dot skill'));s.append(chip)}}
function formatSize(n){return n>1048576?(n/1048576).toFixed(1)+' MB':n>1024?Math.round(n/1024)+' KB':n+' B'}
async function downloadRunFile(run,f){if(window.angelCloud)return angelCloud.download(run,f);try{const r=await fetch('/api/run/'+run.id+'/file?path='+encodeURIComponent(f.path),{headers:{Authorization:'Bearer '+token}});if(!r.ok){let j={};try{j=await r.json()}catch{}throw Error(j.error||'Falha ao baixar.')}const url=URL.createObjectURL(await r.blob());const a=document.createElement('a');a.href=url;a.download=f.path.split('/').pop();document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),30000)}catch(e){toast(e.message)}}
function runView(run){const box=el('div',undefined,'run-result '+run.status);const label={ok:'Execução concluída',error:'Execução com erro',timeout:'Tempo limite atingido'}[run.status]||run.status;
 box.append(el('strong',label+' · bloco '+(run.block+1)));
 const files=(run.files||[]).filter(f=>!f.path.startsWith('skills/'));
 if(files.length){const list=el('div',undefined,'run-files');for(const f of files){const b=button('Baixar '+f.path+' ('+formatSize(f.size)+')',()=>downloadRunFile(run,f),'secondary');list.append(b)}box.append(list)}else box.append(el('small','Nenhum arquivo gerado.','muted'));
 const out=(run.stdout||'').trim(),err=(run.stderr||'').trim();
 if(out||err){const d=el('details');d.append(el('summary','Ver saída'));if(out)d.append(el('pre',out,'run-output'));if(err)d.append(el('pre',err,'run-output err'));box.append(d)}
 return box}
function confirmRun(m,i,blk,host){
 const dlg=document.createElement('dialog');dlg.className='run-dialog';
 dlg.append(el('h2','Executar código no notebook?'),el('p','O Angel vai rodar este código '+LANG_NAME[blk.lang]+' numa pasta nova, com as permissões do seu usuário. Leia antes de aprovar: não é uma área isolada de segurança.','muted'),el('pre',blk.code,'run-code'));
 const row=el('div',undefined,'run-actions');const cancel=button('Cancelar',()=>{dlg.close();dlg.remove()},'secondary');
 const go=button('Executar',async()=>{go.disabled=true;cancel.disabled=true;go.textContent='Executando…';try{const r=window.angelCloud?await angelCloud.runMessageBlock(m,i,blk):await api('run',{message:m.id,block:i,confirm:true});m.runs=[...(m.runs||[]),r];host.append(runView(r));toast(r.status==='ok'?'Execução concluída.':'A execução terminou com erro.')}catch(e){toast(e.message)}finally{dlg.close();dlg.remove()}},'primary');
 row.append(cancel,go);dlg.append(row);document.body.append(dlg);dlg.showModal();cancel.focus()}
function renderMessageExtras(m,a){
 if(m.role!=='assistant')return;
 let used=[];try{used=m.skills?JSON.parse(m.skills):[]}catch{}
 if(used.length)a.append(el('small','Skills: '+used.map(s=>s.name+(s.how==='manual'?'':' (automática)')).join(', '),'skills-used'));
 const blocks=runBlocks(m.body);if(!blocks.length&&!(m.runs||[]).length)return;
 const host=el('div',undefined,'run-host');
 blocks.forEach((b,i)=>{const btn=button('Executar código '+(blocks.length>1?(i+1)+' ':'')+'('+LANG_NAME[b.lang]+')',()=>confirmRun(m,i,b,host),'secondary run-button');host.append(btn)});
 for(const r of m.runs||[])host.append(runView(r));
 a.append(host)}
