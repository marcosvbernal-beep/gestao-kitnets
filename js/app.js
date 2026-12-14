if(window.api){window.alert=m=>{window.api.alert(String(m))};window.confirm=m=>window.api.confirm(String(m))}
const REMOTO=!window.api&&/^https?:$/.test(location.protocol);
const TRAVADO=!!(window.api&&window.api.travado&&window.api.travado());
const KEY='gestao_kitnets_v1';
const TPL={
 lembrete:'Olá, {nome}! Tudo bem? Passando para lembrar que o aluguel da {kitnet}, no valor de {valor}, vence em {vencimento}. Qualquer dúvida é só me chamar. Obrigado!',
 cobranca:'Olá, {nome}. Consta em aberto referente à {kitnet}:\n\n{lista}\n\nTotal: {total}\n\nPeço a gentileza de regularizar o quanto antes. Se já efetuou o pagamento, por favor me envie o comprovante. Obrigado!'
};
function seed(){
 const k=[];for(let i=1;i<=16;i++)k.push({id:i,nome:'Kitnet '+i,valor:0,obs:''});
 return {kitnets:k,moradores:[],cobrancas:[],despesas:[],templates:{...TPL},ultimoBackup:null,seq:1};
}
function migrar(d){d.docs=d.docs||[];d.tiposConta=d.tiposConta||[];d.vistorias=d.vistorias||[];d.acordos=d.acordos||[];d.manutencoes=d.manutencoes||[];d.interessados=d.interessados||[];d.contasMes=d.contasMes||[];d.config=Object.assign({multa:10,jurosMes:1,multaRescisoria:3,diaFechar:25,diasAviso:3,envioZap:'um'},d.config||{});d.templates=d.templates||{};if(!d.templates.lembrete)d.templates.lembrete=TPL.lembrete;if(!d.templates.cobranca)d.templates.cobranca=TPL.cobranca;if(!d.templates.contrato)d.templates.contrato=CONTRATO_TPL;d.seq=d.seq||1;return d}
let DB=migrar((()=>{try{const raw=window.api?(TRAVADO?null:window.api.load()):localStorage.getItem(KEY);const d=raw?JSON.parse(raw):null;if(d&&d.kitnets)return d}catch(e){}return seed()})());
let SNAP=Merge.snapshot(DB);let externoStr=null;
function save(){if(TRAVADO)return;try{SNAP=Merge.marcar(DB,SNAP);const s=JSON.stringify(DB);if(window.api){const r=window.api.save(s);if(!r)throw new Error('save');if(typeof r==='string'){externoStr=r;aplicarExterno()}}else localStorage.setItem(KEY,s);if(typeof agendarSync==='function')agendarSync()}catch(e){alert('Não consegui salvar os dados. Verifique o espaço livre no disco.')}}
function aplicarExterno(){if(TRAVADO)return;if(!externoStr||document.getElementById('modal').innerHTML)return;try{const d=migrar(JSON.parse(externoStr));externoStr=null;DB=d;SNAP=Merge.snapshot(DB);render()}catch(e){externoStr=null}}
function uid(){if(REMOTO){let n=0;try{n=parseInt(localStorage.getItem('gestao_seqm')||'0',10)}catch(e){}if(!n)n=1e9+Math.floor(Math.random()*900)*1e6;n++;try{localStorage.setItem('gestao_seqm',String(n))}catch(e){}return n}return DB.seq++}
const S={view:'painel',kid:null,mes:'',status:'todos',kf:0,ano:'todos',ex:false,busca:''};
S.mes=today().slice(0,7);

/* ---------- utilidades ---------- */
function iso(d){return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0')}
function today(){return iso(new Date())}
function plus(n){const d=new Date();d.setDate(d.getDate()+n);return iso(d)}
function fmtM(v){return (Number(v)||0).toLocaleString('pt-BR',{style:'currency',currency:'BRL'})}
function fmtD(d){if(!d)return '';const [y,m,x]=d.split('-');return x+'/'+m+'/'+y}
function esc(s){return String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))}
function sum(a,f){return a.reduce((t,x)=>t+(Number(f?f(x):x)||0),0)}
function kn(id){const k=DB.kitnets.find(x=>x.id==id);return k?k.nome:'Geral (prédio)'}
function mAtivo(kid){return DB.moradores.find(m=>m.kitnetId==kid&&m.ativo)}
function mById(id){return DB.moradores.find(m=>m.id==id)}
function stCob(c){return c.pagoEm?(c.forma==='Renegociado'?'renegociado':'pago'):(c.venc<today()?'atrasado':'aberto')}
function tag(s){return `<span class="tag t-${s}">${s}</span>`}
function dueDate(mes,dia){const [y,m]=mes.split('-').map(Number);const last=new Date(y,m,0).getDate();return mes+'-'+String(Math.min(Number(dia)||5,last)).padStart(2,'0')}
function nomeMes(m){if(!m)return '';const [y,x]=m.split('-');return x+'/'+y}
function kitOpts(geral){const o=DB.kitnets.map(k=>{const m=mAtivo(k.id);return [k.id,k.nome+(m?' — '+m.nome:' (vaga)')]});return geral?[[0,'Geral (prédio todo)'],...o]:o}

