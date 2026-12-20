'use strict';
// Angel Nuvem: conta (Supabase Auth), chamadas à função "angel", executor no próprio aparelho, notificações e administração.
// Carregado antes de app.js. Nada secreto aqui: a URL do projeto e a chave publicável são públicas por definição.
const CLOUD={url:'https://jlqizknuefiueqjfilvz.supabase.co',key:'sb_publishable_jNXrveLh-hIwGBbu6uThwA_H_8X0pvK'};
CLOUD.fn=CLOUD.url+'/functions/v1/angel/';
const SESSION_KEY='angel-cloud-session',RUN_TIMEOUT=10*60*1000;
// Nomes usados por app.js na versão do notebook (conta local); aqui não se aplicam.
let pendingCloudCode=null,cloudNotice=null;function cloudReturn(){}
let cloudSession=null,cloudRefreshing=null,cloudBlobs=new Map();
try{cloudSession=JSON.parse(localStorage.getItem(SESSION_KEY)||'null')}catch{cloudSession=null}
const $c=id=>document.getElementById(id);
function cloudSave(s){cloudSession=s;try{s?localStorage.setItem(SESSION_KEY,JSON.stringify(s)):localStorage.removeItem(SESSION_KEY)}catch{}}
function fromAuth(j,email){return{access_token:j.access_token,refresh_token:j.refresh_token,expires_at:j.expires_at||Math.floor(Date.now()/1000)+(j.expires_in||3600),email:j.user?.email||email||''}}
function authMessage(j,status){const code=j.error_code||j.code||j.error||'';const map={invalid_credentials:'E-mail ou senha incorretos.',invalid_grant:'E-mail ou senha incorretos.',email_not_confirmed:'Confirme seu e-mail pelo link que enviamos antes de entrar.',user_already_exists:'Já existe uma conta com este e-mail. Use "Entrar".',email_exists:'Já existe uma conta com este e-mail. Use "Entrar".',weak_password:'Senha fraca: use pelo menos 8 caracteres, misturando letras e números.',over_email_send_rate_limit:'Muitos e-mails enviados. Espere alguns minutos.',over_request_rate_limit:'Muitas tentativas. Espere alguns minutos.',signup_disabled:'Cadastro desativado no momento.',validation_failed:'Confira o e-mail e a senha.',same_password:'A nova senha precisa ser diferente da atual.'};return map[code]||j.msg||j.error_description||('Não foi possível concluir (erro '+status+').')}
async function authCall(path,body,method='POST',bearer){let r;try{r=await fetch(CLOUD.url+'/auth/v1/'+path,{signal:AbortSignal.timeout?AbortSignal.timeout(20000):undefined,method,headers:{apikey:CLOUD.key,'Content-Type':'application/json',...(bearer?{Authorization:'Bearer '+bearer}:{})},body:body?JSON.stringify(body):undefined})}catch{throw Error('Sem conexão. Confira a internet.')}let j={};try{j=await r.json()}catch{}if(!r.ok)throw Error(authMessage(j,r.status));return j}
async function cloudToken(){if(!cloudSession)throw Error('Entre na sua conta.');if(cloudSession.expires_at-Date.now()/1000>90)return cloudSession.access_token;if(!cloudRefreshing)cloudRefreshing=(async()=>{try{const j=await authCall('token?grant_type=refresh_token',{refresh_token:cloudSession.refresh_token});cloudSave(fromAuth(j,cloudSession.email))}catch(e){cloudSave(null);throw Error('Sua sessão expirou. Entre de novo.')}finally{cloudRefreshing=null}})();await cloudRefreshing;return cloudSession.access_token}
function jwtSub(t){try{return JSON.parse(atob(t.split('.')[1].replace(/-/g,'+').replace(/_/g,'/'))).sub}catch{return ''}}
function siteBase(){return new URL('./',location.href).href}
function saveBlob(name,blob){const url=URL.createObjectURL(blob);const a=document.createElement('a');a.href=url;a.download=name;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),30000)}
function b64uBytes(s){s=s.replace(/-/g,'+').replace(/_/g,'/');return Uint8Array.from(atob(s+'='.repeat((4-s.length%4)%4)),c=>c.charCodeAt(0))}
function newRunId(){return 'r'+Date.now().toString(36)+'-'+[...crypto.getRandomValues(new Uint8Array(4))].map(b=>b.toString(16).padStart(2,'0')).join('')}

