import { CATEGORIES, PRIORITIES, STATUSES, blankRecord } from './src/domain.js';
async function request(path,data={}) {
  const response=await fetch(`/api/${path}`,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(data)});
  const result=await response.json();if(!response.ok) throw new Error(result.error||'Error de conexión.');return result;
}
const api = {login:(email,password)=>request('login',{email,password}),list:(module,pageToken)=>request('list',{module,pageToken}),save:(module,record,existing)=>request('save',{module,record,existing}),remove:(module,existing)=>request('remove',{module,existing}),logout:()=>request('logout')};
const $ = id => document.getElementById(id);
let module = 'tickets', editing = null, records = [];
const specs = {tickets:[['titulo','Título'],['sede','Sede'],['descripcion','Descripción','textarea'],['categoria','Categoría',CATEGORIES],['prioridad','Prioridad',PRIORITIES],['estado','Estado',STATUSES]],productos:[['codigo','Código'],['nombre','Nombre'],['precio','Precio','number'],['proveedor','Proveedor'],['unidades','Unidades','number']]};
function message(value='', error=false) { $('message').textContent=value; $('message').className=error?'error':'muted'; }
function form(item=blankRecord(module)) {
  $('fields').replaceChildren();
  for (const [key,label,type] of specs[module]) {
    const l=document.createElement('label'); l.textContent=label;
    const el=document.createElement(Array.isArray(type)?'select':type==='textarea'?'textarea':'input'); el.name=key; el.required=true;
    if(Array.isArray(type)) for(const val of type) el.add(new Option(val,val));
    if(type==='number') {el.type='number';el.min='0';el.step=key==='precio'?'0.01':'1';}
    el.value=item[key]??''; if(key==='codigo'&&editing) el.readOnly=true;
    l.append(el); $('fields').append(l);
  }
  $('formTitle').textContent=editing?'Editar registro':'Nuevo registro'; $('cancel').hidden=!editing;
}
async function load() {
  const result=await api.list(module); records=result.records; let next=result.nextPageToken;
  while(next){const page=await api.list(module,next);records.push(...page.records);next=page.nextPageToken;}
  $('records').replaceChildren();
  if(!records.length) $('records').textContent='Sin registros todavía.';
  for(const item of records){const card=document.createElement('article'); const h=document.createElement('h3');h.textContent=item.titulo||`${item.codigo} · ${item.nombre}`;card.append(h);
    const p=document.createElement('p');p.textContent=module==='tickets'?`${item.sede} · ${item.prioridad} · ${item.estado}`:`$${item.precio} · ${item.unidades} unidades`;card.append(p);
    for(const [label,action] of [['Editar',()=>{editing=item;form(item);window.scrollTo(0,0);}],['Eliminar',async()=>{if(confirm('¿Eliminar este registro?')){await api.remove(module,item);editing=null;form();await load();message('Registro eliminado.');}}]]){const b=document.createElement('button');b.textContent=label;b.onclick=()=>run(action);card.append(b);} $('records').append(card);
  }
}
async function run(fn){try{message();await fn();}catch(e){message(e.message,true);}}
$('loginForm').onsubmit=e=>{e.preventDefault();run(async()=>{const user=await api.login($('email').value,$('password').value);$('password').value='';$('identity').textContent=user.email;$('login').hidden=true;$('dashboard').hidden=false;await select('tickets');});};
async function select(m){module=m;editing=null;$('title').textContent=m==='tickets'?'Reportes de soporte':'Inventario de equipos';form();await load();}
$('tickets').onclick=()=>run(()=>select('tickets'));$('productos').onclick=()=>run(()=>select('productos'));
$('logout').onclick=()=>run(async()=>{await api.logout();location.reload();});$('cancel').onclick=()=>{editing=null;form();};$('refresh').onclick=()=>run(load);
$('recordForm').onsubmit=e=>{e.preventDefault();run(async()=>{await api.save(module,Object.fromEntries(new FormData(e.target)),editing);editing=null;form();await load();message('Registro guardado en Firestore.');});};