/* ---------- navegação ---------- */
function go(v,kid){S.view=v;S.kid=kid||null;render();window.scrollTo(0,0)}
function render(){
 if(TRAVADO){document.body.classList.add('trav');document.getElementById('app').innerHTML=lockView();return}
 document.body.classList.remove('maisopen');document.querySelectorAll('header [data-v]').forEach(b=>b.classList.toggle('on',b.dataset.v===S.view||(S.view==='kitnet'&&b.dataset.v==='kitnets')||(S.view==='contas'&&b.dataset.v==='painel')||(S.view==='ir'&&b.dataset.v==='relatorio')));
 {const m=document.getElementById('nav-mais');if(m)m.classList.toggle('on',!!document.querySelector('#maisbox [data-v].on'))}
 const V={painel:painel,kitnets:kitnetsView,kitnet:()=>kitnetReport(S.kid),moradores:moradoresView,cobrancas:cobrancasView,despesas:despesasView,docs:docsView,contratos:contratosView,backup:backupView,contas:contasView,config:configView,ir:irView,manutencao:manutencaoView,interessados:interessadosView,relatorio:relatorioView,celular:celularView,sync:syncView};
 document.getElementById('app').innerHTML=V[S.view]();
 if(typeof aposRender==='function')aposRender();
}

/* ---------- formulários ---------- */
function field(f,v){
 const val=v??'';const id='f_'+f.k;let inp;
 if(f.t==='select')inp=`<select id="${id}">${f.o.map(o=>{const [ov,ol]=Array.isArray(o)?o:[o,o];return `<option value="${esc(ov)}" ${String(ov)===String(val)?'selected':''}>${esc(ol)}</option>`}).join('')}</select>`;
 else if(f.t==='textarea')inp=`<textarea id="${id}" rows="3">${esc(val)}</textarea>`;
 else inp=`<input id="${id}" type="${f.t||'text'}" value="${esc(val)}" ${f.t==='number'?'step="0.01"':''}>`;
 return `<label class="${f.full?'full':''}">${f.l}${inp}</label>`;
}
function openForm(title,fields,vals,onSave){
 document.getElementById('modal').innerHTML=`<div class="ov"><div class="box"><h3 style="margin-top:0">${title}</h3><div class="grid">${fields.map(f=>field(f,vals[f.k])).join('')}</div><div class="row end"><button class="ghost" onclick="closeM()">Cancelar</button><button onclick="_submit()">Salvar</button></div></div></div>`;
 window._submit=()=>{const o={};fields.forEach(f=>{let v=document.getElementById('f_'+f.k).value;if(f.t==='number')v=v===''?0:parseFloat(v);o[f.k]=v});if(onSave(o)!==false){closeM()}};
}
function closeM(){document.getElementById('modal').innerHTML='';aplicarExterno();render()}

/* ---------- PAINEL ---------- */
function painel(){
 const t=today(),mes=t.slice(0,7);
 const ativos=DB.moradores.filter(m=>m.ativo);
 const ab=DB.cobrancas.filter(c=>!c.pagoEm);
 const atr=ab.filter(c=>c.venc<t);
 const recMes=sum(DB.cobrancas.filter(c=>c.pagoEm&&c.forma!=='Renegociado'&&c.pagoEm.slice(0,7)===mes),c=>c.valor);
 const despMes=sum(DB.despesas.filter(d=>d.pagoEm&&d.pagoEm.slice(0,7)===mes),d=>d.valor);
 const bk=DB.ultimoBackup?Math.floor((Date.now()-new Date(DB.ultimoBackup))/864e5):null;
 const prox=ab.filter(c=>c.venc>=t&&c.venc<=plus(7)).sort((a,b)=>a.venc.localeCompare(b.venc));
 const dAb=DB.despesas.filter(d=>!d.pagoEm&&d.venc<=plus(15)).sort((a,b)=>a.venc.localeCompare(b.venc));
 const ctr=ativos.filter(m=>m.fim&&m.fim<=plus(60)).sort((a,b)=>a.fim.localeCompare(b.fim));
 const linhaC=c=>{const m=mById(c.moradorId);return `<tr><td>${esc(kn(c.kitnetId))}</td><td>${esc(m?m.nome:'')}</td><td>${esc(c.tipo)} ${esc(c.desc||'')}</td><td>${fmtD(c.venc)}</td><td class="r">${fmtM(c.valor)}</td><td><button class="sm ok" onclick="pagar('c',${c.id})">✔ Recebi</button></td></tr>`};
 return `<h2>Painel</h2>
 ${typeof painelMes==='function'?painelMes()+blocoHoje()+filaMensagens()+cardDados():''}
 ${!window.api&&!REMOTO&&(bk===null||bk>7)?`<div class="warn">⚠️ ${bk===null?'Você ainda não fez nenhum backup.':'Seu último backup foi há '+bk+' dias.'} Vá em <b>Backup</b> e baixe uma cópia dos seus dados.</div>`:''}
 <div class="cards">
  <div class="card"><div class="l">Kitnets ocupadas</div><div class="n">${ativos.length} / ${DB.kitnets.length}</div></div>
  <div class="card" style="cursor:pointer" onclick="go('docs')"><div class="l">Moradores com documentos faltando</div><div class="n ${ativos.filter(m=>docStatus(m).faltam.length).length?'amber':'green'}">${ativos.filter(m=>docStatus(m).faltam.length).length}</div></div>
  <div class="card" style="cursor:pointer" onclick="go('cobrancas')"><div class="l">Em atraso</div><div class="n red">${fmtM(sum(atr,c=>c.valor))}</div><div class="l">${atr.length} cobrança(s)</div></div>
  <div class="card"><div class="l">A receber (total em aberto)</div><div class="n amber">${fmtM(sum(ab,c=>c.valor))}</div></div>
  <div class="card"><div class="l">Recebido no mês</div><div class="n green">${fmtM(recMes)}</div></div>
  <div class="card"><div class="l">Despesas pagas no mês</div><div class="n">${fmtM(despMes)}</div></div>
  <div class="card"><div class="l">Resultado do mês (caixa)</div><div class="n ${recMes-despMes<0?'red':'green'}">${fmtM(recMes-despMes)}</div></div>
 </div>
 ${typeof graficosPainel==='function'?graficosPainel():''}
 <h3>Cobranças em atraso</h3>${atr.length?`<div class="wrap"><table><tr><th>Kitnet</th><th>Morador</th><th>Cobrança</th><th>Venceu</th><th class="r">Valor</th><th></th></tr>${atr.sort((a,b)=>a.venc.localeCompare(b.venc)).map(linhaC).join('')}</table></div>`:'<p class="mut">Nenhuma. 👏</p>'}
 <h3>Vencem nos próximos 7 dias</h3>${prox.length?`<div class="wrap"><table><tr><th>Kitnet</th><th>Morador</th><th>Cobrança</th><th>Vence</th><th class="r">Valor</th><th></th></tr>${prox.map(linhaC).join('')}</table></div>`:'<p class="mut">Nenhuma.</p>'}
 <h3>Contas e consertos a pagar (vencidos ou até 15 dias)</h3>${dAb.length?`<div class="wrap"><table><tr><th>Onde</th><th>Descrição</th><th>Vence</th><th class="r">Valor</th></tr>${dAb.map(d=>`<tr><td>${esc(kn(d.kitnetId))}</td><td>${esc(d.categoria)} — ${esc(d.desc)}</td><td class="${d.venc<t?'red':''}">${fmtD(d.venc)}</td><td class="r">${fmtM(d.valor)}</td></tr>`).join('')}</table></div>`:'<p class="mut">Nenhuma.</p>'}
 <h3>Contratos terminando em até 60 dias</h3>${ctr.length?`<div class="wrap"><table><tr><th>Kitnet</th><th>Morador</th><th>Fim do contrato</th><th></th></tr>${ctr.map(m=>`<tr><td>${esc(kn(m.kitnetId))}</td><td>${esc(m.nome)}</td><td class="${m.fim<t?'red':''}">${fmtD(m.fim)}</td><td><button class="sm" onclick="renovarForm(${m.id})">Renovar</button></td></tr>`).join('')}</table></div>`:'<p class="mut">Nenhum.</p>'}
 ${typeof avisoReajustes==='function'?avisoReajustes():''}`;
}