const angelCloud={
 async api(path,body){
  if(path==='catalog/refresh')return{models:data?.models||{},catalog_status:{}};
  if(['connections/test','updates','updates/propose','code/propose','project'].some(p=>path===p||path.startsWith(p+'/')))throw Error('Esta função existe só na versão do notebook.');
  let tok;try{tok=await cloudToken()}catch(e){angelCloud.showLogin();throw e}
  const long=path==='send'||path.startsWith('agents/'),ctl=new AbortController();let timer=setTimeout(()=>ctl.abort(),long?170000:30000);
  let r;try{r=await fetch(CLOUD.fn+path,{method:body===undefined?'GET':'POST',headers:{Authorization:'Bearer '+tok,'Content-Type':'application/json'},body:body===undefined?undefined:JSON.stringify(body),signal:ctl.signal})}catch(e){clearTimeout(timer);if(ctl.signal.aborted)throw Error(long?'A resposta passou de quase 3 minutos ou a conexão caiu. Abri a conversa de novo: se a resposta já chegou, ela aparece aqui.':'O Angel demorou para responder. Confira a internet e tente de novo.');throw Error('Sem conexão com o Angel. Confira a internet.')}
  if(r.ok&&(r.headers.get('content-type')||'').startsWith('text/event-stream')){
    // Resposta em tempo real: o texto chega aos pedaços; sem notícia por 60 s, a conexão é dada como caída.
    const idle=()=>{clearTimeout(timer);timer=setTimeout(()=>ctl.abort(),60000)};idle();
    const reader=r.body.pipeThrough(new TextDecoderStream()).getReader();let buf='',result=null,failure=null;
    try{for(;;){const {value,done}=await reader.read();if(done)break;idle();buf+=value;let k;while((k=buf.indexOf('\n\n'))>=0){const block=buf.slice(0,k);buf=buf.slice(k+2);const ev=(block.match(/^event: (.*)$/m)||[])[1],raw=(block.match(/^data: (.*)$/m)||[])[1];if(!ev||raw===undefined)continue;let d;try{d=JSON.parse(raw)}catch{continue}if(ev==='delta')window.angelLive?.delta(d.text||'');else if(ev==='thinking')window.angelLive?.thinking();else if(ev==='switch')window.angelLive?.switched?.(d);else if(ev==='done')result=d;else if(ev==='error')failure=d.error||'Erro no servidor do Angel.'}}}
    catch{clearTimeout(timer);throw Error('A conexão caiu no meio da resposta. Abri a conversa de novo: se a resposta terminou, ela aparece aqui.')}
    clearTimeout(timer);if(failure)throw Error(failure);if(!result)throw Error('A conexão caiu no meio da resposta. Abri a conversa de novo: se a resposta terminou, ela aparece aqui.');return result}
  let j;try{j=await r.json()}catch{clearTimeout(timer);throw Error(ctl.signal.aborted?'A conexão caiu no meio da resposta. Abra a conversa de novo.':'O servidor do Angel respondeu com erro ('+r.status+'). Tente de novo em instantes.')}clearTimeout(timer);
  if(r.status===401){cloudSave(null);angelCloud.showLogin();throw Error(j.error||'Entre na sua conta.')}
  if(r.status===403&&j.status){angelCloud.showPending(cloudSession?.email,j.status);throw Error(j.error)}
  if(!r.ok)throw Error(j.error||('Erro '+r.status));
  return j},

 // ---------- entrada ----------
 async boot(){
  angelCloud.wire();
  if('serviceWorker'in navigator&&window.isSecureContext)navigator.serviceWorker.register('sw.js').catch(()=>{});
  const hash=new URLSearchParams(location.hash.slice(1));
  if(hash.get('error_description')){history.replaceState(null,'',location.pathname);angelCloud.showLogin(hash.get('error_code')==='otp_expired'?'O link do e-mail venceu. Peça outro em "Esqueci a senha" ou entre de novo.':hash.get('error_description'));return}
  if(hash.get('access_token')){cloudSave(fromAuth({access_token:hash.get('access_token'),refresh_token:hash.get('refresh_token'),expires_at:Number(hash.get('expires_at'))||0,expires_in:Number(hash.get('expires_in'))||3600}));const type=hash.get('type');history.replaceState(null,'',location.pathname);if(type==='recovery'){angelCloud.showReset();return}}
  angelCloud.route=['#agents','#admin'].includes(location.hash)?location.hash:'';
  if(!cloudSession){angelCloud.showLogin();return}
  await angelCloud.enter()},
 async enter(){
  try{const me=await angelCloud.api('hello',{});if(cloudSession)cloudSession.email=me.email;
   if(me.status!=='approved'){angelCloud.showPending(me.email,me.status);return}
   if($c('login').open)$c('login').close();
   await refresh();defaultSelection();
   if(angelCloud.route==='#agents'){page='agents';agentsView={kind:'home'};agentsData=null}
   else if(angelCloud.route==='#admin'){page='settings';settingsTab='account'}
   angelCloud.route='';history.replaceState(null,'',location.pathname);render();
   if(!data.profile.name)openProfile();
   angelCloud.pushBanner()}catch(e){if(!cloudSession)angelCloud.showLogin(e.message);else if(!$c('cloudPending')||$c('cloudPending').hidden)toast(e.message)}},
 showAuth(which){for(const id of ['cloudAuth','cloudReset','cloudPending'])$c(id).hidden=id!==which;if(!$c('login').open)$c('login').showModal()},
 showLogin(msg){angelCloud.showAuth('cloudAuth');angelCloud.mode('login');$c('authError').textContent=msg||''},
 showReset(){angelCloud.showAuth('cloudReset')},
 showPending(email,status){angelCloud.showAuth('cloudPending');$c('pendingEmail').textContent=email||'';$c('pendingError').textContent=status==='blocked'?'Esta conta foi bloqueada pelo administrador.':''},
 mode(m){angelCloud.authMode=m;const signup=m==='signup';$c('tabLogin').classList.toggle('active',!signup);$c('tabSignup').classList.toggle('active',signup);$c('tabLogin').setAttribute('aria-selected',String(!signup));$c('tabSignup').setAttribute('aria-selected',String(signup));$c('authTitle').textContent=signup?'Criar conta no Angel':'Entrar no Angel';$c('authHint').textContent=signup?'Depois de criar, o administrador precisa autorizar sua conta.':'Use o e-mail e a senha da sua conta.';$c('authSubmit').textContent=signup?'Criar conta':'Entrar';$c('authPassword').autocomplete=signup?'new-password':'current-password';$c('authForgot').hidden=signup;$c('authError').textContent=''},
 wire(){
  if(angelCloud.wired)return;angelCloud.wired=true;
  $c('login').addEventListener('cancel',e=>e.preventDefault());
  $c('tabLogin').onclick=()=>angelCloud.mode('login');$c('tabSignup').onclick=()=>angelCloud.mode('signup');
  const redirect='?redirect_to='+encodeURIComponent(siteBase());
  $c('cloudAuth').onsubmit=async e=>{e.preventDefault();const b=$c('authSubmit'),email=$c('authEmail').value.trim(),password=$c('authPassword').value;b.disabled=true;$c('authError').textContent='';
   try{if(angelCloud.authMode==='signup'){const j=await authCall('signup'+redirect,{email,password});if(j.access_token){cloudSave(fromAuth(j,email));await angelCloud.enter()}else{angelCloud.mode('login');$c('authError').textContent='Conta criada. Abra o e-mail que enviamos para '+email+' e toque no link de confirmação. Depois volte e entre.'}}
    else{cloudSave(fromAuth(await authCall('token?grant_type=password',{email,password}),email));$c('authPassword').value='';await angelCloud.enter()}}catch(x){$c('authError').textContent=x.message}finally{b.disabled=false}};
  $c('authForgot').onclick=async()=>{const email=$c('authEmail').value.trim();if(!email){$c('authError').textContent='Digite seu e-mail acima e toque de novo em "Esqueci a senha".';return}try{await authCall('recover'+redirect,{email});$c('authError').textContent='Se existir uma conta com '+email+', enviamos um link para criar uma nova senha.'}catch(x){$c('authError').textContent=x.message}};
  $c('cloudReset').onsubmit=async e=>{e.preventDefault();try{await authCall('user',{password:$c('resetPassword').value},'PUT',await cloudToken());$c('resetPassword').value='';toast('Senha alterada.');await angelCloud.enter()}catch(x){$c('resetError').textContent=x.message}};
  $c('pendingForm').onsubmit=async e=>{e.preventDefault();try{await angelCloud.api('redeem',{code:$c('pendingCode').value});$c('pendingCode').value='';await angelCloud.enter()}catch(x){$c('pendingError').textContent=x.message}};
  $c('pendingCheck').onclick=()=>angelCloud.enter();$c('pendingLogout').onclick=()=>angelCloud.logout()},
 async logout(){try{if(cloudSession)await authCall('logout',null,'POST',cloudSession.access_token)}catch{}cloudSave(null);try{const reg=await navigator.serviceWorker?.getRegistration();const sub=await reg?.pushManager.getSubscription();await sub?.unsubscribe()}catch{}location.replace(location.pathname)},

 // ---------- executor no aparelho ----------
 runCode(lang,code){
  if(lang==='powershell')return Promise.resolve({status:'error',stdout:'',stderr:'PowerShell só funciona na versão do notebook.',files:[]});
  return new Promise(resolve=>{let w;try{w=new Worker('executor.js')}catch{resolve({status:'error',stdout:'',stderr:'Este navegador não consegue rodar o executor.',files:[]});return}
   const done=r=>{clearTimeout(t);w.terminate();resolve(r)};
   const t=setTimeout(()=>done({status:'timeout',stdout:'',stderr:'Tempo limite de 10 minutos atingido; a execução foi interrompida.',files:[]}),RUN_TIMEOUT);
   w.onmessage=e=>{if(e.data?.type==='progress'){toast(e.data.text);return}if(e.data?.type==='done')done(e.data.result)};
   w.onerror=e=>{e.preventDefault?.();done({status:'error',stdout:'',stderr:'Erro no executor: '+(e.message||'desconhecido'),files:[]})};
   w.postMessage({lang,code,base:siteBase()})})},
 async storeRun(runId,result){
  const tok=await cloudToken(),uid=jwtSub(tok),files=[];let failed=0;
  for(const f of result.files||[]){cloudBlobs.set(runId+'/'+f.path,new Blob([f.data],{type:f.type||'application/octet-stream'}));
   const obj=[uid,runId,...f.path.split('/')].map(encodeURIComponent).join('/');
   try{const r=await fetch(CLOUD.url+'/storage/v1/object/angel-runs/'+obj,{method:'POST',headers:{Authorization:'Bearer '+tok,apikey:CLOUD.key,'Content-Type':f.type||'application/octet-stream','x-upsert':'false'},body:f.data});if(!r.ok)failed++}catch{failed++}
   files.push({path:f.path,size:f.data.byteLength})}
  if(failed)toast(failed+' arquivo(s) não foram para a nuvem; baixe agora neste aparelho.');
  return{id:runId,status:result.status,stdout:result.stdout||'',stderr:result.stderr||'',returncode:result.status==='ok'?0:null,files,created:result.created,finished:Date.now()/1000}},
 async runMessageBlock(m,i,blk){const id=newRunId(),created=Date.now()/1000;const res=await angelCloud.runCode(blk.lang,blk.code);res.created=created;
  const run=await angelCloud.storeRun(id,res);return await angelCloud.api('run',{message:m.id,block:i,confirm:true,result:run})},
 async approveAgent(t){const results=[];for(const b of t.pending_code){const id=newRunId(),created=Date.now()/1000;const res=await angelCloud.runCode(b.lang,b.code);res.created=created;const run=await angelCloud.storeRun(id,res);results.push(run);if(run.status!=='ok')break}
  return await angelCloud.api('agents/approve',{task:t.id,confirm:true,results})},
 async download(run,f){try{const name=f.path.split('/').pop();const local=cloudBlobs.get(run.id+'/'+f.path);if(local){saveBlob(name,local);return}
  const tok=await cloudToken(),obj=(f.object||[jwtSub(tok),run.id,f.path].join('/')).split('/').map(encodeURIComponent).join('/');
  const r=await fetch(CLOUD.url+'/storage/v1/object/authenticated/angel-runs/'+obj,{headers:{Authorization:'Bearer '+tok,apikey:CLOUD.key}});if(!r.ok)throw Error('Arquivo não encontrado na nuvem.');saveBlob(name,await r.blob())}catch(e){toast(e.message)}},

 // ---------- notificações ----------
 async enablePush(){if(!('serviceWorker'in navigator)||!('PushManager'in window)||!('Notification'in window))throw Error('Este navegador não aceita notificações. No iPhone, adicione o Angel à tela de início e abra por lá.');
  const perm=await Notification.requestPermission();if(perm!=='granted')throw Error('Permissão de notificação negada. Libere nas configurações do navegador.');
  const reg=await navigator.serviceWorker.ready;let sub=await reg.pushManager.getSubscription();if(!sub)sub=await reg.pushManager.subscribe({userVisibleOnly:true,applicationServerKey:b64uBytes(data.push_key)});
  await angelCloud.api('push/subscribe',{subscription:sub.toJSON()});document.getElementById('pushBanner')?.remove();return true},
 pushBanner(){if(!('Notification'in window)||Notification.permission!=='default'||document.getElementById('pushBanner'))return;try{if(localStorage.getItem('angel-push-dismissed'))return}catch{}
  const bar=el('div',undefined,'push-banner');bar.id='pushBanner';bar.append(el('span',data.me?.is_admin?'Ative as notificações para saber na hora quando alguém pedir acesso ou um agente precisar de você.':'Ative as notificações para saber quando um agente precisar de você.'),
   button('Ativar',async()=>{try{await angelCloud.enablePush();toast('Notificações ativadas.')}catch(e){toast(e.message)}},'primary'),button('Agora não',()=>{try{localStorage.setItem('angel-push-dismissed','1')}catch{}bar.remove()},'secondary'));document.body.append(bar)},

 // ---------- configurações ----------
 settingsTab(tab,w,draw){
  if(tab==='profile'){let p=panel(w,'Seu perfil','Nome e foto aparecem só para você.');let row=el('div',undefined,'profile-preview'),a=el('span',undefined,'avatar big');paintAvatar(a,data.profile);let txt=el('div');txt.append(el('h3',data.profile.name||'Perfil não criado'),el('p',data.me?.email||''));row.append(a,txt);p.append(row,button(data.profile.name?'Editar perfil':'Criar perfil',openProfile,'primary'));return true}
  if(tab==='connections'){angelCloud.keysPanel(w,draw);return true}
  if(tab==='account'){angelCloud.accountPanel(w,draw);return true}
  if(tab==='data'){let p=panel(w,'Seus dados','Conversas, memória, agentes e chaves ficam no Supabase (São Paulo), separados por conta. Ninguém mais vê os seus, nem o administrador pelo app. As chaves de IA ficam criptografadas.');p.append(el('p','Arquivos gerados pelo executor ficam na sua pasta privada da nuvem; excluir a conversa apaga os arquivos dela.','muted'),button('Ver consumo registrado',()=>setPage('usage'),'secondary'));panel(w,'Versão','Angel '+data.version+' · interface compartilhada com a versão do notebook');return true}
  return false},
 keysPanel(w,draw){
  const info={nvidia:{name:'NVIDIA (Nemotron)',link:'https://build.nvidia.com/settings/api-keys',how:'Grátis: entre em build.nvidia.com, toque em Generate API Key e cole aqui a chave que começa com nvapi-.'},claude:{name:'Claude (Anthropic)',link:'https://console.anthropic.com/settings/keys',how:'Pago por uso, separado da assinatura do Claude: crie em console.anthropic.com → API Keys, adicione créditos e cole a chave que começa com sk-ant-.'},
   github:{name:'GitHub',link:'https://github.com/settings/personal-access-tokens/new',how:'Deixa a IA ler e mudar seus repositórios (mudanças só com sua aprovação, com backup antes). Em github.com → Fine-grained token: escolha os repositórios (ou todos) e dê leitura e escrita em Contents, Pull requests e Administration (para criar repositórios). Cole a chave que começa com github_pat_.',ph:'github_pat_…'},
   supabase:{name:'Supabase',link:'https://supabase.com/dashboard/account/tokens',how:'Deixa a IA ver tabelas e consultar seus projetos; mudanças no banco só com sua aprovação, com cópia das tabelas antes. Em supabase.com → Account → Access Tokens → Generate new token. Cole a chave que começa com sbp_.',ph:'sbp_…'}};
  w.append(el('p','Cada pessoa usa as próprias chaves. Elas ficam criptografadas na nuvem e nunca aparecem de volta nem para o administrador.','muted'));
  {const on=data.auto_fallback!==false;let p=panel(w,'Troca automática de modelo',on?'Ligada':'Desligada');p.append(el('p','Se um Nemotron estiver fora do ar na NVIDIA, o Angel avisa e responde com outro Nemotron grátis (Ultra → Super VL → Lightning). Nunca troca para o Claude nem para outra IA paga.','muted'));
   let b=button(on?'Desligar troca automática':'Ligar troca automática',async()=>{try{await angelCloud.api('auto-fallback',{on:!on});await refresh();draw();toast(on?'Troca automática desligada.':'Troca automática ligada.')}catch(e){toast(e.message)}},on?'secondary':'primary');b.id='autoFallbackToggle';p.append(b)}
  for(const [prov,inf] of Object.entries(info)){let p=panel(w,inf.name,data.keys?.[prov]?'Chave salva (termina em '+data.keys[prov].replace('…','')+').':'Nenhuma chave salva.');p.append(el('p',inf.how,'muted'));let a=el('a','Abrir a página da chave','cloud-link');a.href=inf.link;a.target='_blank';a.rel='noopener noreferrer';p.append(a);
   let i=field(p,data.keys?.[prov]?'Trocar chave':'Colar chave',inf.ph||(prov==='nvidia'?'nvapi-…':'sk-ant-…'));i.type='password';i.autocomplete='off';i.spellcheck=false;
   let row=el('div',undefined,'agents-row');row.append(button('Salvar chave',async()=>{try{await angelCloud.api('keys',{provider:prov,key:i.value});i.value='';await refresh();draw();toast('Chave salva.')}catch(e){toast(e.message)}},'primary'));
   if(data.keys?.[prov])row.append(button('Remover',async()=>{if(!confirm('Remover a chave de '+inf.name+'?'))return;try{await angelCloud.api('keys/delete',{provider:prov});await refresh();draw()}catch(e){toast(e.message)}},'secondary danger-action'));p.append(row)}},
 accountPanel(w,draw){
  let p=panel(w,'Sua conta',data.me?.email||'');p.append(el('p',data.me?.is_admin?'Você é o administrador deste Angel.':'Conta autorizada.','muted'),button('Sair deste aparelho',()=>angelCloud.logout(),'secondary'));
  let n=panel(w,'Notificações','Avisos no celular quando um agente precisar de você'+(data.me?.is_admin?' e quando alguém pedir acesso.':'.'));let st='Notification'in window?Notification.permission:'unsupported';
  n.append(el('p',st==='granted'?'Ativadas neste aparelho.':st==='denied'?'Bloqueadas no navegador. Libere em Configurações do site.':st==='unsupported'?'Este navegador não aceita notificações.':'Ainda não ativadas neste aparelho.','muted'));
  let row=el('div',undefined,'agents-row');if(st!=='unsupported')row.append(button(st==='granted'?'Reativar':'Ativar notificações',async()=>{try{await angelCloud.enablePush();toast('Notificações ativadas.');draw()}catch(e){toast(e.message)}},'primary'),button('Enviar teste',async()=>{try{const r=await angelCloud.api('push/test',{});toast(r.sent?'Teste enviado.':'Nenhum aparelho com notificação ativa.')}catch(e){toast(e.message)}},'secondary'));n.append(row);
  if(data.me?.is_admin)angelCloud.adminPanel(w,draw)},
 async adminPanel(w,draw){
  let p=panel(w,'Administração','Quem cria conta fica esperando. Você libera pelo botão, pela notificação ou passando um código de autorização.');
  let codeBox=el('div');p.append(button('Gerar código de autorização',async()=>{try{const r=await angelCloud.api('admin/code',{});codeBox.replaceChildren(el('p','Código (vale 3 dias, uso único):'),el('strong',r.code,'cloud-code'),button('Copiar',async()=>{try{await navigator.clipboard.writeText(r.code);toast('Código copiado.')}catch{toast('Selecione o código para copiar.')}},'secondary'))}catch(e){toast(e.message)}},'primary'),codeBox);
  let list=el('div',undefined,'cloud-users');p.append(list);list.append(el('p','Carregando contas…','muted'));
  try{const users=await angelCloud.api('admin/users');list.replaceChildren();const label={pending:'Esperando',approved:'Liberada',blocked:'Bloqueada'};
   for(const u of users){let row=el('div',undefined,'cloud-user '+u.status);row.append(el('span',u.email+(u.is_admin?' (você)':'')),el('small',label[u.status]||u.status,'agent-pill '+(u.status==='approved'?'done':'waiting')));
    if(!u.is_admin){if(u.status!=='approved')row.append(button('Autorizar',async()=>{try{await angelCloud.api('admin/approve',{user_id:u.user_id});toast(u.email+' liberado.');draw()}catch(e){toast(e.message)}},'primary'));
     if(u.status!=='blocked')row.append(button('Bloquear',async()=>{if(!confirm('Bloquear '+u.email+'? A pessoa perde o acesso até você liberar de novo.'))return;try{await angelCloud.api('admin/block',{user_id:u.user_id});draw()}catch(e){toast(e.message)}},'secondary danger-action'))}
    list.append(row)}}catch(e){list.replaceChildren(el('p',e.message,'error'))}
  let s=panel(w,'Skills','As skills públicas vêm do site. Skills privadas (como a Escritório Roblox) você envia aqui pelo arquivo SKILL.md; elas não ficam públicas.');
  let file=el('input');file.type='file';file.accept='.md,text/markdown,text/plain';file.hidden=true;let sid=field(s,'Nome da skill (sem espaços)','escritorio-roblox');let kw=field(s,'Palavras-chave para a escolha automática','roblox luau studio jogo');
  file.onchange=async()=>{const f=file.files[0];file.value='';if(!f)return;try{if(f.size>400000)throw Error('Arquivo grande demais (até 400 KB).');await angelCloud.api('admin/skill-upload',{id:sid.value.trim(),markdown:await f.text(),keywords:kw.value});toast('Skill enviada.');await refresh()}catch(e){toast(e.message)}};
  s.append(file,el('div',undefined,'agents-row'));s.lastChild.append(button('Enviar SKILL.md',()=>file.click(),'secondary'),button('Atualizar skills do site',async()=>{try{const r=await angelCloud.api('admin/skills-sync',{});toast(r.count+' skills atualizadas.');await refresh()}catch(e){toast(e.message)}},'secondary'))},
};
window.angelCloud=angelCloud;