/* ---------- KITNETS ---------- */
function kitnetsView(){
 return `<div class="bar"><h2 style="margin:0;flex:1">Kitnets (${DB.kitnets.length})</h2><button onclick="addKitnet()">+ Nova kitnet</button></div><div class="kgrid">${DB.kitnets.map(k=>{
  const m=mAtivo(k.id);const ab=DB.cobrancas.filter(c=>c.kitnetId==k.id&&!c.pagoEm);const atr=ab.some(c=>c.venc<today());
  return `<div class="k ${m?(atr?'at':'oc'):''}" onclick="go('kitnet',${k.id})"><b>${esc(k.nome)}</b> ${m?(atr?tag('atrasado'):tag('pago').replace('pago','ocupada')):tag('vago')}<div>${m?esc(m.nome):'<span class="mut">Sem morador</span>'}</div><div class="mut">Aluguel: ${fmtM(m?m.aluguel:k.valor)}</div>${ab.length?`<div class="${atr?'red':'amber'}">Em aberto: ${fmtM(sum(ab,c=>c.valor))}</div>`:''}</div>`}).join('')}</div>`;
}
function editKitnet(id){
 const k=DB.kitnets.find(x=>x.id==id);
 openForm('Editar kitnet',[{k:'nome',l:'Nome / identificação'},{k:'valor',l:'Valor padrão do aluguel',t:'number'},{k:'obs',l:'Observações (medidor, móveis, chave, etc.)',t:'textarea',full:1}],k,o=>{Object.assign(k,o);save()});
}

function addKitnet(){
 const n=DB.kitnets.length+1;
 openForm('Nova kitnet',[{k:'nome',l:'Nome / identificação'},{k:'valor',l:'Valor padrão do aluguel',t:'number'},{k:'obs',l:'Observações (medidor, móveis, chave, etc.)',t:'textarea',full:1}],{nome:'Kitnet '+n,valor:0,obs:''},o=>{
  if(!String(o.nome).trim()){alert('Dê um nome para a kitnet.');return false}
  let nid=uid();while(DB.kitnets.some(x=>x.id==nid))nid=uid();DB.kitnets.push({id:nid,nome:String(o.nome).trim(),valor:o.valor,obs:o.obs});save()});
}
function delKitnet(id){
 const k=DB.kitnets.find(x=>x.id==id);if(!k)return;
 if(mAtivo(id)){alert('Esta kitnet tem morador ativo ('+mAtivo(id).nome+'). Encerre o contrato antes de excluir.');return}
 const ms=DB.moradores.filter(m=>m.kitnetId==id),mids=ms.map(m=>m.id);
 const cs=DB.cobrancas.filter(c=>c.kitnetId==id),ds=DB.despesas.filter(d=>d.kitnetId==id),dc=DB.docs.filter(d=>mids.includes(d.moradorId));
 const hist=ms.length+cs.length+ds.length+dc.length;
 if(!confirm('Excluir "'+k.nome+'"?'+(hist?'\n\nIsso também apaga o histórico dela: '+ms.length+' morador(es) anterior(es), '+cs.length+' cobrança(s), '+ds.length+' despesa(s) e '+dc.length+' documento(s) anexado(s).\n\nFaça um backup antes se tiver dúvida.':'')))return;
 if(hist&&!confirm('Tem certeza? Não dá para desfazer.'))return;
 dc.forEach(d=>{try{docDelFisico(d.arq)}catch(e){}});
 ds.forEach(d=>apagarAnexosDesp(d.id));
 DB.docs=DB.docs.filter(d=>!mids.includes(d.moradorId));
 DB.vistorias=DB.vistorias.filter(v=>!mids.includes(v.moradorId));
 DB.moradores=DB.moradores.filter(m=>m.kitnetId!=id);
 DB.cobrancas=DB.cobrancas.filter(c=>c.kitnetId!=id);
 DB.despesas=DB.despesas.filter(d=>d.kitnetId!=id);
 DB.contasMes=DB.contasMes.filter(r=>r.kitnetId!=id);
 DB.tiposConta.forEach(t=>{if((t.kitnetIds||[]).some(x=>x==id)){t.kitnetIds=t.kitnetIds.filter(x=>x!=id)}});
 DB.kitnets=DB.kitnets.filter(x=>x.id!=id);
 save();go('kitnets');
}

/* ---------- RELATÓRIO DA KITNET ---------- */
function ficha(m){
 const r=(l,v)=>`<dt>${l}</dt><dd>${esc(v)||'<span class="mut">—</span>'}</dd>`;
 return `<dl>${r('Nome completo',m.nome)}${r('CPF',m.cpf)}${r('RG / órgão emissor',m.rg)}${r('Nascimento',fmtD(m.nasc))}${r('Estado civil',m.estadoCivil)}${r('Nacionalidade',m.nacionalidade)}${r('Profissão / renda',m.profissao)}${r('WhatsApp / telefone',m.tel)}${r('E-mail',m.email)}${r('Endereço anterior',m.enderecoAnterior)}${r('Contato de emergência',[m.emergNome,m.emergTel].filter(Boolean).join(' — '))}${r('Nº de pessoas morando',m.pessoas)}${r('Garantia',m.garantia+(m.caucao?' — caução '+fmtM(m.caucao):''))}${r('Fiador',[m.fiadorNome,m.fiadorCpf&&'CPF '+m.fiadorCpf,m.fiadorTel].filter(Boolean).join(' — '))}${r('Aluguel / vencimento',fmtM(m.aluguel)+' — todo dia '+m.diaVenc)}${r('Contrato',fmtD(m.inicio)+' até '+fmtD(m.fim))}${r('Reajuste',m.reajuste)}${r('Documentos entregues (anotações)',m.docs)}<dt>Documentos anexados</dt><dd>${docResumo(m)} <span class="noprint"><button class="sm ghost" onclick="abrirDocs(${m.id})">📎 Abrir documentos</button> <button class="sm ghost" onclick="gerarContrato(${m.id})">📄 Gerar contrato</button></span></dd>${r('Vistoria / estado do imóvel',m.vistoria)}${r('Observações',m.obs)}</dl>`;
}
function anosDisp(){const s=new Set([today().slice(0,4)]);DB.cobrancas.forEach(c=>s.add((c.comp||c.venc).slice(0,4)));DB.despesas.forEach(d=>s.add(d.venc.slice(0,4)));return [...s].sort().reverse()}
function kitnetReport(id){
 const k=DB.kitnets.find(x=>x.id==id);const m=mAtivo(id);const y=S.ano;
 const cs=DB.cobrancas.filter(c=>c.kitnetId==id&&(y==='todos'||(c.comp||c.venc).slice(0,4)===y)).sort((a,b)=>b.venc.localeCompare(a.venc));
 const ds=DB.despesas.filter(d=>d.kitnetId==id&&(y==='todos'||d.venc.slice(0,4)===y)).sort((a,b)=>b.venc.localeCompare(a.venc));
 const rec=sum(cs.filter(c=>c.pagoEm&&c.forma!=='Renegociado'),c=>c.valor),ab=sum(cs.filter(c=>!c.pagoEm),c=>c.valor),atr=sum(cs.filter(c=>!c.pagoEm&&c.venc<today()),c=>c.valor);
 const gp=sum(ds.filter(d=>d.pagoEm),d=>d.valor),ga=sum(ds.filter(d=>!d.pagoEm),d=>d.valor);
 const hist=DB.moradores.filter(x=>x.kitnetId==id&&!x.ativo);
 return `<div class="bar noprint"><button class="ghost" onclick="go('kitnets')">← Voltar</button>
  <select onchange="S.ano=this.value;render()">${['todos',...anosDisp()].map(a=>`<option ${a===y?'selected':''} value="${a}">${a==='todos'?'Todos os anos':a}</option>`).join('')}</select>
  <button onclick="window.print()">🖨️ Imprimir relatório</button><button class="ghost" onclick="editKitnet(${id})">Editar kitnet</button><button class="ghost bad" onclick="delKitnet(${id})">Excluir kitnet</button>
  <button class="ghost" onclick="formCobranca(null,${id})">+ Cobrança</button><button class="ghost" onclick="formDespesa(null,${id})">+ Despesa / conserto</button></div>
 <h2>Relatório — ${esc(k.nome)} ${y==='todos'?'':'('+y+')'}</h2>
 <p class="mut">Emitido em ${fmtD(today())}. ${esc(k.obs||'')}</p>
 <div class="cards">
  <div class="card"><div class="l">Recebido</div><div class="n green">${fmtM(rec)}</div></div>
  <div class="card"><div class="l">Em aberto</div><div class="n amber">${fmtM(ab)}</div></div>
  <div class="card"><div class="l">Em atraso</div><div class="n red">${fmtM(atr)}</div></div>
  <div class="card"><div class="l">Despesas pagas</div><div class="n">${fmtM(gp)}</div></div>
  <div class="card"><div class="l">Despesas a pagar</div><div class="n amber">${fmtM(ga)}</div></div>
  <div class="card"><div class="l">Resultado (recebido − despesas pagas)</div><div class="n ${rec-gp<0?'red':'green'}">${fmtM(rec-gp)}</div></div>
 </div>
 <h3>Morador atual</h3>
 ${m?`<div class="card">${ficha(m)}<div class="row noprint"><button class="ghost" onclick="formMorador(${m.id})">Editar cadastro</button><button class="bad" onclick="acertoForm(${m.id})">Acerto e saída</button><button class="ghost bad" onclick="encerrar(${m.id})">Só encerrar contrato</button></div></div>`:`<p class="mut">Kitnet vaga.</p><button class="noprint" onclick="formMorador(null,${id})">+ Cadastrar morador</button>`}
 <h3>Cobranças</h3>${tabCob(cs)}
 <h3>Despesas, contas e consertos</h3>${tabDesp(ds)}
 ${hist.length?`<h3>Moradores anteriores</h3><div class="wrap"><table><tr><th>Nome</th><th>CPF</th><th>Contrato</th><th>Saída</th></tr>${hist.map(h=>`<tr><td>${esc(h.nome)}</td><td>${esc(h.cpf)}</td><td>${fmtD(h.inicio)} a ${fmtD(h.fim)}</td><td>${fmtD(h.saidaEm)}</td></tr>`).join('')}</table></div>`:''}`;
}

/* ---------- MORADORES ---------- */
const MF=[
 {k:'nome',l:'Nome completo',full:1},{k:'cpf',l:'CPF'},{k:'rg',l:'RG / órgão emissor'},
 {k:'nasc',l:'Data de nascimento',t:'date'},{k:'estadoCivil',l:'Estado civil',t:'select',o:['','Solteiro(a)','Casado(a)','União estável','Divorciado(a)','Viúvo(a)']},
 {k:'nacionalidade',l:'Nacionalidade'},{k:'profissao',l:'Profissão / local de trabalho / renda'},
 {k:'tel',l:'WhatsApp (com DDD)',t:'tel'},{k:'email',l:'E-mail',t:'email'},
 {k:'enderecoAnterior',l:'Endereço anterior',full:1},
 {k:'emergNome',l:'Contato de emergência (nome)'},{k:'emergTel',l:'Contato de emergência (telefone)'},
 {k:'pessoas',l:'Nº de pessoas morando',t:'number'},{k:'kitnetId',l:'Kitnet',t:'select',o:[]},
 {k:'garantia',l:'Tipo de garantia',t:'select',o:['Caução','Fiador','Seguro fiança','Sem garantia']},{k:'caucao',l:'Valor da caução (R$)',t:'number'},
 {k:'fiadorNome',l:'Fiador — nome'},{k:'fiadorCpf',l:'Fiador — CPF'},{k:'fiadorTel',l:'Fiador — telefone'},{k:'reajuste',l:'Índice / data de reajuste (ex.: IGP-M, todo mês de março)'},
 {k:'aluguel',l:'Valor do aluguel (R$)',t:'number'},{k:'diaVenc',l:'Dia do vencimento',t:'number'},
 {k:'inicio',l:'Início do contrato',t:'date'},{k:'fim',l:'Fim do contrato',t:'date'},
 {k:'docs',l:'Anotações sobre documentos entregues (as fotos você anexa na aba Documentos)',t:'textarea',full:1},
 {k:'vistoria',l:'Vistoria de entrada / estado do imóvel',t:'textarea',full:1},
 {k:'obs',l:'Observações',t:'textarea',full:1}];
function formMorador(id,kid){
 const m=id?mById(id):{nome:'',garantia:'Caução',diaVenc:5,pessoas:1,kitnetId:kid||1,aluguel:(DB.kitnets.find(k=>k.id==kid)||{}).valor||0,inicio:today(),caucao:0};
 const fields=MF.map(f=>f.k==='kitnetId'?{...f,o:kitOpts()}:f);
 openForm(id?'Editar morador':'Novo morador',fields,m,o=>{
  if(!o.nome.trim()){alert('Informe o nome.');return false}
  const kk=Number(o.kitnetId);const oc=mAtivo(kk);
  if(oc&&(!id||oc.id!==id)){alert('Essa kitnet já tem morador ativo ('+oc.nome+'). Encerre o contrato dele primeiro.');return false}
  o.kitnetId=kk;
  if(id)Object.assign(m,o);else DB.moradores.push({...o,id:uid(),ativo:true});
  save();});
}
function encerrar(id){
 const m=mById(id);
 openForm('Encerrar contrato de '+esc(m.nome),[{k:'saidaEm',l:'Data de saída',t:'date'}],{saidaEm:today()},o=>{m.ativo=false;m.saidaEm=o.saidaEm;save()});
}
function moradoresView(){
 const q=S.busca.toLowerCase();
 const list=DB.moradores.filter(m=>(S.ex||m.ativo)&&(!q||(m.nome+m.cpf+m.tel).toLowerCase().includes(q))).sort((a,b)=>a.kitnetId-b.kitnetId);
 return `<h2>Moradores</h2><div class="bar"><button onclick="formMorador()">+ Novo morador</button><input placeholder="Buscar nome, CPF, telefone" value="${esc(S.busca)}" onchange="S.busca=this.value;render()"><label style="flex-direction:row;align-items:center;gap:6px"><input type="checkbox" style="width:auto" ${S.ex?'checked':''} onchange="S.ex=this.checked;render()">mostrar ex-moradores</label></div>
 <div class="wrap"><table><tr><th>Kitnet</th><th>Nome</th><th>CPF</th><th>WhatsApp</th><th class="r">Aluguel</th><th>Venc.</th><th>Contrato até</th><th>Documentos</th><th></th></tr>
 ${list.map(m=>`<tr><td>${esc(kn(m.kitnetId))}${m.ativo?'':' '+tag('vago').replace('vago','ex')}</td><td>${esc(m.nome)}</td><td>${esc(m.cpf)}</td><td>${esc(m.tel)}</td><td class="r">${fmtM(m.aluguel)}</td><td>${m.diaVenc}</td><td>${fmtD(m.fim)}</td><td>${docResumo(m)}</td><td style="white-space:nowrap"><button class="sm ghost" onclick="go('kitnet',${m.kitnetId})">Relatório</button> <button class="sm ghost" onclick="abrirDocs(${m.id})">📎 Docs</button> <button class="sm ghost" onclick="vistoriaLista(${m.id})">📋 Vistoria</button>${m.ativo?` <button class="sm ghost" onclick="reajusteForm(${m.id})">📈 Reajuste</button>`:''} <button class="sm ghost" onclick="formMorador(${m.id})">Editar</button> ${m.ativo?`<button class="sm bad" onclick="encerrar(${m.id})">Encerrar</button>`:`<button class="sm bad" onclick="delMorador(${m.id})">Excluir</button>`}</td></tr>`).join('')||'<tr><td colspan="9" class="mut">Nenhum morador cadastrado.</td></tr>'}</table></div>`;
}
function delMorador(id){
 if(DB.cobrancas.some(c=>c.moradorId==id)){alert('Esse morador tem cobranças no histórico, então não pode ser excluído. Mantenha como ex-morador.');return}
 const dd=DB.docs.filter(d=>d.moradorId==id);
 if(confirm('Excluir definitivamente'+(dd.length?' (e os '+dd.length+' documento(s) anexado(s))':'')+'?')){dd.forEach(d=>{try{docDelFisico(d.arq)}catch(e){}});DB.docs=DB.docs.filter(d=>d.moradorId!=id);DB.moradores=DB.moradores.filter(m=>m.id!=id);save();render()}
}

/* ---------- COBRANÇAS ---------- */
function tabCob(cs,withK){
 if(!cs.length)return '<p class="mut">Nenhuma cobrança.</p>';
 return `<div class="wrap"><table><tr>${withK?'<th>Kitnet</th><th>Morador</th>':''}<th>Competência</th><th>Descrição</th><th>Vence</th><th class="r">Valor</th><th>Situação</th><th class="noprint"></th></tr>
 ${cs.map(c=>{const m=mById(c.moradorId);const s=stCob(c);return `<tr>${withK?`<td>${esc(kn(c.kitnetId))}</td><td>${esc(m?m.nome:'')}</td>`:''}<td>${nomeMes(c.comp)}</td><td>${esc(c.tipo)} ${esc(c.desc||'')}</td><td>${fmtD(c.venc)}</td><td class="r">${fmtM(c.valor)}</td><td>${tag(s)}${c.pagoEm?`<div class="mut">${fmtD(c.pagoEm)} ${esc(c.forma||'')}</div>`:''}</td>
 <td class="noprint" style="white-space:nowrap">${c.pagoEm?`${c.forma==='Renegociado'?'<span class="mut">acordo</span>':`<button class="sm ghost" onclick="recibo(${c.id})">Recibo</button> <button class="sm wa" onclick="reciboZap([${c.id}])" title="Mandar recibo pelo WhatsApp">📲</button>`} <button class="sm ghost" onclick="reabrir('c',${c.id})">Reabrir</button>`:`<button class="sm ok" onclick="pagar('c',${c.id})">✔ Recebi</button> <button class="sm wa" onclick="previewMsg(${c.moradorId},'${s==='atrasado'?'cobranca':'lembrete'}')">WhatsApp</button>`} <button class="sm ghost" onclick="formCobranca(${c.id})">Editar</button> <button class="sm bad" onclick="del('c',${c.id})">×</button></td></tr>`}).join('')}</table></div>`;
}
function gerarAlugueisMes(mes){let n=0;
 DB.moradores.filter(m=>m.ativo).forEach(m=>{
  if(DB.cobrancas.some(c=>c.moradorId==m.id&&c.tipo==='Aluguel'&&c.comp===mes))return;
  DB.cobrancas.push({id:uid(),kitnetId:m.kitnetId,moradorId:m.id,comp:mes,tipo:'Aluguel',desc:'',valor:m.aluguel,venc:dueDate(mes,m.diaVenc),pagoEm:'',forma:''});n++});
 return n}
function formCobranca(id,kid){
 const c=id?DB.cobrancas.find(x=>x.id==id):{kitnetId:kid||S.kf||1,tipo:'Aluguel',comp:S.mes||today().slice(0,7),venc:today(),valor:0,pagoEm:'',forma:''};
 openForm(id?'Editar cobrança':'Nova cobrança',[
  {k:'kitnetId',l:'Kitnet',t:'select',o:kitOpts()},{k:'tipo',l:'Tipo',t:'select',o:['Aluguel','Água','Luz','Internet','Multa / juros','Reparo cobrado','Caução','Outro']},
  {k:'comp',l:'Competência (mês)',t:'month'},{k:'venc',l:'Vencimento',t:'date'},{k:'valor',l:'Valor (R$)',t:'number'},{k:'desc',l:'Descrição'},
  {k:'pagoEm',l:'Pago em (deixe vazio se em aberto)',t:'date'},{k:'forma',l:'Forma de pagamento',t:'select',o:['','Pix','Dinheiro','Transferência','Boleto','Cartão']}],c,o=>{
  o.kitnetId=Number(o.kitnetId);
  const m=id?mById(c.moradorId):mAtivo(o.kitnetId);
  if(!m){alert('Essa kitnet não tem morador ativo para receber a cobrança.');return false}
  if(!o.venc){alert('Informe o vencimento.');return false}
  o.moradorId=(id&&c.kitnetId==o.kitnetId)?c.moradorId:m.id;
  if(id)Object.assign(c,o);else DB.cobrancas.push({...o,id:uid()});save();});
}

/* ---------- DESPESAS ---------- */
function tabDesp(ds,withK){
 if(!ds.length)return '<p class="mut">Nenhuma despesa.</p>';
 return `<div class="wrap"><table><tr>${withK?'<th>Onde</th>':''}<th>Categoria</th><th>Descrição</th><th>Fornecedor</th><th>Vence</th><th class="r">Valor</th><th>Situação</th><th class="noprint"></th></tr>
 ${ds.map(d=>{const s=d.pagoEm?'pago':(d.venc<today()?'atrasado':'aberto');return `<tr>${withK?`<td>${esc(kn(d.kitnetId))}</td>`:''}<td>${esc(d.categoria)}</td><td>${esc(d.desc)}</td><td>${esc(d.fornecedor||'')}</td><td>${fmtD(d.venc)}</td><td class="r">${fmtM(d.valor)}</td><td>${tag(s)}${d.pagoEm?`<div class="mut">${fmtD(d.pagoEm)}</div>`:''}</td><td class="noprint" style="white-space:nowrap">${d.pagoEm?`<button class="sm ghost" onclick="reabrir('d',${d.id})">Reabrir</button>`:`<button class="sm ok" onclick="pagar('d',${d.id})">Pagar</button>`} <button class="sm ghost" onclick="anexosDesp(${d.id})" title="Fotos e notas fiscais">📎${typeof docsDesp==='function'&&docsDesp(d.id).length?' '+docsDesp(d.id).length:''}</button> <button class="sm ghost" onclick="formDespesa(${d.id})">Editar</button> <button class="sm bad" onclick="del('d',${d.id})">×</button></td></tr>`}).join('')}</table></div>`;
}
function despesasView(){
 const ds=DB.despesas.filter(d=>(!S.mes||d.venc.slice(0,7)===S.mes)&&(!S.kf||(S.kf==-1?d.kitnetId==0:d.kitnetId==S.kf))&&(S.status==='todos'||(S.status==='pago'?d.pagoEm:S.status==='atrasado'?(!d.pagoEm&&d.venc<today()):(!d.pagoEm&&d.venc>=today())))).sort((a,b)=>a.venc.localeCompare(b.venc));
 return `<h2>Despesas, contas a pagar e consertos</h2><div class="bar"><input type="month" value="${S.mes}" onchange="S.mes=this.value;render()">
 <select onchange="S.status=this.value;render()">${['todos','aberto','atrasado','pago'].map(s=>`<option ${S.status===s?'selected':''}>${s}</option>`).join('')}</select>
 <select onchange="S.kf=Number(this.value);render()"><option value="0">Todas</option><option value="-1" ${S.kf==-1?'selected':''}>Geral (prédio)</option>${DB.kitnets.map(k=>`<option value="${k.id}" ${S.kf==k.id?'selected':''}>${esc(k.nome)}</option>`).join('')}</select>
 <button onclick="formDespesa()">+ Nova despesa</button><button class="ghost" onclick="copiarDespForm()">↻ Copiar do mês anterior</button></div>
 <div class="cards"><div class="card"><div class="l">Total listado</div><div class="n">${fmtM(sum(ds,d=>d.valor))}</div></div><div class="card"><div class="l">Pago</div><div class="n">${fmtM(sum(ds.filter(d=>d.pagoEm),d=>d.valor))}</div></div><div class="card"><div class="l">A pagar</div><div class="n amber">${fmtM(sum(ds.filter(d=>!d.pagoEm),d=>d.valor))}</div></div></div>
 ${tabDesp(ds,true)}`;
}
function formDespesa(id,kid){
 const d=id?DB.despesas.find(x=>x.id==id):{kitnetId:kid||0,categoria:'Conta a pagar',venc:today(),valor:0,pagoEm:''};
 openForm(id?'Editar despesa':'Nova despesa',[
  {k:'kitnetId',l:'Kitnet / local',t:'select',o:kitOpts(true)},{k:'categoria',l:'Categoria',t:'select',o:['Conta a pagar','Conserto / manutenção','Água','Luz','Internet','IPTU / imposto','Limpeza','Compra de material','Outro']},
  {k:'desc',l:'Descrição',full:1},{k:'fornecedor',l:'Fornecedor / prestador'},{k:'valor',l:'Valor (R$)',t:'number'},
  {k:'venc',l:'Vencimento / data do serviço',t:'date'},{k:'pagoEm',l:'Pago em (vazio se a pagar)',t:'date'},{k:'obs',l:'Observações',t:'textarea',full:1}],d,o=>{
  o.kitnetId=Number(o.kitnetId);if(!o.venc){alert('Informe a data.');return false}
  if(id)Object.assign(d,o);else DB.despesas.push({...o,id:uid()});save();});
}

/* ---------- pagar / reabrir / excluir ---------- */
function pagar(t,id){
 const it=(t==='c'?DB.cobrancas:DB.despesas).find(x=>x.id==id);
 if(t==='c'&&typeof recebiForm==='function'){recebiForm(it.moradorId,[it.id]);return}
 openForm('Registrar pagamento',[{k:'pagoEm',l:'Data do pagamento',t:'date'},{k:'forma',l:'Forma',t:'select',o:['Pix','Dinheiro','Transferência','Boleto','Cartão']}],{pagoEm:today(),forma:'Pix'},o=>{it.pagoEm=o.pagoEm;it.forma=o.forma;save()});
}
function reabrir(t,id){const it=(t==='c'?DB.cobrancas:DB.despesas).find(x=>x.id==id);it.pagoEm='';it.forma='';save();render()}
function del(t,id){if(!confirm('Excluir este lançamento?'))return;if(t==='c')DB.cobrancas=DB.cobrancas.filter(x=>x.id!=id);else{if(typeof apagarAnexosDesp==='function')apagarAnexosDesp(id);DB.despesas=DB.despesas.filter(x=>x.id!=id)}save();render()}

/* ---------- BACKUP ---------- */
function download(name,content,type){const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([content],{type}));a.download=name;a.click()}
function exportJSON(){DB.ultimoBackup=new Date().toISOString();save();download('backup-kitnets-'+today()+'.json',JSON.stringify(DB,null,1),'application/json');render()}
function importJSON(inp){
 const f=inp.files[0];if(!f)return;const r=new FileReader();
 r.onload=()=>{try{const d=JSON.parse(r.result);if(!d.kitnets)throw 0;if(confirm('Isso SUBSTITUI todos os dados atuais pelos do backup. Continuar?')){{const velho=SNAP;DB=migrar(d);SNAP=velho;save()}alert('Backup restaurado.');render()}}catch(e){alert('Arquivo inválido.')}};
 r.readAsText(f);
}
function csv(rows){return '\ufeff'+rows.map(r=>r.map(c=>'"'+String(c??'').replace(/"/g,'""')+'"').join(';')).join('\n')}
function exportCSV(){
 download('cobrancas-'+today()+'.csv',csv([['Kitnet','Morador','Competência','Tipo','Descrição','Vencimento','Valor','Pago em','Forma'],...DB.cobrancas.map(c=>[kn(c.kitnetId),(mById(c.moradorId)||{}).nome,c.comp,c.tipo,c.desc,fmtD(c.venc),c.valor,fmtD(c.pagoEm),c.forma])]),'text/csv');
 download('despesas-'+today()+'.csv',csv([['Onde','Categoria','Descrição','Fornecedor','Data','Valor','Pago em'],...DB.despesas.map(d=>[kn(d.kitnetId),d.categoria,d.desc,d.fornecedor,fmtD(d.venc),d.valor,fmtD(d.pagoEm)])]),'text/csv');
}
function backupViewApp(){
 return `<h2>Seus dados</h2>
 <div class="card"><b>✅ Tudo é salvo automaticamente</b> no seu computador a cada alteração, e o programa guarda uma cópia por dia (últimos 60 dias) na pasta de backups. Você não precisa fazer nada.</div>
 <div class="bar" style="margin-top:12px"><button onclick="window.api.openData()">📂 Abrir pasta dos dados e backups</button><button class="ghost" onclick="exportJSON()">⬇️ Baixar cópia dos dados (sem as fotos)</button><button class="ghost" onclick="exportCSV()">Exportar planilhas (CSV para Excel)</button></div>
 <div id="bk-extra" style="margin-top:12px"></div>
 <div id="bk-senha" style="margin-top:12px"></div>
 <p class="mut">Dica: de vez em quando copie a <b>pasta inteira</b> (botão acima) para um pendrive ou para o Google Drive. As <b>fotos e documentos anexados ficam na subpasta "documentos"</b>, e a cópia em JSON não as inclui. Assim, se o computador estragar ou for roubado, você não perde nada.</p>
 <h3>Restaurar de uma cópia</h3><p class="mut">Escolha o arquivo de backup (.json), inclusive os da pasta de backups.</p><input type="file" accept=".json" onchange="importJSON(this)">
 <h3>Aviso sobre dados pessoais (LGPD)</h3>
 <p class="mut">Este sistema guarda CPF, RG e telefones de terceiros. Mantenha o computador protegido por senha, não compartilhe os backups e use os dados apenas para a administração dos contratos. Para modelo de contrato, reajuste e cobrança de atrasados, consulte um advogado ou o sindicato dos proprietários.</p>`;
}
function backupView(){if(REMOTO)return backupViewRemoto();if(window.api)return backupViewApp();
 return `<h2>Backup dos dados</h2>
 <div class="warn">Seus dados ficam salvos <b>neste navegador deste computador</b>. Se você limpar os dados de navegação ou trocar de computador, eles somem. Baixe um backup toda semana e guarde em um pendrive ou no Google Drive.</div>
 <div class="bar"><button onclick="exportJSON()">⬇️ Baixar backup completo</button><button class="ghost" onclick="exportCSV()">Exportar planilhas (CSV para Excel)</button></div>
 <p class="mut">Último backup: ${DB.ultimoBackup?new Date(DB.ultimoBackup).toLocaleString('pt-BR'):'nunca'}</p>
 <h3>Restaurar de um backup</h3><input type="file" accept=".json" onchange="importJSON(this)">
 <h3>Aviso sobre dados pessoais (LGPD)</h3>
 <p class="mut">Este sistema guarda CPF, RG e telefones de terceiros. Mantenha o computador protegido por senha, não compartilhe os backups e use os dados apenas para a administração dos contratos. Para modelo de contrato, reajuste e cobrança de atrasados, consulte um advogado ou o sindicato dos proprietários.</p>`;
}
