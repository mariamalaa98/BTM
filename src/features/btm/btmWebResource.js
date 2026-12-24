// Port of the Andalusia Pulse BTM web resource.
// Screen logic, routes, and Dataverse rules are unchanged.
// Xrm.WebApi / cookie fetch is delegated to dataverseHost.js.
import { createDataverseHost } from './dataverseHost.js';
import { version as APP_VERSION } from '../../../package.json';

export function startPulse(mount) {
  const host = createDataverseHost();
  const _dispose = [];
  let _disposed = false;
"use strict";
/* ============================================================================
   Andalusia Pulse · BTM — model-driven web resource (LIVE DATA ONLY)
   All data comes from Dataverse via Xrm.WebApi. No seed / placeholder data.
   Every user flow runs client-side (NO Power Automate / backend flows):
   status transitions, KPI Context ID, redesign As-Is/To-Be/Implemented
   snapshots, and change requests are all written through Xrm.WebApi.
   ----------------------------------------------------------------------------
   Confirm the values marked //CONFIRM against your environment (entity-set
   names and the two existing primary-name columns). Everything else is fixed.
   ============================================================================ */
/* Full-page HTML web resources run in a nested iframe; in the Unified Interface
   Xrm is NOT in the iframe scope — it lives on a parent/top frame (same origin).
   Walk up the frame chain to find it. */
function resolveXrm(){
  try{ if(typeof Xrm!=='undefined' && Xrm && Xrm.WebApi) return Xrm; }catch(e){}
  var w=window;
  for(var i=0;i<8 && w;i++){
    try{ if(w.Xrm && w.Xrm.WebApi && w.Xrm.WebApi.retrieveMultipleRecords) return w.Xrm; }catch(e){}
    var p; try{ p=w.parent; }catch(e){ break; }
    if(p===w) break; w=p;
  }
  try{ if(window.top && window.top.Xrm && window.top.Xrm.WebApi) return window.top.Xrm; }catch(e){}
  try{ if(window.opener && window.opener.Xrm && window.opener.Xrm.WebApi) return window.opener.Xrm; }catch(e){}
  return null;
}
let X = null;
let WApi = null;
let HAS = false;

/* logical entity names */
const T = {
  process:'strategy_process', kpi:'strategy_kpis', role:'anoyer_role',
  func:'hr_function', dept:'cr603_chklst_departments', section:'cr603_sections',
  activity:'btm_processactivity', workflow:'btm_workflow', wfproc:'btm_workflowprocess',
  related:'btm_processrelatedentity', snapshot:'btm_processsnapshot',
  driver:'btm_kpidriverbinding', path:'btm_kpiprocesspath',
  crossfn:'btm_kpicrossfunction', rule:'btm_decisionrule', pcr:'btm_processchangerequest',
  entity:'btm_entity', bu:'businessunit', region:'crd04_regions',
  /* Org Linkage tables — column layout unknown ahead of time, so lookups + numeric
     (weight/target/actual) columns are discovered from Dataverse metadata at runtime
     the first time the Org Linkage screen opens. See ensureOrgLinkMeta() below. */
  orgoutput:'pm_orgoutput', orgoutcome:'pm_orgoutcome', orgoutputoutcome:'pm_orgoutputoutcome',
  outputcontrib:'pm_outputcontribution', outcomecontrib:'pm_outcomecontribution',
  orgoutputach:'pm_orgoutputachievment', orgoutcomeach:'pm_orgoutcomeachievment'
};
/* These are OVERWRITTEN at boot from live Dataverse metadata (no guessing).
   The literals below are only fallbacks if the metadata call fails. */
const SET = {
  [T.process]:'strategy_processes',[T.kpi]:'strategy_kpises',[T.role]:'anoyer_roles',
  [T.func]:'hr_functions',[T.dept]:'cr603_chklst_departmentses',[T.section]:'cr603_sectionses',
  [T.activity]:'btm_processactivities',[T.workflow]:'btm_workflows',[T.wfproc]:'btm_workflowprocesses',
  [T.related]:'btm_processrelatedentities',[T.snapshot]:'btm_processsnapshots',
  [T.driver]:'btm_kpidriverbindings',[T.path]:'btm_kpiprocesspaths',
  [T.crossfn]:'btm_kpicrossfunctions',[T.rule]:'btm_decisionrules',[T.pcr]:'btm_processchangerequests',
  [T.entity]:'btm_entities', [T.bu]:'businessunits', [T.region]:'crd04_regionses',
  [T.orgoutput]:'pm_orgoutputs',[T.orgoutcome]:'pm_orgoutcomes',[T.orgoutputoutcome]:'pm_orgoutputoutcomes',
  [T.outputcontrib]:'pm_outputcontributions',[T.outcomecontrib]:'pm_outcomecontributions',
  [T.orgoutputach]:'pm_orgoutputachievments',[T.orgoutcomeach]:'pm_orgoutcomeachievments'
};
const PRIMARY = {
  [T.process]:'strategy_name', [T.kpi]:'strategy_name', [T.role]:'anoyer_name',
  [T.func]:'hr_name', [T.dept]:'hr_name', [T.section]:'cr603_name',
  [T.activity]:'btm_activitycode',[T.workflow]:'btm_workflowcode',[T.wfproc]:'btm_name',
  [T.related]:'btm_linkcode',[T.snapshot]:'btm_name',[T.driver]:'btm_name',
  [T.path]:'btm_name',[T.crossfn]:'btm_name',[T.rule]:'btm_rulename',[T.pcr]:'btm_name',
  [T.entity]:'btm_entityname', [T.bu]:'name', [T.region]:'crd04_name',
  [T.orgoutput]:'pm_name',[T.orgoutcome]:'pm_name',[T.orgoutputoutcome]:'pm_name',
  [T.outputcontrib]:'pm_name',[T.outcomecontrib]:'pm_name',
  [T.orgoutputach]:'pm_name',[T.orgoutcomeach]:'pm_name'
};
const PID={};   // primary-id attribute per table (from metadata)
const NAVPROP={}; // NAVPROP[entity][referencingAttribute] = @odata.bind navigation property (from metadata)
/* field logical names */
const F = {
  proc:{cls:'strategy_processtype',parent:'strategy_mainprocess',dept:'strategy_department',func:'strategy_function',section:'strategy_section',role:'btm_processrole',code:'btm_processcode',sector:'btm_sector',scope:'strategy_scope',seq:'strategy_sequence',status:'btm_status',pct:'btm_policycoveragetype',desc:'btm_description',cova:'btm_coverageactivity',covw:'btm_coverageworkflow',covre:'btm_coveragerelatedentity',covpo:'btm_coveragepolicy',covk:'btm_coveragekpi'},
  kpi:{code:'cr18c_kpicode',rtype:'cr18c_recordtype',ctx:'btm_kpicontextid',ktype:'strategy_kpitype',layer:'btm_kpilayer',pol:'btm_polarity',sector:'btm_sector',dept:'strategy_department',func:'strategy_function',section:'btm_section',process:'strategy_process',formula:'btm_kpiformula',num:'btm_numerator',den:'btm_denominator',unit:'btm_unitofmeasure',agg:'strategy_aggregatetype',sev:'btm_thresholdseverity',inv:'btm_investigationsteps',src:'btm_sourcesystem',dsfact:'btm_datasourcefact',ref:'btm_refreshfrequency',mfreq:'btm_measurementfrequency',tech:'btm_techowner',region:'btm_region',regionLk:'strategy_region',level:'strategy_kpilevel',owner:'btm_kpiownerrole',fowner:'btm_functionowner',aowner:'btm_actionowner',eowner:'btm_escalationowner',dataowner:'btm_dataowner',status:'btm_status',phase:'btm_setupphase',pm:'btm_pmhandoffstatus',revby:'btm_bireviewedby',revdate:'btm_birevieweddate',revcomment:'btm_bireviewcomment',def:'btm_businessdefinition',bname:'btm_kpibusinessname'},
  act:{process:'btm_parentprocess',name:'btm_activityname',seq:'btm_sequenceorder',type:'btm_activitytype',role:'btm_performerrole',ls:'btm_linkedsystem',sla:'btm_sla',status:'btm_status',desc:'btm_description'},
  wf:{name:'btm_workflowname',owner:'btm_owner',ver:'btm_version',status:'btm_status',ai:'btm_aireadableflag',desc:'btm_description',bpmn:'btm_bpmnfile'},
  wfp:{wf:'btm_workflow',proc:'btm_process'},
  rel:{process:'btm_parentprocess',entity:'btm_entitytype',status:'btm_status',desc:'btm_description'},
  snap:{process:'btm_parentprocess',type:'btm_snapshottype',acts:'btm_activitiesjson',kpis:'btm_kpisjson',roles:'btm_rolesjson'},
  drv:{kpi:'btm_kpi',driver:'btm_driverkpi',dir:'btm_impactdirection',weight:'btm_driverweight',order:'btm_investigationorder',desc:'btm_relationshipdescription'},
  path:{kpi:'btm_kpi',type:'btm_pathtype',process:'btm_process',seq:'btm_sequence',func:'btm_function'},
  cf:{kpi:'btm_kpi',role:'btm_crossfunctionrole',func:'btm_contributingfunction',type:'btm_contributiontype'},
  rul:{kpi:'btm_kpi',name:'btm_rulename',op:'btm_conditionoperator',val:'btm_thresholdvalue',dur:'btm_duration',action:'btm_actiontype',owner:'btm_actionowner',due:'btm_duedays',esccond:'btm_escalationcondition',escowner:'btm_escalationowner',appr:'btm_approvalrequired'},
  pcr:{process:'btm_process',need:'btm_need',comment:'btm_decisioncomment',status:'btm_status'},
  ent:{name:'btm_entityname',desc:'btm_description',cat:'btm_entitycategory'},
  funcDept:'hr_department',   // hr_function -> department lookup
  owningBu:'owningbusinessunit'   // OOB owning-Business-Unit field present on every record
};
const idOf = r => r[Object.keys(r).find(k=>/^[a-z0-9_]+id$/.test(k) && !k.includes('_value'))] || r[PRIMARY_ID(r)] || '';
function PRIMARY_ID(){return '';}

/* choice value -> label maps (1-based, match provisioning); used for edit forms */
const m = (...a)=>{const o={};a.forEach((l,i)=>o[i+1]=l);return o;};
const CH = {
  processClass:{620930000:'Main Process',620930001:'Sub Process'},
  processStatus:m('Draft','Active','Under Redesign','Retired'),
  simpleStatus:m('Active','Under Redesign','Retired'),
  retireStatus:m('Active','Retired'),
  wfStatus:m('Draft','Active','Retired'),
  kpiStatus:m('Draft','Pending BI Review','Active','Under Redesign','Retired'),
  setupPhase:m('Initial Setup','Redesign'),
  sector:m('BD','Charity','Management','Medical','Non-Medical','Paramedical','RCM','Special Need','Strategy & Transformation','Vocational Qualification'),
  policyCoverage:m('Advisory','Mandatory'),
  activityType:m('Manual','Automated','Decision','Hybrid'),
  linkedSystem:m('PowerApps','Dotcare','CRM Dynamics','External Tool','Zapier / Make','SharePoint','Other'),
  snapshotType:m('As-Is','To-Be','Implemented'),
  entityCategory:m('Clinical','Financial','Administrative','Operational','Master Data','Other'),
  polarity:m('Higher is Better','Lower is Better'),
  unit:m('%','Currency (SAR)','Currency (EGP)','Count','Days','Score','Ratio'),
  thresholdSev:m('Low','Medium','High','Critical'),
  sourceSystem:m('BI','HMIS','CRM Dynamics','DT','Manual','Other'),
  refreshFreq:m('Real-time','Hourly','Daily','Weekly','Monthly'),
  techOwner:m('BI','HMIS Team','CRM Dynamics','DT'),
  pmHandoff:m('Pending P&M','Measurement Active'),
  impactDir:m('Positive','Negative'),
  pathType:m('Primary','Related'),
  condOperator:m('Above','Below','Between','Equals'),
  actionType:m('Investigate','Escalate','Alert','Create Task'),
  pcrStatus:m('Draft','Approved','Rejected'),
  measurementFreq:m('Daily','Weekly','Monthly','Quarterly','Annually'),
  region:m('KSA','Egypt'),
  // existing strategy choices — REAL option values (not 1-based)
  recordType:{1:'KPI',2:'Data'},
  kpiType:{620930000:'Outcome',620930001:'Output',620930002:'Sub Outcome',620930003:'Sub Output',620930004:'Process',620930005:'Sub Process',620930006:'Input'},
  aggRule:{989230000:'Percentage',989230001:'Value'},
  kpiLevel:{620930000:'Old',620930001:'New'},
  scope:{620930000:'Group',620930001:'KSA',620930002:'Egypt'}
};
const optList = map => Object.keys(map).map(k=>({v:+k,l:map[k]}));

/* ============================================================================
   DATA ACCESS — Xrm.WebApi only
   ============================================================================ */
function gid(rec,entity){ const f=entity+'id'; return rec[f] || rec[PRIMARY[entity]+'id'] || rec.activityid || ''; }
function recId(rec){ for(const k in rec){ if(/id$/i.test(k) && !k.includes('@') && !k.includes('_value') && typeof rec[k]==='string' && /[0-9a-f-]{36}/i.test(rec[k])) return rec[k]; } return ''; }
function qstr(o){const p=[];if(o.select)p.push('$select='+o.select);if(o.filter)p.push('$filter='+o.filter);if(o.orderby)p.push('$orderby='+o.orderby);if(o.top)p.push('$top='+o.top);return p.length?'?'+p.join('&'):'';}
async function L(entity,o){ if(!HAS)return []; try{return await host.list(entity,o||{});}catch(e){console.error('list',entity,e);toast('Load failed',(e&&e.message)||entity,true);return [];} }
async function G(entity,id){ if(!HAS)return null; try{return await host.get(entity,id);}catch(e){console.error('get',entity,e);return null;} }
/* Dataverse's SQL "index entry exceeds the maximum length" error, in words a user can act on (Bug 90541). */
function readableWriteError(e){
  const msg=(e&&e.message)||'';
  if(!/index entry of length|exceeds the maximum length of \d+ bytes/i.test(msg)) return e;
  console.error('write failed: search index entry too long',e);
  return new Error('The name is too long to be saved and searched. Shorten the name and try again.');
}
async function C(entity,data){ await assertTextFits(entity,data); let id; try{id=await host.create(entity,data);}catch(e){throw readableWriteError(e);} return String(id||'').replace(/[{}]/g,''); }
async function U(entity,id,data){ await assertTextFits(entity,data); try{return await host.update(entity,id,data);}catch(e){throw readableWriteError(e);} }
async function D(entity,id){ if(!HAS)return; return host.remove(entity,id); }
/* @odata.bind using the real navigation-property name discovered from metadata */
function B(parentEntity,field,targetEntity,id){
  const nav=(NAVPROP[parentEntity]&&NAVPROP[parentEntity][field])||field;
  const o={}; o[nav+'@odata.bind']='/'+SET[targetEntity]+'('+String(id).replace(/[{}]/g,'')+')'; return o;
}
function clientUrl(){ return HAS ? 'codeapp://dataverse' : ''; }
function fetchJson(u){ return host.fetchMetadata(u); }
/* Discover primary-name, primary-id, entity-set and lookup nav-property names — no guessing */
async function metaBootstrap(){
  const url=clientUrl(); if(!url)return false;
  const names=Object.values(T);
  const efilt=names.map(n=>`LogicalName eq '${n}'`).join(' or ');
  const ed=await fetchJson(`${url}/api/data/v9.2/EntityDefinitions?$select=LogicalName,PrimaryNameAttribute,PrimaryIdAttribute,EntitySetName&$filter=${encodeURIComponent(efilt)}`);
  (ed.value||[]).forEach(e=>{ if(e.PrimaryNameAttribute)PRIMARY[e.LogicalName]=e.PrimaryNameAttribute; if(e.EntitySetName)SET[e.LogicalName]=e.EntitySetName; if(e.PrimaryIdAttribute)PID[e.LogicalName]=e.PrimaryIdAttribute; });
  const writeEnts=[T.process,T.kpi,T.activity,T.workflow,T.wfproc,T.related,T.snapshot,T.driver,T.path,T.crossfn,T.rule,T.pcr];
  const rfilt=writeEnts.map(e=>`ReferencingEntity eq '${e}'`).join(' or ');
  try{
    const rels=await fetchJson(`${url}/api/data/v9.2/RelationshipDefinitions/Microsoft.Dynamics.CRM.OneToManyRelationshipMetadata?$select=ReferencingEntity,ReferencingAttribute,ReferencingEntityNavigationPropertyName&$filter=${encodeURIComponent(rfilt)}`);
    (rels.value||[]).forEach(r=>{ NAVPROP[r.ReferencingEntity]=NAVPROP[r.ReferencingEntity]||{}; NAVPROP[r.ReferencingEntity][r.ReferencingAttribute]=r.ReferencingEntityNavigationPropertyName; });
  }catch(e){ console.warn('nav metadata',e); }
  return true;
}

/* Text length limits (Bug 84563). Each free-text box maps to the column it is saved into; that column's
   maximum length comes from Dataverse metadata and is set as the box's maxlength, so typing or pasting stops
   at the limit instead of failing on save. A note under the box says when the limit is reached. */
const TEXT_INPUTS=()=>({
  f_name:[T.process,PRIMARY[T.process]], f_desc:[T.process,F.proc.desc],
  a_name:[T.activity,F.act.name], a_sla:[T.activity,F.act.sla], a_desc:[T.activity,F.act.desc],
  re_desc:[T.related,F.rel.desc],
  wl_name:[T.workflow,F.wf.name], wl_ver:[T.workflow,F.wf.ver], wl_desc:[T.workflow,F.wf.desc],
  w_name:[T.workflow,F.wf.name], w_ver:[T.workflow,F.wf.ver], w_desc:[T.workflow,F.wf.desc],
  pcr_need:[T.pcr,F.pcr.need], pcr_rej:[T.pcr,F.pcr.comment],
  k_name:[T.kpi,PRIMARY[T.kpi]], k_bname:[T.kpi,F.kpi.bname], k_def:[T.kpi,F.kpi.def], k_formula:[T.kpi,F.kpi.formula],
  k_num:[T.kpi,F.kpi.num], k_den:[T.kpi,F.kpi.den], k_inv:[T.kpi,F.kpi.inv],
  ru_name:[T.rule,F.rul.name], ru_dur:[T.rule,F.rul.dur], dr_desc:[T.driver,F.drv.desc], cf_type:[T.crossfn,F.cf.type],
  ok_name:[T.orgoutput,PRIMARY[T.orgoutput]],
});
const _textLimits={};
/* A table's name column is in Dataverse's Quick Find index, whose entries can hold at most 1700 bytes: the name
   (2 bytes a character) plus the 16-byte record id. So a name can have at most 842 characters, even when the column
   allows more; a longer one fails on save with an unreadable SQL error (Bug 90541). */
const SEARCH_INDEX_MAX_CHARS=842;
function capIndexedName(entity,limits){
  const lim=limits[PRIMARY[entity]];
  if(lim&&lim.max>SEARCH_INDEX_MAX_CHARS) limits[PRIMARY[entity]]={...lim,max:SEARCH_INDEX_MAX_CHARS};
  return limits;
}
function textLimitsFor(entity){
  if(!HAS||!host.textLimits) return Promise.resolve({});
  if(!_textLimits[entity]) _textLimits[entity]=host.textLimits(entity).then(l=>capIndexedName(entity,{...l})).catch(e=>{console.warn('text limits',entity,e);delete _textLimits[entity];return {};});
  return _textLimits[entity];
}
function textLimitNote(el){
  const max=el.maxLength, full=max>0&&el.value.length>=max;
  let note=el.nextElementSibling&&el.nextElementSibling.classList.contains('char-limit')?el.nextElementSibling:null;
  if(!full){ if(note) note.remove(); return; }
  if(!note){ note=document.createElement('small'); note.className='char-limit'; note.setAttribute('role','status'); note.style.cssText='display:block;color:var(--text-muted);font-size:11px;margin-top:3px'; el.insertAdjacentElement('afterend',note); }
  note.textContent='Maximum '+max+' characters reached.';
}
function applyTextLimits(){
  const map=TEXT_INPUTS();
  Object.keys(map).forEach(id=>{
    const el=document.getElementById(id); if(!el||el.dataset.lim) return;
    el.dataset.lim='1';
    const [entity,column]=map[id];
    textLimitsFor(entity).then(limits=>{
      const lim=limits[column]; if(!lim||!el.isConnected) return;
      el.maxLength=lim.max;
      el.addEventListener('input',()=>textLimitNote(el));
      textLimitNote(el);
    });
  });
}

/* Checked before every write (Bug 84563 / 85585): a text value longer than its column fails here, with a
   readable message, before anything is sent — so a multi-record save never stops half-way on a length error. */
async function textTooLong(entity,data){
  const limits=await textLimitsFor(entity);
  for(const k of Object.keys(data||{})){
    const v=data[k],lim=limits[k];
    if(lim&&typeof v==='string'&&v.length>lim.max) return '"'+(lim.label||k)+'" is too long ('+v.length+' characters). It can have at most '+lim.max+' characters; shorten it and try again.';
  }
  return '';
}
/* Number ranges (Bug 90614). Each number box maps to the column it is saved into; the column's lowest and highest
   allowed values come from Dataverse metadata, are set on the box, and are checked before anything is saved. */
const NUMBER_INPUTS=()=>({
  pa_seq:[T.path,F.path.seq], dr_weight:[T.driver,F.drv.weight], dr_order:[T.driver,F.drv.order], sb_weight:[T.driver,F.drv.weight],
});
const _numberLimits={};
function numberLimitsFor(entity){
  if(!HAS||!host.numberLimits) return Promise.resolve({});
  if(!_numberLimits[entity]) _numberLimits[entity]=host.numberLimits(entity).catch(e=>{console.warn('number limits',entity,e);delete _numberLimits[entity];return {};});
  return _numberLimits[entity];
}
function applyNumberLimits(){
  const map=NUMBER_INPUTS();
  Object.keys(map).forEach(id=>{
    const el=document.getElementById(id); if(!el||el.dataset.nlim) return;
    el.dataset.nlim='1';
    const [entity,column]=map[id];
    numberLimitsFor(entity).then(limits=>{
      const lim=limits[column]; if(!lim||!el.isConnected) return;
      if(lim.min!=null) el.min=String(lim.min);
      if(lim.max!=null) el.max=String(lim.max);
    });
  });
}
const rangeText=lim=>lim.min!=null&&lim.max!=null?'between '+lim.min+' and '+lim.max:lim.min!=null?'at least '+lim.min:'at most '+lim.max;
async function numberOutOfRange(entity,data){
  const limits=await numberLimitsFor(entity);
  for(const k of Object.keys(data||{})){
    const v=data[k],lim=limits[k];
    if(!lim||typeof v!=='number'||Number.isNaN(v)) continue;
    if((lim.min!=null&&v<lim.min)||(lim.max!=null&&v>lim.max)) return '"'+(lim.label||k)+'" must be '+rangeText(lim)+' (you entered '+v+'); change it and try again.';
  }
  return '';
}
/* Why a record cannot be written as it stands, or null: a text that is too long, or a number out of range. */
async function valueProblem(entity,data){
  const long=await textTooLong(entity,data); if(long) return {title:'Text too long',msg:long};
  const range=await numberOutOfRange(entity,data); if(range) return {title:'Invalid number',msg:range};
  return null;
}
async function assertTextFits(entity,data){ const p=await valueProblem(entity,data); if(p) throw new Error(p.msg); }
/* Cuts a generated (not user-typed) value to its column's limit. */
async function fitGenerated(entity,column,value){ const lim=(await textLimitsFor(entity))[column]; return lim&&value.length>lim.max?value.slice(0,lim.max):value; }

/* annotation readers */
const fv  =(r,f)=>r[f+'@OData.Community.Display.V1.FormattedValue'];
const lid =(r,f)=>r['_'+f+'_value'];
const lnm =(r,f)=>r['_'+f+'_value@OData.Community.Display.V1.FormattedValue']||'';
const nameOf=(entity,r)=>r[PRIMARY[entity]]||r.btm_name||r.strategy_name||r.hr_name||'';

/* reference caches for dropdowns */
const CACHE={dept:[],func:[],role:[],section:[],process:[],kpi:[],entity:[],workflow:[],bu:[],region:[]};
/* cr603_region — confirmed lookup from businessunit to crd04_regions (Region). Confirmed working
   via the _cr603_region_value eq '<id>' filter form in another live app against this same
   environment, so — unlike every other new field in this file — this one is trusted directly
   rather than run through runtime discovery. "Group" is a special Region whose label (not a flag
   column) means the scope spans every Business Unit, so it never narrows the BU list. */
const F_BU_REGION='cr603_region';
/* Business Units re-fetch from the server every time the Region filter changes — never a
   client-side re-filter of an already-loaded list — scoped by _cr603_region_value eq. Falls back
   to the full CACHE.bu list only for All regions. Group is a region like any other: it lists the
   Business Units whose region is Group, so it never repeats All regions (Bug 84516). */
let _buByRegion={key:undefined,rows:null};
async function ensureBuForRegion(){
  const regionId=APP._suRegion;
  const key=regionId||'';
  if(_buByRegion.key===key)return;
  if(!regionId){ _buByRegion={key,rows:null}; return; }
  const rows=await L(T.bu,{select:PRIMARY[T.bu],filter:`_${F_BU_REGION}_value eq ${regionId}`,orderby:PRIMARY[T.bu]});
  // A newer Region pick may have landed while this request was in flight; its list wins.
  if((APP._suRegion||'')!==key)return;
  _buByRegion={key,rows};
}
/* BU options for a Region. The server-fetched list wins once loaded; until then the BU's own
   cr603_region (loaded in loadRefs) narrows CACHE.bu so another region's BUs never appear. */
function buListForRegion(regionId){
  const all=CACHE.bu||[];
  if(!regionId) return all;
  if(_buByRegion.key===regionId&&_buByRegion.rows) return _buByRegion.rows;
  if(!all.some(u=>lid(u,F_BU_REGION))) return all;
  return all.filter(u=>lid(u,F_BU_REGION)===regionId);
}
const buRegionOf=id=>{const u=(CACHE.bu||[]).find(x=>recId(x)===id);return u?(lid(u,F_BU_REGION)||''):'';};
/* Business Unit <option>s. Business units in different regions can share a name, so when "All regions" or
   Group lists them together, a repeated name gets its region added, e.g. "Andalusia Hospital (KSA)". */
function buOptionsHtml(list,cur){
  const key=u=>nameOf(T.bu,u).trim().toLowerCase();
  const count={};list.forEach(u=>{count[key(u)]=(count[key(u)]||0)+1;});
  return list.map(u=>{
    const id=recId(u);let label=nameOf(T.bu,u);
    if(count[key(u)]>1){const r=(CACHE.region||[]).find(x=>recId(x)===(lid(u,F_BU_REGION)||buRegionOf(id)));if(r)label+=' ('+nameOf(T.region,r)+')';}
    return `<option value="${id}" ${cur===id?'selected':''}>${esc(label)}</option>`;
  }).join('');
}
async function loadRefs(){
  if(!HAS)return;
  [CACHE.dept,CACHE.func,CACHE.role,CACHE.section,CACHE.process,CACHE.kpi,CACHE.entity,CACHE.workflow,CACHE.bu,CACHE.region]=await Promise.all([
    L(T.dept,{select:PRIMARY[T.dept],orderby:PRIMARY[T.dept]}),
    L(T.func,{select:`${PRIMARY[T.func]},_${F.funcDept}_value`,orderby:PRIMARY[T.func]}),
    L(T.role,{select:PRIMARY[T.role],orderby:PRIMARY[T.role]}),
    L(T.section,{select:PRIMARY[T.section],orderby:PRIMARY[T.section]}),
    L(T.process,{select:`${PRIMARY[T.process]},${F.proc.code},${F.proc.cls},_${F.proc.dept}_value,_${F.proc.func}_value,_${F.proc.parent}_value,${F.proc.seq}`}),
    L(T.kpi,{select:`${PID[T.kpi]},${PRIMARY[T.kpi]},${F.kpi.code},${F.kpi.rtype},_${F.kpi.dept}_value`}),
    L(T.entity,{select:`${F.ent.name},${F.ent.cat}`,orderby:F.ent.name}),
    L(T.workflow,{select:F.wf.name,orderby:F.wf.name}),
    L(T.bu,{select:`${PRIMARY[T.bu]},_${F_BU_REGION}_value`,orderby:PRIMARY[T.bu]}),
    L(T.region,{select:PRIMARY[T.region],orderby:PRIMARY[T.region]})
  ]);
  bustListCaches();   // underlying records changed → force list views to refetch once
}
const deptNameOf=id=>{const d=(CACHE.dept||[]).find(x=>recId(x)===id);return d?nameOf(T.dept,d):'';};
/* List datasets are fetched once per context and reused; typing filters them in memory (no refetch).
   Each scope is kept, so clearing a filter paints the list already downloaded instead of asking Dataverse again. */
let _procCache={key:null,proc:null,gen:0};
let _entCache={rows:null,use:null};
let _wfCache={rows:null,use:null};
let _kcatCache={key:null,rows:null,gen:0};
let _bindCache={key:null,kpis:null,bindings:null,gen:0};
function memoRemember(store,key){
  if(!store.memo)store.memo=new Map();
  const snap={};
  Object.keys(store).forEach(function(k){ if(k!=='memo'&&k!=='gen'&&k!=='key') snap[k]=store[k]; });
  store.memo.set(key,snap);
  while(store.memo.size>12) store.memo.delete(store.memo.keys().next().value);
  store.key=key;
}
function memoRecall(store,key){
  const snap=store.memo&&store.memo.get(key);
  if(!snap) return false;
  Object.keys(snap).forEach(function(k){ store[k]=snap[k]; });
  store.key=key;
  return true;
}
function memoForget(store){
  if(store&&store.memo) store.memo.clear();
  if(store) store.key=null;
}
function bustListCaches(){ memoForget(_procCache);memoForget(_kcatCache);memoForget(_bindCache);_entCache.rows=null;_wfCache.rows=null;}
const refName=(entity,id)=>{const r=(CACHE[cacheKey(entity)]||[]).find(x=>recId(x)===id);return r?nameOf(entity,r):'';};
/* Process pickers: filter by dept/func, label with Main/Sub */
const procSeqOf=p=>{const s=p[F.proc.seq];return (s==null||s==='')?9999:+s;};
const procIsSub=p=>p[F.proc.cls]===620930001;
/* Explains an empty Primary Process list: names the scope and the functions that do have processes. */
function kpiNoProcNote(deptId,funcId){
  if(procOptsFiltered(deptId,funcId,'',false,''))return '';
  const inDept=(CACHE.process||[]).filter(p=>lid(p,F.proc.dept)===deptId);
  const scope=esc(refName(T.dept,deptId)||'this department')+(funcId?' / '+esc(refName(T.func,funcId)):'');
  if(!inDept.length)return `<div class="inline-note">No processes exist in <b>${scope}</b> yet. Add one on the <b>Processes</b> page, then come back to pick it.</div>`;
  const funcs=[...new Set(inDept.map(p=>refName(T.func,lid(p,F.proc.func))).filter(Boolean))];
  return `<div class="inline-note">No processes in <b>${scope}</b>. This department's ${inDept.length} process(es) belong to ${funcs.length?'<b>'+funcs.map(esc).join('</b>, <b>')+'</b>':'other functions'}. Change the Function at the top of the page, or add a process for this function on the <b>Processes</b> page.</div>`;
}
function procOptsFiltered(deptId,funcId,selected,onlyMains,excludeId,usedIds){
  return (CACHE.process||[]).filter(p=>{const pid=recId(p);
      if(selected&&pid===selected)return true;          // always keep the current selection visible
      if(excludeId&&pid===excludeId)return false;
      if(usedIds&&usedIds.includes(pid))return false;   // already added (Bug 85515)
      if(onlyMains&&procIsSub(p))return false;
      if(deptId&&lid(p,F.proc.dept)!==deptId)return false;
      // A process with no Function set belongs to its whole department, so it is offered for every function in it.
      if(funcId&&lid(p,F.proc.func)&&lid(p,F.proc.func)!==funcId)return false;return true;})
    .sort((a,b)=>procSeqOf(a)-procSeqOf(b)||nameOf(T.process,a).localeCompare(nameOf(T.process,b)))
    .map(p=>{const pid=recId(p);return `<option value="${pid}" ${selected===pid?'selected':''}>${esc(nameOf(T.process,p))} · ${procIsSub(p)?'Sub':'Main'}</option>`;}).join('');
}
function mainProcOpts(funcId,excludeId){
  return (CACHE.process||[]).filter(p=>!procIsSub(p)&&(!funcId||lid(p,F.proc.func)===funcId)&&recId(p)!==excludeId)
    .sort((a,b)=>procSeqOf(a)-procSeqOf(b)||nameOf(T.process,a).localeCompare(nameOf(T.process,b)))
    .map(p=>({id:recId(p),label:nameOf(T.process,p)+(p[F.proc.code]?' · '+p[F.proc.code]:'')}));
}
/* Fuzzy match: partial words, initials ("hr" → Human Resources), abbreviations ("acct" → Account)
   and words in any order. A hit does not require the whole label. */
function fuzzyFold(s){return String(s==null?'':s).toLowerCase();}
function fuzzyWords(hay){const words=[];const re=/[a-z0-9]+/g;let m;while((m=re.exec(hay)))words.push({i:m.index,w:m[0]});return words;}
function fuzzySubseq(text,tok){const idx=[];let j=0;for(let i=0;i<text.length&&j<tok.length;i++)if(text[i]===tok[j]){idx.push(i);j++;}return j===tok.length?idx:null;}
function fuzzyGroup(positions){if(!positions.length)return [];const out=[];let s=positions[0],p=positions[0];for(let i=1;i<=positions.length;i++){if(i===positions.length||positions[i]!==p+1){out.push([s,p+1]);if(i<positions.length)s=positions[i];}if(i<positions.length)p=positions[i];}return out;}
function fuzzyToken(hay,words,tok){
  const idx=hay.indexOf(tok);
  if(idx>=0){const w=words.find(x=>idx>=x.i&&idx<x.i+x.w.length);const atStart=w&&idx===w.i;const whole=w&&atStart&&tok.length===w.w.length;const score=(whole?160:atStart?140:90)+Math.min(tok.length,12);return {score,ranges:[[idx,idx+tok.length]]};}
  if(tok.length>=2&&tok.length<=words.length){const initials=words.map(w=>w.w[0]).join('');const at=initials.indexOf(tok);if(at>=0){const ranges=[];for(let k=0;k<tok.length;k++)ranges.push([words[at+k].i,words[at+k].i+1]);return {score:70+tok.length*4,ranges};}}
  let best=null;
  for(const w of words){const sub=fuzzySubseq(w.w,tok);if(!sub)continue;const span=sub[sub.length-1]-sub[0]+1;if(span>tok.length*3&&tok.length<4)continue;const score=36+tok.length*3-(span-tok.length);if(!best||score>best.score)best={score,ranges:fuzzyGroup(sub.map(i=>w.i+i))};}
  if(best)return best;
  if(tok.length>=3){const compact=[];for(let i=0;i<hay.length;i++)if(/[a-z0-9]/.test(hay[i]))compact.push(i);const sub=fuzzySubseq(compact.map(i=>hay[i]).join(''),tok);if(sub){const a=compact[sub[0]],b=compact[sub[sub.length-1]];if(b-a+1<=tok.length*4)return {score:24,ranges:fuzzyGroup(sub.map(i=>compact[i]))};}}
  return null;
}
function fuzzyAnalyze(text,query){
  const raw=String(text==null?'':text),q=fuzzyFold(query).trim();
  if(!q)return {score:1,ranges:[]};
  const hay=fuzzyFold(raw);if(!hay)return {score:0,ranges:[]};
  const tokens=q.split(/\s+/).filter(Boolean),words=fuzzyWords(hay),ranges=[];let score=0;
  for(const tok of tokens){const hit=fuzzyToken(hay,words,tok);if(!hit)return {score:0,ranges:[]};score+=hit.score;ranges.push.apply(ranges,hit.ranges);}
  if(hay===q)score+=400;else if(hay.startsWith(q))score+=80;else if(hay.includes(q))score+=40;
  if(ranges.length)score+=Math.max(0,24-Math.min.apply(null,ranges.map(r=>r[0])));
  ranges.sort((a,b)=>a[0]-b[0]);
  return {score,ranges};
}
function fuzzyScore(text,query){return fuzzyAnalyze(text,query).score;}
function fuzzyMarkup(text,query){
  const raw=String(text==null?'':text),info=fuzzyAnalyze(raw,query);
  if(!query||!String(query).trim()||!info.ranges.length)return esc(raw);
  let out='',i=0;
  for(const [s,e] of info.ranges){if(e<=i||s>=raw.length)continue;const a=Math.max(s,i),b=Math.min(e,raw.length);if(b<=a)continue;out+=esc(raw.slice(i,a))+'<mark>'+esc(raw.slice(a,b))+'</mark>';i=b;}
  return out+esc(raw.slice(i));
}
function matchesQuery(q,...texts){const query=String(q||'').trim();if(!query)return true;return texts.some(t=>fuzzyScore(t,query)>0);}
/* Lightweight searchable single-select (type any part of the name) */
const SS_OPTS={};
function searchableSelect(id,opts,selectedId,placeholder){
  SS_OPTS[id]=opts;const sel=opts.find(o=>o.id===selectedId);
  return `<div class="ss-wrap"><input id="${id}_q" class="ss-input" autocomplete="off" placeholder="${esc(placeholder||'Search…')}" value="${sel?esc(sel.label):''}" onfocus="this.dataset.pristine='1';ssFilter('${id}',1);setTimeout(()=>{try{if(this.dataset.pristine)this.select();}catch(e){}},0)" oninput="delete this.dataset.pristine;ssFilter('${id}')" onkeydown="ssKey(event,'${id}')" onblur="setTimeout(function(){ssHide('${id}');},180)"><input type="hidden" id="${id}" value="${selectedId||''}"><div class="ss-list" id="${id}_list"></div></div>`;
}
function ssFilter(id,showAll){const qi=document.getElementById(id+'_q');if(!qi)return;const opts=SS_OPTS[id]||[];const list=document.getElementById(id+'_list');if(!list)return;const picked=opts.find(o=>o.id===(document.getElementById(id)||{}).value);let q=(qi.value||'').trim();if(showAll||(qi.dataset.pristine&&picked&&q.toLowerCase()===String(picked.label||'').toLowerCase()))q='';const ranked=opts.map(o=>({o,s:q?fuzzyScore(o.label,q):1})).filter(x=>x.s>0).sort((a,b)=>b.s-a.s).slice(0,60);list.innerHTML=ranked.length?ranked.map(x=>`<div class="ss-opt" onmousedown="ssPick('${id}','${x.o.id}')">${fuzzyMarkup(x.o.label,q)}</div>`).join(''):'<div class="ss-empty">No match</div>';list.style.display='block';}
function ssKey(e,id){const qi=document.getElementById(id+'_q');if(!qi)return;if((e.key==='Backspace'||e.key==='Delete')&&qi.dataset.pristine&&!(qi.selectionStart===0&&qi.selectionEnd===qi.value.length)){e.preventDefault();qi.value='';delete qi.dataset.pristine;ssFilter(id);} }
function ssPick(id,oid){const o=(SS_OPTS[id]||[]).find(x=>x.id===oid);const h=document.getElementById(id),qi=document.getElementById(id+'_q');if(h)h.value=oid;if(qi){qi.value=o?o.label:'';delete qi.dataset.pristine;}ssHide(id);}
function ssHide(id){const l=document.getElementById(id+'_list');if(l)l.style.display='none';}
/* One shared dropdown node, appended to <body>, reused by every combo — see the .cmb-portal CSS
   comment for why (escapes clipping by overflow:hidden ancestors like .table-wrap). Only one combo
   can be open at a time (matches native <select> behavior), tracked via _cmbActive. */
let _cmbPortal=null,_cmbActive=null;
function cmbPortal(){
  if(_cmbPortal)return _cmbPortal;
  _cmbPortal=document.createElement('div');
  _cmbPortal.className='cmb-list cmb-portal';
  document.body.appendChild(_cmbPortal);
  _cmbPortal.addEventListener('mousedown',function(e){
    if(!_cmbActive)return;
    const d=e.target&&e.target.closest?e.target.closest('.cmb-opt'):null; if(!d)return;
    e.preventDefault();
    const {sel,input}=_cmbActive; const i=+d.getAttribute('data-i');
    if(sel.selectedIndex!==i){sel.selectedIndex=i;try{sel.dispatchEvent(new Event('change',{bubbles:true}));}catch(_){}}
    cmbSync(sel,input); cmbHide();
  });
  // Close on a page/ancestor scroll (the anchor input moved, so the portal's position is stale) —
  // but NOT when the scroll event is the dropdown list's own internal scrolling (long lists like
  // Function's 300+ options need to scroll within themselves without closing).
  window.addEventListener('scroll',function(e){
    if(_cmbPortal && e.target && (e.target===_cmbPortal || (_cmbPortal.contains&&_cmbPortal.contains(e.target)))) return;
    cmbHide();
  },true);
  window.addEventListener('resize',cmbHide);
  return _cmbPortal;
}
function cmbSync(sel,input){const o=sel.options[sel.selectedIndex];const blank=!o||o.value===''||o.value==null;input.value=blank?'':(o?o.text:'');if(input.parentNode)input.parentNode.classList.toggle('has-value',!blank);}
function cmbHide(){if(_cmbPortal)_cmbPortal.style.display='none';_cmbActive=null;}
function cmbBlankIndex(sel){for(let i=0;i<sel.options.length;i++)if(sel.options[i].value==='')return i;return -1;}
/* An option with no text is never listed: it would only show as an empty row (Bug 84649).
   A hidden option is one already picked in a paired combo (Bug 85515), so it is not listed or matched either. */
function cmbRank(sel,q){
  const query=String(q||'').trim();
  if(!query){const all=[];for(let i=0;i<sel.options.length;i++)if(sel.options[i].text.trim()&&!sel.options[i].hidden)all.push({i,s:1});return all;}
  const out=[];
  for(let i=0;i<sel.options.length;i++){if(sel.options[i].value===''||sel.options[i].hidden)continue;const s=fuzzyScore(sel.options[i].text,query);if(s>0)out.push({i,s});}
  out.sort((a,b)=>b.s-a.s||a.i-b.i);
  return out;
}
/* Two combos over the same list that must hold different values: what one holds is not offered by the other. */
function keepDistinct(a,b){
  const hide=(from,to)=>Array.prototype.forEach.call(to.options,o=>{o.hidden=!!from.value&&o.value===from.value;});
  const sync=()=>{hide(a,b);hide(b,a);};
  a.addEventListener('change',sync);b.addEventListener('change',sync);sync();
}
function cmbWinner(ranked){if(!ranked.length)return null;if(ranked.length===1)return ranked[0];const a=ranked[0],b=ranked[1];if(a.s>=b.s+30&&a.s>=b.s*1.2)return a;return null;}
function cmbChoose(sel,input,index){
  if(index==null||index<0||!sel.options[index])return;
  if(sel.selectedIndex!==index){sel.selectedIndex=index;try{sel.dispatchEvent(new Event('change',{bubbles:true}));}catch(_){}}
  delete input.dataset.pristine;
  cmbSync(sel,input);cmbHide();
}
function cmbDraw(sel,input,q){
  const portal=cmbPortal();
  const query=String(q||'').trim();
  const ranked=cmbRank(sel,query);
  const CAP=80,shown=ranked.slice(0,CAP);
  const hi=-1;
  const optHtml=shown.map((m,n)=>`<div class="cmb-opt${m.i===sel.selectedIndex?' sel':''}${n===hi?' hl':''}" data-i="${m.i}" data-n="${n}">${fuzzyMarkup(sel.options[m.i].text,query)}</div>`).join('');
  const more=ranked.length-shown.length;
  const countFoot=query&&ranked.length?`<div class="cmb-hint count">${ranked.length} match${ranked.length===1?'':'es'}${more?` · showing ${shown.length}`:''}</div>`:'';
  portal.innerHTML=(optHtml||'<div class="cmb-empty">No match</div>')+countFoot;
  const r=input.getBoundingClientRect();
  portal.style.left=Math.round(r.left)+'px';
  portal.style.top=Math.round(r.bottom+3)+'px';
  portal.style.width=Math.round(Math.max(r.width,180))+'px';
  portal.style.display='block';
  _cmbActive={sel,input,shown,hi};
}
function cmbMove(delta){
  if(!_cmbActive||!_cmbActive.shown.length)return;
  const n=_cmbActive.shown.length;
  let hi=_cmbActive.hi;
  hi=(hi==null||hi<0)?(delta>0?0:n-1):(hi+delta+n)%n;
  _cmbActive.hi=hi;
  const opts=_cmbPortal.querySelectorAll('.cmb-opt');
  Array.prototype.forEach.call(opts,function(el,i){el.classList.toggle('hl',i===hi);if(i===hi)try{el.scrollIntoView({block:'nearest'});}catch(e){}});
}
function cmbApplyTyped(sel,input){
  if(input.dataset.pristine){cmbSync(sel,input);return;}
  const typed=(input.value||'').trim();
  if(!typed){const blank=cmbBlankIndex(sel);if(blank>=0)cmbChoose(sel,input,blank);else cmbSync(sel,input);return;}
  const winner=cmbWinner(cmbRank(sel,typed));
  if(winner)cmbChoose(sel,input,winner.i);else cmbSync(sel,input);
}
/* Backspace/Delete on the saved value clears the filter now, the same as the × button.
   A field with no blank option only
   clears the text so a new search can be typed; blur puts the required value back. */
function cmbClearOnErase(sel,input){
  const blank=cmbBlankIndex(sel);
  if(blank>=0){cmbChoose(sel,input,blank);return true;}
  input.value='';
  delete input.dataset.pristine;
  cmbDraw(sel,input,'');
  return false;
}
/* Upgrade every native <select> into a searchable combo (keeps the real <select> for value reads + onchange) */
function buildCombo(sel){
  if(!sel||sel.getAttribute('data-enh')||sel.disabled||sel.multiple)return;
  sel.setAttribute('data-enh','1');
  const inField=!!(sel.closest&&sel.closest('.field'));
  const isCtx=!!(sel.closest&&sel.closest('.ctx-chip'));
  const w=sel.offsetWidth;
  const wrap=document.createElement('div');wrap.className='cmb';
  if(!inField&&!isCtx&&w>20)wrap.style.width=w+'px';
  sel.parentNode.insertBefore(wrap,sel);wrap.appendChild(sel);sel.style.display='none';
  const input=document.createElement('input');input.type='text';input.className='cmb-input';input.setAttribute('autocomplete','off');
  wrap.appendChild(input);
  const phOpt=Array.prototype.filter.call(sel.options,function(o){return o.value===''||o.value==null;})[0];
  if(phOpt)input.placeholder=phOpt.text;
  if(phOpt){
    const clear=document.createElement('button');
    clear.type='button';clear.className='cmb-clear';clear.tabIndex=-1;clear.setAttribute('aria-label','Clear');clear.textContent='×';
    clear.addEventListener('mousedown',function(e){e.preventDefault();e.stopPropagation();const blank=cmbBlankIndex(sel);if(blank>=0)cmbChoose(sel,input,blank);else{input.value='';cmbSync(sel,input);}cmbHide();});
    wrap.appendChild(clear);
  }
  const liveQuery=function(){return input.dataset.pristine?'':input.value;};
  input.addEventListener('focus',function(){input.dataset.pristine='1';cmbDraw(sel,input,'');setTimeout(function(){if(input.dataset.pristine&&document.activeElement===input){try{input.select();}catch(e){}}},0);});
  // A second click on an already-focused field does not re-fire focus, so click reopens the list.
  // While the field still shows the saved value, the list stays the full set — typing replaces it.
  input.addEventListener('click',function(){cmbDraw(sel,input,liveQuery());});
  input.addEventListener('input',function(){
    delete input.dataset.pristine;
    if(!(input.value||'').trim()){cmbClearOnErase(sel,input);return;}
    cmbDraw(sel,input,input.value);
  });
  input.addEventListener('keydown',function(e){
    if(e.key==='Escape'){delete input.dataset.pristine;cmbHide();cmbSync(sel,input);input.blur();return;}
    if(e.key==='Backspace'||e.key==='Delete'){
      const value=input.value||'';
      const allSelected=value.length>0&&input.selectionStart===0&&input.selectionEnd===value.length;
      // Focus selects the saved label. Backspace must drop that filter, not delete one letter and then put the label back.
      if(input.dataset.pristine||allSelected){e.preventDefault();cmbClearOnErase(sel,input);return;}
    }
    if(e.key==='ArrowDown'||e.key==='ArrowUp'){e.preventDefault();if(!_cmbActive||_cmbActive.input!==input)cmbDraw(sel,input,liveQuery());cmbMove(e.key==='ArrowDown'?1:-1);return;}
    if(e.key==='Enter'){e.preventDefault();if(_cmbActive&&_cmbActive.input===input&&_cmbActive.hi>=0&&_cmbActive.shown[_cmbActive.hi])cmbChoose(sel,input,_cmbActive.shown[_cmbActive.hi].i);else cmbApplyTyped(sel,input);}
  });
  input.addEventListener('blur',function(){setTimeout(function(){if(_cmbActive&&_cmbActive.input===input){cmbApplyTyped(sel,input);cmbHide();}},170);});
  cmbSync(sel,input);
}
let _enhBusy=false,_enhQ=false;
function enhanceSelects(rootEl){if(_enhBusy)return;_enhBusy=true;try{const r=rootEl||document;const sels=r.querySelectorAll?r.querySelectorAll('select:not([data-enh])'):[];Array.prototype.forEach.call(sels,buildCombo);}catch(e){}finally{_enhBusy=false;}}
function queueEnhance(){if(_enhQ)return;_enhQ=true;const run=function(){_enhQ=false;enhanceSelects(document);applyTextLimits();applyNumberLimits();};(window.requestAnimationFrame||function(f){setTimeout(f,16);})(run);}
function initSelectSearch(){try{enhanceSelects(document);const mo=new MutationObserver(function(muts){for(let i=0;i<muts.length;i++){if(muts[i].addedNodes&&muts[i].addedNodes.length){queueEnhance();break;}}});mo.observe(document.body,{childList:true,subtree:true});}catch(e){}}
function cacheKey(entity){return entity===T.dept?'dept':entity===T.func?'func':entity===T.role?'role':entity===T.section?'section':entity===T.process?'process':entity===T.kpi?'kpi':entity===T.entity?'entity':entity===T.region?'region':entity===T.bu?'bu':'';}

/* ============================================================================
   APP STATE + UI helpers
   ============================================================================ */
const APP={ ctx:{dept:'',func:''}, user:'', userId:'', userMail:'', _suRegion:'', _suBu:'', _navOpen:true };
// Tab buttons call APP._ptab from inline onclick.
// Those handlers only see window, not this function's locals.
window.APP=APP;
const $=s=>document.querySelector(s);
const root=()=>mount;
const esc=s=>(s==null?'':String(s)).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const go=h=>{location.hash=h;};
const fmtDate=s=>{if(!s)return '—';try{return new Date(s).toLocaleDateString(undefined,{year:'numeric',month:'short',day:'numeric'});}catch(e){return s;}};

function toast(title,msg,err){const t=document.createElement('div');t.className='toast'+(err?' err':'');t.innerHTML=`<div class="toast-mark">${err?UIICON.warn:UIICON.success}</div><div><strong>${esc(title)}</strong><span>${esc(msg||'')}</span></div>`;document.body.appendChild(t);setTimeout(()=>t.remove(),3800);}
/* Re-entrancy guard: disables the clicked button + shows a spinner so a record can't be created twice by double-clicking */
let BUSY=false;
async function once(btn,fn,...args){
  if(BUSY)return;
  BUSY=true; let label;
  if(btn){label=btn.innerHTML;btn.disabled=true;btn.classList.add('busy');btn.innerHTML='<span class="spin"></span>'+(btn.textContent.trim()||'Working…');}
  try{ await fn(...args); }
  catch(e){ toast('Action failed',(e&&e.message)||'',true); }
  finally{ BUSY=false; if(btn&&document.body.contains(btn)){btn.disabled=false;btn.classList.remove('busy');btn.innerHTML=label;} }
}
/* A binding makes the driver KPI a child of the KPI. A KPI already below its new child would close a loop: the inverse
   of an existing binding, or a longer chain back to the start (Bug 86188). */
async function driverEdges(){
  const rows=await rawList(T.driver,'$select='+rawSelectCols(T.driver,[],[F.drv.kpi,F.drv.driver]));
  return rows.map(b=>({id:recId(b),kpi:lid(b,F.drv.kpi),driver:lid(b,F.drv.driver)}));
}
/* Everything a new or changed binding is checked against, read fresh: all bindings, and the ids of the Data records. */
async function bindingState(){
  const [edges,data]=await Promise.all([driverEdges(),rawList(T.kpi,'$select='+rawSelectCols(T.kpi,[],[])+'&$filter='+F.kpi.rtype+' eq '+REC_DATA)]);
  return {edges,data:new Set(data.map(r=>recId(r).toLowerCase()))};
}
/* Only KPIs can be bound; a Data record is a raw figure, not a KPI (Bug 86207). */
const DATA_TITLE='Only KPIs can be bound';
const dataRefusal=name=>'"'+(name||'This record')+'" is a Data record, not a KPI, so it cannot be used in a binding';
/* Why "driver" cannot be bound under "kpi", or '' when it can. ignoreId = the binding being changed. */
function bindingLoop(edges,kpi,driver,ignoreId){
  const key=v=>String(v||'').toLowerCase(),start=key(driver),goal=key(kpi);
  if(start===goal) return 'A KPI cannot be a driver of itself';
  const seen=new Set([start]),queue=[start];
  while(queue.length){
    const at=queue.shift();
    for(const e of edges){
      if(e.id===ignoreId||key(e.kpi)!==at) continue;
      const child=key(e.driver);
      if(child===goal){
        const p='"'+(refName(T.kpi,kpi)||'This KPI')+'"',c='"'+(refName(T.kpi,driver)||'the other KPI')+'"';
        return p+' is already '+(at===start?'a driver of ':'below ')+c+(at===start?'':' in the KPI hierarchy')+', so '+c+' cannot be a driver of '+p;
      }
      if(child&&!seen.has(child)){seen.add(child);queue.push(child);}
    }
  }
  return '';
}
const LOOP_TITLE='Inverse binding not allowed';
/* Why a binding cannot be saved, or null: the same two KPIs are already bound, whatever the impact or weight
   (Bug 86193), or it would close a loop. ignoreId = the binding being changed. */
function bindingRefusal({edges,data},kpi,driver,ignoreId){
  const raw=[kpi,driver].find(x=>data.has(String(x||'').toLowerCase()));
  if(raw) return {title:DATA_TITLE,msg:dataRefusal(refName(T.kpi,raw))};
  const same=(a,b)=>String(a||'').toLowerCase()===String(b||'').toLowerCase();
  if(edges.some(e=>e.id!==ignoreId&&same(e.kpi,kpi)&&same(e.driver,driver)))
    return {title:'Binding already exists',msg:'"'+(refName(T.kpi,driver)||'This KPI')+'" is already a driver of "'+(refName(T.kpi,kpi)||'the other KPI')+'". Edit the existing binding instead'};
  const loop=bindingLoop(edges,kpi,driver,ignoreId);
  return loop?{title:LOOP_TITLE,msg:loop}:null;
}
/* CSV helpers (client-side only — no flows) */
function csvCell(v){v=(v==null?'':String(v));return /[",\n]/.test(v)?'"'+v.replace(/"/g,'""')+'"':v;}
function toCsv(rows){return rows.map(r=>r.map(csvCell).join(',')).join('\r\n');}
function parseCsv(text){
  const rows=[];let i=0,field='',row=[],q=false;text=text.replace(/\r\n/g,'\n').replace(/\r/g,'\n');
  while(i<text.length){const c=text[i];
    if(q){ if(c==='"'){ if(text[i+1]==='"'){field+='"';i+=2;continue;} q=false;i++;continue;} field+=c;i++;continue; }
    if(c==='"'){q=true;i++;continue;}
    if(c===','){row.push(field);field='';i++;continue;}
    if(c==='\n'){row.push(field);rows.push(row);row=[];field='';i++;continue;}
    field+=c;i++;
  }
  if(field!==''||row.length){row.push(field);rows.push(row);}
  return rows.filter(r=>r.length&&!(r.length===1&&r[0]===''));
}
function downloadFile(name,text,mime){const b=new Blob([text],{type:mime||'text/csv;charset=utf-8'});const u=URL.createObjectURL(b);const a=document.createElement('a');a.href=u;a.download=name;document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(u),1500);}
function chVal(map,label){const t=String(label==null?'':label).trim().toLowerCase();for(const k in map)if(String(map[k]).trim().toLowerCase()===t)return +k;return undefined;}
function resolveRef(entity,name){const t=String(name==null?'':name).trim().toLowerCase();if(!t)return '';const r=(CACHE[cacheKey(entity)]||[]).find(x=>nameOf(entity,x).trim().toLowerCase()===t);return r?recId(r):'';}
/* ---- Minimal XLSX (multi-sheet, dropdown data-validation) — write & read, no external libs ---- */
let _CRCT;
function crc32(buf){if(!_CRCT){_CRCT=[];for(let n=0;n<256;n++){let c=n;for(let k=0;k<8;k++)c=c&1?(0xEDB88320^(c>>>1)):(c>>>1);_CRCT[n]=c>>>0;}}let crc=0xFFFFFFFF;for(let i=0;i<buf.length;i++)crc=(crc>>>8)^_CRCT[(crc^buf[i])&255];return (crc^0xFFFFFFFF)>>>0;}
function xmlEsc(s){return String(s==null?'':s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&apos;'}[c]));}
function colLetter(n){let s='';n++;while(n>0){const m=(n-1)%26;s=String.fromCharCode(65+m)+s;n=Math.floor((n-1)/26);}return s;}
function cellXml(ref,v){if(v==null||v==='')return `<c r="${ref}"/>`;if(typeof v==='number'&&isFinite(v))return `<c r="${ref}"><v>${v}</v></c>`;return `<c r="${ref}" t="inlineStr"><is><t xml:space="preserve">${xmlEsc(String(v))}</t></is></c>`;}
function sheetXml(rows,valid){
  let body='';rows.forEach((row,r)=>{body+=`<row r="${r+1}">`+row.map((v,ci)=>cellXml(colLetter(ci)+(r+1),v)).join('')+'</row>';});
  let dv='';if(valid&&valid.length)dv='<dataValidations count="'+valid.length+'">'+valid.map(v=>`<dataValidation type="list" allowBlank="1" showInputMessage="1" showErrorMessage="1" sqref="${v.sqref}"><formula1>${xmlEsc(v.formula)}</formula1></dataValidation>`).join('')+'</dataValidations>';
  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetData>${body}</sheetData>${dv}</worksheet>`;
}
function xlsxWrite(sheets){
  const enc=new TextEncoder();
  const parts=[];
  parts.push(['[Content_Types].xml','<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>'+sheets.map((s,i)=>`<Override PartName="/xl/worksheets/sheet${i+1}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`).join('')+'</Types>']);
  parts.push(['_rels/.rels','<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>']);
  parts.push(['xl/workbook.xml','<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets>'+sheets.map((s,i)=>`<sheet name="${xmlEsc(s.name)}" sheetId="${i+1}" r:id="rId${i+1}"/>`).join('')+'</sheets></workbook>']);
  parts.push(['xl/_rels/workbook.xml.rels','<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">'+sheets.map((s,i)=>`<Relationship Id="rId${i+1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet${i+1}.xml"/>`).join('')+'</Relationships>']);
  sheets.forEach((s,i)=>parts.push(['xl/worksheets/sheet'+(i+1)+'.xml',sheetXml(s.rows,s.validations)]));
  const entries=parts.map(p=>({name:p[0],data:enc.encode(p[1])}));
  return zipStored(entries);
}
function zipStored(entries){
  const u16=n=>[n&255,(n>>8)&255],u32=n=>[n&255,(n>>8)&255,(n>>16)&255,(n>>24)&255];
  const chunks=[],central=[];let offset=0;
  for(const e of entries){const name=new TextEncoder().encode(e.name),data=e.data,crc=crc32(data);
    const local=[0x50,0x4b,0x03,0x04].concat(u16(20),u16(0),u16(0),u16(0),u16(0),u32(crc),u32(data.length),u32(data.length),u16(name.length),u16(0));
    chunks.push(new Uint8Array(local),name,data);
    central.push(new Uint8Array([0x50,0x4b,0x01,0x02].concat(u16(20),u16(20),u16(0),u16(0),u16(0),u16(0),u32(crc),u32(data.length),u32(data.length),u16(name.length),u16(0),u16(0),u16(0),u16(0),u32(0),u32(offset))));
    central.push(name);
    offset+=local.length+name.length+data.length;
  }
  let cdSize=0;central.forEach(c=>cdSize+=c.length);
  const eocd=new Uint8Array([0x50,0x4b,0x05,0x06].concat(u16(0),u16(0),u16(entries.length),u16(entries.length),u32(cdSize),u32(offset),u16(0)));
  const all=chunks.concat(central,[eocd]);let total=0;all.forEach(c=>total+=c.length);
  const out=new Uint8Array(total);let p=0;all.forEach(c=>{out.set(c,p);p+=c.length;});return out;
}
async function inflateRaw(bytes){
  if(typeof DecompressionStream==='undefined')throw new Error('Your browser cannot read compressed .xlsx. Re-save the file as CSV and import that.');
  const ds=new DecompressionStream('deflate-raw');
  const ab=bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength);
  const stream=new Blob([ab]).stream().pipeThrough(ds);
  return new Uint8Array(await new Response(stream).arrayBuffer());
}
function _r16(b,o){return b[o]|(b[o+1]<<8);}
function _r32(b,o){return (b[o]|(b[o+1]<<8)|(b[o+2]<<16)|(b[o+3]<<24))>>>0;}
function parseZip(bytes){
  let i=bytes.length-22;for(;i>=0;i--)if(bytes[i]===0x50&&bytes[i+1]===0x4b&&bytes[i+2]===0x05&&bytes[i+3]===0x06)break;
  if(i<0)throw new Error('Not a valid .xlsx file');
  const count=_r16(bytes,i+10),cdOff=_r32(bytes,i+16);const entries={};let p=cdOff;const dec=new TextDecoder();
  for(let n=0;n<count;n++){const method=_r16(bytes,p+10),compSize=_r32(bytes,p+20),nameLen=_r16(bytes,p+28),extraLen=_r16(bytes,p+30),commLen=_r16(bytes,p+32),lho=_r32(bytes,p+42);
    const name=dec.decode(bytes.subarray(p+46,p+46+nameLen));
    const lNameLen=_r16(bytes,lho+26),lExtra=_r16(bytes,lho+28),dataStart=lho+30+lNameLen+lExtra;
    entries[name]={method,data:bytes.subarray(dataStart,dataStart+compSize)};
    p+=46+nameLen+extraLen+commLen;
  }
  return entries;
}
async function xlsxRead(ab){
  const bytes=new Uint8Array(ab),raw=parseZip(bytes),files={},dec=new TextDecoder();
  for(const name in raw){const e=raw[name];files[name]=dec.decode(e.method===8?await inflateRaw(e.data):e.data);}
  const dom=new DOMParser();
  const wb=dom.parseFromString(files['xl/workbook.xml'],'application/xml');
  const rels=dom.parseFromString(files['xl/_rels/workbook.xml.rels'],'application/xml');
  const rid={};Array.from(rels.getElementsByTagName('Relationship')).forEach(r=>rid[r.getAttribute('Id')]=r.getAttribute('Target'));
  const shared=[];if(files['xl/sharedStrings.xml']){const ss=dom.parseFromString(files['xl/sharedStrings.xml'],'application/xml');Array.from(ss.getElementsByTagName('si')).forEach(si=>{shared.push(Array.from(si.getElementsByTagName('t')).map(t=>t.textContent).join(''));});}
  const out={};
  Array.from(wb.getElementsByTagName('sheet')).forEach(sh=>{
    const name=sh.getAttribute('name');const rId=sh.getAttribute('r:id')||sh.getAttributeNS('http://schemas.openxmlformats.org/officeDocument/2006/relationships','id');
    let tgt=rid[rId]||'';if(!tgt)return;if(tgt.charAt(0)==='/')tgt=tgt.slice(1);else tgt='xl/'+tgt;
    const ws=dom.parseFromString(files[tgt]||'<x/>','application/xml');
    out[name]=parseSheet(ws,shared);
  });
  return out;
}
function colIdx(ref){let s=ref.replace(/[0-9]/g,''),n=0;for(let i=0;i<s.length;i++)n=n*26+(s.charCodeAt(i)-64);return n-1;}
function parseSheet(ws,shared){
  const rows=[];Array.from(ws.getElementsByTagName('row')).forEach(rw=>{
    const arr=[];Array.from(rw.getElementsByTagName('c')).forEach(c=>{
      const ref=c.getAttribute('r')||'',ci=ref?colIdx(ref):arr.length,t=c.getAttribute('t');let val='';
      if(t==='inlineStr'){const tn=c.getElementsByTagName('t');val=tn.length?tn[0].textContent:'';}
      else{const vn=c.getElementsByTagName('v');const raw=vn.length?vn[0].textContent:'';if(t==='s')val=shared[+raw]!=null?shared[+raw]:'';else val=raw;}
      arr[ci]=val;
    });
    for(let i=0;i<arr.length;i++)if(arr[i]==null)arr[i]='';
    rows.push(arr);
  });
  return rows;
}
function downloadBytes(name,bytes){const b=new Blob([bytes],{type:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'});const u=URL.createObjectURL(b);const a=document.createElement('a');a.href=u;a.download=name;document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(u),1500);}
// Investigation Order on driver bindings is hidden everywhere (Driver Bindings, Excel, KPI page,
// Hierarchy, builder). Values already stored in btm_investigationorder are kept, never cleared.
const SHOW_INV_ORDER=false;
// With the order hidden, driver lists no longer sort by it; they keep the order the bindings were added in.
const DRIVER_SORT=SHOW_INV_ORDER?F.drv.order:'createdon';
// BI Review was removed: Excel can no longer set "Pending BI Review" (status 2). A stored status 2 still exports as-is.
const KPI_STATUS_SETTABLE=()=>Object.fromEntries(Object.entries(CH.kpiStatus).filter(([v])=>+v!==2));
// Threshold management (PBI 79307) and Decision management (PBI 79311) are removed from BTM; both belong to the
// Leadership module. BTM does not show, read, create or change thresholds or decision rules (builder, KPI page,
// Excel). Stored values are left untouched.
const SHOW_THRESHOLDS=false;
const DRV_XLS_HEAD=()=>['driver id','KPI','KPI id','Driver KPI','Driver KPI id','Impact','Weight %',...(SHOW_INV_ORDER?['Investigation Order']:[]),'Relationship'];
/* KPI export/import — all mandatory KPI metadata, round-trippable CSV (id is the key) */
// Record Type (cr18c_recordtype): 1 = KPI, 2 = Data. Records saved before the column existed count as KPI.
const REC_KPI=1, REC_DATA=2;
const kpiRecType=k=>+(k&&k[F.kpi.rtype])===REC_DATA?REC_DATA:REC_KPI;
/* A Data record has no KPI Type: it is locked, and cleared when a record becomes Data (Bug 86400). */
const NO_KPI_TYPE=()=>({[F.kpi.ktype]:null});
function KCOLS(){return [
  {h:'id',exp:k=>recId(k),key:true},
  {h:'KPI Code',exp:k=>k[F.kpi.code]||''},
  {h:'KPI Name',exp:k=>k[PRIMARY[T.kpi]]||'',imp:(p,v)=>{if(v!=='')p[PRIMARY[T.kpi]]=v;}},
  {h:'KPI Business Name',exp:k=>k[F.kpi.bname]||'',imp:(p,v)=>{p[F.kpi.bname]=v;}},
  {h:'Business Definition',exp:k=>k[F.kpi.def]||'',imp:(p,v)=>{p[F.kpi.def]=v;}},
  {h:'Record Type',exp:k=>CH.recordType[kpiRecType(k)],imp:(p,v)=>{const x=chVal(CH.recordType,v);if(x!=null)p[F.kpi.rtype]=x;}},
  {h:'KPI Type',exp:k=>CH.kpiType[k[F.kpi.ktype]]||'',imp:(p,v)=>{const x=chVal(CH.kpiType,v);if(x!=null)p[F.kpi.ktype]=x;}},
  {h:'Polarity',exp:k=>CH.polarity[k[F.kpi.pol]]||'',imp:(p,v)=>{const x=chVal(CH.polarity,v);if(x!=null)p[F.kpi.pol]=x;}},
  {h:'Department',exp:k=>lnm(k,F.kpi.dept)||'',impRef:{field:F.kpi.dept,entity:T.dept}},
  {h:'Function',exp:k=>lnm(k,F.kpi.func)||'',impRef:{field:F.kpi.func,entity:T.func}},
  {h:'Section',exp:k=>lnm(k,F.kpi.section)||'',impRef:{field:F.kpi.section,entity:T.section}},
  {h:'Process',exp:k=>lnm(k,F.kpi.process)||'',impRef:{field:F.kpi.process,entity:T.process}},
  {h:'KPI Formula',exp:k=>k[F.kpi.formula]||'',imp:(p,v)=>{p[F.kpi.formula]=v;}},
  {h:'Unit of Measure',exp:k=>CH.unit[k[F.kpi.unit]]||'',imp:(p,v)=>{const x=chVal(CH.unit,v);if(x!=null)p[F.kpi.unit]=x;}},
  {h:'Aggregation Rule',exp:k=>CH.aggRule[k[F.kpi.agg]]||'',imp:(p,v)=>{const x=chVal(CH.aggRule,v);if(x!=null)p[F.kpi.agg]=x;}},
  ...(SHOW_THRESHOLDS?[{h:'Threshold Severity',exp:k=>CH.thresholdSev[k[F.kpi.sev]]||'',imp:(p,v)=>{const x=chVal(CH.thresholdSev,v);if(x!=null)p[F.kpi.sev]=x;}}]:[]),
  {h:'Source System',exp:k=>CH.sourceSystem[k[F.kpi.src]]||'',imp:(p,v)=>{const x=chVal(CH.sourceSystem,v);if(x!=null)p[F.kpi.src]=x;}},
  {h:'Data Source (Fact)',exp:k=>k[F.kpi.dsfact]||'',imp:(p,v)=>{p[F.kpi.dsfact]=v;}},
  {h:'Refresh Frequency',exp:k=>CH.refreshFreq[k[F.kpi.ref]]||'',imp:(p,v)=>{const x=chVal(CH.refreshFreq,v);if(x!=null)p[F.kpi.ref]=x;}},
  {h:'Measurement Frequency',exp:k=>CH.measurementFreq[k[F.kpi.mfreq]]||'',imp:(p,v)=>{const x=chVal(CH.measurementFreq,v);if(x!=null)p[F.kpi.mfreq]=x;}},
  {h:'Tech Owner',exp:k=>CH.techOwner[k[F.kpi.tech]]||'',imp:(p,v)=>{const x=chVal(CH.techOwner,v);if(x!=null)p[F.kpi.tech]=x;}},
  {h:'Region',exp:k=>CH.region[k[F.kpi.region]]||'',imp:(p,v)=>{const x=chVal(CH.region,v);if(x!=null)p[F.kpi.region]=x;}},
  {h:'KPI Level',exp:k=>CH.kpiLevel[k[F.kpi.level]]||'',imp:(p,v)=>{const x=chVal(CH.kpiLevel,v);if(x!=null)p[F.kpi.level]=x;}},
  {h:'Status',exp:k=>CH.kpiStatus[k[F.kpi.status]]||'',imp:(p,v)=>{const x=chVal(KPI_STATUS_SETTABLE(),v);if(x!=null)p[F.kpi.status]=x;}}
];}
const CHOICE_DEFS=()=>[['Record Type',CH.recordType],['KPI Type',CH.kpiType],['Polarity',CH.polarity],['Unit of Measure',CH.unit],['Aggregation Rule',CH.aggRule],...(SHOW_THRESHOLDS?[['Threshold Severity',CH.thresholdSev]]:[]),['Source System',CH.sourceSystem],['Refresh Frequency',CH.refreshFreq],['Measurement Frequency',CH.measurementFreq],['Tech Owner',CH.techOwner],['Region',CH.region],['KPI Level',CH.kpiLevel],['Status',KPI_STATUS_SETTABLE()],['Impact',CH.impactDir]];
const KVALID={'Record Type':{ch:'Record Type'},'KPI Type':{ch:'KPI Type'},'Polarity':{ch:'Polarity'},'Department':{ref:'Ref_Dept'},'Function':{ref:'Ref_Func'},'Section':{ref:'Ref_Section'},'Process':{ref:'Ref_Process'},'Unit of Measure':{ch:'Unit of Measure'},'Aggregation Rule':{ch:'Aggregation Rule'},'Source System':{ch:'Source System'},'Refresh Frequency':{ch:'Refresh Frequency'},'Measurement Frequency':{ch:'Measurement Frequency'},'Tech Owner':{ch:'Tech Owner'},'Region':{ch:'Region'},'KPI Level':{ch:'KPI Level'},'Status':{ch:'Status'}};
async function exportKpis(){
  const c=[];if(APP.ctx.dept)c.push(`_${F.kpi.dept}_value eq ${APP.ctx.dept}`);if(APP.ctx.func)c.push(`_${F.kpi.func}_value eq ${APP.ctx.func}`);
  const all=await L(T.kpi,{filter:c.join(' and ')||undefined,orderby:PRIMARY[T.kpi]});
  if(!all.length){toast('Nothing to export','No KPIs in the current filter',true);return;}
  const kcols=KCOLS(),kHeader=kcols.map(c=>c.h),kRows=all.map(k=>kcols.map(c=>c.exp(k)));
  // driver bindings whose target KPI is in the exported set
  const kpiIds=new Set(all.map(recId));
  const drvAll=await L(T.driver,{});
  const drv=drvAll.filter(d=>kpiIds.has(lid(d,F.drv.kpi)));
  const dHeader=DRV_XLS_HEAD();
  const dRows=drv.map(d=>[recId(d),lnm(d,F.drv.kpi),lid(d,F.drv.kpi),lnm(d,F.drv.driver),lid(d,F.drv.driver),CH.impactDir[d[F.drv.dir]]||'',d[F.drv.weight]!=null?+d[F.drv.weight]:'',...(SHOW_INV_ORDER?[d[F.drv.order]!=null?+d[F.drv.order]:'']:[]),d[F.drv.desc]||'']);
  // reference data
  const refDept=(CACHE.dept||[]).map(r=>nameOf(T.dept,r)),refFunc=(CACHE.func||[]).map(r=>nameOf(T.func,r)),refSection=(CACHE.section||[]).map(r=>nameOf(T.section,r)),refProcess=(CACHE.process||[]).map(r=>nameOf(T.process,r)),refKpi=all.map(k=>nameOf(T.kpi,k));
  const refMap={Ref_Dept:refDept,Ref_Func:refFunc,Ref_Section:refSection,Ref_Process:refProcess};
  const CD=CHOICE_DEFS(),chCol=name=>CD.findIndex(x=>x[0]===name),chLen=name=>Object.keys(CD[chCol(name)][1]).length;
  // validations on KPIs sheet
  const kValid=[];
  kHeader.forEach((h,i)=>{const def=KVALID[h];if(!def)return;const L=colLetter(i);let formula;
    if(def.ref){const len=refMap[def.ref].length;if(!len)return;formula=`${def.ref}!$A$2:$A$${len+1}`;}
    else{const ci=chCol(def.ch);if(ci<0)return;formula=`Ref_Choices!$${colLetter(ci)}$2:$${colLetter(ci)}$${chLen(def.ch)+1}`;}
    kValid.push({sqref:`${L}2:${L}1000`,formula});});
  // validations on Drivers sheet
  const dValid=[];
  ['KPI','Driver KPI'].forEach(h=>{if(!refKpi.length)return;const L=colLetter(dHeader.indexOf(h));dValid.push({sqref:`${L}2:${L}1000`,formula:`Ref_KPI!$A$2:$A$${refKpi.length+1}`});});
  (function(){const L=colLetter(dHeader.indexOf('Impact')),ci=chCol('Impact');dValid.push({sqref:`${L}2:${L}1000`,formula:`Ref_Choices!$${colLetter(ci)}$2:$${colLetter(ci)}$${chLen('Impact')+1}`});})();
  // Ref_Choices sheet (one column per list)
  const maxLen=Math.max(...CD.map(x=>Object.keys(x[1]).length));
  const choiceRows=[CD.map(x=>x[0])];
  for(let r=0;r<maxLen;r++)choiceRows.push(CD.map(x=>{const vals=Object.values(x[1]);return vals[r]!=null?vals[r]:'';}));
  const sheets=[
    {name:'KPIs',rows:[kHeader].concat(kRows),validations:kValid},
    {name:'Drivers',rows:[dHeader].concat(dRows),validations:dValid},
    {name:'Ref_Dept',rows:[['Department']].concat(refDept.map(x=>[x]))},
    {name:'Ref_Func',rows:[['Function']].concat(refFunc.map(x=>[x]))},
    {name:'Ref_Section',rows:[['Section']].concat(refSection.map(x=>[x]))},
    {name:'Ref_Process',rows:[['Process']].concat(refProcess.map(x=>[x]))},
    {name:'Ref_KPI',rows:[['KPI']].concat(refKpi.map(x=>[x]))},
    {name:'Ref_Choices',rows:choiceRows}
  ];
  downloadBytes('BTM_KPIs_'+new Date().toISOString().slice(0,10)+'.xlsx',xlsxWrite(sheets));
  toast('Exported',all.length+' KPI(s) + '+drv.length+' driver link(s) · edit with the dropdowns, then re-import');
}
function triggerKpiImport(){const i=document.getElementById('kpiImportFile');if(i){i.value='';i.click();}}
let IMPORT_CANCEL=false;
/* Inline onclick runs in window scope, so it cannot assign IMPORT_CANCEL (a local of startPulse) directly. */
function cancelImport(btn){IMPORT_CANCEL=true;if(btn){btn.disabled=true;btn.textContent='Cancelling…';}}
function importProgressModal(total,title){
  closeOverlay();
  const o=document.createElement('div');o.className='overlay modal-overlay';
  o.innerHTML=`<div class="modal" style="max-width:480px">
    <div class="modal-head"><h3>${esc(title||'Importing KPIs')}</h3></div>
    <div class="modal-body">
      <div class="imp-track"><div id="imp-bar" class="imp-bar" style="width:0%"></div></div>
      <div id="imp-status" style="font-size:13px;color:var(--text-secondary);margin-top:12px">Preparing ${total} row(s)…</div>
      <div id="imp-counts" style="margin-top:8px;display:flex;gap:6px;flex-wrap:wrap"></div>
      <div id="imp-errors"></div>
    </div>
    <div class="modal-foot" id="imp-foot"><button class="btn danger" id="imp-cancel" onclick="cancelImport(this)">Cancel import</button></div>
  </div>`;
  document.body.appendChild(o);
}
function updateImportProgress(done,total,c){
  const pct=total?Math.round(done/total*100):0;
  const bar=document.getElementById('imp-bar');if(bar)bar.style.width=pct+'%';
  const s=document.getElementById('imp-status');if(s)s.textContent=`Processing row ${done} of ${total} (${pct}%)`;
  const cc=document.getElementById('imp-counts');if(cc)cc.innerHTML=`<span class="badge teal"><i></i>${c.created} created</span><span class="badge teal"><i></i>${c.updated} updated</span><span class="badge grey">${c.skipped} skipped</span>${c.failed?`<span class="badge red"><i></i>${c.failed} failed</span>`:''}`;
}
function finishImportProgress(r){
  const bar=document.getElementById('imp-bar');if(bar){bar.style.width='100%';bar.classList.add(r.cancelled?'cancel':'done');}
  const s=document.getElementById('imp-status');if(s)s.textContent=r.cancelled?`Cancelled after ${r.done} of ${r.total} row(s)`:`Finished — processed ${r.done} of ${r.total} row(s)`;
  const cc=document.getElementById('imp-counts');if(cc)cc.innerHTML=`<span class="badge teal"><i></i>${r.created} created</span><span class="badge teal"><i></i>${r.updated} updated</span><span class="badge grey">${r.skipped} skipped</span>${r.failed?`<span class="badge red"><i></i>${r.failed} failed</span>`:''}`;
  const er=document.getElementById('imp-errors');
  if(er&&r.errors&&r.errors.length)er.innerHTML=`<div style="margin-top:12px;max-height:140px;overflow:auto;border:1px solid var(--border);border-radius:8px;padding:8px 10px;font-size:11.5px;color:var(--text-secondary)">${r.errors.slice(0,50).map(esc).join('<br>')}${r.errors.length>50?`<br>…and ${r.errors.length-50} more`:''}</div>`;
  const foot=document.getElementById('imp-foot');
  if(foot)foot.innerHTML=`<span></span><button class="btn primary" onclick="closeOverlay();render()">Close</button>`;
}
async function importKpis(file){
  if(!file||BUSY)return;
  let ab;try{ab=await file.arrayBuffer();}catch(e){toast('Read failed',(e&&e.message)||'',true);return;}
  const bytes=new Uint8Array(ab);
  let kpiRows,drvRows=null;
  if(bytes[0]===0x50&&bytes[1]===0x4b){
    let sheets;try{sheets=await xlsxRead(ab);}catch(e){toast('Could not read .xlsx',(e&&e.message)||'',true);return;}
    kpiRows=sheets['KPIs'];drvRows=sheets['Drivers']||null;
    if(!kpiRows){toast('No "KPIs" sheet','Export first, then edit and re-import',true);return;}
  } else { kpiRows=parseCsv(new TextDecoder().decode(bytes)); }
  if(!kpiRows||kpiRows.length<2){toast('Empty file','Need a header row plus data',true);return;}
  const cols=KCOLS(),kHead=kpiRows[0].map(h=>String(h).trim());
  const kidx={};cols.forEach(c=>kidx[c.h]=kHead.findIndex(h=>h.toLowerCase()===c.h.toLowerCase()));
  const kData=kpiRows.slice(1).filter(r=>r.some(c=>String(c).trim()!==''));
  // drivers
  let dHead=[],didx={},dData=[];
  if(drvRows&&drvRows.length>1){dHead=drvRows[0].map(h=>String(h).trim());
    DRV_XLS_HEAD().forEach(h=>didx[h]=dHead.findIndex(x=>x.toLowerCase()===h.toLowerCase()));
    dData=drvRows.slice(1).filter(r=>r.some(c=>String(c).trim()!==''));}
  const total=kData.length+dData.length;
  if(!total){toast('No data rows','',true);return;}
  BUSY=true;IMPORT_CANCEL=false;importProgressModal(total);
  let updated=0,created=0,skipped=0,failed=0,done=0;const errors=[];
  const tick=()=>{done++;updateImportProgress(done,total,{updated,created,skipped,failed});return new Promise(res=>setTimeout(res,0));};
  try{
    // KPIs
    for(let r=0;r<kData.length;r++){
      if(IMPORT_CANCEL)break;
      const row=kData[r],rowNo=r+2,id=kidx['id']>=0?String(row[kidx['id']]||'').trim():'';
      const p={};
      cols.forEach(c=>{const ci=kidx[c.h];if(ci<0)return;const v=String(row[ci]||'').trim();
        if(c.imp)c.imp(p,v);else if(c.impRef&&v){const rid=resolveRef(c.impRef.entity,v);if(rid)Object.assign(p,B(T.kpi,c.impRef.field,c.impRef.entity,rid));}});
      // The sheet's Record Type decides, or the saved one when the sheet does not say.
      const saved=id&&(CACHE.kpi||[]).find(k=>recId(k).toLowerCase()===id.toLowerCase());
      if(kpiRecType(p[F.kpi.rtype]!=null?p:saved)===REC_DATA)Object.assign(p,NO_KPI_TYPE());
      try{
        if(id&&/[0-9a-f-]{36}/i.test(id)){if(!Object.keys(p).length){skipped++;errors.push('KPI row '+rowNo+': nothing to update');}else{await U(T.kpi,id,p);updated++;}}
        else{if(!p[PRIMARY[T.kpi]]){skipped++;errors.push('KPI row '+rowNo+': no KPI Name — skipped');}
          else{if(p[F.kpi.status]==null)p[F.kpi.status]=1;if(p[F.kpi.phase]==null)p[F.kpi.phase]=1;
            const kid=await C(T.kpi,p);
            try{const sv=await G(T.kpi,kid);const code=sv&&sv[F.kpi.code]?sv[F.kpi.code]:('KPI-'+kid.slice(0,6));const fn=lnm(sv||{},F.kpi.func)||'Fn';const cu={};cu[F.kpi.ctx]=await fitGenerated(T.kpi,F.kpi.ctx,'KPI_Context_'+code+'_'+fn);await U(T.kpi,kid,cu);}catch(e){console.warn('KPI Context ID not set',kid,e);}
            created++;}}
      }catch(e){failed++;errors.push('KPI row '+rowNo+': '+((e&&e.message)||'error'));}
      await tick();
    }
    // Drivers
    let state=null;
    for(let r=0;r<dData.length;r++){
      if(IMPORT_CANCEL)break;
      const row=dData[r],rowNo=r+2,g=h=>didx[h]>=0?String(row[didx[h]]||'').trim():'';
      let target=g('KPI id');if(!/[0-9a-f-]{36}/i.test(target))target=resolveRef(T.kpi,g('KPI'));
      let driver=g('Driver KPI id');if(!/[0-9a-f-]{36}/i.test(driver))driver=resolveRef(T.kpi,g('Driver KPI'));
      if(!target||!driver){skipped++;errors.push('Driver row '+rowNo+': KPI or Driver KPI not found');await tick();continue;}
      const p={};const dir=chVal(CH.impactDir,g('Impact'));if(dir!=null)p[F.drv.dir]=dir;
      const w=g('Weight %');if(w!=='')p[F.drv.weight]=+w;const o=SHOW_INV_ORDER?g('Investigation Order'):'';if(o!=='')p[F.drv.order]=+o;const rel=g('Relationship');if(rel!=='')p[F.drv.desc]=rel;
      const bid=g('driver id');
      try{
        if(bid&&/[0-9a-f-]{36}/i.test(bid)){await U(T.driver,bid,p);updated++;}
        else{
          state=state||await bindingState();
          const no=bindingRefusal(state,target,driver);
          if(no){skipped++;errors.push('Driver row '+rowNo+': '+no.msg+' — skipped');}
          else{Object.assign(p,B(T.driver,F.drv.kpi,T.kpi,target),B(T.driver,F.drv.driver,T.kpi,driver));const nid=await C(T.driver,p);state.edges.push({id:nid,kpi:target,driver});created++;}
        }
      }catch(e){failed++;errors.push('Driver row '+rowNo+': '+((e&&e.message)||'error'));}
      await tick();
    }
  }finally{
    BUSY=false;
    finishImportProgress({updated,created,skipped,failed,done,total,cancelled:IMPORT_CANCEL,errors});
    toast(IMPORT_CANCEL?'Import cancelled':'Import complete',`${created} created · ${updated} updated`+(failed?` · ${failed} failed`:''),failed>0);
    await loadRefs();
  }
}
/* Process export/import — same workbook style as the KPI one (id is the key). Blank cells keep the saved
   value; a new row runs through the same checks as the New Process form (saveProcess). */
const PROC_CLASS={620930000:'Main',620930001:'Sub'};
const PROC_XLS_HEAD=['id','Process Code','Process Name','Process Class','Parent Process','Department','Function','Sequence','Sector','Owner Role','Policy Coverage Type','Status','Description'];
const PROC_CHOICES=()=>[['Process Class',PROC_CLASS],['Sector',CH.sector],['Policy Coverage Type',CH.policyCoverage],['Status',CH.processStatus]];
async function exportProcesses(){
  const filter=ctxFilter();
  const all=await L(T.process,{filter:filter||undefined,orderby:PRIMARY[T.process]});
  if(!all.length){toast('Nothing to export','No processes in the current filter',true);return;}
  // Each Main is followed by its Subs, in Sequence order, grouped by Function.
  const byName=(a,b)=>nameOf(T.process,a).localeCompare(nameOf(T.process,b));
  const bySeq=(a,b)=>procSeqOf(a)-procSeqOf(b)||byName(a,b);
  const mains=all.filter(p=>!procIsSub(p)).sort((a,b)=>lnm(a,F.proc.func).localeCompare(lnm(b,F.proc.func))||bySeq(a,b));
  const ordered=[],seen=new Set();
  mains.forEach(m=>{ordered.push(m);seen.add(recId(m));all.filter(p=>procIsSub(p)&&lid(p,F.proc.parent)===recId(m)).sort(bySeq).forEach(s=>{ordered.push(s);seen.add(recId(s));});});
  all.filter(p=>!seen.has(recId(p))).sort(bySeq).forEach(p=>ordered.push(p));
  const rows=ordered.map(p=>[recId(p),p[F.proc.code]||'',nameOf(T.process,p),PROC_CLASS[p[F.proc.cls]]||'',lnm(p,F.proc.parent),lnm(p,F.proc.dept),lnm(p,F.proc.func),
    p[F.proc.seq]!=null&&p[F.proc.seq]!==''?+p[F.proc.seq]:'',CH.sector[p[F.proc.sector]]||'',lnm(p,F.proc.role),CH.policyCoverage[p[F.proc.pct]]||'',CH.processStatus[p[F.proc.status]]||'',p[F.proc.desc]||'']);
  const names=(entity,list)=>(list||[]).filter(offerable(entity)).map(r=>nameOf(entity,r));
  const refMap={Ref_Dept:names(T.dept,CACHE.dept),Ref_Func:names(T.func,CACHE.func),Ref_Role:names(T.role,CACHE.role),Ref_MainProcess:names(T.process,(CACHE.process||[]).filter(p=>!procIsSub(p)))};
  const CD=PROC_CHOICES(),chCol=n=>CD.findIndex(x=>x[0]===n);
  const VALID={'Process Class':{ch:'Process Class'},'Parent Process':{ref:'Ref_MainProcess'},'Department':{ref:'Ref_Dept'},'Function':{ref:'Ref_Func'},'Sector':{ch:'Sector'},'Owner Role':{ref:'Ref_Role'},'Policy Coverage Type':{ch:'Policy Coverage Type'},'Status':{ch:'Status'}};
  const valid=[];
  PROC_XLS_HEAD.forEach((h,i)=>{const def=VALID[h];if(!def)return;const col=colLetter(i);let formula;
    if(def.ref){const len=refMap[def.ref].length;if(!len)return;formula=`${def.ref}!$A$2:$A$${len+1}`;}
    else{const ci=chCol(def.ch);formula=`Ref_Choices!$${colLetter(ci)}$2:$${colLetter(ci)}$${Object.keys(CD[ci][1]).length+1}`;}
    valid.push({sqref:`${col}2:${col}1000`,formula});});
  const maxLen=Math.max(...CD.map(x=>Object.keys(x[1]).length));
  const choiceRows=[CD.map(x=>x[0])];
  for(let r=0;r<maxLen;r++)choiceRows.push(CD.map(x=>{const v=Object.values(x[1]);return v[r]!=null?v[r]:'';}));
  const sheets=[{name:'Processes',rows:[PROC_XLS_HEAD].concat(rows),validations:valid}]
    .concat(Object.keys(refMap).map(k=>({name:k,rows:[[k.replace('Ref_','')]].concat(refMap[k].map(x=>[x]))})))
    .concat([{name:'Ref_Choices',rows:choiceRows}]);
  downloadBytes('BTM_Processes_'+new Date().toISOString().slice(0,10)+'.xlsx',xlsxWrite(sheets));
  toast('Exported',all.length+' process(es) · edit with the dropdowns, then re-import');
}
function triggerProcImport(){const i=document.getElementById('procImportFile');if(i){i.value='';i.click();}}
/* One sheet row → the fields to write, or the reason it is refused. procs is the working list of
   processes ({id,name,cls,parent,func,seq}), kept up to date as rows are saved. */
function procImportRow(get,saved,procs){
  const id=saved?recId(saved):'';
  const cur={name:saved?nameOf(T.process,saved):'',cls:saved?saved[F.proc.cls]:undefined,parent:saved?lid(saved,F.proc.parent)||'':'',
    dept:saved?lid(saved,F.proc.dept)||'':'',func:saved?lid(saved,F.proc.func)||'':'',seq:saved&&saved[F.proc.seq]!=null&&saved[F.proc.seq]!==''?+saved[F.proc.seq]:null,
    sector:saved?saved[F.proc.sector]:undefined,role:saved?lid(saved,F.proc.role)||'':'',pct:saved?saved[F.proc.pct]:undefined,
    status:saved?saved[F.proc.status]:undefined,desc:saved?saved[F.proc.desc]||'':''};
  const m=Object.assign({},cur),set=new Set();
  const choice=(h,map,key)=>{const v=get(h);if(!v)return null;const x=chVal(map,v);if(x==null)return `${h} "${v}" is not one of: ${Object.values(map).join(', ')}`;m[key]=x;set.add(key);return null;};
  const ref=(h,entity,key)=>{const v=get(h);if(!v)return null;const x=resolveRef(entity,v);if(!x)return `${h} "${v}" not found`;m[key]=x;set.add(key);return null;};
  if(get('Process Name')){m.name=get('Process Name');set.add('name');}
  const cls=get('Process Class');
  if(cls){const x=chVal(PROC_CLASS,cls)??chVal(PROC_CLASS,cls.replace(/\s*process$/i,''));if(x==null)return {err:`Process Class "${cls}" must be Main or Sub`};m.cls=x;set.add('cls');}
  let e=ref('Department',T.dept,'dept')||choice('Sector',CH.sector,'sector')||ref('Owner Role',T.role,'role')||choice('Policy Coverage Type',CH.policyCoverage,'pct')||choice('Status',CH.processStatus,'status');
  if(e)return {err:e};
  // Function names repeat across departments, so the name is looked up in the row's Department.
  const fn=get('Function');
  if(fn){const t=fn.toLowerCase(),hits=(CACHE.func||[]).filter(f=>nameOf(T.func,f).trim().toLowerCase()===t);
    if(!hits.length)return {err:`Function "${fn}" not found`};
    const f=hits.find(f=>lid(f,F.funcDept)===m.dept)||(m.dept?null:hits[0]);
    if(!f)return {err:`Function "${fn}" is not in department "${refName(T.dept,m.dept)}"`};
    m.func=recId(f);set.add('func');}
  const sq=get('Sequence');
  if(sq){if(!/^\d+$/.test(sq)||+sq<1)return {err:`Sequence "${sq}" must be a whole number from 1`};m.seq=+sq;set.add('seq');}
  if(get('Description')){m.desc=get('Description');set.add('desc');}
  const isSub=m.cls===620930001;
  // The parent is a Main in the row's Function.
  const pn=get('Parent Process');
  if(isSub&&pn){const t=pn.toLowerCase(),hits=procs.filter(p=>p.cls!==620930001&&p.id!==id&&p.func===m.func&&p.name.trim().toLowerCase()===t);
    if(!hits.length)return {err:`Parent Process "${pn}" is not a main process in function "${refName(T.func,m.func)}"`};
    if(hits.length>1)return {err:`More than one main process is named "${pn}" in this function`};
    m.parent=hits[0].id;set.add('parent');}
  else if(isSub&&m.parent&&!procs.some(p=>p.id===m.parent&&p.cls!==620930001&&p.func===m.func))return {err:'Parent Process must be a main process in the same function'};
  if(!saved){if(m.cls==null){m.cls=620930000;set.add('cls');}if(m.pct==null){m.pct=1;set.add('pct');}if(m.status==null){m.status=1;set.add('status');}}
  // Same checks as the New Process form. An update only has to keep the structure valid: a value
  // missing on an older record is not a reason to refuse the cells that were changed.
  if(!m.name)return {err:'no Process Name'};
  if(!saved&&m.seq==null)return {err:'Sequence required'};
  if(!m.dept||!m.func)return {err:'Department and Function required'};
  if(funcDeptOf(m.func)&&funcDeptOf(m.func)!==m.dept)return {err:'Function is not in the department'};
  if(isSub&&!m.parent)return {err:'Parent Process required for a Sub process'};
  if(isSub&&id&&procs.some(p=>p.parent===id&&p.cls===620930001))return {err:'this main process still has sub-processes, so it cannot become a Sub'};
  if(!saved&&m.sector==null)return {err:'Sector required'};
  if(!saved&&!m.role)return {err:'Owner Role required'};
  if(!saved&&!String(m.desc).trim())return {err:'Description required (BRL-BTM-02)'};
  if(m.status===chVal(CH.processStatus,'Active')&&(!m.role||!String(m.desc).trim()))return {err:'a process cannot be Active without Description and Owner Role (BRL-BTM-02)'};
  const dup=m.seq!=null&&procs.some(p=>p.id!==id&&p.seq===m.seq&&(isSub?(p.cls===620930001&&p.parent===m.parent):(p.cls!==620930001&&p.func===m.func)));
  if(dup)return {err:`Sequence ${m.seq} is already used by another ${isSub?'sub-process under this main':'main process in this function'}`};
  const d={};
  if(set.has('name'))d[PRIMARY[T.process]]=m.name;
  if(set.has('cls'))d[F.proc.cls]=m.cls;
  if(set.has('seq'))d[F.proc.seq]=m.seq;
  if(set.has('sector'))d[F.proc.sector]=m.sector;
  if(set.has('pct'))d[F.proc.pct]=m.pct;
  if(set.has('status'))d[F.proc.status]=m.status;
  if(set.has('desc'))d[F.proc.desc]=m.desc;
  if(set.has('dept'))Object.assign(d,B(T.process,F.proc.dept,T.dept,m.dept));
  if(set.has('func'))Object.assign(d,B(T.process,F.proc.func,T.func,m.func));
  if(set.has('role'))Object.assign(d,B(T.process,F.proc.role,T.role,m.role));
  if(isSub&&set.has('parent'))Object.assign(d,B(T.process,F.proc.parent,T.process,m.parent));
  return {data:d,merged:m};
}
async function importProcesses(file){
  if(!file||BUSY)return;
  let ab;try{ab=await file.arrayBuffer();}catch(e){toast('Read failed',(e&&e.message)||'',true);return;}
  const bytes=new Uint8Array(ab);let rows;
  if(bytes[0]===0x50&&bytes[1]===0x4b){
    let sheets;try{sheets=await xlsxRead(ab);}catch(e){toast('Could not read .xlsx',(e&&e.message)||'',true);return;}
    rows=sheets['Processes'];
    if(!rows){toast('No "Processes" sheet','Export first, then edit and re-import',true);return;}
  } else rows=parseCsv(new TextDecoder().decode(bytes));
  if(!rows||rows.length<2){toast('Empty file','Need a header row plus data',true);return;}
  const head=rows[0].map(h=>String(h).trim().toLowerCase()),idx={};
  PROC_XLS_HEAD.forEach(h=>idx[h]=head.indexOf(h.toLowerCase()));
  if(idx['Process Name']<0&&idx['id']<0){toast('Unknown sheet','Needs a "Process Name" or "id" column',true);return;}
  // Mains run before Subs, so a Sub can name a Main that is new in the same file.
  const data=rows.slice(1).map((r,i)=>({r,rowNo:i+2})).filter(x=>x.r.some(c=>String(c).trim()!==''));
  const subCell=x=>idx['Process Class']>=0&&/^sub/i.test(String(x.r[idx['Process Class']]||'').trim());
  data.sort((a,b)=>(subCell(a)?1:0)-(subCell(b)?1:0)||a.rowNo-b.rowNo);
  if(!data.length){toast('No data rows','',true);return;}
  const total=data.length;
  const procs=(CACHE.process||[]).map(p=>({id:recId(p),name:nameOf(T.process,p),cls:p[F.proc.cls],parent:lid(p,F.proc.parent)||'',func:lid(p,F.proc.func)||'',seq:p[F.proc.seq]!=null&&p[F.proc.seq]!==''?+p[F.proc.seq]:null}));
  BUSY=true;IMPORT_CANCEL=false;importProgressModal(total,'Importing processes');
  let updated=0,created=0,skipped=0,failed=0,done=0;const errors=[];
  const tick=()=>{done++;updateImportProgress(done,total,{updated,created,skipped,failed});return new Promise(res=>setTimeout(res,0));};
  try{
    for(const {r,rowNo} of data){
      if(IMPORT_CANCEL)break;
      const get=h=>idx[h]>=0?String(r[idx[h]]==null?'':r[idx[h]]).trim():'';
      const id=get('id');let saved=null;
      try{
        if(id){
          if(!/^[0-9a-f-]{36}$/i.test(id)){skipped++;errors.push('Row '+rowNo+': id "'+id+'" is not a process id — skipped');await tick();continue;}
          saved=await G(T.process,id);
          if(!saved){skipped++;errors.push('Row '+rowNo+': no process with this id — skipped');await tick();continue;}
        }
        const res=procImportRow(get,saved,procs);
        if(res.err){skipped++;errors.push('Row '+rowNo+': '+res.err+' — skipped');}
        else if(saved){
          if(!Object.keys(res.data).length){skipped++;errors.push('Row '+rowNo+': nothing to update');}
          else{await U(T.process,id,res.data);updated++;}
        }else{const nid=await C(T.process,res.data);saved={__id:nid};created++;}
        if(!res.err&&saved){const m=res.merged,pid=id||saved.__id,entry={id:pid,name:m.name,cls:m.cls,parent:m.cls===620930001?m.parent:'',func:m.func,seq:m.seq};
          const at=procs.findIndex(p=>p.id===pid);if(at>=0)procs[at]=entry;else procs.push(entry);}
      }catch(e){failed++;errors.push('Row '+rowNo+': '+((e&&e.message)||'error'));}
      await tick();
    }
  }finally{
    BUSY=false;
    finishImportProgress({updated,created,skipped,failed,done,total,cancelled:IMPORT_CANCEL,errors});
    toast(IMPORT_CANCEL?'Import cancelled':'Import complete',`${created} created · ${updated} updated`+(failed?` · ${failed} failed`:''),failed>0);
    await loadRefs();
  }
}
function closeOverlay(){const o=$('.overlay');if(o)o.remove();}
function confirmModal(title,body,ok,onOk){const o=document.createElement('div');o.className='overlay modal-overlay';
  o.innerHTML=`<div class="modal"><h2>${esc(title)}</h2><p>${body}</p><div style="display:flex;gap:8px;justify-content:flex-end"><button class="btn ghost" data-x>Cancel</button><button class="btn primary" data-ok>${esc(ok)}</button></div></div>`;
  o.addEventListener('click',e=>{if(e.target===o||e.target.hasAttribute('data-x'))o.remove();if(e.target.hasAttribute('data-ok')){o.remove();onOk();}});document.body.appendChild(o);}
function drawer(title,sub,bodyHtml,wide){closeOverlay();const o=document.createElement('div');o.className='overlay';
  o.innerHTML=`<div class="drawer ${wide?'wide':''}"><button class="drawer-close" data-x>✕</button><div class="drawer-head"><div class="eyebrow">BTM</div><h2>${esc(title)}</h2><p>${esc(sub||'')}</p></div><div id="drawer-body">${bodyHtml}</div></div>`;
  o.addEventListener('click',e=>{if(e.target===o||e.target.closest('[data-x]'))closeOverlay();});document.body.appendChild(o);return o;}
function selOpts(map,val){return optList(map).map(o=>`<option value="${o.v}" ${+val===o.v?'selected':''}>${esc(o.l)}</option>`).join('');}
/* Reference records saved without a name sort first, so they showed as an empty row and became the default of a
   required field (Bug 84649). They are not offered, except the one a record already uses, so a save keeps it. */
const offerable=(entity,val)=>r=>!!nameOf(entity,r).trim()||(!!val&&recId(r)===val);
function refOpts(entity,val){return (CACHE[cacheKey(entity)]||[]).filter(offerable(entity,val)).map(r=>{const id=recId(r);return `<option value="${id}" ${val===id?'selected':''}>${esc(nameOf(entity,r))}</option>`;}).join('');}
/* Driver KPI options limited to the same department (and excluding Data records, the KPI being edited and the drivers already added) */
function kpiDriverOpts(deptId,selected,excludeId,usedIds){
  return (CACHE.kpi||[]).filter(k=>{const id=recId(k);if(kpiRecType(k)===REC_DATA)return false;if(excludeId&&id===excludeId)return false;if(usedIds&&usedIds.includes(id))return false;return !deptId||lid(k,F.kpi.dept)===deptId;})
    .map(k=>{const id=recId(k);return `<option value="${id}" ${selected===id?'selected':''}>${esc(nameOf(T.kpi,k))}</option>`;}).join('');
}
function statusBadge(label){const teal=['Active','HRBP Approved','Approved','Applied','Measurement Active'];const amber=['Under Redesign','Pending BI Review','Pending Dept Head Approval','Dept Head Approved','Draft','Submitted'];const red=['Retired','Archived','Rejected'];
  let c='grey';if(teal.includes(label))c='teal';else if(amber.includes(label))c='amber';else if(red.includes(label))c='red';return `<span class="badge ${c}"><i></i>${esc(label||'—')}</span>`;}
function pageHead(eyebrow,title,desc,actions){return `<div class="page-head"><div><div class="eyebrow">${esc(eyebrow)}</div><h1>${esc(title)}</h1><p>${esc(desc)}</p></div><div class="head-actions">${actions||''}</div></div>`;}
function searchField(id,value,placeholder,handler){return `<div class="search-wrap"><input id="${id}" class="search" placeholder="${esc(placeholder)}" value="${esc(value||'')}" oninput="${handler}(this.value)" autocomplete="off"><button type="button" class="search-clear" tabindex="-1" aria-label="Clear search" onmousedown="event.preventDefault()" onclick="var i=document.getElementById('${id}');if(i){i.value='';${handler}('');i.focus();}">×</button></div>`;}
const loading=()=>{$('#view').innerHTML='<div class="loading">Loading…</div>';};
function notConnected(){return `<div class="empty" style="padding:80px 20px">${UIICON.warn}<strong>Not connected to Dataverse</strong><span>This app reads live Andalusia Pulse data and contains no sample data.<br>Open it in the Power Apps player (npx power-apps run) to use it.</span></div>`;}

/* ============================================================================
   SHELL
   ============================================================================ */
const ICO={
  processes:'<svg viewBox="0 0 24 24"><rect x="3" y="4" width="7" height="6" rx="1"/><rect x="14" y="14" width="7" height="6" rx="1"/><path d="M6.5 10v3a3 3 0 0 0 3 3H14"/></svg>',
  kpis:'<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="4"/><path d="M12 3v3M12 18v3M3 12h3M18 12h3"/></svg>',
  workflows:'<svg viewBox="0 0 24 24"><rect x="3" y="5" width="6" height="4" rx="1"/><rect x="15" y="5" width="6" height="4" rx="1"/><rect x="9" y="15" width="6" height="4" rx="1"/><path d="M6 9v2a2 2 0 0 0 2 2h8a2 2 0 0 0 2-2V9M12 13v2"/></svg>',
  setupKpis:'<svg viewBox="0 0 24 24"><path d="M4 19V5M10 19V9M16 19v-7M22 19V3"/></svg>',
  setupBind:'<svg viewBox="0 0 24 24"><circle cx="5" cy="6" r="2"/><circle cx="19" cy="18" r="2"/><path d="M7 6h6a4 4 0 0 1 4 4v6"/></svg>',
  setupLinks:'<svg viewBox="0 0 24 24"><path d="M9 12a3 3 0 0 1 3-3h3M15 12a3 3 0 0 1-3 3H9"/><circle cx="12" cy="12" r="9"/></svg>'
};
const UIICON={
  app:'<svg class="ui-icon" viewBox="0 0 24 24"><path d="M4 5.5h16M4 12h16M4 18.5h16"/><path d="M8 3v18M16 3v18"/></svg>',
  menu:'<svg class="ui-icon" viewBox="0 0 24 24"><path d="M4 7h16M4 12h16M4 17h16"/></svg>',
  user:'<svg class="ui-icon" viewBox="0 0 24 24"><circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/></svg>',
  filters:'<svg class="ui-icon" viewBox="0 0 24 24"><path d="M4 6h16M7 12h10M10 18h4"/><circle cx="9" cy="6" r="2"/><circle cx="15" cy="12" r="2"/><circle cx="12" cy="18" r="2"/></svg>',
  region:'<svg class="ui-icon" viewBox="0 0 24 24"><circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3a14 14 0 0 1 0 18M12 3a14 14 0 0 0 0 18"/></svg>',
  bu:'<svg class="ui-icon" viewBox="0 0 24 24"><path d="M4 21V7l8-4 8 4v14"/><path d="M9 21v-7h6v7M8 10h.01M12 10h.01M16 10h.01"/></svg>',
  dept:'<svg class="ui-icon" viewBox="0 0 24 24"><rect x="4" y="4" width="16" height="16" rx="2"/><path d="M9 4v16M15 4v16M4 10h16M4 16h16"/></svg>',
  func:'<svg class="ui-icon" viewBox="0 0 24 24"><circle cx="6" cy="6" r="2"/><circle cx="18" cy="6" r="2"/><circle cx="12" cy="18" r="2"/><path d="M8 7.5 11 16M16 7.5 13 16"/></svg>',
  success:'<svg class="ui-icon" viewBox="0 0 24 24"><path d="M20 6 9 17l-5-5"/></svg>',
  warn:'<svg class="ui-icon" viewBox="0 0 24 24"><path d="M12 9v4M12 17h.01"/><path d="M10.3 4.4 2.7 18a2 2 0 0 0 1.7 3h15.2a2 2 0 0 0 1.7-3L13.7 4.4a2 2 0 0 0-3.4 0Z"/></svg>'
};
const NAV=[
  {group:'1 · Setup',items:[{id:'setupKpis',label:'KPI Catalogue',route:'#/setup/kpis'},{id:'setupBind',label:'Driver Bindings',route:'#/setup/bindings'},{id:'setupLinks',label:'Org Linkage',route:'#/setup/orglinkage'}]},
  {group:'Foundation',items:[{id:'processes',label:'Processes',route:'#/processes'}]}
];
/* Which top-bar filters each page applies. orgScope = Region + Business Unit are used by the page's
   queries; required = the page opens on one Department + Function (ensureSetupScope).
   Backspace on Department returns to All departments and stays there.
   Each page keeps its own values. Choosing or clearing a filter never changes another page.
   Every page's values are saved per user (localStorage) and come back after a reload. Saved
   values are checked against the current reference data whenever a page opens: an id that
   no longer exists is dropped, a Function outside its Department or a Business Unit outside
   its Region is dropped, and a child without its parent fills the parent in. */
const PAGE_SCOPE={
  setupKpis:{orgScope:true,required:true},
  setupBind:{orgScope:false,required:true},
  setupLinks:{orgScope:true,required:true},
  processes:{orgScope:false,required:false}
};
const _pageScopes={};
function blankScope(){return {dept:'',func:'',region:'',bu:'',pinned:false};}
function scopeBucket(page){
  if(!page||!PAGE_SCOPE[page])return null;
  if(!_pageScopes[page])_pageScopes[page]=blankScope();
  return _pageScopes[page];
}
function scopePrefKey(){ return 'btm.scope.'+(APP.userId||'signed-out'); }
function saveScopes(){
  try{ localStorage.setItem(scopePrefKey(), JSON.stringify(_pageScopes)); }catch(e){}
}
/* Load saved per-page values. Runs once reference data is loaded; validation happens in applyScope. */
function restoreScopes(){
  let saved=null;
  try{ saved=JSON.parse(localStorage.getItem(scopePrefKey())||'null'); }catch(e){ saved=null; }
  if(!saved||typeof saved!=='object') return;
  Object.keys(PAGE_SCOPE).forEach(function(page){
    const v=saved[page]; if(!v||typeof v!=='object') return;
    const s=blankScope();
    ['dept','func','region','bu'].forEach(function(k){ if(typeof v[k]==='string') s[k]=v[k]; });
    s.pinned=v.pinned===true;
    _pageScopes[page]=s;
  });
}
/* Make one page's values consistent with the current reference data and with each other. */
function sanitizeScope(page,s){
  const has=(list,id)=>!!id&&(list||[]).some(x=>recId(x)===id);
  // Only clean against loaded data; before loadRefs every list is empty and nothing can be checked.
  if((CACHE.dept||[]).length){
    if(s.dept&&!has(CACHE.dept,s.dept)) s.dept='';
    if(s.func&&!has(CACHE.func,s.func)) s.func='';
    if(s.func){
      const fd=funcDeptOf(s.func);
      if(!s.dept&&fd) s.dept=fd;                       // a Function names its Department
      else if(s.dept&&fd&&fd!==s.dept) s.func='';      // a Function from another Department
    }
  }
  if(!(PAGE_SCOPE[page]||{}).orgScope){ s.region=''; s.bu=''; return s; }
  if((CACHE.region||[]).length&&s.region&&!has(CACHE.region,s.region)) s.region='';
  if((CACHE.bu||[]).length&&s.bu){
    if(!has(CACHE.bu,s.bu)) s.bu='';
    else if(!s.region){ const r=buRegionOf(s.bu); if(r&&has(CACHE.region,r)) s.region=r; }
    else if(!buListForRegion(s.region).some(u=>recId(u)===s.bu)) s.bu='';
  }
  return s;
}
function persistScope(page){
  const s=scopeBucket(page); if(!s)return;
  s.dept=APP.ctx.dept||'';
  s.func=APP.ctx.func||'';
  s.region=APP._suRegion||'';
  s.bu=APP._suBu||'';
  saveScopes();
}
function applyScope(page){
  const s=scopeBucket(page);
  if(s) sanitizeScope(page,s);
  const v=s||blankScope();
  APP.ctx.dept=v.dept;
  APP.ctx.func=v.func;
  APP._suRegion=v.region;
  APP._suBu=v.bu;
}
function navPrefKey(){ return 'btm.navOpen.'+(APP.userId||'signed-out'); }
/* On a phone-width screen the menu covers the page, so it starts closed there. */
function isNarrowScreen(){ try{ return window.matchMedia('(max-width:620px)').matches; }catch(e){ return false; } }
function restoreNavOpen(){
  APP._navOpen=!isNarrowScreen();
}
function rememberNavOpen(){
  try{ localStorage.setItem(navPrefKey(), APP._navOpen?'1':'0'); }catch(e){}
}
function toggleNav(){
  APP._navOpen=!APP._navOpen;
  rememberNavOpen();
  const shellEl=document.querySelector('.app-shell');
  if(shellEl) shellEl.classList.toggle('is-collapsed', !APP._navOpen);
  const btn=document.querySelector('.nav-toggle');
  if(btn){ btn.setAttribute('aria-expanded', APP._navOpen?'true':'false'); btn.setAttribute('aria-label', APP._navOpen?'Close menu':'Open menu'); }
}
function shell(active){
  const nav=NAV.map(g=>`<div class="side-group"><div class="side-group-label">${esc(g.group)}</div>`+g.items.map(it=>`<button type="button" class="side-item${it.id===active?' is-current':''}"${it.id===active?' aria-current="page"':''} onclick="go('${it.route}')"><span class="side-item-icon">${ICO[it.id]||''}</span><span class="side-item-label">${esc(it.label)}</span></button>`).join('')+`</div>`).join('');
  const regionSel=`<select id="ctxRegion" onchange="setSuRegion(this.value)"><option value="">All regions</option>${(CACHE.region||[]).map(r=>{const id=recId(r);return `<option value="${id}" ${APP._suRegion===id?'selected':''}>${esc(nameOf(T.region,r))}</option>`;}).join('')}</select>`;
  const buOptsList=buListForRegion(APP._suRegion||'');
  const buSel=`<select id="ctxBu" onchange="setSuBu(this.value)"><option value="">All business units</option>${buOptionsHtml(buOptsList,APP._suBu||'')}</select>`;
  const scope=PAGE_SCOPE[active]||{};
  // Always offer All departments so Backspace (and the × button) can return to the default.
  const deptSel=`<select id="ctxDept" onchange="setCtx('dept',this.value)"><option value="">All departments</option>${refOpts(T.dept,APP.ctx.dept)}</select>`;
  const funcs=(CACHE.func||[]).filter(f=>!APP.ctx.dept||lid(f,F.funcDept)===APP.ctx.dept);
  // Always offer a blank Function option so × and Backspace can clear it, the same as every other filter.
  const funcBlank=(APP.ctx.dept&&!funcs.length)?'<option value="">No functions in this department</option>':'<option value="">All functions</option>';
  const funcSel=`<select id="ctxFunc" onchange="setCtx('func',this.value)">${funcBlank}${funcs.map(f=>{const id=recId(f);return `<option value="${id}" ${APP.ctx.func===id?'selected':''}>${esc(nameOf(T.func,f))}</option>`;}).join('')}</select>`;
  const chip=(cls,label,icon,select)=>`<div class="ctx-chip ${cls||''}"><div class="ctx-label">${icon}<span>${esc(label)}</span></div>${select}</div>`;
  const orgChips=scope.orgScope?chip('', 'Region', UIICON.region, regionSel)+chip('', 'Business Unit', UIICON.bu, buSel):'';
  return `<div class="page-stage"><div class="app-shell${APP._navOpen?'':' is-collapsed'}">
    <header class="topbar">
      <button type="button" class="nav-toggle" onclick="toggleNav()" aria-expanded="${APP._navOpen?'true':'false'}" aria-label="${APP._navOpen?'Close menu':'Open menu'}">${UIICON.menu}</button>
      <h1 class="app-title">Business Transformation Manager</h1>
      <div class="profile-chip"><span class="profile-avatar">${UIICON.user}</span><div><strong>${esc(APP.user||'—')}</strong><span>${esc(APP.userMail||'Signed in')}</span></div></div>
    </header>
    <aside class="sidebar"><nav class="side-nav" aria-label="Business Transformation Manager">${nav}<div class="app-version">Version ${esc(APP_VERSION)}</div></nav></aside>
    <div class="app-content">
      <div class="ctx-bar">${orgChips}${chip('', 'Department', UIICON.dept, deptSel)}${chip('func', 'Function', UIICON.func, funcSel)}</div>
      <div class="page-content" id="view"></div>
    </div></div></div>`;
}
function setCtx(k,v){
  APP.ctx[k]=v;
  if(k==='dept'){
    // Picking a Department never fills in a Function: it stays on All functions until the user picks one (Bug 84526).
    APP.ctx.func='';
  }
  // A Function belongs to exactly one Department, so picking it first fills that Department in.
  if(k==='func'&&v&&!APP.ctx.dept){const f=(CACHE.func||[]).find(x=>recId(x)===v);if(f&&lid(f,F.funcDept))APP.ctx.dept=lid(f,F.funcDept);}
  persistScope(_activeNav);
  _forceShell=true;render();
}
function ctxFilter(){const c=[];if(APP.ctx.dept)c.push(`_${F.proc.dept}_value eq ${APP.ctx.dept}`);if(APP.ctx.func)c.push(`_${F.proc.func}_value eq ${APP.ctx.func}`);return c.join(' and ');}

/* ============================================================================
   PROCESSES
   ============================================================================ */
async function viewProcesses(){
  const key=(APP.ctx.dept||'')+'|'+(APP.ctx.func||'');
  const gen=++_procCache.gen;
  if(!memoRecall(_procCache,key)){
    loading();
    const filter=ctxFilter();
    const proc=await L(T.process,{select:`${PRIMARY[T.process]},${F.proc.code},${F.proc.cls},_${F.proc.parent}_value,_${F.proc.dept}_value,_${F.proc.func}_value,${F.proc.sector},${F.proc.status},${F.proc.seq},${F.proc.cova},${F.proc.covw},${F.proc.covre},${F.proc.covpo},${F.proc.covk}`,filter:filter||undefined,orderby:PRIMARY[T.process]});
    if(_procCache.gen!==gen)return;
    _procCache.proc=proc;memoRemember(_procCache,key);
  }
  if(_procCache.gen!==gen)return;
  const allProc=_procCache.proc||[];
  const search=`<div class="filterbar">${searchField('procSearch',APP._psearch,'Search process by name or code…','procSearch')}<span style="font-size:11.5px;color:var(--text-muted)">Steps follow Sequence order · use ▸ to expand sub-processes · Department &amp; Function filter from the context bar</span></div>`;
  $('#view').innerHTML=pageHead('Foundation · Process Model','Processes','Every governed business process, ordered by sequence. Each Main shows its Sub-processes as nested steps.',`<button class="btn primary" onclick="processDrawer()">+ New Process</button><button class="btn" onclick="once(this,exportProcesses)" title="Export the processes in scope to an Excel workbook with dropdowns">⤓ Export</button><button class="btn" onclick="triggerProcImport()" title="Import the edited workbook — rows with an id update; new rows create.">⤒ Import</button><input type="file" id="procImportFile" accept=".xlsx,.csv" style="display:none" onchange="importProcesses(this.files[0])">`)+search+`<div id="proc-body">${procTableHtml(allProc,(APP._psearch||'').trim().toLowerCase())}</div>`;
}
function procTableHtml(allProc,q){
  const isSub=p=>p[F.proc.cls]===620930001||fv(p,F.proc.cls)==='Sub Process';
  const seqOf=p=>{const s=p[F.proc.seq];return (s===undefined||s===null||s==='')?9999:+s;};
  const bySeq=(a,b)=>seqOf(a)-seqOf(b)||nameOf(T.process,a).localeCompare(nameOf(T.process,b));
  const hit=p=>matchesQuery(q,nameOf(T.process,p),p[F.proc.code]);
  const allSubsOf=id=>allProc.filter(p=>isSub(p)&&lid(p,F.proc.parent)===id).sort(bySeq);
  // Sub-processes are only shown under their Main, so a search keeps a Main when it or one of
  // its Subs matches. A matching Main keeps all its Subs; otherwise only the matching Subs are
  // kept, and the Main opens on its own so they are visible.
  const subHits=new Set();
  const mains=allProc.filter(p=>{
    if(isSub(p))return false;if(!q)return true;
    const subs=allSubsOf(recId(p));
    if(!hit(p)&&subs.some(hit))subHits.add(recId(p));
    return hit(p)||subHits.has(recId(p));
  }).sort(bySeq);
  const subsOf=id=>subHits.has(id)?allSubsOf(id).filter(hit):allSubsOf(id);
  const isOpen=id=>{const o=APP._open&&APP._open[id];return o===undefined?subHits.has(id):o;};
  const list=q?mains.concat(...mains.map(p=>subsOf(recId(p)))):allProc;
  const cov=p=>[F.proc.cova,F.proc.covw,F.proc.covre,F.proc.covpo,F.proc.covk].map(k=>`<div class="${p[k]?'covered':'missing'}">${p[k]?'✓':'!'}</div>`).join('');
  const stepCircle=(label,sub)=>`<span style="display:inline-grid;place-items:center;min-width:26px;height:26px;padding:0 6px;border-radius:13px;background:${sub?'var(--bg-tertiary)':'var(--primary)'};color:${sub?'var(--primary-dark)':'#fff'};font:700 11px var(--font-mono);margin-right:9px;vertical-align:middle">${label}</span>`;
  const row=(p,stepLabel,sub)=>{const id=recId(p);const subs=subsOf(id);const open=isOpen(id);
    const ctrl=sub?'<span class="expander" style="visibility:hidden">·</span>'
      :(subs.length?`<button class="expander" title="${open?'Hide':'Show'} ${subs.length} sub-process(es)" onclick="event.stopPropagation();toggleSub('${id}',${open?1:0})">${open?'▾':'▸'}</button>`:'<span class="expander" style="visibility:hidden">·</span>');
    return `<tr class="${sub?'sub-row':''}" onclick="go('#/processes/${id}')">
      <td>${ctrl}${stepCircle(stepLabel,sub)}<strong style="display:inline-block;vertical-align:middle">${esc(nameOf(T.process,p))}</strong><small style="margin-left:35px">${esc(p[F.proc.code]||'')} · ${esc(lnm(p,F.proc.dept))} / ${esc(lnm(p,F.proc.func))}</small></td>
      <td><span class="badge grey">${sub?'Sub':'Main'}</span></td><td>${esc(fv(p,F.proc.sector)||'—')}</td>
      <td>${statusBadge(fv(p,F.proc.status))}</td><td><div class="coverage-marks">${cov(p)}</div></td></tr>`;};
  const funcKeyOf=p=>lid(p,F.proc.func)||'__none';
  const funcNameOf=p=>lnm(p,F.proc.func)||'— No function —';
  const groups={};mains.forEach(p=>{const fk=funcKeyOf(p);(groups[fk]=groups[fk]||{name:funcNameOf(p),items:[]}).items.push(p);});
  const funcKeys=Object.keys(groups).sort((a,b)=>groups[a].name.localeCompare(groups[b].name));
  let rows='';
  funcKeys.forEach(fk=>{const grp=groups[fk];
    rows+=`<tr class="func-group"><td colspan="5">${esc(grp.name)}<span class="fg-count">${grp.items.length} main</span></td></tr>`;
    grp.items.forEach((p,i)=>{const n=i+1;rows+=row(p,String(n),false);if(isOpen(recId(p)))subsOf(recId(p)).forEach((sp,j)=>rows+=row(sp,n+'.'+(j+1),true));});
  });
  return list.length?`<div class="table-wrap"><table><thead><tr><th>Step / Process</th><th>Class</th><th>Sector</th><th>Status</th><th>Coverage (A·W·RE·Po·K)</th></tr></thead><tbody>${rows}</tbody></table><div class="table-foot">${mains.length} main · ${list.length-mains.length} sub-process(es)</div></div>`
    :`<div class="empty">▦<strong>${q?'No match':'No processes found'}</strong><span>${q?'Try a different search.':'Adjust the context bar, or create a process.'}</span></div>`;
}
function procRender(){const el=document.getElementById('proc-body');if(!el)return;el.innerHTML=procTableHtml(_procCache.proc||[],(APP._psearch||'').trim().toLowerCase());}
// A new search drops collapse choices made on matches that opened on their own.
function procSearch(v){APP._psearch=v;if(APP._open)Object.keys(APP._open).forEach(k=>{if(APP._open[k]===false)delete APP._open[k];});procRender();}
function toggleSub(id,cur){APP._open=APP._open||{};APP._open[id]=cur===undefined?!APP._open[id]:!+cur;procRender();}

function processDrawer(p){
  p=p||{};const id=p&&p.__id?p.__id:'';
  const sub=p[F.proc.cls]===620930001;
  APP._procEditId=id;
  const funcId0=lid(p,F.proc.func)||APP.ctx.func||'';
  // Never leave Department blank: a blank one lists every function while the select shows its first option.
  const deptId0=lid(p,F.proc.dept)||APP.ctx.dept||funcDeptOf(funcId0)||firstDeptWithFuncs();
  drawer(id?'Edit Process':'New Process','A Sub inherits name, Sector and Description from its Main.',`
   <div class="form-grid">
     <div class="field"><span>Department <b>*</b></span><select id="f_dept" onchange="refreshProcFunc()">${refOpts(T.dept,deptId0)}</select></div>
     <div class="field"><span>Function <b>*</b> <small style="color:var(--text-muted)">(in the selected department)</small></span><select id="f_func" onchange="refreshProcParent()">${procFuncOpts(deptId0,funcId0)}</select></div>
     <div class="field"><span>Process Class <b>*</b></span><select id="f_class" onchange="document.getElementById('parentRow').style.display=this.value==='620930001'?'block':'none'">
       <option value="620930000" ${!sub?'selected':''}>Main</option><option value="620930001" ${sub?'selected':''}>Sub</option></select></div>
     <div class="field wide"><span>Process Name <b>*</b></span><input id="f_name" value="${esc(p[PRIMARY[T.process]]||'')}"></div>
     <div class="field wide" id="parentRow" style="${sub?'':'display:none'}"><span>Parent Process <b>*</b> <small style="color:var(--text-muted)">(main process, same function)</small></span>${searchableSelect('f_parent',mainProcOpts(funcId0,id),lid(p,F.proc.parent),'Search main process by name…')}</div>
     <div class="field"><span>Sequence <b>*</b> <small style="color:var(--text-muted)">(order within function)</small></span><input id="f_seq" type="number" min="1" value="${p[F.proc.seq]!=null?esc(p[F.proc.seq]):''}"></div>
     <div class="field"><span>Sector <b>*</b></span><select id="f_sector">${selOpts(CH.sector,p[F.proc.sector])}</select></div>
     <div class="field"><span>Owner Role <b>*</b></span><select id="f_role">${refOpts(T.role,lid(p,F.proc.role))}</select></div>
     <div class="field"><span>Policy Coverage Type <b>*</b></span><select id="f_pct">${selOpts(CH.policyCoverage,p[F.proc.pct]||1)}</select></div>
     <div class="field"><span>Status</span><select id="f_status">${selOpts(CH.processStatus,p[F.proc.status]||1)}</select></div>
     <div class="field wide"><span>Description <b>*</b></span><textarea id="f_desc">${esc(p[F.proc.desc]||'')}</textarea></div>
   </div>
   <div class="inline-note">⛛ A process cannot move to Active until Description and Owner Role are populated (BRL-BTM-02). Process Code is auto-generated.</div>
   <div class="form-actions"><span></span><div style="display:flex;gap:8px"><button class="btn ghost" data-x>Cancel</button><button class="btn primary" onclick="once(this,saveProcess,'${id}')">${id?'Save':'Create Process'}</button></div></div>`);
  refreshProcParent();
}
function refreshProcParent(){
  const fn=document.getElementById('f_func');const funcId=fn?fn.value:'';const id=APP._procEditId||'';
  SS_OPTS['f_parent']=mainProcOpts(funcId,id);
  const h=document.getElementById('f_parent');
  if(h&&h.value&&!SS_OPTS['f_parent'].some(o=>o.id===h.value)){h.value='';const q=document.getElementById('f_parent_q');if(q)q.value='';}
  ssHide('f_parent');
}
function funcDeptOf(funcId){const f=funcId&&(CACHE.func||[]).find(x=>recId(x)===funcId);return f?(lid(f,F.funcDept)||''):'';}
function firstDeptWithFuncs(){const depts=(CACHE.dept||[]).filter(offerable(T.dept));const d=depts.find(x=>(CACHE.func||[]).some(f=>lid(f,F.funcDept)===recId(x)))||depts[0];return d?recId(d):'';}
/* Functions filtered to the chosen Department (keeps the current value visible) */
function procFuncOpts(deptId,selected){
  return (CACHE.func||[]).filter(f=>!deptId||lid(f,F.funcDept)===deptId||recId(f)===selected).filter(offerable(T.func,selected))
    .map(f=>{const id=recId(f);return `<option value="${id}" ${selected===id?'selected':''}>${esc(nameOf(T.func,f))}</option>`;}).join('');
}
function refreshProcFunc(){
  const dd=document.getElementById('f_dept');const deptId=dd?dd.value:'';
  let ff=document.getElementById('f_func');if(!ff)return;
  const cur=ff.value;
  const opts=(CACHE.func||[]).filter(f=>!deptId||lid(f,F.funcDept)===deptId).filter(offerable(T.func,cur));
  const keep=opts.some(f=>recId(f)===cur)?cur:'';                 // reset if the old function isn't in the new department
  ff.innerHTML=opts.map(f=>{const fid=recId(f);return `<option value="${fid}" ${keep===fid?'selected':''}>${esc(nameOf(T.func,f))}</option>`;}).join('');
  ff.removeAttribute('data-enh');ff.style.display='';
  const wrap=ff.closest&&ff.closest('.cmb');
  if(wrap&&wrap.parentNode){wrap.parentNode.insertBefore(ff,wrap);wrap.remove();}   // unwrap the old combo
  enhanceSelects(ff.parentNode);                                                    // re-wrap with the new option set
  refreshProcParent();
}
async function saveProcess(id){
  const v=k=>{const e=document.getElementById(k);return e?e.value:'';};
  const name=v('f_name').trim();
  if(!name){toast('Name required','',true);return;}
  const cls=+v('f_class'),funcId=v('f_func'),parentId=v('f_parent'),seqRaw=v('f_seq');
  if(seqRaw===''||seqRaw==null){toast('Sequence required','Enter the order of this process within its function',true);return;}
  const seq=+seqRaw;
  if(cls===620930001&&!parentId){toast('Parent process required','Pick a main process in the same function',true);return;}
  if(!v('f_dept')||!funcId){toast('Department and Function required','',true);return;}
  if(funcDeptOf(funcId)&&funcDeptOf(funcId)!==v('f_dept')){toast('Function not in department','Pick a function that belongs to the selected department',true);return;}
  if(!v('f_role')){toast('Owner Role required','',true);return;}
  if(!v('f_desc').trim()){toast('Description required','A process needs a description (BRL-BTM-02)',true);return;}
  // sequence must be unique — among mains in the same function, or among sibling subs of the same main
  const dup=(CACHE.process||[]).some(p=>{if(recId(p)===id)return false;if(procSeqOf(p)!==seq)return false;
    if(cls===620930001)return procIsSub(p)&&lid(p,F.proc.parent)===parentId;
    return !procIsSub(p)&&lid(p,F.proc.func)===funcId;});
  if(dup){toast('Sequence already used',cls===620930001?'Another sub-process under this main already uses this sequence':'Another main process in this function already uses this sequence',true);return;}
  const data={};data[PRIMARY[T.process]]=name;
  data[F.proc.cls]=cls;data[F.proc.sector]=+v('f_sector');data[F.proc.pct]=+v('f_pct');
  data[F.proc.status]=+v('f_status');data[F.proc.desc]=v('f_desc');data[F.proc.seq]=seq;
  Object.assign(data,B(T.process,F.proc.dept,T.dept,v('f_dept')),B(T.process,F.proc.func,T.func,funcId),B(T.process,F.proc.role,T.role,v('f_role')));
  if(cls===620930001&&parentId)Object.assign(data,B(T.process,F.proc.parent,T.process,parentId));
  try{ if(id){await U(T.process,id,data);toast('Saved','Process updated');}else{await C(T.process,data);toast('Created','Process added as Draft');}
    closeOverlay();await loadRefs();viewProcesses();}catch(e){toast('Save failed',(e&&e.message),true);}
}

async function viewProcess(id){
  loading();
  const p=await G(T.process,id);if(!p){$('#view').innerHTML='<div class="empty">Not found</div>';return;}
  const tab=APP._ptab||'overview';
  const [acts,rels,kpis,crs,wfps,snaps]=await Promise.all([
    L(T.activity,{filter:`_${F.act.process}_value eq ${id}`,orderby:F.act.seq}),
    L(T.related,{filter:`_${F.rel.process}_value eq ${id}`}),
    L(T.kpi,{filter:`_${F.kpi.process}_value eq ${id}`}),
    L(T.pcr,{filter:`_${F.pcr.process}_value eq ${id}`,orderby:'createdon desc'}),
    L(T.wfproc,{filter:`_${F.wfp.proc}_value eq ${id}`}),
    L(T.snapshot,{filter:`_${F.snap.process}_value eq ${id}`,orderby:'createdon desc'})
  ]);
  let wfs=[];const wfpByWf={};wfps.forEach(w=>{const k=lid(w,F.wfp.wf);if(k)wfpByWf[k]=recId(w);});
  if(tab==='Workflow'&&wfps.length){const wids=wfps.map(w=>lid(w,F.wfp.wf)).filter(Boolean);wfs=(await Promise.all(wids.map(wid=>G(T.workflow,wid)))).filter(Boolean);}
  const tabs=['overview','Stream View','Activities','Workflow','Related Entities','KPIs','Change Requests','Version Log'];
  const status=fv(p,F.proc.status);
  const banner=status==='Under Redesign'?`<div class="banner">⏳ Redesign in progress — the Active version remains live for downstream modules.
    <span style="margin-left:auto;display:flex;gap:8px"><button class="btn sm" onclick="submitRedesign('${id}')">Submit for approval</button><button class="btn primary sm" onclick="approveRedesign('${id}')">Approve & activate</button></span></div>`:'';
  let panel='';
  if(tab==='overview'){
    panel=`<div class="overview-grid"><div class="surface"><h3>Identity</h3><dl class="details">
      <dt>Process Code</dt><dd class="mono">${esc(p[F.proc.code]||'—')}</dd>
      <dt>Class</dt><dd>${esc(fv(p,F.proc.cls)||'—')}${lid(p,F.proc.parent)?` · under ${esc(lnm(p,F.proc.parent))}`:''}</dd>
      <dt>Department</dt><dd>${esc(lnm(p,F.proc.dept))}</dd><dt>Function</dt><dd>${esc(lnm(p,F.proc.func))}</dd>
      <dt>Sector</dt><dd>${esc(fv(p,F.proc.sector)||'—')}</dd><dt>Owner Role</dt><dd>${esc(lnm(p,F.proc.role)||'—')}</dd>
      <dt>Policy Coverage</dt><dd>${esc(fv(p,F.proc.pct)||'—')}</dd></dl></div>
      <div class="surface"><h3>Description</h3><p style="font-size:12px;color:var(--text-secondary);line-height:1.6">${esc(p[F.proc.desc]||'—')}</p></div></div>`;
  } else if(tab==='Stream View'){ panel=renderStream(acts); }
  else if(tab==='Activities'){
    panel=`<div class="section-toolbar"><h2>Activities (${acts.length})</h2><button class="btn primary sm" onclick="activityDrawer('${id}')">+ Add Activity</button></div>`+
      (acts.length?`<div class="table-wrap"><table><thead><tr><th>#</th><th>Activity</th><th>Type</th><th>Performer Role</th><th>SLA</th><th>Status</th></tr></thead><tbody>`+
      acts.map(a=>`<tr onclick="activityDrawer('${id}','${recId(a)}')"><td class="mono">${a[F.act.seq]||''}</td><td><strong>${esc(a[F.act.name])}</strong><small>${esc(a[PRIMARY[T.activity]]||'')}</small></td><td>${esc(fv(a,F.act.type))}</td><td>${esc(lnm(a,F.act.role))}</td><td>${esc(a[F.act.sla]||'—')}</td><td>${statusBadge(fv(a,F.act.status))}</td></tr>`).join('')+
      `</tbody></table></div>`:`<div class="empty">No activities yet.</div>`);
  } else if(tab==='Related Entities'){
    panel=`<div class="section-toolbar"><h2>Related Entities (${rels.length})</h2><button class="btn primary sm" onclick="relatedDrawer('${id}')">+ Add Related Entity</button></div>`+
      (rels.length?`<div class="table-wrap"><table><thead><tr><th>Entity</th><th>Note</th><th>Status</th><th></th></tr></thead><tbody>`+
      rels.map(r=>{const rid=recId(r);return `<tr><td><strong>${esc(lnm(r,F.rel.entity)||'—')}</strong><small>${esc(r[PRIMARY[T.related]]||'')}</small></td><td>${esc(r[F.rel.desc]||'—')}</td><td>${statusBadge(fv(r,F.rel.status))}</td><td style="text-align:right"><button class="btn danger sm" onclick="delRelatedEntity('${id}','${rid}')">Remove</button></td></tr>`;}).join('')+`</tbody></table></div>`:`<div class="empty">No related entities yet. Click <b>+ Add Related Entity</b> to attach one from the dictionary.</div>`);
  } else if(tab==='KPIs'){
    panel=kpis.length?`<div class="table-wrap"><table><thead><tr><th>KPI</th><th>Status</th></tr></thead><tbody>`+kpis.map(k=>`<tr onclick="go('#/setup/kpis/${recId(k)}')"><td><strong>${esc(nameOf(T.kpi,k))}</strong><small>${esc(k[F.kpi.code]||'')}</small></td><td>${statusBadge(fv(k,F.kpi.status))}</td></tr>`).join('')+`</tbody></table></div>`:`<div class="empty">No KPI measures this process yet.</div>`;
  } else if(tab==='Change Requests'){
    panel=`<div class="section-toolbar"><h2>Change Requests (${crs.length})</h2><button class="btn primary sm" onclick="pcrDrawer('${id}')">+ New Change Request</button></div>`+
      `<div class="inline-note">Raise a change request to record the reason a process needs to change. Created By &amp; Created On are captured automatically by Dataverse.</div>`+
      (crs.length?`<div class="table-wrap" style="margin-top:12px"><table><thead><tr><th>Request</th><th>Reason for Change</th><th>Created By</th><th>Created On</th><th>Status</th><th></th></tr></thead><tbody>`+
      crs.map(c=>{const cid=recId(c);return `<tr><td class="mono">${esc(c[PRIMARY[T.pcr]]||'')}</td><td style="max-width:320px"><span style="white-space:normal">${esc(c[F.pcr.need])}</span>${c[F.pcr.comment]?`<small style="display:block;color:var(--danger);margin-top:3px">Decision: ${esc(c[F.pcr.comment])}</small>`:''}</td><td>${esc(lnm(c,'createdby')||'—')}</td><td>${fmtDate(c.createdon)}</td><td>${statusBadge(fv(c,F.pcr.status))}</td>
        <td>${c[F.pcr.status]===1?`<div style="display:flex;gap:5px"><button class="btn sm" onclick="event.stopPropagation();pcrDecision('${id}','${cid}',true)">Approve</button><button class="btn danger sm" onclick="event.stopPropagation();pcrDecision('${id}','${cid}',false)">Reject</button></div>`:''}</td></tr>`;}).join('')+
      `</tbody></table></div>`:`<div class="empty" style="margin-top:12px">No change requests for this process.</div>`);
  } else if(tab==='Workflow'){
    panel=`<div class="section-toolbar"><h2>Workflow (${wfps.length})</h2><button class="btn primary sm" onclick="addWorkflowDrawer('${id}')">+ Add Workflow</button></div>`+
      `<div class="inline-note">Workflows this process participates in. A workflow is reusable — the same one can span several processes. Create a new one here or attach an existing one; use <b>Edit</b> to change a workflow for every process that uses it.</div>`+
      (wfs.length?`<div class="table-wrap" style="margin-top:12px"><table><thead><tr><th>Workflow</th><th>Owner</th><th>Version</th><th>AI-readable</th><th>Status</th><th></th></tr></thead><tbody>`+
       wfs.map(w=>{const wid2=recId(w);const wfpid=wfpByWf[wid2]||'';return `<tr><td><strong>${esc(w[F.wf.name]||nameOf(T.workflow,w)||'—')}</strong>${w[F.wf.desc]?`<small>${esc(w[F.wf.desc])}</small>`:''}</td><td>${esc(lnm(w,F.wf.owner)||'—')}</td><td class="mono">${esc(w[F.wf.ver]||'—')}</td><td>${w[F.wf.ai]?'Yes':'No'}</td><td>${statusBadge(fv(w,F.wf.status))}</td><td style="text-align:right"><button class="btn sm" onclick="editWorkflow('${id}','${wid2}')">Edit</button>${wfpid?`<button class="btn danger sm" style="margin-left:5px" onclick="unlinkWorkflow('${id}','${wfpid}')">Unlink</button>`:''}</td></tr>`;}).join('')+
       `</tbody></table></div>`:`<div class="empty" style="margin-top:12px">No workflow linked yet. Click <b>+ Add Workflow</b> to create one or attach an existing workflow.</div>`);
  } else if(tab==='Version Log'){
    panel=`<div class="surface" style="margin-bottom:14px"><h3>How version snapshots work</h3><p style="font-size:12px;color:var(--text-secondary);line-height:1.6">Each redesign step writes an immutable JSON snapshot of the process — its activities, KPIs and roles. <b>As-Is</b> is captured when you press <b>↻ Redesign</b>, <b>To-Be</b> when you <b>Submit for approval</b>, and <b>Implemented</b> when you <b>Approve &amp; activate</b>. Snapshots are create-only history; nothing is overwritten. To test: open an <b>Active</b> process → ↻ Redesign → Submit → Approve, then return here.</p></div>`+
      (snaps.length?`<div class="table-wrap"><table><thead><tr><th>Snapshot</th><th>Type</th><th>Captured</th><th></th></tr></thead><tbody>`+
       snaps.map(sn=>{const sid=recId(sn);return `<tr><td class="mono">${esc(sn[PRIMARY[T.snapshot]]||sid.slice(0,8))}</td><td>${statusBadge(fv(sn,F.snap.type)||'—')}</td><td>${fmtDate(sn.createdon)}</td><td style="text-align:right"><button class="btn sm" onclick="viewSnapshot('${sid}')">View JSON</button></td></tr>`;}).join('')+
       `</tbody></table></div>`:`<div class="empty">No snapshots yet. Press <b>↻ Redesign</b> on an Active process to capture the first (As-Is) snapshot.</div>`);
  } else {
    panel=`<div class="empty">Select a tab.</div>`;
  }
  const redesign=status==='Active'?`<button class="btn" onclick="startRedesign('${id}')">↻ Redesign</button>`:'';
  const pEdit=Object.assign({__id:id},p);
  $('#view').innerHTML=`<button class="back" onclick="go('#/processes')">← Back to Processes</button>
    <div class="record-head"><div><div class="eyebrow">${esc(fv(p,F.proc.cls)||'Process')}</div><h1>${esc(nameOf(T.process,p))}</h1>
      <span class="mono">${esc(p[F.proc.code]||'')}</span> &nbsp; ${statusBadge(status)}</div>
      <div class="head-actions">${redesign}<button class="btn" onclick='processDrawer(${JSON.stringify(pEdit).replace(/'/g,"&#39;")})'>Edit</button></div></div>
    ${banner}
    <div class="tabs">${tabs.map(t=>`<button class="${tab===t?'active':''}" onclick="APP._ptab='${t}';viewProcess('${id}')">${t==='overview'?'Overview':t}</button>`).join('')}</div>
    <div class="tab-panel">${panel}</div>`;
}
function renderStream(acts){
  if(!acts.length)return `<div class="empty">Add activities to see the value stream.</div>`;
  let h='<div class="surface"><h3>Stream View — Trigger → Value Created</h3><p style="font-size:11px;color:var(--text-secondary);margin:0 0 8px">Read-only. Amber connectors mark a hand-off where the performer role changes.</p><div class="stream-scroll"><div class="stream">';
  h+=`<div class="stream-end">▶<br>Trigger</div><div class="stream-arrow">→</div>`;
  acts.forEach((a,i)=>{const auto=a[F.act.type]===2;
    h+=`<div class="stream-node"><div style="color:var(--accent);font-size:9px;font-weight:700">${auto?'⚡ ':''}${esc(fv(a,F.act.type)||'')}</div><strong>${esc(a[F.act.name])}</strong><small>${esc(lnm(a,F.act.role))}</small>${a[F.act.sla]?`<em>SLA ${esc(a[F.act.sla])}</em>`:''}</div>`;
    if(i<acts.length-1){const ho=lid(acts[i+1],F.act.role)!==lid(a,F.act.role);h+=`<div class="stream-arrow ${ho?'handoff':''}">→${ho?'<small>hand-off</small>':''}</div>`;}});
  h+=`<div class="stream-arrow">→</div><div class="stream-end value">★<br>Value Created</div></div></div></div>`;return h;
}
async function buildSnapshotJson(pid){
  const [acts,kpis]=await Promise.all([L(T.activity,{filter:`_${F.act.process}_value eq ${pid}`,orderby:F.act.seq}),L(T.kpi,{filter:`_${F.kpi.process}_value eq ${pid}`})]);
  const a=acts.map(x=>({name:x[F.act.name],seq:x[F.act.seq],type:fv(x,F.act.type),role:lnm(x,F.act.role),sla:x[F.act.sla]}));
  const k=kpis.map(x=>({name:nameOf(T.kpi,x),layer:fv(x,F.kpi.layer),unit:fv(x,F.kpi.unit)}));
  const roles=[...new Set(acts.map(x=>lnm(x,F.act.role)).filter(Boolean))];
  return {acts:JSON.stringify(a),kpis:JSON.stringify(k),roles:JSON.stringify(roles)};
}
async function writeSnapshot(pid,typeVal){
  const j=await buildSnapshotJson(pid);const data={};data[F.snap.type]=typeVal;data[F.snap.acts]=j.acts;data[F.snap.kpis]=j.kpis;data[F.snap.roles]=j.roles;
  Object.assign(data,B(T.snapshot,F.snap.process,T.process,pid));await C(T.snapshot,data);
}
function startRedesign(id){confirmModal('Start redesign?','Opens a Redesign Draft and captures an <strong>As-Is snapshot</strong> automatically (written by the app, not a flow). The Active version keeps serving downstream modules.','Start redesign',async()=>{
  try{const d={};d[F.proc.status]=3;await U(T.process,id,d);await writeSnapshot(id,1);toast('Redesign started','As-Is snapshot captured');viewProcess(id);}catch(e){toast('Failed',(e&&e.message),true);}});}
function submitRedesign(id){confirmModal('Submit redesign for approval?','Captures a <strong>To-Be snapshot</strong> of the proposed state.','Submit',async()=>{try{await writeSnapshot(id,2);toast('Submitted','To-Be snapshot captured');viewProcess(id);}catch(e){toast('Failed',(e&&e.message),true);}});}
function approveRedesign(id){confirmModal('Approve & activate?','Captures an <strong>Implemented snapshot</strong> and returns the process to Active.','Approve',async()=>{try{await writeSnapshot(id,3);const d={};d[F.proc.status]=2;await U(T.process,id,d);toast('Activated','Implemented snapshot captured; process is Active');viewProcess(id);}catch(e){toast('Failed',(e&&e.message),true);}});}

function activityDrawer(pid,aid){
  let a={};
  const open=cur=>drawer(aid?'Edit Activity':'Add Activity','Linked System is required when Type = Automated.',`
   <div class="form-grid">
     <div class="field wide"><span>Activity Name <b>*</b></span><input id="a_name" value="${esc(cur[F.act.name]||'')}"></div>
     <div class="field"><span>Sequence Order <b>*</b></span><input id="a_seq" type="number" min="1" value="${cur[F.act.seq]||''}"></div>
     <div class="field"><span>Activity Type <b>*</b></span><select id="a_type" onchange="document.getElementById('a_lsrow').style.display=this.value==='2'?'flex':'none'">${selOpts(CH.activityType,cur[F.act.type]||1)}</select></div>
     <div class="field"><span>Performer Role <b>*</b></span><select id="a_role">${refOpts(T.role,lid(cur,F.act.role))}</select></div>
     <div class="field" id="a_lsrow" style="${cur[F.act.type]===2?'':'display:none'}"><span>Linked System</span><select id="a_ls">${selOpts(CH.linkedSystem,cur[F.act.ls]||1)}</select></div>
     <div class="field"><span>SLA</span><input id="a_sla" value="${esc(cur[F.act.sla]||'')}"></div>
     <div class="field"><span>Status</span><select id="a_status">${selOpts(CH.simpleStatus,cur[F.act.status]||1)}</select></div>
     <div class="field wide"><span>Description <b>*</b></span><textarea id="a_desc">${esc(cur[F.act.desc]||'')}</textarea></div>
   </div><div class="form-actions"><span></span><div style="display:flex;gap:8px"><button class="btn ghost" data-x>Cancel</button><button class="btn primary" onclick="once(this,saveActivity,'${pid}','${aid||''}')">${aid?'Save':'Add Activity'}</button></div></div>`);
  if(aid)G(T.activity,aid).then(r=>open(r||{})); else open({});
}
async function saveActivity(pid,aid){
  const v=k=>document.getElementById(k).value;
  if(!v('a_name').trim()){toast('Name required','',true);return;}
  if(!(+v('a_seq')>=1)){toast('Sequence Order required','Enter a sequence of 1 or more',true);return;}
  if(!v('a_role')){toast('Performer Role required','',true);return;}
  if(!v('a_desc').trim()){toast('Description required','',true);return;}
  if(v('a_type')==='2'&&!v('a_ls')){toast('Linked System required','Automated activities need a Linked System',true);return;}
  const data={};data[F.act.name]=v('a_name').trim();data[F.act.seq]=+v('a_seq');data[F.act.type]=+v('a_type');
  data[F.act.sla]=v('a_sla');data[F.act.status]=+v('a_status');data[F.act.desc]=v('a_desc');
  if(v('a_type')==='2')data[F.act.ls]=+v('a_ls');
  Object.assign(data,B(T.activity,F.act.role,T.role,v('a_role')));
  if(!aid)Object.assign(data,B(T.activity,F.act.process,T.process,pid));
  try{if(aid)await U(T.activity,aid,data);else await C(T.activity,data);toast(aid?'Saved':'Added','Activity '+(aid?'updated':'created'));closeOverlay();viewProcess(pid);}catch(e){toast('Save failed',(e&&e.message),true);}
}
function relatedDrawer(pid){
  const opts=(CACHE.entity||[]);
  const body=opts.length
   ? `<div class="form-grid"><div class="field wide"><span>Entity <b>*</b></span><select id="re_entity"><option value="">— select an entity —</option>${opts.map(e=>`<option value="${recId(e)}">${esc(nameOf(T.entity,e))}${fv(e,F.ent.cat)?(' · '+esc(fv(e,F.ent.cat))):''}</option>`).join('')}</select></div>
       <div class="field"><span>Status</span><select id="re_status">${selOpts(CH.retireStatus,1)}</select></div>
       <div class="field wide"><span>Note <small style="color:var(--text-muted)">(optional)</small></span><textarea id="re_desc" placeholder="How this process touches the entity"></textarea></div></div>
       <div class="inline-note">Pick from the reusable entity dictionary. Entities are shared across processes.</div>`
   : `<div class="empty" style="padding:24px">▦<strong>No entities defined yet</strong><span>There are no entities available to attach.</span></div>`;
  drawer('Add Related Entity','Attach a reusable business entity to this process by selection.',
    body+`<div class="form-actions"><span></span><div style="display:flex;gap:8px"><button class="btn ghost" data-x>Cancel</button>${opts.length?`<button class="btn primary" onclick="once(this,saveRelated,'${pid}')">Add</button>`:''}</div></div>`);}
async function saveRelated(pid){const ent=document.getElementById('re_entity').value;if(!ent){toast('Entity required','Select an entity from the dictionary',true);return;}
  const dup=await L(T.related,{filter:`_${F.rel.process}_value eq ${pid} and _${F.rel.entity}_value eq ${ent}`,select:`_${F.rel.entity}_value`});
  if(dup.length){toast('Already linked','This entity is already related to this process',true);return;}
  const data={};data[F.rel.status]=+document.getElementById('re_status').value;const note=document.getElementById('re_desc').value.trim();if(note)data[F.rel.desc]=note;
  Object.assign(data,B(T.related,F.rel.process,T.process,pid),B(T.related,F.rel.entity,T.entity,ent));
  try{await C(T.related,data);_entCache.rows=null;toast('Added','Entity attached to this process');closeOverlay();viewProcess(pid);}catch(e){toast('Save failed',(e&&e.message),true);}}
function delRelatedEntity(pid,rid){confirmModal('Remove related entity?','This unlinks the entity from this process. The entity itself stays in the dictionary.','Remove',async()=>{try{await D(T.related,rid);_entCache.rows=null;toast('Removed','Entity unlinked from process');viewProcess(pid);}catch(e){toast('Failed',(e&&e.message),true);}});}

/* ===== Workflows (reusable; attached to processes via btm_workflowprocess) ===== */
function addWorkflowDrawer(pid){
  const opts=(CACHE.workflow||[]);
  drawer('Add Workflow','Create a new workflow or attach an existing one to this process.',
   `<div class="form-grid">
     <div class="field wide"><span>Workflow</span><select id="wl_existing" onchange="document.getElementById('wl_new').style.display=this.value?'none':'grid'"><option value="">— Create a new workflow —</option>${opts.map(w=>`<option value="${recId(w)}">${esc(w[F.wf.name]||nameOf(T.workflow,w))}</option>`).join('')}</select></div></div>
     <div id="wl_new" class="form-grid" style="display:grid;margin-top:4px">
       <div class="field wide"><span>Workflow Name <b>*</b></span><input id="wl_name" placeholder="e.g. Patient Admission to Discharge"></div>
       <div class="field"><span>Version</span><input id="wl_ver" placeholder="1.0"></div>
       <div class="field"><span>Status</span><select id="wl_status">${selOpts(CH.wfStatus,2)}</select></div>
       <div class="field"><label class="chk" style="margin-top:22px"><input type="checkbox" id="wl_ai"> AI-readable</label></div>
       <div class="field wide"><span>Description</span><textarea id="wl_desc"></textarea></div>
       <div class="field wide"><span>BPMN File <small style="color:var(--text-muted)">(optional)</small></span><input type="file" id="wl_file" accept=".bpmn,.xml,.pdf,.png,.svg"></div>
     </div>
     <div class="inline-note">Pick an existing workflow to reuse it across processes, or leave it on “Create a new workflow” and fill the fields. An attached BPMN file is uploaded with the new workflow.</div>
     <div class="form-actions"><span></span><div style="display:flex;gap:8px"><button class="btn ghost" data-x>Cancel</button><button class="btn primary" onclick="once(this,saveWorkflowLink,'${pid}')">Add</button></div></div>`);
}
async function saveWorkflowLink(pid){
  const existing=document.getElementById('wl_existing').value;
  let wfId=existing;
  try{
    if(!existing){
      const name=document.getElementById('wl_name').value.trim();if(!name){toast('Workflow name required','',true);return;}
      const wd={};wd[F.wf.name]=name;const ver=document.getElementById('wl_ver').value.trim();if(ver)wd[F.wf.ver]=ver;
      wd[F.wf.status]=+document.getElementById('wl_status').value;wd[F.wf.ai]=document.getElementById('wl_ai').checked;
      const desc=document.getElementById('wl_desc').value.trim();if(desc)wd[F.wf.desc]=desc;
      wfId=await C(T.workflow,wd);
      const fi=document.getElementById('wl_file');const file=fi&&fi.files&&fi.files[0];
      if(file)await uploadWorkflowFile(wfId,file);
    }
    const dup=await L(T.wfproc,{filter:`_${F.wfp.proc}_value eq ${pid} and _${F.wfp.wf}_value eq ${wfId}`,select:`_${F.wfp.wf}_value`});
    if(dup.length){toast('Already linked','That workflow is already attached to this process',true);return;}
    const link={};Object.assign(link,B(T.wfproc,F.wfp.proc,T.process,pid),B(T.wfproc,F.wfp.wf,T.workflow,wfId));
    await C(T.wfproc,link);
    _wfCache.rows=null;toast('Added','Workflow attached to this process');closeOverlay();viewProcess(pid);
  }catch(e){toast('Save failed',(e&&e.message),true);}
}
function unlinkWorkflow(pid,wfpid){confirmModal('Unlink workflow?','This removes the link to this process. The workflow itself stays available for other processes.','Unlink',async()=>{try{await D(T.wfproc,wfpid);_wfCache.rows=null;toast('Unlinked','Workflow removed from this process');viewProcess(pid);}catch(e){toast('Failed',(e&&e.message),true);}});}

async function editWorkflow(pid,wid){
  const w=await G(T.workflow,wid);if(!w){toast('Not found','',true);return;}
  drawer('Edit Workflow','Update the workflow and its BPMN attachment. Changes apply to every process that uses it.',
   `<div class="form-grid">
     <div class="field wide"><span>Workflow Name <b>*</b></span><input id="w_name" value="${esc(w[F.wf.name]||'')}"></div>
     <div class="field"><span>Version</span><input id="w_ver" value="${esc(w[F.wf.ver]||'')}"></div>
     <div class="field"><span>Status</span><select id="w_status">${selOpts(CH.wfStatus,w[F.wf.status]||2)}</select></div>
     <div class="field"><label class="chk" style="margin-top:22px"><input type="checkbox" id="w_ai" ${w[F.wf.ai]?'checked':''}> AI-readable</label></div>
     <div class="field wide"><span>Description</span><textarea id="w_desc">${esc(w[F.wf.desc]||'')}</textarea></div>
     <div class="field wide"><span>BPMN File</span><div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap"><input type="file" id="w_file" accept=".bpmn,.xml,.pdf,.png,.svg"><button type="button" class="btn sm" onclick="downloadWorkflowFile('${wid}')">⤓ Download current</button></div></div>
   </div>
   <div class="form-actions"><span></span><div style="display:flex;gap:8px"><button class="btn ghost" data-x>Cancel</button><button class="btn primary" onclick="once(this,saveWorkflow,'${pid}','${wid}')">Save</button></div></div>`);
}
async function saveWorkflow(pid,wid){
  const name=document.getElementById('w_name').value.trim();if(!name){toast('Workflow name required','',true);return;}
  const d={};d[F.wf.name]=name;d[F.wf.ver]=document.getElementById('w_ver').value.trim();
  d[F.wf.status]=+document.getElementById('w_status').value;d[F.wf.ai]=document.getElementById('w_ai').checked;d[F.wf.desc]=document.getElementById('w_desc').value.trim();
  try{
    await U(T.workflow,wid,d);
    const fi=document.getElementById('w_file');const file=fi&&fi.files&&fi.files[0];
    if(file)await uploadWorkflowFile(wid,file);
    _wfCache.rows=null;toast('Saved','Workflow updated'+(file?' · BPMN uploaded':''));closeOverlay();viewProcess(pid);
  }catch(e){toast('Save failed',(e&&e.message),true);}
}
async function uploadWorkflowFile(wid,file){
  if(!clientUrl())throw new Error('No client URL — open inside Dynamics.');
  try{ await host.upload(T.workflow,wid,F.wf.bpmn,file); }
  catch(e){ throw new Error((e&&e.message)||'Upload failed. Ensure the btm_bpmnfile column was provisioned.'); }
}
async function downloadWorkflowFile(wid){
  if(!clientUrl()){toast('Unavailable','Open inside Dynamics to download',true);return;}
  try{
    const file=await host.download(T.workflow,wid,F.wf.bpmn);
    const blob=new Blob([file.bytes]);const nm=(file.fileName||'workflow-bpmn').replace(/["\']/g,'');
    const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download=decodeURIComponent(nm);document.body.appendChild(a);a.click();a.remove();setTimeout(function(){URL.revokeObjectURL(a.href);},1500);
  }catch(e){
    if(e&&e.status===404){toast('No file','No BPMN is attached to this workflow yet');return;}
    toast('Download failed',(e&&e.message)||'',true);
  }
}

function pcrDrawer(pid){drawer('New Change Request','Records the reason a process needs to change. Created By / On are captured automatically.',`
   <div class="form-grid"><div class="field wide"><span>Reason for Change <b>*</b></span><textarea id="pcr_need" placeholder="Why does this process need to change?"></textarea></div>
   <div class="field"><span>Status</span><select id="pcr_status">${selOpts(CH.pcrStatus,1)}</select></div>
   <div class="field"><span>Created By</span><input value="${esc(APP.user)}" disabled></div></div>
   <div class="inline-note">A Draft request stays on the process's Change Requests tab until it is Approved or Rejected.</div>
   <div class="form-actions"><span></span><div style="display:flex;gap:8px"><button class="btn ghost" data-x>Cancel</button><button class="btn primary" onclick="once(this,savePcr,'${pid}')">Create Change Request</button></div></div>`);}
async function savePcr(pid){const need=document.getElementById('pcr_need').value.trim();if(!need){toast('Reason required','A change request must state the reason',true);return;}
  const data={};data[F.pcr.need]=need;data[F.pcr.status]=+document.getElementById('pcr_status').value;Object.assign(data,B(T.pcr,F.pcr.process,T.process,pid));
  try{await C(T.pcr,data);toast('Created','Change request raised');closeOverlay();APP._ptab='Change Requests';viewProcess(pid);}catch(e){toast('Save failed',(e&&e.message),true);}}
function pcrDecision(pid,cid,approve){if(approve){confirmModal('Approve change request?','The reason is accepted; the process can proceed to redesign.','Approve',async()=>{try{const d={};d[F.pcr.status]=2;await U(T.pcr,cid,d);toast('Approved','Change request approved');viewProcess(pid);}catch(e){toast('Approve failed',(e&&e.message)||'',true);}});}
  else{drawer('Reject change request','State why this change is not approved.',`<div class="field wide"><span>Reason <b>*</b></span><textarea id="pcr_rej"></textarea></div><div class="form-actions"><span></span><div style="display:flex;gap:8px"><button class="btn ghost" data-x>Cancel</button><button class="btn danger" onclick="once(this,doPcrReject,'${pid}','${cid}')">Reject</button></div></div>`);}}
async function doPcrReject(pid,cid){const c=document.getElementById('pcr_rej').value.trim();if(!c){toast('Reason required','',true);return;}const d={};d[F.pcr.status]=3;d[F.pcr.comment]=c;await U(T.pcr,cid,d);toast('Rejected','Change request rejected');closeOverlay();viewProcess(pid);}

/* ============================================================================
   KPI SETUP
   ============================================================================ */
/* The KPI Setup page was removed; the KPI Catalogue (1 · Setup) is the only KPI list. Old #/kpis links redirect there. */
/* KPI Type sort order for the list-tree, taken from Process.html's KPI Hierarchy tab (Outcome → Output → Sub Outcome → Sub Output → Process → Sub Process → Input) */
const KPI_TREE_TYPE_ORDER={620930000:0,620930001:1,620930002:2,620930003:3,620930004:4,620930005:5,620930006:6};
const kpiTreeTypeClass=t=>{const l=(CH.kpiType[t]||'unspecified').toLowerCase().trim().replace(/\s+/g,'-');return 't-'+l;};
function kpiTreeCmp(a,b){
  const oa=KPI_TREE_TYPE_ORDER[a[F.kpi.ktype]]??99, ob=KPI_TREE_TYPE_ORDER[b[F.kpi.ktype]]??99;
  if(oa!==ob)return oa-ob;
  return nameOf(T.kpi,a).localeCompare(nameOf(T.kpi,b),undefined,{sensitivity:'base'});
}
/* Parent/Child tree — source of truth is btm_kpidriverbinding: the KPI column (btm_kpi) is the Parent, the Driver KPI column (btm_driverkpi) is the Child. Same cycle-safe traversal pattern as Process.html's KPI Hierarchy tab. A KPI can have more than one driver, so it may legitimately appear under more than one parent branch. */
/* Depth-first rows of the Parent → Child tree, used by the KPI Catalogue. edges are
   [{key,parent,child}] (the catalogue's hierarchy draft). Returns [{k,depth,childCount,collapsed,edgeKey}]
   in display order, edgeKey being the link the row hangs from (null at the top); collapsed branches are skipped. */
function kpiForest(list,edges,collapsed){
  const idToItem=new Map(list.map(k=>[recId(k),k]));
  const childrenByParent=new Map();const targeted=new Set();
  (edges||[]).forEach(e=>{
    if(!idToItem.has(e.parent)||!idToItem.has(e.child))return;
    if(!childrenByParent.has(e.parent))childrenByParent.set(e.parent,[]);
    childrenByParent.get(e.parent).push({k:idToItem.get(e.child),key:e.key});
    targeted.add(e.child);
  });
  const out=[];const stack=new Set();
  const walk=(k,depth,edgeKey)=>{
    if(out.length>4000)return; // safety cap against pathological/dense binding graphs
    const id=recId(k),inCycle=stack.has(id);
    const kids=inCycle?[]:(childrenByParent.get(id)||[]).slice().sort((a,b)=>kpiTreeCmp(a.k,b.k));
    const isCollapsed=kids.length>0&&collapsed.has(id);
    out.push({k,depth,childCount:kids.length,collapsed:isCollapsed,edgeKey});
    if(inCycle||isCollapsed)return;
    stack.add(id);kids.forEach(c=>walk(c.k,depth+1,c.key));stack.delete(id);
  };
  let roots=list.filter(k=>!targeted.has(recId(k))).sort(kpiTreeCmp);
  if(!roots.length)roots=list.slice().sort(kpiTreeCmp); // every KPI is someone's child (a cycle) → show flat
  roots.forEach(r=>walk(r,0,null));
  return out;
}
/* KPI Hierarchy — an org-chart style tree, top → bottom. Layer N = depth in the Parent → Child tree
   (btm_kpidriverbinding: btm_kpi is the Parent, btm_driverkpi the Child). Boxes can be dragged:
   drop ON a box → becomes its child; drop on a box's TOP edge → takes its place and the box becomes
   its child; drop on the top strip → becomes a top-level KPI. A KPI always moves with its children.
   Drags only change a draft; Save writes the binding changes, Discard throws them away. */
let _hier=null;
async function viewKpiHierarchy(){
  loading();
  _hierFocusId=null;_hierEdgesData=[];
  const head=(inner)=>$('#view').innerHTML=pageHead('1 · Setup','KPI Catalogue','Driver hierarchy of the KPIs in scope.',KCAT_TOGGLE(true)+KCAT_ACTIONS)+inner;
  try{
    const c=[];if(APP.ctx.dept)c.push(`_${F.kpi.dept}_value eq ${APP.ctx.dept}`);if(APP.ctx.func)c.push(`_${F.kpi.func}_value eq ${APP.ctx.func}`);
    // Same inclusive Region rule as the catalogue list: a KPI with no Region belongs to every Region.
    if(APP._suRegion)c.push(`(_${F.kpi.regionLk}_value eq ${APP._suRegion} or _${F.kpi.regionLk}_value eq null)`);
    const kSel=`${PRIMARY[T.kpi]},${F.kpi.code},${F.kpi.ktype},${F.kpi.rtype},${F.kpi.status},_${F.kpi.func}_value,_${F.kpi.process}_value`;
    const [all,drv]=await Promise.all([
      L(T.kpi,{select:kSel,filter:c.join(' and ')||undefined,orderby:PRIMARY[T.kpi]}),
      L(T.driver,{})
    ]);
    if(!all.length){head(`<div class="empty">▦<strong>No KPIs in scope</strong><span>Adjust the context bar.</span></div>`);return;}
    const MAX=150;
    if(all.length>MAX){
      head(`<div class="empty">▦<strong>${all.length} KPIs in scope — too many to graph clearly</strong><span>Set a Department and Function in the context bar to graph their driver hierarchy, or use the List view.</span></div>`);
      return;
    }
    const ids=new Set(all.map(recId));
    // Only bindings between two in-scope KPIs are drawn or changed; links to KPIs outside the scope stay as they are.
    const orig=drv.map(d=>({key:recId(d),id:recId(d),parent:lid(d,F.drv.kpi),child:lid(d,F.drv.driver),dir:d[F.drv.dir],order:d[F.drv.order]}))
                  .filter(e=>ids.has(e.parent)&&ids.has(e.child)&&e.parent!==e.child);
    _hier={head,all,byId:new Map(all.map(k=>[recId(k),k])),orig,edges:orig.map(e=>Object.assign({},e)),history:[],newSeq:0,saving:false,render:hierRender,reload:viewKpiHierarchy};
    hierRender();
  }catch(e){
    console.error('hierarchy',e);
    head(`<div class="empty">⚠<strong>Could not render the hierarchy</strong><span>${esc((e&&e.message)||'Unexpected error')}. Try the List view.</span></div>`);
  }
}
/* _hier is the hierarchy draft of the catalogue view on screen: the Hierarchy graph or the List
   (list:true). Both use the same moves, Undo / Discard and Save; render and reload belong to the view. */
/* Changes in the draft compared with what is saved. */
function hierChanges(){
  if(!_hier)return {upd:[],add:[],del:[]};
  const now=new Map(_hier.edges.filter(e=>e.id).map(e=>[e.id,e]));
  const upd=[],del=[];
  _hier.orig.forEach(o=>{const n=now.get(o.id);if(!n)del.push(o);else if(n.parent!==o.parent||n.child!==o.child)upd.push(n);});
  return {upd,add:_hier.edges.filter(e=>!e.id),del};
}
function hierChangeCount(){const c=hierChanges();return c.upd.length+c.add.length+c.del.length;}
function hierDraftBar(hint){
  const n=hierChangeCount();
  return n?`<div class="hier-draft"><div><strong>Hierarchy draft — not saved</strong><span>${n} change${n===1?'':'s'} · ${hint}, then Save</span></div><div class="hier-draft-actions"><button class="btn sm" onclick="hierUndo()" ${_hier.history.length?'':'disabled'}>↶ Undo</button><button class="btn sm danger" onclick="hierDiscard()">Discard</button><button class="btn sm primary" onclick="once(this,hierSave)">Save changes</button></div></div>`:'';
}
function hierRender(){
  if(!_hier)return;
  const {all,byId,edges}=_hier;
  const wrapEl=document.getElementById('hierWrap');
  const keepScroll=wrapEl?{l:wrapEl.scrollLeft,t:wrapEl.scrollTop}:null;
  const nodeW=196,nodeH=80,hGap=22,vGap=56,pad=14;
  // Children of each KPI, ordered like the List view.
  const kids=new Map();const hasParent=new Set();
  edges.forEach(e=>{if(!kids.has(e.parent))kids.set(e.parent,[]);kids.get(e.parent).push(e);hasParent.add(e.child);});
  kids.forEach(list=>list.sort((a,b)=>kpiTreeCmp(byId.get(a.child),byId.get(b.child))));
  const linked=new Set();edges.forEach(e=>{linked.add(e.parent);linked.add(e.child);});
  let roots=all.filter(k=>linked.has(recId(k))&&!hasParent.has(recId(k))).sort(kpiTreeCmp);
  if(!roots.length&&linked.size)roots=all.filter(k=>linked.has(recId(k))).sort(kpiTreeCmp).slice(0,1); // everything sits in a loop → start somewhere
  // Build box instances. A KPI with two parents is shown under each of them.
  let count=0;
  const build=(id,edgeKey,depth,stack)=>{
    const inst={id,edgeKey,depth,kids:[]};
    if(++count>1500||stack.has(id))return inst;
    stack.add(id);
    (kids.get(id)||[]).forEach(e=>inst.kids.push(build(e.child,e.key,depth+1,stack)));
    stack.delete(id);
    return inst;
  };
  const trees=roots.map(r=>build(recId(r),null,0,new Set()));
  // Tidy layout: a parent sits centred over the total width of its children.
  const widthOf=n=>n.w!=null?n.w:(n.w=n.kids.length?Math.max(nodeW,n.kids.reduce((s,k)=>s+widthOf(k),0)+hGap*(n.kids.length-1)):nodeW);
  const boxes=[],lines=[];let maxDepth=0;
  const place=(n,left)=>{
    const w=widthOf(n),x=left+(w-nodeW)/2,y=pad+n.depth*(nodeH+vGap);
    n.x=x;n.y=y;maxDepth=Math.max(maxDepth,n.depth);boxes.push(n);
    let cx=left+(w-(n.kids.reduce((s,k)=>s+widthOf(k),0)+hGap*Math.max(0,n.kids.length-1)))/2;
    n.kids.forEach(k=>{place(k,cx);lines.push({p:n,c:k});cx+=widthOf(k)+hGap;});
  };
  let left=pad;trees.forEach(t=>{place(t,left);left+=widthOf(t)+hGap*2;});
  const treeW=Math.max(560,left-hGap*2+pad),treeH=trees.length?pad*2+(maxDepth+1)*nodeH+maxDepth*vGap:0;
  const edgeByKey=new Map(edges.map(e=>[e.key,e]));
  const boxHtml=(n,loose)=>{
    const k=byId.get(n.id),t=k[F.kpi.ktype],tcls=kpiTreeTypeClass(t);
    const proc=lnm(k,F.kpi.process)||refName(T.process,lid(k,F.kpi.process));
    const tip=esc(nameOf(T.kpi,k)+(k[F.kpi.code]?'  ·  '+k[F.kpi.code]:'')+(proc?'  ·  '+proc:''));
    const style=loose?'':`left:${n.x}px;top:${n.y}px;`;
    return `<div class="hier-node ${tcls}${loose?' is-loose':''}" role="button" tabindex="0" draggable="${_hier.saving?'false':'true'}" data-kpi-id="${n.id}" data-edge="${n.edgeKey||''}" title="${tip}" style="${style}width:${nodeW}px;height:${nodeH}px" onclick="hierNodeClick(event,'${n.id}')" ondblclick="hierNodeDblClick(event,'${n.id}')" ondragstart="hierDnDStart(event)" ondragend="hierDnDEnd(event)" ondragover="hierDnDOver(event)" ondragleave="hierDnDLeave(event)" ondrop="hierDnDDrop(event)">
      <div class="hn-top"><span class="hn-layer hl-${Math.min(n.depth+1,6)}" title="${loose?'Not linked yet — top level on its own':'Level in the Parent → Child tree'}">Layer ${n.depth+1}</span><span class="kpitree-badge ${tcls}">${esc(CH.kpiType[t]||'Unspecified')}</span></div>
      <strong>${esc(nameOf(T.kpi,k))}</strong>
      <small>${esc(k[F.kpi.code]||'—')}${proc?' · '+esc(proc):''}</small>
    </div>`;
  };
  const lineSvg=lines.map(({p,c})=>{
    const e=edgeByKey.get(c.edgeKey)||{};
    const neg=e.dir!=null&&e.dir!==1;
    const sx=p.x+nodeW/2,sy=p.y+nodeH,tx=c.x+nodeW/2,ty=c.y,my=sy+vGap/2;
    const tip=(neg?'Negative':'Positive')+' driver'+(SHOW_INV_ORDER?' · investigation order '+(e.order||'—'):'');
    return `<g class="hier-edge-group" data-driver="${c.id}" data-target="${p.id}"><path class="${neg?'edge-neg':'edge-pos'}" d="M ${sx} ${sy} V ${my} H ${tx} V ${ty}" fill="none" stroke-width="1.6"><title>${esc(tip)}</title></path>${SHOW_INV_ORDER&&e.order?`<circle cx="${tx}" cy="${ty-9}" r="7.5" fill="${neg?'#ef4444':'#10b981'}"><title>${esc(tip)}</title></circle><text class="edge-badge" x="${tx}" y="${ty-6}" text-anchor="middle">${e.order}</text>`:''}</g>`;
  }).join('');
  const loose=all.filter(k=>!linked.has(recId(k))).sort(kpiTreeCmp);
  _hierEdgesData=edges.map(e=>({driver:e.child,target:e.parent}));
  const draftBar=hierDraftBar('drag boxes to rearrange');
  const rootZone=`<div class="hier-root-zone" ondragover="hierDnDOver(event)" ondragleave="hierDnDLeave(event)" ondrop="hierDnDDrop(event)">Drop here to make a KPI top level (Layer 1)</div>`;
  const tree=trees.length?`<div class="hier-graph" style="width:${treeW}px;height:${treeH}px"><svg class="hier-edges" width="${treeW}" height="${treeH}">${lineSvg}</svg>${boxes.map(b=>boxHtml(b,false)).join('')}</div>`
    :`<div class="inline-note">No parent → child links yet. Drag one KPI onto another below to link them, or bind a Driver KPI from a KPI's <b>Drivers</b> tab.</div>`;
  const looseHtml=loose.length?`<div class="hier-loose"><div class="hier-loose-head">Not linked yet <em>${loose.length}</em><span>drag one onto a box above to make it that KPI's child</span></div><div class="hier-loose-grid">${loose.map(k=>boxHtml({id:recId(k),edgeKey:null,depth:0},true)).join('')}</div></div>`:'';
  _hier.head(draftBar+`<div class="hier-wrap" id="hierWrap" onmousedown="hierDragStart(event)" onclick="clearHierFocusIfBackground(event)">${rootZone}${tree}${looseHtml}</div>
    <div class="hier-legend"><span><i style="background:#10b981"></i>Positive driver</span><span><i style="background:#ef4444"></i>Negative driver</span><span>Layer = level in the Parent → Child tree${SHOW_INV_ORDER?' · number = investigation order':''}</span><span>Drag a box onto another to make it a child, or onto its top edge to put it above · a KPI moves with its children</span><span>Click to focus its chain · double-click to open</span></div>`);
  const w2=document.getElementById('hierWrap');
  if(w2&&keepScroll){w2.style.scrollBehavior='auto';w2.scrollLeft=keepScroll.l;w2.scrollTop=keepScroll.t;w2.style.scrollBehavior='';}
}
/* ---- drag & drop ---- */
let _hierDnD=null;
function hierDnDStart(e){
  const el=e.currentTarget;if(!_hier||_hier.saving){e.preventDefault();return;}
  _hierDnD={id:el.dataset.kpiId,edgeKey:el.dataset.edge||null};
  try{e.dataTransfer.effectAllowed='move';e.dataTransfer.setData('text/plain',_hierDnD.id);}catch(x){}
  el.classList.add('is-dragging');
}
function hierDnDEnd(e){
  e.currentTarget.classList.remove('is-dragging');
  document.querySelectorAll('.drop-above,.drop-child,.drop-root').forEach(x=>x.classList.remove('drop-above','drop-child','drop-root'));
  _hierDnD=null;
}
function hierDropMode(e,el){
  if(el.classList.contains('hier-root-zone'))return 'root';
  if(el.classList.contains('is-loose'))return null; // an unlinked box is not a target
  const r=el.getBoundingClientRect();
  return (e.clientY-r.top)<r.height*0.35?'above':'child';
}
function hierDnDOver(e){
  if(!_hierDnD)return;
  const el=e.currentTarget,mode=hierDropMode(e,el);
  if(!mode||el.dataset.kpiId===_hierDnD.id)return;
  e.preventDefault();
  try{e.dataTransfer.dropEffect='move';}catch(x){}
  el.classList.toggle('drop-above',mode==='above');el.classList.toggle('drop-child',mode==='child');el.classList.toggle('drop-root',mode==='root');
}
function hierDnDLeave(e){e.currentTarget.classList.remove('drop-above','drop-child','drop-root');}
function hierDnDDrop(e){
  e.preventDefault();e.stopPropagation();
  const el=e.currentTarget,mode=hierDropMode(e,el),src=_hierDnD;
  el.classList.remove('drop-above','drop-child','drop-root');
  _hierDnD=null;
  if(!src||!mode)return;
  hierMove(src.id,src.edgeKey,mode,el.dataset.kpiId||null,el.dataset.edge||null);
}
/* Every KPI below id in the draft. */
function hierDescendants(id){
  const out=new Set(),q=[id];
  while(q.length){const n=q.shift();_hier.edges.forEach(e=>{if(e.parent===n&&!out.has(e.child)){out.add(e.child);q.push(e.child);}});}
  return out;
}
function hierHasCycle(){
  const kids=new Map();_hier.edges.forEach(e=>{(kids.get(e.parent)||kids.set(e.parent,[]).get(e.parent)).push(e.child);});
  const state=new Map();
  const visit=n=>{state.set(n,1);for(const c of kids.get(n)||[]){const s=state.get(c);if(s===1)return true;if(!s&&visit(c))return true;}state.set(n,2);return false;};
  for(const n of kids.keys())if(!state.get(n)&&visit(n))return true;
  return false;
}
/* Move KPI x (shown through its parent link xKey) — mode: child | above | root — relative to KPI y (shown through yKey). */
function hierMove(x,xKey,mode,y,yKey){
  if(!_hier||(mode!=='root'&&(!y||y===x)))return;
  const name=id=>nameOf(T.kpi,_hier.byId.get(id));
  if(mode!=='root'&&hierDescendants(x).has(y)){toast('Not moved',`${name(y)} is already under ${name(x)} — a KPI cannot sit below its own child`,true);return;}
  const before=JSON.stringify(_hier.edges);
  const edges=_hier.edges,find=k=>k?edges.find(e=>e.key===k):null;
  const ex=find(xKey);
  const drop=e=>{const i=edges.indexOf(e);if(i>=0)edges.splice(i,1);};
  const link=(parent,child,reuse)=>{
    const dup=edges.find(e=>e!==reuse&&e.parent===parent&&e.child===child);
    if(dup){if(reuse)drop(reuse);return;}
    if(reuse){reuse.parent=parent;reuse.child=child;}
    else edges.push({key:'new'+(++_hier.newSeq),id:null,parent,child,dir:1,order:null});
  };
  if(mode==='root'){ if(ex)drop(ex); else return; }
  else if(mode==='child'){ link(y,x,ex); }
  else { // above: x takes y's place, y becomes x's child
    const ey=find(yKey);
    if(ey&&ey.parent===x)return; // already directly above
    if(ey)link(ey.parent,x,ey);
    link(x,y,ex&&edges.includes(ex)?ex:null);
  }
  // Links the move added or changed may only join KPIs; links that were already there are left alone (Bug 86207).
  const was=new Map(JSON.parse(before).map(e=>[e.key,e]));
  const changed=edges.filter(e=>{const o=was.get(e.key);return !o||o.parent!==e.parent||o.child!==e.child;});
  const raw=changed.flatMap(e=>[e.parent,e.child]).find(k=>kpiRecType(_hier.byId.get(k))===REC_DATA);
  if(raw){_hier.edges=JSON.parse(before);toast(DATA_TITLE,dataRefusal(name(raw)),true);return;}
  if(hierHasCycle()){_hier.edges=JSON.parse(before);toast('Not moved','That move would make a loop in the hierarchy',true);return;}
  if(JSON.stringify(_hier.edges)===before)return;
  _hier.history.push(before);
  _hier.render();
}
function hierUndo(){if(!_hier||!_hier.history.length)return;_hier.edges=JSON.parse(_hier.history.pop());_hier.render();}
function hierDiscard(){if(!_hier)return;_hier.edges=_hier.orig.map(e=>Object.assign({},e));_hier.history=[];_hier.render();}
async function hierSave(){
  if(!_hier||_hier.saving)return;
  const {upd,add,del}=hierChanges();
  if(!upd.length&&!add.length&&!del.length)return;
  _hier.saving=true;
  let failed=0,firstErr='';
  const run=async fn=>{try{await fn();}catch(e){failed++;if(!firstErr)firstErr=(e&&e.message)||'';}};
  for(const e of upd) await run(()=>U(T.driver,e.id,Object.assign(B(T.driver,F.drv.kpi,T.kpi,e.parent),B(T.driver,F.drv.driver,T.kpi,e.child))));
  for(const e of add) await run(()=>{const p={[F.drv.dir]:e.dir||1};Object.assign(p,B(T.driver,F.drv.kpi,T.kpi,e.parent),B(T.driver,F.drv.driver,T.kpi,e.child));return C(T.driver,p);});
  for(const e of del) await run(()=>D(T.driver,e.id));
   memoForget(_kcatCache);memoForget(_bindCache);
  if(failed)toast('Some changes failed',`${failed} change(s) were not saved${firstErr?' — '+firstErr:''}. The saved hierarchy is shown again.`,true);
  else toast('Saved','Hierarchy updated');
  const reload=_hier.reload;
  _hier=null;
  await reload();
}
/* Single click = focus/fade the selected KPI's related chain; double click = open it (existing behavior) */
let _hierClickTimer=null,_hierFocusId=null,_hierEdgesData=[];
function hierNodeClick(e,id){
  e.stopPropagation();
  if(_hierClickTimer){clearTimeout(_hierClickTimer);_hierClickTimer=null;}
  _hierClickTimer=setTimeout(()=>{toggleHierFocus(id);_hierClickTimer=null;},240);
}
function hierNodeDblClick(e,id){
  e.stopPropagation();
  if(_hierClickTimer){clearTimeout(_hierClickTimer);_hierClickTimer=null;}
  go('#/setup/kpis/'+id);
}
function toggleHierFocus(id){
  _hierFocusId=(_hierFocusId===id)?null:id;
  applyHierFocusStyles();
}
function clearHierFocusIfBackground(e){
  if(_hierWasDragging){_hierWasDragging=false;return;}
  if(e.target.closest('.hier-node'))return;
  if(_hierFocusId){_hierFocusId=null;applyHierFocusStyles();}
}
function applyHierFocusStyles(){
  const nodes=document.querySelectorAll('.hier-node');
  const edgeGroups=document.querySelectorAll('.hier-edge-group');
  if(!_hierFocusId){
    nodes.forEach(n=>n.classList.remove('hier-faded','hier-focused','hier-related'));
    edgeGroups.forEach(g=>g.classList.remove('hier-faded','hier-active'));
    return;
  }
  const related=new Set([_hierFocusId]);
  _hierEdgesData.forEach(e=>{
    if(e.driver===_hierFocusId)related.add(e.target);
    if(e.target===_hierFocusId)related.add(e.driver);
  });
  nodes.forEach(n=>{
    const id=n.dataset.kpiId;
    n.classList.remove('hier-faded','hier-focused','hier-related');
    if(id===_hierFocusId)n.classList.add('hier-focused');
    else if(related.has(id))n.classList.add('hier-related');
    else n.classList.add('hier-faded');
  });
  edgeGroups.forEach(g=>{
    const d=g.dataset.driver,t=g.dataset.target;
    g.classList.remove('hier-faded','hier-active');
    if(d===_hierFocusId||t===_hierFocusId)g.classList.add('hier-active');
    else g.classList.add('hier-faded');
  });
}
/* Pan the hierarchy graph by click-dragging the background (scrollbars cover the rest) */
let _hierDrag=null,_hierWasDragging=false;
function hierDragStart(e){
  if(e.target.closest('.hier-node')||e.target.closest('button'))return; // let clicks on nodes/buttons through
  const el=e.currentTarget;
  _hierDrag={el,x:e.pageX,y:e.pageY,sl:el.scrollLeft,st:el.scrollTop};
  _hierWasDragging=false;
  el.classList.add('dragging');
  e.preventDefault();
}
document.addEventListener('mousemove',e=>{
  if(!_hierDrag)return;
  const dx=e.pageX-_hierDrag.x, dy=e.pageY-_hierDrag.y;
  if(Math.abs(dx)>3||Math.abs(dy)>3)_hierWasDragging=true;
  _hierDrag.el.scrollLeft=_hierDrag.sl-dx;
  _hierDrag.el.scrollTop=_hierDrag.st-dy;
});
document.addEventListener('mouseup',()=>{ if(_hierDrag){_hierDrag.el.classList.remove('dragging');_hierDrag=null;} });
async function viewKpi(id){
  loading();
  const k=await G(T.kpi,id);if(!k){$('#view').innerHTML='<div class="empty">Not found</div>';return;}
  const [drivers,paths,rules,cross]=await Promise.all([
    L(T.driver,{filter:`_${F.drv.kpi}_value eq ${id}`,orderby:DRIVER_SORT}),
    L(T.path,{filter:`_${F.path.kpi}_value eq ${id}`,orderby:F.path.seq}),
    SHOW_THRESHOLDS?L(T.rule,{filter:`_${F.rul.kpi}_value eq ${id}`}):Promise.resolve([]),
    L(T.crossfn,{filter:`_${F.cf.kpi}_value eq ${id}`})
  ]);
  const st=fv(k,F.kpi.status);
  const kEdit=Object.assign({__id:id},k);
  const isData=kpiRecType(k)===REC_DATA;   // Data records do not show KPI-only fields
  $('#view').innerHTML=`<button class="back" onclick="go('#/setup/kpis')">← Back to KPI Catalogue</button>
    <div class="record-head"><div><div class="eyebrow">${isData?'Data':'KPI'}</div><h1>${esc(nameOf(T.kpi,k))}</h1>
      <span class="mono">${esc(k[F.kpi.ctx]||'')}</span> &nbsp; ${recTypePill(k)} ${statusBadge(st)}</div>
      <div class="head-actions"><button class="btn" onclick="editKpi('${id}')">Edit</button></div></div>
    <div class="overview-grid" style="margin-top:16px">
      <div class="surface"><h3>Identity &amp; Formula</h3><dl class="details">
        <dt>KPI Code</dt><dd class="mono">${esc(k[F.kpi.code]||'—')}</dd><dt>Record Type</dt><dd>${CH.recordType[kpiRecType(k)]}</dd>${isData?'':`<dt>KPI Type</dt><dd>${esc(fv(k,F.kpi.ktype)||'—')}</dd>`}<dt>Polarity</dt><dd>${esc(fv(k,F.kpi.pol)||'—')}</dd>
        <dt>Unit</dt><dd>${esc(fv(k,F.kpi.unit)||'—')}</dd>${isData?'':`<dt>Formula</dt><dd>${esc(k[F.kpi.formula]||'—')}</dd>`}
        ${SHOW_THRESHOLDS?`<dt>Threshold</dt><dd>${esc(fv(k,F.kpi.sev)||'—')}</dd>`:''}<dt>Source</dt><dd>${esc(fv(k,F.kpi.src)||'—')}</dd></dl></div>
      <div class="surface"><h3>${SHOW_RACI?'Scope &amp; RACI':'Scope'}</h3><dl class="details">
        <dt>Department</dt><dd>${esc(lnm(k,F.kpi.dept))}</dd><dt>Function</dt><dd>${esc(lnm(k,F.kpi.func))}</dd><dt>Process</dt><dd>${esc(lnm(k,F.kpi.process)||'—')}</dd>
        ${SHOW_RACI?`<dt>Owner (R)</dt><dd>${esc(lnm(k,F.kpi.owner)||'—')}</dd><dt>Function Owner (A)</dt><dd>${esc(lnm(k,F.kpi.fowner)||'—')}</dd>`:''}</dl></div></div>
    <div class="surface"><h3>Measurement</h3><dl class="details">
        <dt>Source System</dt><dd>${esc(fv(k,F.kpi.src)||'—')}</dd><dt>Data Source (Fact)</dt><dd>${esc(k[F.kpi.dsfact]||'—')}</dd>
        <dt>Refresh Frequency</dt><dd>${esc(fv(k,F.kpi.ref)||'—')}</dd><dt>Measurement Frequency</dt><dd>${esc(fv(k,F.kpi.mfreq)||'—')}</dd>
        <dt>Tech Owner</dt><dd>${esc(fv(k,F.kpi.tech)||'—')}</dd><dt>Data Owner</dt><dd>${esc(lnm(k,F.kpi.dataowner)||'—')}</dd>
        <dt>Region</dt><dd>${esc(fv(k,F.kpi.region)||'—')}</dd><dt>KPI Level</dt><dd>${esc(fv(k,F.kpi.level)||'—')}</dd>
        <dt>PM Handoff</dt><dd>${esc(fv(k,F.kpi.pm)||'—')}</dd></dl></div>
    <div class="surface"><h3>Driver Bindings${SHOW_INV_ORDER?' (investigation order)':''}</h3>${drivers.length?`<div class="table-wrap"><table><thead><tr>${SHOW_INV_ORDER?'<th>#</th>':''}<th>Driver KPI</th><th>Impact</th><th>Weight</th><th>Note</th></tr></thead><tbody>`+drivers.map(d=>`<tr>${SHOW_INV_ORDER?`<td class="mono">${d[F.drv.order]||''}</td>`:''}<td><strong>${esc(lnm(d,F.drv.driver))}</strong></td><td>${esc(fv(d,F.drv.dir)||'—')}</td><td>${d[F.drv.weight]!=null?esc(d[F.drv.weight])+'%':'—'}</td><td>${esc(d[F.drv.desc]||'—')}</td></tr>`).join('')+`</tbody></table></div>`:'<p style="font-size:11px;color:var(--text-muted)">No drivers bound.</p>'}</div>
    <div class="overview-grid"><div class="surface"><h3>Process Path</h3><div class="path-flow">${paths.length?paths.map(p=>`<span class="chip">${esc(lnm(p,F.path.process))}</span>`).join('<span style="color:var(--text-faint)">→</span>'):'<span style="font-size:11px;color:var(--text-muted)">No path.</span>'}</div></div>
      <div class="surface"><h3>Cross-Function</h3>${cross.length?cross.map(c=>`<span class="chip">${esc(lnm(c,F.cf.role))} · ${esc(lnm(c,F.cf.func))}</span>`).join(''):'<span style="font-size:11px;color:var(--text-muted)">None.</span>'}</div></div>
    ${SHOW_THRESHOLDS?`<div class="surface"><h3>Decision Rules</h3>${rules.length?`<div class="table-wrap"><table><thead><tr><th>Rule</th><th>Condition</th><th>Action</th><th>Owner</th><th>Due</th></tr></thead><tbody>`+rules.map(r=>`<tr><td><strong>${esc(r[F.rul.name])}</strong></td><td>${esc(fv(r,F.rul.op)||'')} ${r[F.rul.val]!=null?esc(r[F.rul.val]):''}${r[F.rul.dur]?' · '+esc(r[F.rul.dur]):''}</td><td>${esc(fv(r,F.rul.action)||'—')}</td><td>${esc(lnm(r,F.rul.owner)||'—')}</td><td>${r[F.rul.due]!=null?esc(r[F.rul.due])+'d':'—'}</td></tr>`).join('')+`</tbody></table></div>`:'<p style="font-size:11px;color:var(--text-muted)">No decision rules.</p>'}</div>`:''}`;
}
/* BI Review was removed from BTM: no submit, review, approve or reject actions. Stored BI fields
   (review date / comment, Pending BI Review status) are kept until their disposition is confirmed. */
/* ---- KPI builder: author-stage fields ---- */
const KREQ = {  // mandatory at author stage (★M, User-screen) — role lookups excluded
  identity:[['k_name','KPI Name'],['k_bname','KPI Business Name'],['k_def','Business Definition'],['k_rtype','Record Type'],['k_ktype','KPI Type'],['k_pol','Polarity']],
  process:[['k_proc','Primary Process']],
  formula:[['k_formula','KPI Formula'],['k_unit','Unit of Measure'],['k_agg','Aggregation Rule']],
  thresholds:[['k_sev','Threshold Severity']]
};
// A Data record (Record Type = Data) needs only: KPI Name, Business Name, Polarity, Primary Process,
// Unit of Measure and Aggregation Rule (Department / Function come from the scope).
// These KPI-only fields are hidden for it, not validated, and cleared on save:
const KDATA_HIDDEN=new Set(['k_def','k_ktype','k_formula']);
const kpiOnlyFields=()=>[F.kpi.def,F.kpi.ktype,F.kpi.formula];
const KTABS=['Identity','Scope','Process & Paths','Formula','Thresholds & Rules','RACI','Drivers','Cross-Function'];
// RACI is hidden until the org design is finalised. Step numbers stay fixed, and role values already on a KPI are kept on save.
const SHOW_RACI=false;
// Thresholds & Decision Rules are hidden from the KPI builder the same way (SHOW_THRESHOLDS, declared with the Excel code). Existing severity and rules are kept on save.
const KSTEPS=KTABS.map((n,i)=>({n,step:i+1})).filter(t=>(SHOW_RACI||t.n!=='RACI')&&(SHOW_THRESHOLDS||t.n!=='Thresholds & Rules'));
// A Data record has no driver bindings, so its builder has no Drivers step.
const kpiSteps=isData=>isData?KSTEPS.filter(t=>t.n!=='Drivers'):KSTEPS;
const reqTabOf={k_name:1,k_bname:1,k_def:1,k_rtype:1,k_ktype:1,k_pol:1,k_proc:3,k_formula:4,k_unit:4,k_agg:4,k_sev:5};


const KDEFAULTS=()=>{const o={};o[F.kpi.rtype]=REC_KPI;o[F.kpi.ktype]=620930000;o[F.kpi.pol]=1;o[F.kpi.unit]=1;o[F.kpi.agg]=989230000;if(SHOW_THRESHOLDS)o[F.kpi.sev]=2;return o;};
function newKpi(){
  if(!APP.ctx.dept||!APP.ctx.func){toast('Pick scope first','Set Department and Function in the context bar before creating a KPI',true);return;}
  APP._kediting=''; APP._kstep=1;
  APP._kdraft=Object.assign(KDEFAULTS(),{ __drivers:[],__paths:[],__cross:[],__rules:[] });
  kpiBuilder();
}
async function editKpi(id){
  const k=await G(T.kpi,id); if(!k){toast('Not found','',true);return;}
  const d={ __drivers:[],__paths:[],__cross:[],__rules:[] };
  Object.assign(d, KDEFAULTS());  // defaults underneath, so unset choices are still valid/editable
  // scalar + choice fields
  ['rtype','ktype','pol','level','region','unit','agg','sev','src','ref','mfreq','tech'].forEach(f=>{ if(k[F.kpi[f]]!==undefined&&k[F.kpi[f]]!==null)d[F.kpi[f]]=k[F.kpi[f]]; });
  [PRIMARY[T.kpi],F.kpi.code,F.kpi.bname,F.kpi.def,F.kpi.formula,F.kpi.num,F.kpi.den,F.kpi.inv,F.kpi.dsfact].forEach(f=>{ if(k[f]!=null)d[f]=k[f]; });
  // lookups
  d.__proc=lid(k,F.kpi.process)||''; d.__section=lid(k,F.kpi.section)||''; d.__dept=lid(k,F.kpi.dept)||''; d.__func=lid(k,F.kpi.func)||'';
  d.__owner=lid(k,F.kpi.owner)||''; d.__fowner=lid(k,F.kpi.fowner)||''; d.__aowner=lid(k,F.kpi.aowner)||''; d.__eowner=lid(k,F.kpi.eowner)||''; d.__dataowner=lid(k,F.kpi.dataowner)||'';
  // existing children
  const [drv,pth,crf,rul]=await Promise.all([
    L(T.driver,{filter:`_${F.drv.kpi}_value eq ${id}`,orderby:DRIVER_SORT}),
    L(T.path,{filter:`_${F.path.kpi}_value eq ${id}`,orderby:F.path.seq}),
    L(T.crossfn,{filter:`_${F.cf.kpi}_value eq ${id}`}),
    SHOW_THRESHOLDS?L(T.rule,{filter:`_${F.rul.kpi}_value eq ${id}`}):Promise.resolve([]) ]);
  d.__drivers=drv.map(x=>({__id:recId(x),driver:lid(x,F.drv.driver),driverName:lnm(x,F.drv.driver),dir:x[F.drv.dir],weight:x[F.drv.weight],order:x[F.drv.order],desc:x[F.drv.desc]||''}));
  d.__paths=pth.map(x=>({__id:recId(x),type:x[F.path.type],process:lid(x,F.path.process),processName:lnm(x,F.path.process),seq:x[F.path.seq]}));
  d.__cross=crf.map(x=>({__id:recId(x),role:lid(x,F.cf.role),roleName:lnm(x,F.cf.role),func:lid(x,F.cf.func),funcName:lnm(x,F.cf.func),type:x[F.cf.type]||''}));
  d.__rules=rul.map(x=>({__id:recId(x),name:x[F.rul.name],op:x[F.rul.op],val:x[F.rul.val],dur:x[F.rul.dur],action:x[F.rul.action],owner:lid(x,F.rul.owner),ownerName:lnm(x,F.rul.owner),due:x[F.rul.due],esccond:x[F.rul.esccond]||'',escowner:lid(x,F.rul.escowner),appr:!!x[F.rul.appr]}));
  APP._kediting=id; APP._kstep=1; APP._kdraft=d; kpiBuilder();
}

function fieldSel(id,map,val,req){return `<div class="field"><span>${id}</span></div>`;}
function kpiBuilder(){
  const id=APP._kediting||''; APP._kdraft=APP._kdraft||{__drivers:[],__paths:[],__cross:[],__rules:[]};
  const d=APP._kdraft;
  const isData=+d[F.kpi.rtype]===REC_DATA;   // Data records: KPI-only fields (KDATA_HIDDEN) and the Drivers step are not shown
  const steps=kpiSteps(isData);
  if(!steps.some(t=>t.step===APP._kstep))APP._kstep=1;   // e.g. on Drivers when the record became Data
  const step=APP._kstep||1;
  const g=(f,fb)=>d[f]!==undefined&&d[f]!==null?d[f]:fb;
  const kdept=id?(d.__dept||APP.ctx.dept):APP.ctx.dept; const kfunc=id?(d.__func||APP.ctx.func):APP.ctx.func;
  const bar=steps.map((t,i)=>`<button class="${step===t.step?'active':(step>t.step?'done':'')}" onclick="APP._kstep=${t.step};rebuildKpi()"><span>${i+1}</span>${t.n}</button>`).join('');
  const pos=steps.findIndex(t=>t.step===step); const prev=steps[pos-1], next=steps[pos+1];
  const M='<b>*</b>';
  let f='';
  if(step===1) f=`<div class="form-grid">
    <div class="field wide"><span>KPI Name ${M}</span><input id="k_name" value="${esc(g(PRIMARY[T.kpi],'')||'')}"></div>
    <div class="field wide"><span>KPI Business Name ${M}</span><input id="k_bname" value="${esc(g(F.kpi.bname,'')||'')}"></div>
    ${isData?'':`<div class="field wide"><span>Business Definition ${M}</span><textarea id="k_def">${esc(g(F.kpi.def,'')||'')}</textarea></div>`}
    <div class="field"><span>Record Type ${M}</span><select id="k_rtype" onchange="rebuildKpi()">${selOpts(CH.recordType,g(F.kpi.rtype,REC_KPI))}</select><small class="field-hint">Choose <strong>Data</strong> if it is not a KPI type (a raw figure, count or input value).</small></div>
    ${isData?'':`<div class="field"><span>KPI Type ${M}</span><select id="k_ktype">${selOpts(CH.kpiType,g(F.kpi.ktype,620930000))}</select></div>`}
    <div class="field"><span>Polarity ${M}</span><select id="k_pol">${selOpts(CH.polarity,g(F.kpi.pol,1))}</select></div></div>
    <div class="inline-note">KPI Code &amp; Context ID are generated on save.</div>`;
  else if(step===2) f=`<div class="form-grid">
    <div class="field"><span>Department</span><select id="k_dept" disabled>${refOpts(T.dept,id?(d.__dept||APP.ctx.dept):APP.ctx.dept)}</select></div>
    <div class="field"><span>Function</span><select id="k_func" disabled>${refOpts(T.func,id?(d.__func||APP.ctx.func):APP.ctx.func)}</select></div>
    <div class="field wide"><span>Section <small style="color:var(--text-muted)">(optional)</small></span><select id="k_section"><option value="">— none —</option>${refOpts(T.section,d.__section||'')}</select></div></div>
    <div class="inline-note">Department &amp; Function are inherited from the context bar and locked. Sector is derived automatically.</div>`;
  else if(step===3) f=`<div class="form-grid"><div class="field wide"><span>Primary Process ${M} <small style="color:var(--text-muted)">(this KPI\u2019s department &amp; function)</small></span><select id="k_proc" onchange="rebuildKpi()"><option value="">— select —</option>${procOptsFiltered(kdept,kfunc,d.__proc||'',false,'')}</select></div></div>${kpiNoProcNote(kdept,kfunc)}`
    + relatedSection('paths','Process Paths',['Type','Process','Seq'],d.__paths.map(p=>[CH.pathType[p.type]||'—',p.processName||refName(T.process,p.process),p.seq]),
      `<select id="pa_type">${selOpts(CH.pathType,1)}</select><select id="pa_proc"><option value="">Process…</option>${procOptsFiltered(kdept,kfunc,'',false,d.__proc||'',d.__paths.map(p=>p.process))}</select><input id="pa_seq" type="number" placeholder="Seq" style="max-width:80px"><button class="btn sm primary" onclick="addPath()">Add</button>`);
  else if(step===4) f=`<div class="form-grid">
    ${isData?'':`<div class="field wide"><span>KPI Formula (business expression) ${M}</span><textarea id="k_formula" placeholder="e.g. Booked Patients / Total Leads × 100">${esc(g(F.kpi.formula,'')||'')}</textarea></div>`}
    <div class="field"><span>Unit of Measure ${M}</span><select id="k_unit" onchange="rebuildKpi()">${selOpts(CH.unit,g(F.kpi.unit,1))}</select></div>
    <div class="field"><span>Aggregation Rule ${M}</span><select id="k_agg">${selOpts(CH.aggRule,g(F.kpi.agg,989230000))}</select></div>
    ${(+g(F.kpi.unit,1)===7)?`<div class="field"><span>Numerator Measure</span><input id="k_num" value="${esc(g(F.kpi.num,'')||'')}"></div>
    <div class="field"><span>Denominator Measure</span><input id="k_den" value="${esc(g(F.kpi.den,'')||'')}"></div>`:''}</div>
    <div class="inline-note">Business formula only — no DAX. Numerator / Denominator appear when Unit = Ratio.</div>`;
  else if(step===5) f=`<div class="form-grid">
    <div class="field"><span>Threshold Severity ${M}</span><select id="k_sev">${selOpts(CH.thresholdSev,g(F.kpi.sev,2))}</select></div>
    <div class="field wide"><span>Investigation Steps</span><textarea id="k_inv">${esc(g(F.kpi.inv,'')||'')}</textarea></div></div>`
    + relatedSection('rules','Decision Rules',['Rule','Condition','Action','Due'],d.__rules.map(r=>[r.name,(CH.condOperator[r.op]||'')+' '+r.val+(r.dur?(' · '+r.dur):''),CH.actionType[r.action]||'',r.due+'d']),
      `<input id="ru_name" placeholder="Rule name *" style="max-width:150px"><select id="ru_op">${selOpts(CH.condOperator,1)}</select><input id="ru_val" type="number" placeholder="Value *" style="max-width:90px"><input id="ru_dur" placeholder="Duration *" style="max-width:120px"><select id="ru_action">${selOpts(CH.actionType,1)}</select><select id="ru_owner"><option value="">Action owner…</option>${refOpts(T.role,'')}</select><input id="ru_due" type="number" placeholder="Due days *" style="max-width:90px"><label class="chk"><input type="checkbox" id="ru_appr"> Approval</label><button class="btn sm primary" onclick="addRule()">Add</button>`);
  else if(step===6) f=`<div class="form-grid">
    <div class="field"><span>KPI Owner Role — R</span><select id="k_owner"><option value="">—</option>${refOpts(T.role,d.__owner||'')}</select></div>
    <div class="field"><span>Function Owner — A</span><select id="k_fowner"><option value="">—</option>${refOpts(T.role,d.__fowner||'')}</select></div>
    <div class="field"><span>Action Owner — C</span><select id="k_aowner"><option value="">—</option>${refOpts(T.role,d.__aowner||'')}</select></div>
    <div class="field"><span>Escalation Owner — I</span><select id="k_eowner"><option value="">—</option>${refOpts(T.role,d.__eowner||'')}</select></div>
    <div class="field"><span>Data Owner</span><select id="k_dataowner"><option value="">—</option>${refOpts(T.role,d.__dataowner||'')}</select></div></div>
    <div class="inline-note">RACI role assignments are optional.</div>`;
  else if(step===7) f=relatedSection('drivers','Driver Bindings',['Driver KPI','Impact','Weight',...(SHOW_INV_ORDER?['Order']:[])],d.__drivers.map(x=>[x.driverName||refName(T.kpi,x.driver),CH.impactDir[x.dir]||'',(x.weight!=null?x.weight+'%':''),...(SHOW_INV_ORDER?[x.order]:[])]),
      `<select id="dr_kpi"><option value="">Driver KPI (same dept)…</option>${kpiDriverOpts(kdept,'',APP._kediting,d.__drivers.map(x=>x.driver))}</select><select id="dr_dir">${selOpts(CH.impactDir,1)}</select><input id="dr_weight" type="number" placeholder="Weight % (optional)" style="max-width:150px">${SHOW_INV_ORDER?'<input id="dr_order" type="number" placeholder="Order" style="max-width:80px">':''}<input id="dr_desc" placeholder="Relationship (optional)" style="max-width:180px"><button class="btn sm primary" onclick="once(this,addDriver)">Add</button>`);
  else f=relatedSection('cross','Cross-Function Contributors',['Role','Function','Contribution'],d.__cross.map(x=>[x.roleName||refName(T.role,x.role),x.funcName||refName(T.func,x.func),x.type||'—']),
      `<select id="cf_role"><option value="">Role…</option>${refOpts(T.role,'')}</select><select id="cf_func"><option value="">Contributing function…</option>${refOpts(T.func,'')}</select><input id="cf_type" placeholder="How they contribute" style="max-width:180px"><button class="btn sm primary" onclick="addCross()">Add</button>`);
  drawer(id?('Edit KPI \u2014 '+(g(PRIMARY[T.kpi],'')||'')):'New KPI','Department & Function inherited from the context bar. Add related records on any tab — no need to save first.',
    `${id?`<div class="kpi-editing-banner">Editing KPI: <strong>${esc(g(PRIMARY[T.kpi],'')||'(unnamed)')}</strong>${g(F.kpi.code,'')?`<span class="mono">${esc(g(F.kpi.code,''))}</span>`:''}</div>`:''}<div class="steps">${bar}</div><div id="kstep-body">${f}</div>
     <div class="form-actions"><button class="btn" ${prev?'':'disabled'} onclick="APP._kstep=${prev?prev.step:step};rebuildKpi()">← Back</button>
     <div style="display:flex;gap:8px">${next?`<button class="btn" onclick="APP._kstep=${next.step};rebuildKpi()">Next →</button>`:''}<button class="btn primary" onclick="once(this,saveKpi)">${id?'Save':'Save Draft'}</button></div></div>`,true);
}
function relatedSection(kind,title,cols,rows,addForm){
  const head=cols.map(c=>`<th>${c}</th>`).join('')+'<th></th>';
  const body=rows.length?rows.map((r,i)=>`<tr>${r.map(c=>`<td>${esc(String(c==null?'':c))}</td>`).join('')}<td style="text-align:right"><button class="lnk-del" onclick="delRelated('${kind}',${i})">remove</button></td></tr>`).join(''):`<tr><td colspan="${cols.length+1}" style="color:var(--text-muted);font-size:12px">None added yet.</td></tr>`;
  return `<div class="rel-block"><h4 class="rel-title">${title} <span class="rel-count">${rows.length}</span></h4>
    <div class="rel-add">${addForm}</div>
    <div class="table-wrap" style="margin-top:10px"><table><thead><tr>${head}</tr></thead><tbody>${body}</tbody></table></div></div>`;
}
function delRelated(kind,i){collectKpi();const map={drivers:'__drivers',paths:'__paths',cross:'__cross',rules:'__rules'};const dmap={drivers:'__driversDel',paths:'__pathsDel',cross:'__crossDel',rules:'__rulesDel'};
  const removed=APP._kdraft[map[kind]].splice(i,1)[0];
  if(removed&&removed.__id){(APP._kdraft[dmap[kind]]=APP._kdraft[dmap[kind]]||[]).push(removed.__id);} // queue the existing record for deletion on Save
  rebuildKpi();}
const gv=k=>{const e=document.getElementById(k);return e?e.value:'';};
async function addPath(){collectKpi();const proc=gv('pa_proc');if(!proc){toast('Process required','',true);return;}const seq=gv('pa_seq');if(!seq){toast('Sequence required','',true);return;}
  if(APP._kdraft.__proc&&APP._kdraft.__proc===proc){toast('Same as Primary Process','This process is already the KPI’s Primary Process — choose a different process for the path',true);return;}
  if(APP._kdraft.__paths.some(x=>x.process===proc)){toast('Process already added','This process is already in this KPI\u2019s path list',true);return;}
  if(APP._kdraft.__paths.some(x=>+x.seq===+seq)){toast('Sequence already used','Another path on this KPI already uses this sequence',true);return;}
  const draft=APP._kdraft,range=await numberOutOfRange(T.path,{[F.path.seq]:+seq});
  if(range){toast('Invalid number',range,true);return;}
  if(APP._kdraft!==draft)return;   // the form was closed or reopened meanwhile
  APP._kdraft.__paths.push({type:+gv('pa_type'),process:proc,processName:refName(T.process,proc),seq:+seq});rebuildKpi();}
function addRule(){collectKpi();const name=gv('ru_name').trim();if(!name){toast('Rule name required','',true);return;}if(!gv('ru_val')){toast('Threshold value required','',true);return;}if(!gv('ru_dur').trim()){toast('Duration required','',true);return;}if(!gv('ru_due')){toast('Due days required','',true);return;}APP._kdraft.__rules.push({name,op:+gv('ru_op'),val:+gv('ru_val'),dur:gv('ru_dur'),action:+gv('ru_action'),owner:gv('ru_owner'),due:+gv('ru_due'),appr:document.getElementById('ru_appr').checked});rebuildKpi();}
async function addDriver(){collectKpi();const dk=gv('dr_kpi');if(!dk){toast('Driver KPI required','',true);return;}if(SHOW_INV_ORDER&&!gv('dr_order')){toast('Investigation order required','',true);return;}
  const ord=SHOW_INV_ORDER?+gv('dr_order'):undefined;
  if(APP._kdraft.__drivers.some(x=>x.driver===dk)){toast('Driver already added','This KPI is already bound as a driver',true);return;}
  if(SHOW_INV_ORDER&&APP._kdraft.__drivers.some(x=>+x.order===ord)){toast('Order already used','Another driver on this KPI already uses this investigation order',true);return;}
  const item={driver:dk,driverName:refName(T.kpi,dk),dir:+gv('dr_dir'),weight:gv('dr_weight')===''?null:+gv('dr_weight'),order:ord,desc:gv('dr_desc')};
  const draft=APP._kdraft,[state,range]=await Promise.all([bindingState(),numberOutOfRange(T.driver,{[F.drv.weight]:item.weight==null?undefined:item.weight,[F.drv.order]:item.order})]);
  if(APP._kdraft!==draft)return;   // the form was closed or reopened meanwhile
  if(range){toast('Invalid number',range,true);return;}
  if(state.data.has(dk.toLowerCase())){toast(DATA_TITLE,dataRefusal(item.driverName),true);return;}
  // A new KPI is not below anything yet, so only an existing one can close a loop.
  const loop=APP._kediting?bindingLoop(state.edges,APP._kediting,dk):'';
  if(loop){toast(LOOP_TITLE,loop,true);return;}
  APP._kdraft.__drivers.push(item);rebuildKpi();}
function addCross(){collectKpi();const fn=gv('cf_func');if(!fn){toast('Contributing function required','',true);return;}APP._kdraft.__cross.push({role:gv('cf_role'),roleName:refName(T.role,gv('cf_role')),func:fn,funcName:refName(T.func,fn),type:gv('cf_type')});rebuildKpi();}

function collectKpi(){
  const g=k=>{const e=document.getElementById(k);return e?e.value:undefined;};
  const txt={k_name:PRIMARY[T.kpi],k_bname:F.kpi.bname,k_def:F.kpi.def,k_formula:F.kpi.formula,k_num:F.kpi.num,k_den:F.kpi.den,k_inv:F.kpi.inv,k_dsfact:F.kpi.dsfact};
  const cho={k_rtype:F.kpi.rtype,k_ktype:F.kpi.ktype,k_pol:F.kpi.pol,k_level:F.kpi.level,k_region:F.kpi.region,k_unit:F.kpi.unit,k_agg:F.kpi.agg,k_sev:F.kpi.sev,k_src:F.kpi.src,k_ref:F.kpi.ref,k_mfreq:F.kpi.mfreq,k_tech:F.kpi.tech};
  const look={k_proc:'__proc',k_section:'__section',k_owner:'__owner',k_fowner:'__fowner',k_aowner:'__aowner',k_eowner:'__eowner',k_dataowner:'__dataowner'};
  Object.keys(txt).forEach(k=>{const v=g(k);if(v!==undefined)APP._kdraft[txt[k]]=v;});
  Object.keys(cho).forEach(k=>{const v=g(k);if(v!==undefined&&v!=='')APP._kdraft[cho[k]]=+v;});
  Object.keys(look).forEach(k=>{const v=g(k);if(v!==undefined)APP._kdraft[look[k]]=v;});
  return APP._kdraft;
}
function rebuildKpi(){collectKpi();kpiBuilder();}
function gotoReqTab(idk){APP._kstep=reqTabOf[idk]||1;rebuildKpi();setTimeout(()=>{const e=document.getElementById(idk);if(e)e.focus();},60);}
/* A save that fails part-way removes what it had already created, newest first, so "Save failed" means nothing new
   was stored and saving again makes no duplicates (Bug 85585). A record that cannot be removed is marked as saved. */
async function undoCreated(created){
  let left=0;
  for(const c of created.slice().reverse()){try{await D(c.ent,c.id);}catch(e){left++;c.keep(c.id);console.error('undo create',c.ent,c.id,e);}}
  return left;
}
async function saveKpi(){
  collectKpi();const d=APP._kdraft;const id=APP._kediting||'';
  // mandatory validation (role lookups excluded by design)
  for(const [grpName,grp] of Object.entries(KREQ)) for(const [idk,label] of grp){
    if(grpName==='thresholds'&&!SHOW_THRESHOLDS) continue;
    if(+d[F.kpi.rtype]===REC_DATA&&KDATA_HIDDEN.has(idk)) continue;   // KPI-only fields are hidden for Data records
    const fieldKey = ({k_name:PRIMARY[T.kpi],k_bname:F.kpi.bname,k_def:F.kpi.def,k_formula:F.kpi.formula,k_dsfact:F.kpi.dsfact})[idk];
    const lookKey = ({k_proc:'__proc'})[idk];
    const choKey = ({k_rtype:F.kpi.rtype,k_ktype:F.kpi.ktype,k_pol:F.kpi.pol,k_level:F.kpi.level,k_region:F.kpi.region,k_unit:F.kpi.unit,k_agg:F.kpi.agg,k_sev:F.kpi.sev,k_src:F.kpi.src,k_ref:F.kpi.ref,k_mfreq:F.kpi.mfreq,k_tech:F.kpi.tech})[idk];
    const val = fieldKey?d[fieldKey] : lookKey?d[lookKey] : choKey?d[choKey] : undefined;
    if(val===undefined||val===null||String(val).trim()===''){ toast('Missing required field',label+' is required',true); gotoReqTab(idk); return; }
  }
  if(d.__proc&&d.__paths.some(x=>x.process===d.__proc)){ toast('Same as Primary Process','"'+refName(T.process,d.__proc)+'" is both the Primary Process and a Process Path — remove it from the paths or pick another Primary Process',true); gotoReqTab('k_proc'); return; }
  const payload={};
  payload[PRIMARY[T.kpi]]=d[PRIMARY[T.kpi]];
  [F.kpi.bname,F.kpi.def,F.kpi.formula,F.kpi.num,F.kpi.den,F.kpi.inv,F.kpi.dsfact].forEach(fk=>{if(d[fk]!==undefined)payload[fk]=d[fk];});
  [F.kpi.rtype,F.kpi.ktype,F.kpi.pol,F.kpi.level,F.kpi.region,F.kpi.unit,F.kpi.agg,...(SHOW_THRESHOLDS?[F.kpi.sev]:[]),F.kpi.src,F.kpi.ref,F.kpi.mfreq,F.kpi.tech].forEach(fk=>{if(d[fk]!==undefined)payload[fk]=d[fk];});
  if(+d[F.kpi.rtype]===REC_DATA) kpiOnlyFields().forEach(fk=>{payload[fk]=null;});   // a Data record keeps no KPI-only values
  if(!id){payload[F.kpi.status]=1;payload[F.kpi.phase]=1;}
  const deptId=id?(d.__dept||APP.ctx.dept):APP.ctx.dept, funcId=id?(d.__func||APP.ctx.func):APP.ctx.func;
  if(deptId)Object.assign(payload,B(T.kpi,F.kpi.dept,T.dept,deptId));
  if(funcId)Object.assign(payload,B(T.kpi,F.kpi.func,T.func,funcId));
  if(d.__proc)Object.assign(payload,B(T.kpi,F.kpi.process,T.process,d.__proc));
  if(d.__section)Object.assign(payload,B(T.kpi,F.kpi.section,T.section,d.__section));
  if(d.__owner)Object.assign(payload,B(T.kpi,F.kpi.owner,T.role,d.__owner));
  if(d.__fowner)Object.assign(payload,B(T.kpi,F.kpi.fowner,T.role,d.__fowner));
  if(d.__aowner)Object.assign(payload,B(T.kpi,F.kpi.aowner,T.role,d.__aowner));
  if(d.__eowner)Object.assign(payload,B(T.kpi,F.kpi.eowner,T.role,d.__eowner));
  if(d.__dataowner)Object.assign(payload,B(T.kpi,F.kpi.dataowner,T.role,d.__dataowner));
  // Check every record this save will write before writing the first one, so a too-long text or an out-of-range
  // number never leaves the KPI saved with its related records missing (Bug 85585, Bug 90614).
  const staged=[[T.kpi,payload],
    ...(+d[F.kpi.rtype]!==REC_DATA?d.__drivers.filter(x=>!x.__id).map(x=>[T.driver,{[F.drv.desc]:x.desc||undefined,[F.drv.weight]:x.weight==null?undefined:x.weight,[F.drv.order]:x.order==null?undefined:x.order}]):[]),
    ...d.__paths.filter(x=>!x.__id).map(x=>[T.path,{[F.path.seq]:x.seq}]),
    ...d.__cross.filter(x=>!x.__id&&x.type).map(x=>[T.crossfn,{[F.cf.type]:x.type}]),
    ...(SHOW_THRESHOLDS?d.__rules.filter(x=>!x.__id).map(x=>[T.rule,{[F.rul.name]:x.name,[F.rul.dur]:x.dur}]):[])];
  for(const [ent,rec] of staged){ const p=await valueProblem(ent,rec); if(p){ toast(p.title,p.msg,true); return; } }
  const created=[];let updated=false;
  const addRelated=async(ent,rec,item)=>{const rid=await C(ent,rec);created.push({ent,id:rid,keep:v=>{item.__id=v;}});};
  try{
    let kid=id;
    if(id){await U(T.kpi,id,payload);updated=true;}
    else{kid=await C(T.kpi,payload);created.push({ent:T.kpi,id:kid,keep:v=>{APP._kediting=v;}});}
    // KPI Context ID (client-side, no flow)
    const saved=await G(T.kpi,kid);
    const code=saved&&saved[F.kpi.code]?saved[F.kpi.code]:('KPI-'+kid.slice(0,6));
    const fname=lnm(saved||{},F.kpi.func)||refName(T.func,funcId)||'Fn';
    const ctxId=await fitGenerated(T.kpi,F.kpi.ctx,'KPI_Context_'+code+'_'+fname);
    if(!saved||saved[F.kpi.ctx]!==ctxId){const cu={};cu[F.kpi.ctx]=ctxId;await U(T.kpi,kid,cu);}
    // create the staged related records (skip those already saved)
    for(const p of d.__paths) if(!p.__id){const r={};r[F.path.type]=p.type;r[F.path.seq]=p.seq;Object.assign(r,B(T.path,F.path.kpi,T.kpi,kid),B(T.path,F.path.process,T.process,p.process));await addRelated(T.path,r,p);}
    // Data records take no driver bindings: bindings staged before switching to Data are not created.
    if(+d[F.kpi.rtype]!==REC_DATA) for(const x of d.__drivers) if(!x.__id){const r={};r[F.drv.dir]=x.dir;if(x.weight!=null)r[F.drv.weight]=x.weight;if(x.order!=null)r[F.drv.order]=x.order;if(x.desc)r[F.drv.desc]=x.desc;Object.assign(r,B(T.driver,F.drv.kpi,T.kpi,kid),B(T.driver,F.drv.driver,T.kpi,x.driver));await addRelated(T.driver,r,x);}
    for(const x of d.__cross) if(!x.__id){const r={};if(x.type)r[F.cf.type]=x.type;Object.assign(r,B(T.crossfn,F.cf.kpi,T.kpi,kid),B(T.crossfn,F.cf.func,T.func,x.func));if(x.role)Object.assign(r,B(T.crossfn,F.cf.role,T.role,x.role));await addRelated(T.crossfn,r,x);}
    if(SHOW_THRESHOLDS)for(const x of d.__rules) if(!x.__id){const r={};r[F.rul.name]=x.name;r[F.rul.op]=x.op;r[F.rul.val]=x.val;r[F.rul.dur]=x.dur;r[F.rul.action]=x.action;r[F.rul.due]=x.due;r[F.rul.appr]=!!x.appr;Object.assign(r,B(T.rule,F.rul.kpi,T.kpi,kid));if(x.owner)Object.assign(r,B(T.rule,F.rul.owner,T.role,x.owner));await addRelated(T.rule,r,x);}
    // delete related records the user removed from the form
    const _del=[['__crossDel',T.crossfn],['__driversDel',T.driver],['__pathsDel',T.path],...(SHOW_THRESHOLDS?[['__rulesDel',T.rule]]:[])];
    let delFailed=0;
    for(const [key,ent] of _del){for(const did of (d[key]||[])){try{await D(ent,did);}catch(e){delFailed++;console.error('delete related',ent,did,e);}}}
    APP._kstep=1;APP._kdraft={__drivers:[],__paths:[],__cross:[],__rules:[]};APP._kediting='';
    toast(id?'Saved':'Draft saved','KPI '+(id?'updated':'created')+' with related records');closeOverlay();await loadRefs();
    if(delFailed)toast('Some removals failed',delFailed+' related record(s) could not be deleted — open the KPI and remove them again',true);
    render();
  }catch(e){
    const left=await undoCreated(created);
    const note=left?' Part of this KPI was saved and could not be removed; fix the problem and save again to complete it.'
      :updated?' The KPI fields were saved, but its new related records were not.':'';
    toast('Save failed',((e&&e.message)||'')+note,true);
    if(left)rebuildKpi();
  }
}

/* ============================================================================
   1 · SETUP — KPI Catalogue / Driver Bindings / Org Linkage
   Region (crd04_regions) and Business Unit (the native businessunit table) are independent,
   flat lookups — a KPI links to Region via strategy_region and to Business Unit via the OOB
   owningbusinessunit field. Department + Function reuse the same APP.ctx used by the rest of the app.
   ============================================================================ */
/* A Setup screen opens on the first Department, with All functions. Once that default is applied, an explicit
   clear (Backspace or ×) stays on All departments — it must not be filled back in. */
function ensureSetupScope(){
  if(!(PAGE_SCOPE[_activeNav]||{}).required) return;
  const bucket=scopeBucket(_activeNav);
  if(!(bucket&&bucket.pinned)){
    // Open on the first department that has functions; one without functions can only show empty lists.
    if(!APP.ctx.dept && (CACHE.dept||[]).length) APP.ctx.dept=firstDeptWithFuncs();
  }
  if(APP.ctx.dept){
    const funcs=(CACHE.func||[]).filter(f=>lid(f,F.funcDept)===APP.ctx.dept);
    // Function is never filled in automatically (Bug 84526): it stays on All functions until the user
    // picks one. A saved Function that does not belong to the Department is cleared.
    if(APP.ctx.func&&!funcs.some(f=>recId(f)===APP.ctx.func)) APP.ctx.func='';
  }
  if(bucket) bucket.pinned=true;
  persistScope(_activeNav);
}
function refillBuSelect(regionId){
  cmbHide();
  const sel=document.getElementById('ctxBu'); if(!sel)return;
  const list=buListForRegion(regionId);
  const cur=APP._suBu||'';
  sel.innerHTML='<option value="">All business units</option>'+buOptionsHtml(list,cur);
  sel.removeAttribute('data-enh'); sel.style.display='';
  const wrap=sel.closest&&sel.closest('.cmb');
  if(wrap&&wrap.parentNode){wrap.parentNode.insertBefore(sel,wrap);wrap.remove();}
  enhanceSelects(sel.parentNode);
}
/* The Business Unit list follows this page's Region only. A fetch for a Region you have since
   left, or a different page, must not clear the Business Unit now on screen. */
function refreshPageBuList(active){
  if(!HAS||!(PAGE_SCOPE[active]||{}).orgScope) return;
  const regionId=APP._suRegion||'';
  if(_buByRegion.key===regionId) return;
  const gen=++_buRefreshGen;
  ensureBuForRegion().then(function(){
    if(gen!==_buRefreshGen||_activeNav!==active) return;
    if((APP._suRegion||'')!==regionId) return;
    if(APP._suBu && _buByRegion.rows && !_buByRegion.rows.some(u=>recId(u)===APP._suBu)){
      APP._suBu='';
      persistScope(active);
      _forceShell=true;
      render();
      return;
    }
    if(_buByRegion.rows) refillBuSelect(regionId);
  });
}
async function setSuRegion(v){
  const page=_activeNav;
  APP._suRegion=v;
  if(APP._suBu&&v&&!buListForRegion(v).some(u=>recId(u)===APP._suBu)) APP._suBu='';
  persistScope(page);
  _forceShell=true;
  render();
}
function setSuBu(v){
  APP._suBu=v;
  // A Business Unit belongs to one Region, so picking it first fills that Region in.
  const region=v?buRegionOf(v):'';
  if(region&&!APP._suRegion) APP._suRegion=region;
  persistScope(_activeNav);
  _forceShell=true;
  render();
}
/* KPI rows in scope, further narrowed by the selected Region and/or Business Unit (independent, optional filters) */
function setupKpiRows(){
  return _kcatCache.rows||[];
}

/* -------- KPI Catalogue -------- */
// The KPI builder is reached from here: + New KPI opens it for a new KPI, and each row's
// View / Edit open the KPI's page or the builder in edit mode.
const KCAT_TOGGLE=hier=>`<div class="view-toggle"><button class="${hier?'':'active'}" onclick="go('#/setup/kpis')">List</button><button class="${hier?'active':''}" onclick="go('#/setup/kpis/hierarchy')">Hierarchy</button></div>`;
const KCAT_ACTIONS=`<button class="btn primary" onclick="newKpi()">+ New KPI</button><button class="btn" onclick="orgKpiModal()">Org KPI</button>`+
  `<button class="btn" onclick="once(this,exportKpis)" title="Export KPIs + driver links to an Excel workbook with dropdowns">⤓ Export</button><button class="btn" onclick="triggerKpiImport()" title="Import the edited workbook — rows with an id update; new rows create. Drivers sheet updates driver links.">⤒ Import</button><input type="file" id="kpiImportFile" accept=".xlsx,.csv" style="display:none" onchange="importKpis(this.files[0])">`;
async function viewSetupKpis(){
  APP._kcEdit='';   // every visit opens in View mode
  await loadRefsIfNeeded();
  ensureSetupScope();
  // All departments is the cleared default. Fetching every KPI, then building an editable
  // row for each one, locks the page and the Power Platform calls behind it.
  if(!APP.ctx.dept){
    $('#view').innerHTML=pageHead('1 · Setup','KPI Catalogue','Type · aggregation · process (BTM-owned; editable here).',KCAT_TOGGLE(false)+KCAT_ACTIONS)+
      `<div class="empty">▦<strong>Select a Department</strong><span>All departments is the default. Choose one department above to load its KPIs.</span></div>`;
    return;
  }
  // Every scope-bar filter is part of the OData query. A scope already loaded for this page is
  // shown again immediately — clearing a filter must not blank the screen and download that list twice.
  // strategy_kpis holds KPI definitions shared by every Business Unit; its only BU column is
  // owningbusinessunit (record ownership), so Business Unit is not part of this query.
  const key='cat|'+(APP.ctx.dept||'')+'|'+(APP.ctx.func||'')+'|'+(APP._suRegion||'');
  const gen=++_kcatCache.gen;
  if(!memoRecall(_kcatCache,key)){
    loading();
    const c=[];if(APP.ctx.dept)c.push(`_${F.kpi.dept}_value eq ${APP.ctx.dept}`);if(APP.ctx.func)c.push(`_${F.kpi.func}_value eq ${APP.ctx.func}`);
    // Inclusive, not exclusive: unlike Department/Function (populated on every KPI, so an exact
    // match narrows correctly), Region is only sparsely tagged — a strict eq filter silently wiped
    // out every untagged KPI the moment Region was touched, which read as "Region breaks
    // everything" even though Dept/Func/BU kept working fine. A KPI with no Region set is treated
    // as belonging to every Region rather than excluded from all of them (same reasoning already
    // applied to Business Unit's ownership field earlier in this build).
    if(APP._suRegion)c.push(`(_${F.kpi.regionLk}_value eq ${APP._suRegion} or _${F.kpi.regionLk}_value eq null)`);
    const selStr=`${PRIMARY[T.kpi]},${F.kpi.code},${F.kpi.rtype},${F.kpi.ktype},${F.kpi.agg},_${F.kpi.dept}_value,_${F.kpi.func}_value,_${F.kpi.process}_value,_${F.kpi.regionLk}_value,${F.owningBu}`;
    const filterStr=c.join(' and ');
    // rawList (not L()) so a rejected filter surfaces its real Dataverse message here instead of
    // being swallowed into a generic toast — same technique that already paid off on Org Linkage.
    // Driver bindings give the Parent → Child tree; a failed binding load still shows the KPIs, flat.
    const drvTask=L(T.driver,{select:`_${F.drv.kpi}_value,_${F.drv.driver}_value`}).catch(()=>[]);
    try{
      _kcatCache.rows=await rawList(T.kpi,'$select='+selStr+(filterStr?'&$filter='+filterStr:'')+'&$orderby='+PRIMARY[T.kpi]);
      _kcatCache.error=null;
    }catch(e){ _kcatCache.rows=[]; _kcatCache.error=(e&&e.message)||String(e); }
    _kcatCache.drv=await drvTask;
    if(_kcatCache.gen!==gen)return;
    memoRemember(_kcatCache,key);
  }
  if(_kcatCache.gen!==gen)return;
  kcDraftInit();
  const kpiScopeTxt=[refName(T.func,APP.ctx.func),APP._suRegion?refName(T.region,APP._suRegion):''].filter(Boolean).join(' · ');
  const body=`<div class="inline-note">KPIs are configured in BTM; shown here so every variable is visible in one place. Each carries Type, Aggregation, Function and Process — edit any cell directly, changes save immediately. KPI definitions apply to every Business Unit, so the Business Unit filter does not narrow this list.</div>
    <div class="section-toolbar"><h2>KPIs in ${esc(deptNameOf(APP.ctx.dept))}${kpiScopeTxt?` <span style="font-size:12px;font-weight:400;color:var(--text-muted)">— ${esc(kpiScopeTxt)}</span>`:''}</h2></div>
    <div class="filterbar">${searchField('kcSearch',APP._kcSearch,'Search KPI by name…','setupKcSearch')}</div>
    <div id="setup-kpi-body">${setupKpiTableHtml()}</div>`;
  $('#view').innerHTML=pageHead('1 · Setup','KPI Catalogue','Type · aggregation · process (BTM-owned; editable here).',KCAT_TOGGLE(false)+KCAT_ACTIONS)+body;
}
/* Hierarchy tab of the catalogue: the driver graph, in the catalogue's scope. */
async function viewSetupKpiHierarchy(){
  await loadRefsIfNeeded();
  ensureSetupScope();
  if(!APP.ctx.dept){
    $('#view').innerHTML=pageHead('1 · Setup','KPI Catalogue','Driver hierarchy of the KPIs in scope.',KCAT_TOGGLE(true)+KCAT_ACTIONS)+
      `<div class="empty">▦<strong>Select a Department</strong><span>Choose one department above to graph its KPIs.</span></div>`;
    return;
  }
  return viewKpiHierarchy();
}
function orgKpiModal(){
  closeOverlay();
  const o=document.createElement('div');o.className='overlay modal-overlay';
  o.innerHTML=`<div class="modal">
    <h2>New Org KPI</h2>
    <div class="field"><span>Type <b>*</b></span><select id="ok_type" onchange="orgKpiTypeChanged()"><option value="output">Org Output</option><option value="outcome">Org Outcome</option></select></div>
    <div class="field"><span>Name <b>*</b></span><input id="ok_name" placeholder="Name"></div>
    <div class="field" id="ok_region_row"><span>Region</span><select id="ok_region"><option value="">Select...</option>${(CACHE.region||[]).map(r=>`<option value="${recId(r)}" ${APP._suRegion===recId(r)?'selected':''}>${esc(nameOf(T.region,r))}</option>`).join('')}</select></div>
    <div style="display:flex;gap:8px;justify-content:flex-end;margin-top:6px">
      <button class="btn ghost" data-x>Cancel</button>
      <button class="btn primary" onclick="once(this,orgKpiCreate)">Create</button>
    </div>
  </div>`;
  o.addEventListener('click',e=>{if(e.target===o||e.target.hasAttribute('data-x'))o.remove();});
  document.body.appendChild(o);
  setTimeout(()=>{const i=document.getElementById('ok_name');if(i)i.focus();},0);
}
function orgKpiTypeChanged(){
  const row=document.getElementById('ok_region_row');
  if(row)row.style.display=gv('ok_type')==='output'?'block':'none';
}
/* Names that differ only in letter case or spacing count as the same name. */
const nameKey=s=>String(s||'').trim().replace(/\s+/g,' ').toLowerCase();
/* The Org Output / Outcome that already has this name, read fresh so one added by another user counts (Bug 85968). */
async function orgKpiNamed(ent,name){
  const rows=await rawList(ent,'$select='+rawSelectCols(ent,[],[]));
  return rows.find(r=>nameKey(nameOf(ent,r))===nameKey(name));
}
async function orgKpiCreate(){
  const type=gv('ok_type'),name=gv('ok_name').trim();
  if(!name){toast('Name required','Enter the Org KPI name',true);return;}
  const ent=type==='outcome'?T.orgoutcome:T.orgoutput;
  try{
    const same=await orgKpiNamed(ent,name);
    if(same){toast('Name already used','An '+(type==='outcome'?'Org Outcome':'Org Output')+' named "'+nameOf(ent,same)+'" already exists. Enter a different name',true);return;}
    await ensureOrgLinkMeta();   // populates LOOKUP[T.orgoutput][T.region] from real metadata — 'pm_region' was a guess and wasn't the real field/nav-property name
    const payload={[PRIMARY[ent]]:name};
    const regionId=gv('ok_region');
    let regionDropped=false;
    if(type==='output'&&regionId){
      const regionLookup=(LOOKUP[T.orgoutput]||{})[T.region];
      if(regionLookup) Object.assign(payload,B(T.orgoutput,regionLookup,T.region,regionId));
      else regionDropped=true;
    }
    await rawCreate(ent,payload);
    _orgMasters=null;
    closeOverlay();
    toast('Created',type==='outcome'?'Org Outcome added':'Org Output added');
    if(regionDropped) toast('Region not saved','Could not find a Region lookup on pm_orgoutput in Dataverse metadata — the Org Output was created without it',true);
  }catch(e){toast('Create failed',(e&&e.message)||'',true);}
}
/* Record Type filter tabs: All / KPIs / Data. */
function setupKcRecFilter(v){APP._kcRec=v||'';setupKcRerender();}
const recTypePill=k=>{const d=kpiRecType(k)===REC_DATA;return `<span class="rec-pill ${d?'rec-data':'rec-kpi'}">${d?'Data':'KPI'}</span>`;};
/* The List view's hierarchy draft: links between two KPIs of the list (links to KPIs outside the
   scope stay as they are). Rows are dragged like the Hierarchy's boxes and saved the same way. */
function kcDraftInit(){
  const rows=_kcatCache.rows||[],ids=new Set(rows.map(recId));
  const orig=(_kcatCache.drv||[]).map(d=>({key:recId(d),id:recId(d),parent:lid(d,F.drv.kpi),child:lid(d,F.drv.driver)}))
    .filter(e=>ids.has(e.parent)&&ids.has(e.child)&&e.parent!==e.child);
  _hier={list:true,all:rows,byId:new Map(rows.map(k=>[recId(k),k])),orig,edges:orig.map(e=>Object.assign({},e)),history:[],newSeq:0,saving:false,render:setupKcRerender,reload:viewSetupKpis};
}
function setupKpiTableHtml(){
  const all=setupKpiRows();
  const want=APP._kcRec==='data'?REC_DATA:APP._kcRec==='kpi'?REC_KPI:0;
  const q=(APP._kcSearch||'').trim();
  const rows=(want?all.filter(k=>kpiRecType(k)===want):all).filter(k=>matchesQuery(q,nameOf(T.kpi,k)));
  const nData=all.filter(k=>kpiRecType(k)===REC_DATA).length;
  const recTabs=`<div class="view-toggle rec-filter">${[['','All',all.length],['kpi','KPIs',all.length-nData],['data','Data',nData]].map(([v,l,n])=>`<button class="${(APP._kcRec||'')===v?'active':''}" onclick="setupKcRecFilter('${v}')">${l} (${n})</button>`).join('')}</div>`;
  if(!rows.length)return (all.length?`<div class="kpitree-toolbar">${recTabs}</div>`:'')+ `${q?`<div class="empty">▦<strong>No match</strong><span>No KPI name matches “${esc(q)}”. Try a different search.</span></div>`:`<div class="empty">▦<strong>No KPIs</strong><span>No KPIs match the current Region / Department / Function filters.</span></div>`}`;
  // While searching, every match is shown: a collapsed parent must not hide a matching child.
  const collapsed=q?new Set():(APP._kcCollapsed||(APP._kcCollapsed=new Set()));
  // Parent → Child tree from the driver bindings, in KPI type order.
  const kpiCell=n=>{
    const k=n.k,id=recId(k),data=kpiRecType(k)===REC_DATA,tcls=kpiTreeTypeClass(data?null:k[F.kpi.ktype]);
    const expander=n.childCount?`<button class="kpitree-expander" type="button" onclick="event.stopPropagation();setupKcToggle('${id}')" aria-label="${n.collapsed?'Expand':'Collapse'}">${n.collapsed?'▸':'▾'}</button>`:`<span class="kpitree-expander-spacer"></span>`;
    return `<td class="kc-tree-cell"><div class="kc-tree ${tcls}" style="--kpi-depth:${n.depth*28}px">${expander}${n.childCount?`<span class="kpitree-child-count" title="Child KPIs">${n.childCount}</span>`:''}<span class="kpitree-badge ${tcls}">${data?'Data':esc(CH.kpiType[k[F.kpi.ktype]]||'Unspecified')}</span><div class="kpitree-info"><strong>${esc(nameOf(T.kpi,k))}</strong>${k[F.kpi.code]?`<small>${esc(k[F.kpi.code])}</small>`:''}</div></div></td>`;
  };
  const draft=_hier&&_hier.list?_hier:null;
  const trs=kpiForest(rows,draft?draft.edges:[],collapsed).map(n=>{
    const k=n.k,id=recId(k),kDept=lid(k,F.kpi.dept);
    // Each row can be dragged onto another, like a box in the Hierarchy (not while it is being edited).
    const dnd=`data-kpi-id="${id}" data-edge="${n.edgeKey||''}" ondragover="hierDnDOver(event)" ondragleave="hierDnDLeave(event)" ondrop="hierDnDDrop(event)"`;
    const drag=draft&&!draft.saving?` draggable="true" ondragstart="hierDnDStart(event)" ondragend="hierDnDEnd(event)"`:'';
    const lvl=n.depth?` kc-child`:' kc-root';
    // An unset value gets a "— not set —" option; without it the browser shows the first choice as if it were saved.
    const unset=v=>(v==null||v==='')?'<option value="" selected>— not set —</option>':'';
    const choiceOpts=(map,v)=>unset(v)+optList(map).map(o=>`<option value="${o.v}" ${v===o.v?'selected':''}>${esc(o.l)}</option>`).join('');
    // KPI Type does not apply to a Data record, so it stays locked even while its row is edited (Bug 86400).
    const isData=kpiRecType(k)===REC_DATA,notUsed='<span class="kc-unset" title="Not used for Data records">—</span>';
    const typeOpts=choiceOpts(CH.kpiType,k[F.kpi.ktype]);
    const aggOpts=choiceOpts(CH.aggRule,k[F.kpi.agg]);
    const funcOpts=unset(lid(k,F.kpi.func))+procFuncOpts(kDept,lid(k,F.kpi.func));
    /* Process lookup: shows the process currently linked to this KPI, list limited to strategy_process
       records in the SAME Department as the KPI (always keeps the current selection visible even if it
       no longer matches, matching procOptsFiltered's existing convention). */
    const procOpts=procOptsFiltered(kDept,'',lid(k,F.kpi.process),false,'');
    // Rows are read-only (View mode) until the row's Edit unlocks it; one row is editable at a time.
    if(APP._kcEdit!==id){
      const txt=v=>v?esc(v):'<span class="kc-unset">— not set —</span>';
      const proc=lid(k,F.kpi.process);const procRec=proc&&(CACHE.process||[]).find(p=>recId(p)===proc);
      return `<tr class="kc-locked${lvl}" ${dnd}${drag} title="Drag onto another KPI to make it that KPI's child, or onto its top edge to put it above">
      ${kpiCell(n)}
      <td>${recTypePill(k)}</td>
      <td>${isData?notUsed:txt(CH.kpiType[k[F.kpi.ktype]])}</td>
      <td>${txt(CH.aggRule[k[F.kpi.agg]])}</td>
      <td>${txt(refName(T.func,lid(k,F.kpi.func)))}</td>
      <td>${txt(procRec?nameOf(T.process,procRec)+' · '+(procIsSub(procRec)?'Sub':'Main'):'')}</td>
      <td class="row-actions"><button class="btn sm" onclick="go('#/setup/kpis/${id}')">View</button><button class="btn sm" onclick="setupKcEdit('${id}')">Edit</button></td>
    </tr>`;
    }
    return `<tr class="kc-editing${lvl}" ${dnd}>
      ${kpiCell(n)}
      <td><select onchange="setupKcSetChoice('${id}','rtype',this.value)">${choiceOpts(CH.recordType,kpiRecType(k))}</select></td>
      <td>${isData?notUsed:`<select onchange="setupKcSetChoice('${id}','ktype',this.value)">${typeOpts}</select>`}</td>
      <td><select onchange="setupKcSetChoice('${id}','agg',this.value)">${aggOpts}</select></td>
      <td><select onchange="setupKcSetLookup('${id}','func','${T.func}',this.value)">${funcOpts}</select></td>
      <td><select onchange="setupKcSetLookup('${id}','process','${T.process}',this.value)">${procOpts?unset(lid(k,F.kpi.process))+procOpts:'<option value="">No process in this department</option>'}</select></td>
      <td class="row-actions"><button class="btn sm primary" onclick="setupKcEdit('')">Done</button><button class="btn sm" onclick="editKpi('${id}')" title="Open the KPI builder with every field">All fields</button></td>
    </tr>`;
  }).join('');
  const toolbar=`<div class="kpitree-toolbar">${recTabs}<span style="font-size:11px;color:var(--text-muted)">Parent → Child KPI hierarchy · use the arrow to expand/collapse</span><div style="display:flex;gap:6px"><button class="btn sm" onclick="setupKcExpandAll(true)">Expand all</button><button class="btn sm" onclick="setupKcExpandAll(false)">Collapse all</button></div></div>`;
  const dragBar=draft?hierDraftBar('drag rows to rearrange')+`<div class="hier-root-zone" ondragover="hierDnDOver(event)" ondragleave="hierDnDLeave(event)" ondrop="hierDnDDrop(event)">Drop a row here to make that KPI top level · drag a row onto another to make it a child, or onto its top edge to put it above · a KPI moves with its children</div>`:'';
  return dragBar+toolbar+`<div class="table-wrap kc-tree-table"><table><thead><tr><th>KPI</th><th>Record</th><th>Type</th><th>Aggregation</th><th>Function</th><th>Process</th><th></th></tr></thead><tbody>${trs}</tbody></table><div class="table-foot">${rows.length} record(s) · ${all.length-nData} KPI · ${nData} Data</div></div>`;
}
function setupKcRerender(){const el=document.getElementById('setup-kpi-body');if(el)el.innerHTML=setupKpiTableHtml();}
function setupKcSearch(v){APP._kcSearch=v||'';setupKcRerender();}
function setupKcToggle(id){
  const set=APP._kcCollapsed||(APP._kcCollapsed=new Set());
  if(set.has(id))set.delete(id);else set.add(id);
  setupKcRerender();
}
/* Collapse all = every KPI that has a child in scope; Expand all clears the set. */
function setupKcExpandAll(expand){
  const ids=new Set((_kcatCache.rows||[]).map(recId)),parents=new Set();
  if(!expand)(_kcatCache.drv||[]).forEach(b=>{const pid=lid(b,F.drv.kpi),cid=lid(b,F.drv.driver);if(ids.has(pid)&&ids.has(cid))parents.add(pid);});
  APP._kcCollapsed=parents;
  setupKcRerender();
}
function setupKcEdit(id){
  APP._kcEdit=id||'';
  const el=document.getElementById('setup-kpi-body');if(el)el.innerHTML=setupKpiTableHtml();
}
async function setupKcSetChoice(id,fieldKey,val){
  if(val==='')return;
  const patch={[F.kpi[fieldKey]]:+val};
  if(fieldKey==='rtype'&&+val===REC_DATA)Object.assign(patch,NO_KPI_TYPE());
  try{
    await U(T.kpi,id,patch);
    const row=(_kcatCache.rows||[]).find(k=>recId(k)===id);if(row)Object.assign(row,patch);
    toast('Saved','KPI updated');
  }catch(e){ toast('Save failed',(e&&e.message)||'',true); }
  const el=document.getElementById('setup-kpi-body');if(el)el.innerHTML=setupKpiTableHtml();
}
async function setupKcSetLookup(id,fieldKey,entity,val){
  if(!val)return;
  const field=F.kpi[fieldKey];
  try{
    await U(T.kpi,id,B(T.kpi,field,entity,val));
    const row=(_kcatCache.rows||[]).find(k=>recId(k)===id);if(row)row['_'+field+'_value']=val;
    toast('Saved','KPI updated');
  }catch(e){ toast('Save failed',(e&&e.message)||'',true); }
  const el=document.getElementById('setup-kpi-body');if(el)el.innerHTML=setupKpiTableHtml();
}

/* -------- Driver Bindings -------- */
async function viewSetupBindings(){
  await loadRefsIfNeeded();
  ensureSetupScope();
  if(!APP.ctx.dept){
    $('#view').innerHTML=pageHead('1 · Setup','Driver Bindings','Cause → Driver → Effect within a function.',`<button class="btn primary" onclick="setupBindAddModal()">+ Add Binding</button>`)+
      `<div class="empty">▦<strong>Select a Department</strong><span>All departments is the default. Choose one department above to load its bindings.</span></div>`;
    return;
  }
  const key='bind|'+(APP.ctx.dept||'')+'|'+(APP.ctx.func||'');
  const gen=++_bindCache.gen;
  if(!memoRecall(_bindCache,key)){
    loading();
    const c=[];if(APP.ctx.dept)c.push(`_${F.kpi.dept}_value eq ${APP.ctx.dept}`);if(APP.ctx.func)c.push(`_${F.kpi.func}_value eq ${APP.ctx.func}`);
    const [kpis,bindings]=await Promise.all([
      L(T.kpi,{select:`${PRIMARY[T.kpi]},${F.kpi.rtype}`,filter:c.join(' and ')||undefined,orderby:PRIMARY[T.kpi]}),
      L(T.driver,{})
    ]);
    if(_bindCache.gen!==gen)return;
    _bindCache.kpis=kpis;_bindCache.bindings=bindings;memoRemember(_bindCache,key);
  }
  if(_bindCache.gen!==gen)return;
  const body=`<div class="inline-note">Bind Cause → Driver → Effect within this function. These bindings power the KPI Hierarchy view and tell downstream models which KPI affects which. Data records are not KPIs, so they cannot be bound.</div>
    <div class="section-toolbar"><h2>Bindings — ${esc(deptNameOf(APP.ctx.dept))} · ${esc(refName(T.func,APP.ctx.func)||'All functions')}</h2></div>
    <div id="setup-bind-body">${setupBindingsHtml()}</div>`;
  $('#view').innerHTML=pageHead('1 · Setup','Driver Bindings','Cause → Driver → Effect within a function.',`<button class="btn primary" onclick="setupBindAddModal()">+ Add Binding</button>`)+body;
}
function setupBindingsHtml(){
  const kpis=_bindCache.kpis||[];
  const idSet=new Set(kpis.map(recId));
  // A KPI cannot drive itself, so each side leaves out the KPI picked on the other side (Bug 85515), and Data records.
  const opt=(sel,other)=>kpis.filter(k=>recId(k)===sel||(recId(k)!==other&&kpiRecType(k)!==REC_DATA)).map(k=>{const id=recId(k);return `<option value="${id}" ${id===sel?'selected':''}>${esc(nameOf(T.kpi,k))}</option>`;}).join('');
  const rows=(_bindCache.bindings||[]).filter(b=>idSet.has(lid(b,F.drv.kpi))&&idSet.has(lid(b,F.drv.driver)));
  const dirOpts=sel=>optList(CH.impactDir).map(o=>`<option value="${o.v}" ${sel===o.v?'selected':''}>${esc(o.l)}</option>`).join('');
  const trs=rows.map(b=>{const id=recId(b);
    return `<tr>
      <td><select onchange="setupBindSet('${id}','kpi',this.value)">${opt(lid(b,F.drv.kpi),lid(b,F.drv.driver))}</select></td>
      <td style="text-align:center;color:var(--text-muted);font-size:11.5px">drives →</td>
      <td><select onchange="setupBindSet('${id}','driver',this.value)">${opt(lid(b,F.drv.driver),lid(b,F.drv.kpi))}</select></td>
      <td><select onchange="setupBindSet('${id}','dir',this.value)">${dirOpts(b[F.drv.dir])}</select></td>
      <td><input type="number" value="${b[F.drv.weight]!=null?b[F.drv.weight]:''}" style="max-width:80px" onchange="setupBindSet('${id}','weight',this.value)"></td>
      ${SHOW_INV_ORDER?`<td><input type="number" value="${b[F.drv.order]!=null?b[F.drv.order]:''}" style="max-width:80px" onchange="setupBindSet('${id}','order',this.value)"></td>`:''}
      <td style="text-align:right"><button class="lnk-del" onclick="setupBindDel('${id}')">remove</button></td>
    </tr>`;
  }).join('');
  return `<div class="table-wrap"><table><thead><tr><th>KPI</th><th></th><th>Driver / Affects</th><th>Impact</th><th>Weight %</th>${SHOW_INV_ORDER?'<th>Order</th>':''}<th></th></tr></thead><tbody>${trs||`<tr><td colspan="${SHOW_INV_ORDER?7:6}" style="padding:14px;color:var(--text-muted)">No bindings yet in this Department + Function.</td></tr>`}</tbody></table></div>`;
}
/* "+ Add Binding" opens a popup instead of an always-visible inline form */
function setupBindAddModal(){
  const kpis=(_bindCache.kpis||[]).filter(k=>kpiRecType(k)!==REC_DATA);
  if(kpis.length<2){toast('Need 2+ KPIs','Add more KPIs to this Department + Function first',true);return;}
  const opt=kpis.map(k=>`<option value="${recId(k)}">${esc(nameOf(T.kpi,k))}</option>`).join('');
  const dirOpts=optList(CH.impactDir).map(o=>`<option value="${o.v}">${esc(o.l)}</option>`).join('');
  closeOverlay();
  const o=document.createElement('div');o.className='overlay modal-overlay';
  o.innerHTML=`<div class="modal">
    <h2>New Driver Binding</h2>
    <p>Bind a Cause KPI to the Driver KPI it affects, within ${esc(deptNameOf(APP.ctx.dept))} · ${esc(refName(T.func,APP.ctx.func)||'All functions')}.</p>
    <div class="field"><span>KPI <b>*</b></span><select id="sb_kpi"><option value="">Select…</option>${opt}</select></div>
    <div class="field"><span>Drives / Affects <b>*</b></span><select id="sb_driver"><option value="">Select…</option>${opt}</select></div>
    <div class="form-grid">
      <div class="field"><span>Impact</span><select id="sb_dir">${dirOpts}</select></div>
      <div class="field"><span>Weight % (optional)</span><input id="sb_weight" type="number"></div>
    </div>
    <div style="display:flex;gap:8px;justify-content:flex-end;margin-top:6px">
      <button class="btn ghost" data-x>Cancel</button>
      <button class="btn primary" onclick="once(this,setupBindAdd)">Create Binding</button>
    </div>
  </div>`;
  o.addEventListener('click',e=>{if(e.target===o||e.target.hasAttribute('data-x'))o.remove();});
  document.body.appendChild(o);
  keepDistinct(document.getElementById('sb_kpi'),document.getElementById('sb_driver'));
}
async function setupBindAdd(){
  const kpi=gv('sb_kpi'),driver=gv('sb_driver');
  if(!kpi||!driver){toast('KPI and Driver required','',true);return;}
  if(kpi===driver){toast('Pick two different KPIs','',true);return;}
  const weight=gv('sb_weight');
  const p={};p[F.drv.dir]=+gv('sb_dir');if(weight!=='')p[F.drv.weight]=+weight;
  Object.assign(p,B(T.driver,F.drv.kpi,T.kpi,kpi),B(T.driver,F.drv.driver,T.kpi,driver));
  try{
    const no=bindingRefusal(await bindingState(),kpi,driver);
    if(no){toast(no.title,no.msg,true);return;}
    await C(T.driver,p); closeOverlay(); toast('Added','Driver binding created'); memoForget(_bindCache); await viewSetupBindings(); }
  catch(e){ toast('Save failed',(e&&e.message)||'',true); }
}
function setupBindRerender(){const el=document.getElementById('setup-bind-body');if(el)el.innerHTML=setupBindingsHtml();}
async function setupBindSet(id,fieldKey,val){
  const patch={
    kpi:()=>B(T.driver,F.drv.kpi,T.kpi,val), driver:()=>B(T.driver,F.drv.driver,T.kpi,val),
    dir:()=>({[F.drv.dir]:+val}), weight:()=>({[F.drv.weight]:val===''?null:+val}), order:()=>({[F.drv.order]:val===''?null:+val})
  }[fieldKey];
  try{
    const row=(_bindCache.bindings||[]).find(b=>recId(b)===id);
    if(row&&(fieldKey==='kpi'||fieldKey==='driver')){
      const kpi=fieldKey==='kpi'?val:lid(row,F.drv.kpi),driver=fieldKey==='driver'?val:lid(row,F.drv.driver);
      const no=bindingRefusal(await bindingState(),kpi,driver,id);
      if(no){toast(no.title,no.msg,true);setupBindRerender();return;}
    }
    await U(T.driver,id,patch());
    if(row){
      if(fieldKey==='kpi')row['_'+F.drv.kpi+'_value']=val;
      else if(fieldKey==='driver')row['_'+F.drv.driver+'_value']=val;
      else if(fieldKey==='dir')row[F.drv.dir]=+val;
      else row[F.drv[fieldKey]]=val===''?null:+val;
    }
    toast('Saved','Binding updated');
  }catch(e){ toast('Save failed',(e&&e.message)||'',true); }
  setupBindRerender();
}
function setupBindDel(id){
  confirmModal('Remove this binding?','This driver relationship will be permanently deleted.','Remove',async()=>{
    try{ await D(T.driver,id); _bindCache.bindings=(_bindCache.bindings||[]).filter(b=>recId(b)!==id); memoForget(_bindCache);   toast('Removed','Binding deleted'); }
    catch(e){ toast('Delete failed',(e&&e.message)||'',true); }
    const el=document.getElementById('setup-bind-body');if(el)el.innerHTML=setupBindingsHtml();
  });
}

/* -------- Org Linkage --------
   pm_orgoutput / pm_orgoutcome are the org-level master lists, pm_orgoutputoutcome is a plain
   Output→Outcome link, pm_outputcontribution / pm_outcomecontribution link a Dept KPI to an Org
   Output/Outcome with a weight, and pm_orgoutputachievment / pm_orgoutcomeachievment hold org-level
   achievement records (one row per Org Output or Org Outcome, Business Unit, month and year).
   The two contribution tables use fixed Dataverse lookup names; linkage columns are discovered
   from live metadata. Achievement reads use the known columns on those two tables. */
const LOOKUP={};   // LOOKUP[entity][targetEntityLogicalName] = referencing lookup attribute logical name
const NUMFLD={};   // NUMFLD[entity] = [{name,label}] discovered Decimal/Integer/Money/Double columns
let _orgLinkMeta=null;   // null=not tried yet, true=ready, false=failed
const ORG_LINK_KPI_TYPES={
  output:new Set([620930001,620930003]),   // Output, Sub Output
  outcome:new Set([620930000,620930002])   // Outcome, Sub Outcome
};
const ORG_LINK_FIXED_LOOKUPS={
  [T.outputcontrib]:{[T.kpi]:'pm_sourcekpi',[T.orgoutput]:'pm_targetoutput',[T.bu]:'pm_businessunit'},
  [T.outcomecontrib]:{[T.kpi]:'pm_sourcekpi',[T.orgoutcome]:'pm_targetoutcome',[T.bu]:'pm_businessunit'}
};
function applyOrgLinkFixedLookups(){
  Object.keys(ORG_LINK_FIXED_LOOKUPS).forEach(ent=>{
    LOOKUP[ent]=Object.assign(LOOKUP[ent]||{},ORG_LINK_FIXED_LOOKUPS[ent]);
  });
}
async function ensureOrgLinkMeta(){
  if(_orgLinkMeta!==null||!HAS)return _orgLinkMeta;
  const url=clientUrl(); if(!url){_orgLinkMeta=false;return false;}
  const ents=[T.outputcontrib,T.outcomecontrib,T.orgoutputoutcome,T.orgoutputach,T.orgoutcomeach,T.orgoutput,T.orgoutcome];
  try{
    const rfilt=ents.map(e=>`ReferencingEntity eq '${e}'`).join(' or ');
    const rels=await fetchJson(`${url}/api/data/v9.2/RelationshipDefinitions/Microsoft.Dynamics.CRM.OneToManyRelationshipMetadata?$select=ReferencingEntity,ReferencingAttribute,ReferencingEntityNavigationPropertyName,ReferencedEntity&$filter=${encodeURIComponent(rfilt)}`);
    const rows=rels.value||[];
    // two passes so a custom Business-Unit lookup wins over the OOB owningbusinessunit if both exist
    [false,true].forEach(onlyOwningBu=>{
      rows.forEach(r=>{
        if((r.ReferencingAttribute==='owningbusinessunit')!==onlyOwningBu)return;
        NAVPROP[r.ReferencingEntity]=NAVPROP[r.ReferencingEntity]||{}; NAVPROP[r.ReferencingEntity][r.ReferencingAttribute]=r.ReferencingEntityNavigationPropertyName;
        LOOKUP[r.ReferencingEntity]=LOOKUP[r.ReferencingEntity]||{};
        if(!LOOKUP[r.ReferencingEntity][r.ReferencedEntity]) LOOKUP[r.ReferencingEntity][r.ReferencedEntity]=r.ReferencingAttribute;
      });
    });
    applyOrgLinkFixedLookups();
    await Promise.all(ents.map(async ent=>{
      // IsCustomAttribute eq true excludes OOB system columns every table carries (Import Sequence
      // Number, Time Zone Rule Version Number, UTC Conversion Time Zone Code, Version Number, ...) —
      // only columns a maker actually added to the table should show up as "weight" / target / actual.
      const af=`IsCustomAttribute eq true and (AttributeType eq 'Decimal' or AttributeType eq 'Integer' or AttributeType eq 'Money' or AttributeType eq 'Double')`;
      const at=await fetchJson(`${url}/api/data/v9.2/EntityDefinitions(LogicalName='${ent}')/Attributes?$select=LogicalName,AttributeType,DisplayName&$filter=${encodeURIComponent(af)}`);
      NUMFLD[ent]=(at.value||[]).map(a=>({name:a.LogicalName,label:(a.DisplayName&&a.DisplayName.UserLocalizedLabel&&a.DisplayName.UserLocalizedLabel.Label)||a.LogicalName}));
    }));
    _orgLinkMeta=true;
  }catch(e){ console.error('org linkage metadata',e); _orgLinkMeta=false; }
  return _orgLinkMeta;
}

/* Xrm.WebApi.createRecord/updateRecord validate @odata.bind targets against the browser's own
   locally cached copy of entity/relationship metadata (the ClientBrowserStore/IndexedDB machinery
   visible in the console on load). For a relationship as new as these pm_ lookups, that cache can
   be stale, so the SDK silently drops the bind instead of sending it — plain scalar fields (like a
   weight column) pass through fine since they need no relationship resolution, which is exactly
   the symptom we hit: weight saves, the two lookups don't. Bypassing Xrm.WebApi for writes on these
   tables and hitting the Web API directly over fetch() (same technique the metadata discovery above
   already uses successfully) talks straight to the server instead of through that stale cache. */
async function rawFetch(method,entity,id,data){
  if(!clientUrl()) throw new Error('Could not resolve client URL');
  if(method==='POST'||method==='PATCH') await assertTextFits(entity,data);
  if(method==='POST'){ const created=await host.create(entity,data); const row={}; if(PID[entity]) row[PID[entity]]=created; return row; }
  if(method==='PATCH') return host.update(entity,id,data);
  if(method==='DELETE'){ await host.remove(entity,id); return true; }
  throw new Error('Unsupported method '+method);
}
async function rawCreate(entity,data){ const j=await rawFetch('POST',entity,null,data); return (j&&PID[entity]&&j[PID[entity]])||''; }
async function rawUpdate(entity,id,data){ return rawFetch('PATCH',entity,id,data); }
async function rawDelete(entity,id){ return rawFetch('DELETE',entity,id,null); }
/* Same stale-cache problem hits reads too: Xrm.WebApi.retrieveMultipleRecords silently drops these
   new lookup columns from a partial $select. A raw GET sidesteps it identically to the writes above. */
async function rawList(entity,query){
  if(!clientUrl()) throw new Error('Could not resolve client URL');
  const q=query||'';
  const o={};
  String(q).split('&').forEach(function(part){
    const i=part.indexOf('='); if(i<0)return;
    const key=part.slice(0,i), val=decodeURIComponent(part.slice(i+1));
    if(key==='$select')o.select=val; else if(key==='$filter')o.filter=val; else if(key==='$orderby')o.orderby=val;
  });
  return host.list(entity,o);
}

/* _orgDiag[entity] = {select, error, count} — captured on every list fetch this screen makes, so a
   Read failure (missing privilege, unpublished customization, wrong entity-set name...) is visible
   right in the UI instead of only in the browser console (L() itself swallows the real error text). */
const _orgDiag={};
async function diagList(ent,selStr){
  if(!HAS) return {rows:[],error:'not connected to Dataverse'};
  try{
    const rows=await rawList(ent, selStr?('$select='+selStr):'');
    return {rows,error:null};
  }catch(e){ return {rows:[],error:(e&&e.message)||String(e)}; }
}
function lookupValueCol(field){return '_'+field+'_value';}
function rawSelectCols(ent,attrs,lookups){
  return Array.from(new Set([PID[ent],PRIMARY[ent]].concat(attrs||[]).concat((lookups||[]).map(lookupValueCol)).filter(Boolean))).join(',');
}

let _orgMasters=null; // {output:[...],outcome:[...]}
async function loadOrgMasters(){
  if(_orgMasters)return _orgMasters;
  const outSel=rawSelectCols(T.orgoutput,[],[]);
  const outcSel=rawSelectCols(T.orgoutcome,[],[]);
  const [o,c]=await Promise.all([
    diagList(T.orgoutput,outSel),
    diagList(T.orgoutcome,outcSel)
  ]);
  _orgDiag[T.orgoutput]={select:outSel,error:o.error,count:o.rows.length};
  _orgDiag[T.orgoutcome]={select:outcSel,error:c.error,count:c.rows.length};
  _orgMasters={output:o.rows,outcome:c.rows};
  return _orgMasters;
}
const orgOutName=id=>{const r=(_orgMasters&&_orgMasters.output||[]).find(x=>recId(x)===id);return r?nameOf(T.orgoutput,r):'(unknown Org Output)';};
const orgOutcName=id=>{const r=(_orgMasters&&_orgMasters.outcome||[]).find(x=>recId(x)===id);return r?nameOf(T.orgoutcome,r):'(unknown Org Outcome)';};
const buLabel=id=>{const u=(CACHE.bu||[]).find(x=>recId(x)===id);return u?nameOf(T.bu,u):'—';};

async function loadLinkRows(ent){
  const numAttrs=(NUMFLD[ent]||[]).map(f=>f.name);
  const lk=LOOKUP[ent]||{};
  const lookupAttrs=Object.values(lk).filter(Boolean);
  const selStr=rawSelectCols(ent,numAttrs,lookupAttrs);
  if(!selStr){ _orgDiag[ent]={select:'(no columns discovered — see Lookups/Numeric found)',error:null,count:0}; return []; }
  const {rows,error}=await diagList(ent,selStr);
  _orgDiag[ent]={select:selStr,error,count:rows.length};
  return rows;
}

let _orgLinkCache={key:null,kpiOut:[],kpiOutc:[],outLinks:[],outcLinks:[],orgLinks:[],gen:0};
const LINK_SECTION={outLinks:{id:'ol-output',kind:'output'},outcLinks:{id:'ol-outcome',kind:'outcome'},orgLinks:{id:'ol-org',kind:'org'}};
/* Existing contribution links are not hidden by Department/Function, because refName(T.kpi,...)
   reads the global KPI cache. Business Unit is different: when pm_businessunit exists, the table
   view respects the BU chip so the contribution lists match the selected operating scope. */
function linkCfg(kind){
  applyOrgLinkFixedLookups();
  if(kind==='output') return {
    ent:T.outputcontrib, cacheKey:'outLinks', arrow:'→',
    aLookup:(LOOKUP[T.outputcontrib]||{})[T.kpi], bLookup:(LOOKUP[T.outputcontrib]||{})[T.orgoutput],
    buLookup:(LOOKUP[T.outputcontrib]||{})[T.bu],
    aHead:'Dept Output KPI', bHead:'Org Output',
    aName:id=>id?(refName(T.kpi,id)||'(KPI '+id.slice(0,8)+'…)'):'(no KPI on this record)',
    bName:orgOutName,
    idSet:new Set((_orgLinkCache.kpiOut||[]).map(recId))
  };
  if(kind==='outcome') return {
    ent:T.outcomecontrib, cacheKey:'outcLinks', arrow:'→',
    aLookup:(LOOKUP[T.outcomecontrib]||{})[T.kpi], bLookup:(LOOKUP[T.outcomecontrib]||{})[T.orgoutcome],
    buLookup:(LOOKUP[T.outcomecontrib]||{})[T.bu],
    aHead:'Dept Outcome KPI', bHead:'Org Outcome',
    aName:id=>id?(refName(T.kpi,id)||'(KPI '+id.slice(0,8)+'…)'):'(no KPI on this record)',
    bName:orgOutcName,
    idSet:new Set((_orgLinkCache.kpiOutc||[]).map(recId))
  };
  return {
    ent:T.orgoutputoutcome, cacheKey:'orgLinks', arrow:'affects →',
    aLookup:(LOOKUP[T.orgoutputoutcome]||{})[T.orgoutput], bLookup:(LOOKUP[T.orgoutputoutcome]||{})[T.orgoutcome],
    buLookup:null,
    aHead:'Org Output', bHead:'Org Outcome',
    aName:orgOutName, bName:orgOutcName,
    idSet:null   // this section is never scope-filtered — Org Output/Outcome have no KPI, Department, or Function of their own
  };
}
function linkHead(cfg,numCols){
  return `<tr><th>${esc(cfg.aHead)}</th><th></th><th>${esc(cfg.bHead)}</th>${cfg.buLookup?'<th>Business Unit</th>':''}${numCols.map(f=>`<th style="text-align:right">${esc(f.label)}</th>`).join('')}<th></th></tr>`;
}
function linkTableHtml(kind){
  const cfg=linkCfg(kind);
  if(!cfg.aLookup||!cfg.bLookup){
    return `<div class="table-wrap"><table><tbody><tr><td style="padding:14px;color:var(--text-muted)">⚠ Couldn't find both lookups on ${esc(cfg.ent)} in Dataverse metadata (need one to ${esc(cfg.aHead)} and one to ${esc(cfg.bHead)}). Confirm the relationships exist, then reopen this screen.</td></tr></tbody></table></div>`;
  }
  const allRows=_orgLinkCache[cfg.cacheKey]||[];
  let rows=allRows;
  if(cfg.idSet) rows=rows.filter(r=>cfg.idSet.has(lid(r,cfg.aLookup)));
  if(APP._suBu&&cfg.buLookup) rows=rows.filter(r=>lid(r,cfg.buLookup)===APP._suBu);
  const numCols=NUMFLD[cfg.ent]||[];
  const colspan=4+(cfg.buLookup?1:0)+numCols.length;
  if(!rows.length){
    // Distinguish "genuinely no links exist anywhere" from "links exist, just not for this scope"
    // — the second case reads exactly like data loss if it just says "No links yet", which is
    // precisely the confusion this screen caused before. Say plainly which one this is.
    const msg=allRows.length
      ? `No links match the current Region/Department/Function/Business Unit filters — ${allRows.length} link(s) exist in total. Clear or broaden the filters above to see them.`
      : 'No links yet.';
    return `<div class="table-wrap"><table><thead>${linkHead(cfg,numCols)}</thead><tbody><tr><td colspan="${colspan}" style="padding:14px;color:var(--text-muted)">${esc(msg)}</td></tr></tbody></table></div>`;
  }
  const trs=rows.map(r=>{
    const id=recId(r);
    const numCells=numCols.map(f=>`<td style="text-align:right"><input type="number" ${weightMin(f)} value="${r[f.name]!=null?r[f.name]:''}" style="max-width:90px" onchange="linkSetNum('${cfg.ent}','${id}','${f.name}',this.value,'${cfg.cacheKey}')"></td>`).join('');
    const buCell=cfg.buLookup?`<td>${esc(buLabel(lid(r,cfg.buLookup)))}</td>`:'';
    return `<tr><td>${esc(cfg.aName(lid(r,cfg.aLookup)))}</td><td style="text-align:center;color:var(--text-muted);font-size:11.5px">${cfg.arrow}</td><td>${esc(cfg.bName(lid(r,cfg.bLookup)))}</td>${buCell}${numCells}<td style="text-align:right"><button class="lnk-del" onclick="linkDel('${cfg.ent}','${id}','${cfg.cacheKey}')">remove</button></td></tr>`;
  }).join('');
  const countTxt=rows.length===allRows.length?`${rows.length} link(s)`:`${rows.length} of ${allRows.length} link(s) — scope-filtered`;
  return `<div class="table-wrap"><table><thead>${linkHead(cfg,numCols)}</thead><tbody>${trs}</tbody></table><div class="table-foot">${esc(countTxt)}</div></div>`;
}
/* A link's weight is its share of the Org Output / Outcome, so 0 or less is not a weight (Bug 85676).
   The numeric columns come from metadata, so a weight is recognised by its name. Empty stays allowed. */
const isWeightCol=f=>/weight/i.test(f.name+' '+f.label);
const weightMin=f=>isWeightCol(f)?'min="1" step="any"':'';
function badWeight(ent,field,val){
  const f=(NUMFLD[ent]||[]).find(x=>x.name===field);
  if(!f||!isWeightCol(f)||val===''||+val>0) return false;
  toast('Invalid '+f.label,f.label+' must be greater than 0',true);
  return true;
}
async function linkSetNum(ent,id,field,val,cacheKey){
  if(!badWeight(ent,field,val)) try{
    await rawUpdate(ent,id,{[field]:val===''?null:+val});
    const row=(_orgLinkCache[cacheKey]||[]).find(r=>recId(r)===id); if(row)row[field]=val===''?null:+val;
    toast('Saved','Link updated');
  }catch(e){ toast('Save failed',(e&&e.message)||'',true); }
  const sec=LINK_SECTION[cacheKey]; const el=sec&&document.getElementById(sec.id); if(el)el.innerHTML=linkTableHtml(sec.kind);
}
function linkDel(ent,id,cacheKey){
  confirmModal('Remove this link?','This organization linkage will be permanently deleted.','Remove',async()=>{
    try{ await rawDelete(ent,id); _orgLinkCache[cacheKey]=(_orgLinkCache[cacheKey]||[]).filter(r=>recId(r)!==id); memoForget(_orgLinkCache); toast('Removed','Link deleted'); }
    catch(e){ toast('Delete failed',(e&&e.message)||'',true); }
    const sec=LINK_SECTION[cacheKey]; const el=sec&&document.getElementById(sec.id); if(el)el.innerHTML=linkTableHtml(sec.kind);
  });
}
function orgLinkAddModal(kind){
  const cfg=linkCfg(kind);
  if(!cfg.aLookup||!cfg.bLookup){toast('Missing lookup','Table relationship not found in Dataverse metadata for '+cfg.ent,true);return;}
  if(kind!=='org' && !(kind==='output'?_orgLinkCache.kpiOut:_orgLinkCache.kpiOutc).length){
    toast('No '+(kind==='output'?'Output':'Outcome')+' KPI','No matching KPI found for the selected Department and Function — pick a different one in the scope bar above, or add a KPI there first',true); return;
  }
  const aOpts = kind==='org'
    ? (_orgMasters.output||[]).map(o=>`<option value="${recId(o)}">${esc(nameOf(T.orgoutput,o))}</option>`).join('')
    : (kind==='output'?_orgLinkCache.kpiOut:_orgLinkCache.kpiOutc).map(k=>`<option value="${recId(k)}">${esc(nameOf(T.kpi,k))}</option>`).join('');
  const bOpts = kind==='output'
    ? (_orgMasters.output||[]).map(o=>`<option value="${recId(o)}">${esc(nameOf(T.orgoutput,o))}</option>`).join('')
    : (_orgMasters.outcome||[]).map(o=>`<option value="${recId(o)}">${esc(nameOf(T.orgoutcome,o))}</option>`).join('');
  const numCols=NUMFLD[cfg.ent]||[];
  const buField=cfg.buLookup?`<div class="field"><span>Business Unit <b>*</b></span><select id="ol_bu"><option value="">Select…</option>${buOptionsHtml(buListForRegion(APP._suRegion||''),APP._suBu||'')}</select></div>`:'';
  const numFields=numCols.map((f,i)=>`<div class="field"><span>${esc(f.label)}${isWeightCol(f)?' (optional)':''}</span><input id="ol_num${i}" type="number" ${weightMin(f)}></div>`).join('');
  closeOverlay();
  const o=document.createElement('div');o.className='overlay modal-overlay';
  o.innerHTML=`<div class="modal">
    <h2>New ${esc(cfg.aHead)} → ${esc(cfg.bHead)} Link</h2>
    <div class="field"><span>${esc(cfg.aHead)} <b>*</b></span><select id="ol_a"><option value="">Select…</option>${aOpts}</select></div>
    <div class="field"><span>${esc(cfg.bHead)} <b>*</b></span><select id="ol_b"><option value="">Select…</option>${bOpts}</select></div>
    ${buField}
    ${numFields}
    <div style="display:flex;gap:8px;justify-content:flex-end;margin-top:6px">
      <button class="btn ghost" data-x>Cancel</button>
      <button class="btn primary" onclick="once(this,orgLinkAdd,'${kind}')">Create Link</button>
    </div>
  </div>`;
  o.addEventListener('click',e=>{if(e.target===o||e.target.hasAttribute('data-x'))o.remove();});
  document.body.appendChild(o);
}
/* One link per pair (and Business Unit, where the link has one), whatever its weight (Bug 86173).
   Read fresh: the page's filters can hide the existing link, and another user may have just added it. */
async function orgLinkExists(cfg,aId,bId,buId){
  const on=(field,id)=>lookupValueCol(field)+' eq '+id;
  const c=[on(cfg.aLookup,aId),on(cfg.bLookup,bId)];
  if(cfg.buLookup)c.push(on(cfg.buLookup,buId));
  const rows=await rawList(cfg.ent,'$select='+rawSelectCols(cfg.ent,[],[])+'&$filter='+c.join(' and '));
  return rows.length>0;
}
async function orgLinkAdd(kind){
  const cfg=linkCfg(kind);
  const aId=gv('ol_a'),bId=gv('ol_b'),buId=gv('ol_bu');
  if(!aId||!bId){toast(cfg.aHead+' and '+cfg.bHead+' required','',true);return;}
  const aTargetEnt=kind==='org'?T.orgoutput:T.kpi;
  const bTargetEnt=kind==='output'?T.orgoutput:T.orgoutcome;
  const p={};
  Object.assign(p, B(cfg.ent,cfg.aLookup,aTargetEnt,aId), B(cfg.ent,cfg.bLookup,bTargetEnt,bId));
  if(cfg.buLookup){ if(!buId){toast('Business Unit required','',true);return;} Object.assign(p, B(cfg.ent,cfg.buLookup,T.bu,buId)); }
  if((NUMFLD[cfg.ent]||[]).some((f,i)=>badWeight(cfg.ent,f.name,gv('ol_num'+i)))) return;
  (NUMFLD[cfg.ent]||[]).forEach((f,i)=>{ const v=gv('ol_num'+i); if(v!=='')p[f.name]=+v; });
  try{
    if(await orgLinkExists(cfg,aId,bId,buId)){
      toast('Already linked',cfg.buLookup
        ? 'This '+cfg.aHead+' and '+cfg.bHead+' are already linked for this Business Unit. Choose a different Business Unit to add a new link'
        : 'This '+cfg.aHead+' and '+cfg.bHead+' are already linked. Edit the weight of the existing link instead',true);return;
    }
    const newId=await rawCreate(cfg.ent,p);
    closeOverlay(); toast('Linked',cfg.aHead+' → '+cfg.bHead+' link created');
    console.log('[Org Linkage] created',cfg.ent,newId,p);
    memoForget(_orgLinkCache); await viewSetupOrgLinkage();
  }catch(e){ toast('Save failed',(e&&e.message)||'',true); console.error('[Org Linkage] create failed',cfg.ent,p,e); }
}

/* Read-only latest period per Org Output/Outcome + Business Unit.
   These are pm_orgoutputachievment and pm_orgoutcomeachievment — not pm_kpiachievment.
   Lookups are pm_orgoutput / pm_orgoutcome and pm_businessunit. "Most recent" is the
   highest pm_year then pm_month, not createdon. A wide $select of every numeric column
   (weekly actuals included) was failing the whole read and the screen showed an empty list. */
const ACH_READ={
  output:{ent:T.orgoutputach,lk:'pm_orgoutput',nameCol:'pm_orgoutputname',head:'Org Output'},
  outcome:{ent:T.orgoutcomeach,lk:'pm_orgoutcome',nameCol:'pm_orgoutcomename',head:'Org Outcome'}
};
const ACH_BU='pm_businessunit';
const ACH_MONTHS=['','January','February','March','April','May','June','July','August','September','October','November','December'];
const ACH_COLS=[
  {name:'pm_year',label:'Year'},
  {name:'pm_month',label:'Month'},
  {name:'pm_actual',label:'Actual'},
  {name:'pm_baseline',label:'Baseline'},
  {name:'pm_historical',label:'Historical'},
  {name:'pm_target',label:'Target'}
];
let _achCache={output:null,outcome:null};
function achLookupId(r,field){
  const v=lid(r,field);
  if(v) return String(v).replace(/[{}]/g,'');
  const raw=r&&r[field];
  if(!raw) return '';
  if(typeof raw==='string') return raw.replace(/[{}]/g,'');
  if(typeof raw==='object') return String(raw.id||raw.Id||'').replace(/[{}]/g,'');
  return '';
}
function achMonthNum(r){
  const n=Number(r&&r.pm_month);
  if(n>=1&&n<=12) return n;
  const label=String((r&&(fv(r,'pm_month')||r.pm_monthname||r.pm_month))||'').trim().toLowerCase();
  const i=ACH_MONTHS.findIndex(m=>m.toLowerCase()===label);
  return i>0?i:0;
}
function achPeriod(r){ const y=Number(r&&r.pm_year); return (Number.isFinite(y)?y:0)*100+achMonthNum(r); }
function latestAchievement(rows,lk,nameCol){
  const best=new Map();
  (rows||[]).forEach(r=>{
    const id=achLookupId(r,lk)||('name:'+(r[nameCol]||r.pm_name||''));
    const bu=achLookupId(r,ACH_BU)||('bu:'+(r.pm_businessunitname||''));
    const key=id+'|'+bu;
    const prev=best.get(key);
    if(!prev||achPeriod(r)>achPeriod(prev)) best.set(key,r);
  });
  return [...best.values()].sort((a,b)=>achPeriod(b)-achPeriod(a)||String(a.pm_name||'').localeCompare(String(b.pm_name||'')));
}
async function loadAchievement(kind){
  const spec=ACH_READ[kind];
  const ent=spec.ent;
  const select=[PID[ent],'pm_name',spec.nameCol,'pm_businessunitname','pm_year','pm_month','pm_actual','pm_baseline','pm_historical','pm_target',lookupValueCol(spec.lk),lookupValueCol(ACH_BU)].filter(Boolean).join(',');
  let rows=null, error=null;
  try{ rows=await host.list(ent,{select}); }
  catch(e){ error=(e&&e.message)||String(e); rows=null; }
  if(!rows||!rows.length){
    try{
      const all=await host.list(ent,{});
      if(all.length){ rows=all; error=null; }
      else if(!rows) rows=[];
    }catch(e2){
      if(!rows){ rows=[]; error=(e2&&e2.message)||error||String(e2); }
    }
  }
  _orgDiag[ent]={select,error,count:(rows||[]).length};
  _achCache[kind]={rows:latestAchievement(rows,spec.lk,spec.nameCol),lk:spec.lk,nameCol:spec.nameCol,head:spec.head,ent,error,fetched:(rows||[]).length};
}
function achText(r,col){
  if(col==='pm_month'){ const n=achMonthNum(r); return n?ACH_MONTHS[n]:(r.pm_month!=null&&r.pm_month!==''?String(r.pm_month):'—'); }
  const v=r[col];
  return v!=null&&v!==''?String(v):'—';
}
function achievementBlock(kind){
  const c=_achCache[kind]; if(!c)return '';
  const title=kind==='output'?'Org Output achievement — most recent record per Business Unit':'Org Outcome achievement — most recent record per Business Unit';
  const heads=`<th>${esc(c.head)}</th><th>Business Unit</th>${ACH_COLS.map(f=>`<th style="text-align:right">${esc(f.label)}</th>`).join('')}`;
  const bar=`<div class="section-toolbar" style="margin-top:22px"><h2>${esc(title)} <span style="font-size:11px;font-weight:400;color:var(--text-muted)">— ${esc(c.ent)}</span></h2></div>`;
  if(c.error&&!c.rows.length) return bar+`<div class="table-wrap"><table><tbody><tr><td style="padding:14px;color:var(--text-muted)">Couldn't read ${esc(c.ent)}. ${esc(c.error)}</td></tr></tbody></table></div>`;
  if(!c.rows.length) return bar+`<div class="table-wrap"><table><thead><tr>${heads}</tr></thead><tbody><tr><td colspan="${2+ACH_COLS.length}" style="padding:14px;color:var(--text-muted)">No rows in ${esc(c.ent)}.</td></tr></tbody></table></div>`;
  const nameOfRow=r=>r[c.nameCol]||lnm(r,c.lk)||(kind==='output'?orgOutName(achLookupId(r,c.lk)):orgOutcName(achLookupId(r,c.lk)));
  const buOf=r=>r.pm_businessunitname||lnm(r,ACH_BU)||buLabel(achLookupId(r,ACH_BU));
  const trs=c.rows.map(r=>`<tr><td>${esc(nameOfRow(r))}</td><td>${esc(buOf(r))}</td>${ACH_COLS.map(f=>`<td class="mono" style="text-align:right">${esc(achText(r,f.name))}</td>`).join('')}</tr>`).join('');
  const foot=c.rows.length===c.fetched?`${c.rows.length} record(s)`:`${c.rows.length} of ${c.fetched} record(s) — latest period per Business Unit`;
  return bar+`<div class="table-wrap"><table><thead><tr>${heads}</tr></thead><tbody>${trs}</tbody></table><div class="table-foot">${esc(foot)} · read-only</div></div>`;
}

async function viewSetupOrgLinkage(){
  if(!HAS){ $('#view').innerHTML=pageHead('1 · Setup','Org Linkage','Dept KPI → Org Output/Outcome (per Business Unit).','')+notConnected(); return; }
  // Anything below can throw on a live tenant we haven't seen (unexpected metadata shape, a null
  // lookup value we didn't guard, etc.) — without this catch, an uncaught error here leaves $('#view')
  // stuck on the loading() placeholder forever instead of ever reaching the innerHTML write below.
  try{
    await loadRefsIfNeeded();
    ensureSetupScope();
    const ok=await ensureOrgLinkMeta();
    if(!ok){
      $('#view').innerHTML=pageHead('1 · Setup','Org Linkage','Dept KPI → Org Output/Outcome (per Business Unit).','')+
        `<div class="empty" style="padding:60px 20px">⚠<strong>Couldn't read the Org Linkage schema</strong><span>Metadata lookup for pm_outputcontribution / pm_outcomecontribution / pm_orgoutputoutcome failed — confirm these tables exist and this app's user has read access, then reopen this screen.</span></div>`;
      return;
    }
    await loadOrgMasters();
    // Region + Department + Function all come from the KPI's own fields (strategy_region /
    // strategy_department / strategy_function) — the same convention the KPI Catalogue screen
    // already uses for its Region filter. Business Unit deliberately does NOT narrow which KPIs
    // qualify: owningbusinessunit is Dataverse's record-OWNERSHIP field (who created it), not a
    // "this KPI belongs to BU X" tag, so filtering by it would exclude real KPIs whenever a BU is
    // selected. BU instead filters the LINK rows themselves, via each link's own pm_businessunit
    // field (a real, deliberate "this weight applies to BU X" column) — see cfg.buLookup below.
    const key='org|'+(APP.ctx.dept||'')+'|'+(APP.ctx.func||'')+'|'+(APP._suRegion||'');
    const gen=++_orgLinkCache.gen;
    const tasks=[];
    // Business Unit is applied in the browser, so clearing it must not download the links again.
    const recalled=memoRecall(_orgLinkCache,key);
    if(!recalled){
      loading();
      // Region is inclusive of untagged KPIs (a KPI with no Region set counts as matching every
      // Region), not exclusive — see the matching comment in viewSetupKpis for why.
      // No department means "all of them" — do not download that list. The link tables below
      // are not department-scoped and still load.
      if(!APP.ctx.dept){
        _orgLinkCache.kpiOut=[];
        _orgLinkCache.kpiOutc=[];
        _orgDiag[T.kpi]={select:'(skipped — pick a department)',error:null,count:0};
      } else {
        const c=[]; c.push(`_${F.kpi.dept}_value eq ${APP.ctx.dept}`); if(APP.ctx.func)c.push(`_${F.kpi.func}_value eq ${APP.ctx.func}`); if(APP._suRegion)c.push(`(_${F.kpi.regionLk}_value eq ${APP._suRegion} or _${F.kpi.regionLk}_value eq null)`);
        tasks.push(L(T.kpi,{select:`${PRIMARY[T.kpi]},${F.kpi.code},${F.kpi.ktype},_${F.kpi.dept}_value,_${F.kpi.func}_value,_${F.kpi.regionLk}_value`,filter:c.join(' and '),orderby:PRIMARY[T.kpi]}).then(kpis=>{
          if(_orgLinkCache.gen!==gen)return;
          _orgLinkCache.kpiOut=kpis.filter(k=>ORG_LINK_KPI_TYPES.output.has(k[F.kpi.ktype]));
          _orgLinkCache.kpiOutc=kpis.filter(k=>ORG_LINK_KPI_TYPES.outcome.has(k[F.kpi.ktype]));
          _orgDiag[T.kpi]={select:`${PRIMARY[T.kpi]},${F.kpi.ktype} (filter: ${c.join(' and ')})`,error:null,count:kpis.length};
        }));
      }
      tasks.push(loadLinkRows(T.outputcontrib).then(r=>{ if(_orgLinkCache.gen===gen) _orgLinkCache.outLinks=r; }));
      tasks.push(loadLinkRows(T.outcomecontrib).then(r=>{ if(_orgLinkCache.gen===gen) _orgLinkCache.outcLinks=r; }));
      tasks.push(loadLinkRows(T.orgoutputoutcome).then(r=>{ if(_orgLinkCache.gen===gen) _orgLinkCache.orgLinks=r; }));
    }
    tasks.push(loadAchievement('output'));
    tasks.push(loadAchievement('outcome'));
    if(tasks.length) await Promise.all(tasks);
    if(_orgLinkCache.gen!==gen)return;
    if(!recalled) memoRemember(_orgLinkCache,key);
    const scopeTxt=[deptNameOf(APP.ctx.dept),refName(T.func,APP.ctx.func),APP._suRegion?refName(T.region,APP._suRegion):'',APP._suBu?buLabel(APP._suBu):''].filter(Boolean).join(' · ');
    const body=`<div class="inline-note">Output/Outcome KPI sections below are scoped to the Region, Department, Function and Business Unit selected above — same as the KPI Catalogue. A KPI qualifies by its own Region/Department/Function; a link additionally needs to match the Business Unit on the link itself (not who owns the record). Org Output → Org Outcome is a plain link, never scope-filtered.</div>

<div class="section-toolbar"><h2>Output KPI → Org Output <span style="font-size:11px;font-weight:400;color:var(--text-muted)">— scoped to ${esc(scopeTxt||'all')}</span></h2><button class="btn primary sm" onclick="orgLinkAddModal('output')">+ Link</button></div>
<div id="ol-output">${linkTableHtml('output')}</div>

<div class="section-toolbar" style="margin-top:22px"><h2>Outcome KPI → Org Outcome <span style="font-size:11px;font-weight:400;color:var(--text-muted)">— scoped to ${esc(scopeTxt||'all')}</span></h2><button class="btn primary sm" onclick="orgLinkAddModal('outcome')">+ Link</button></div>
<div id="ol-outcome">${linkTableHtml('outcome')}</div>

<div class="section-toolbar" style="margin-top:22px"><h2>Org Output → Org Outcome — linkage only, not filtered</h2><button class="btn primary sm" onclick="orgLinkAddModal('org')">+ Link</button></div>
<div id="ol-org">${linkTableHtml('org')}</div>

<div class="ach-block" id="ol-ach-output">${achievementBlock('output')}</div>
<div class="ach-block" id="ol-ach-outcome">${achievementBlock('outcome')}</div>`;
    $('#view').innerHTML=pageHead('1 · Setup','Org Linkage','Dept KPI → Org Output/Outcome (per Business Unit).','')+body;
  }catch(e){
    console.error('[Org Linkage] failed to render',e);
    $('#view').innerHTML=pageHead('1 · Setup','Org Linkage','Dept KPI → Org Output/Outcome (per Business Unit).','')+
      `<div class="empty" style="padding:60px 20px">⚠<strong>Org Linkage failed to load</strong><span>${esc((e&&e.message)||String(e))}<br>Navigate away and back to retry.</span></div>`;
  }
}
/* First visit before boot's loadRefs() resolves (rare — boot() already awaits it) */
async function loadRefsIfNeeded(){ if(!(CACHE.dept||[]).length && HAS) await loadRefs(); }

/* ============================================================================
   ROUTER + BOOT
   ============================================================================ */
const ROUTES=[
  [/^#\/setup\/kpis\/hierarchy$/,()=>{shellFor('setupKpis');viewSetupKpiHierarchy();}],
  [/^#\/setup\/kpis\/(.+)$/,m=>{shellFor('setupKpis');viewKpi(m[1]);}],
  [/^#\/setup\/kpis$/,()=>{shellFor('setupKpis');viewSetupKpis();}],
  [/^#\/setup\/bindings$/,()=>{shellFor('setupBind');viewSetupBindings();}],
  [/^#\/setup\/orglinkage$/,()=>{shellFor('setupLinks');viewSetupOrgLinkage();}],
  [/^#\/processes\/(.+)$/,m=>{shellFor('processes');viewProcess(m[1]);}],
  [/^#\/processes$/,()=>{shellFor('processes');viewProcesses();}],
  // The KPI Setup page was removed; its old addresses open the same view in the KPI Catalogue.
  [/^#\/kpis\/hierarchy$/,()=>location.replace('#/setup/kpis/hierarchy')],
  [/^#\/kpis\/(.+)$/,m=>location.replace('#/setup/kpis/'+m[1])],
  [/^#\/kpis$/,()=>location.replace('#/setup/kpis')]
];
let _activeNav='';
let _forceShell=false;
let _buRefreshGen=0;
function pageIdFromHash(h){
  const path=String(h||'').replace(/^#/,'');
  if(path.indexOf('/setup/bindings')===0) return 'setupBind';
  if(path.indexOf('/setup/orglinkage')===0) return 'setupLinks';
  if(path.indexOf('/setup/kpis')===0) return 'setupKpis';
  if(path.indexOf('/processes')===0) return 'processes';
  return 'setupKpis';
}
function shellFor(active){
  if(_forceShell||_activeNav!==active||!$('#view')){
    _forceShell=false;
    if(_activeNav && _activeNav!==active && PAGE_SCOPE[_activeNav]) persistScope(_activeNav);
    if(_activeNav && _activeNav!==active && isNarrowScreen()) APP._navOpen=false;   // picking a page closes the phone menu
    _activeNav=active;
    applyScope(active);
    if((PAGE_SCOPE[active]||{}).required) ensureSetupScope();
    persistScope(active);
    cmbHide();
    root().innerHTML=shell(active);
    refreshPageBuList(active);
  }
  return !!HAS;
}
function render(){
  const h=location.hash||'#/setup/kpis';
  for(const [re,fn] of ROUTES){
    const mm=h.match(re);
    if(!mm) continue;
    if(!HAS){
      shellFor(pageIdFromHash(h));
      const v=$('#view'); if(v) v.innerHTML=notConnected();
      return;
    }
    fn(mm); return;
  }
  go('#/setup/kpis');
}
window.addEventListener('hashchange',render);
_dispose.push(function(){window.removeEventListener('hashchange',render);});
async function viewSnapshot(sid){
  const sn=await G(T.snapshot,sid);if(!sn){toast('Not found','',true);return;}
  const pretty=j=>{try{return esc(JSON.stringify(JSON.parse(j||'[]'),null,2));}catch(e){return esc(j||'(empty)');}};
  drawer('Snapshot — '+(fv(sn,F.snap.type)||''),'Immutable capture of the process at this redesign step.',
    `<h4 style="margin:4px 0 6px">Activities</h4><pre class="snap-json">${pretty(sn[F.snap.acts])}</pre>
     <h4 style="margin:14px 0 6px">KPIs</h4><pre class="snap-json">${pretty(sn[F.snap.kpis])}</pre>
     <h4 style="margin:14px 0 6px">Roles</h4><pre class="snap-json">${pretty(sn[F.snap.roles])}</pre>`, true);
}
/* Tab switches fire visibilitychange and window focus. Reloading on those events
   cleared the lists already fetched and painted "Loading…" again. Leave the data
   on screen; a filter change or a save still refetches. */
function startLive(){}

function loadUser(){ try{const g=host.user();APP.user=g.userName||'';APP.userId=String(g.userId||'').replace(/[{}]/g,'');APP.userMail=g.userMail||'';}catch(e){APP.user='';APP.userId='';APP.userMail='';} }

/* Keep the Andalusia Pulse sitemap visible. Remove the hide rule if an older session injected it. */
function installParentModelDrivenNavHide(){
  try{
    if(window.parent===window)return;
    var doc=window.parent.document;
    var st=doc.getElementById('comp-hide-md-sitemap-nav');
    if(st&&st.parentNode)st.parentNode.removeChild(st);
    var nav=doc.querySelector('[data-id="navbar-container"]');
    var node=nav&&nav.parentElement;
    for(var i=0;i<10&&node;i++){
      if(node.nodeType===1&&node.classList&&node.classList.contains('flexbox')){
        ['flex','flex-basis','width','min-width','max-width','overflow','margin','padding','border'].forEach(function(p){node.style.removeProperty(p);});
        break;
      }
      node=node.parentElement;
    }
  }catch(e){}
}

async function boot(){
  installParentModelDrivenNavHide();
  try{
    await Promise.race([
      host.connect(),
      new Promise(function(_resolve, reject){ setTimeout(function(){ reject(new Error('host timeout')); }, 8000); })
    ]);
    HAS=true;
  }catch(e){ HAS=false; }
  if(_disposed)return;
  const tag=document.getElementById('env-tag');
  if(tag){
    tag.hidden=!!HAS;
    tag.textContent=HAS?'':'Not connected — open in the Power Apps player';
  }
  if(HAS){ loadUser(); restoreNavOpen(); try{ await metaBootstrap(); }catch(e){ console.error('metaBootstrap',e); toast('Schema lookup failed',(e&&e.message)||'metadata',true); } try{await loadRefs();}catch(e){} restoreScopes(); }
  if(_disposed)return;
  if(!location.hash)location.hash='#/setup/kpis';
  render();
  initSelectSearch();
  startLive();
}
  function publishPulseGlobals(){
    const bind = (name, value) => { if (typeof value === 'function') window[name] = value; };
    try{bind("resolveXrm", resolveXrm);}catch(e){}
    try{bind("PRIMARY_ID", PRIMARY_ID);}catch(e){}
    try{bind("gid", gid);}catch(e){}
    try{bind("recId", recId);}catch(e){}
    try{bind("qstr", qstr);}catch(e){}
    try{bind("L", L);}catch(e){}
    try{bind("G", G);}catch(e){}
    try{bind("C", C);}catch(e){}
    try{bind("U", U);}catch(e){}
    try{bind("D", D);}catch(e){}
    try{bind("B", B);}catch(e){}
    try{bind("clientUrl", clientUrl);}catch(e){}
    try{bind("fetchJson", fetchJson);}catch(e){}
    try{bind("metaBootstrap", metaBootstrap);}catch(e){}
    try{bind("ensureBuForRegion", ensureBuForRegion);}catch(e){}
    try{bind("loadRefs", loadRefs);}catch(e){}
    try{bind("bustListCaches", bustListCaches);}catch(e){}
    try{bind("procOptsFiltered", procOptsFiltered);}catch(e){}
    try{bind("mainProcOpts", mainProcOpts);}catch(e){}
    try{bind("searchableSelect", searchableSelect);}catch(e){}
    try{bind("ssFilter", ssFilter);}catch(e){}
    try{bind("ssKey", ssKey);}catch(e){}
    try{bind("ssPick", ssPick);}catch(e){}
    try{bind("ssHide", ssHide);}catch(e){}
    try{bind("cmbPortal", cmbPortal);}catch(e){}
    try{bind("cmbSync", cmbSync);}catch(e){}
    try{bind("cmbHide", cmbHide);}catch(e){}
    try{bind("cmbHighlight", cmbHighlight);}catch(e){}
    try{bind("cmbDraw", cmbDraw);}catch(e){}
    try{bind("buildCombo", buildCombo);}catch(e){}
    try{bind("enhanceSelects", enhanceSelects);}catch(e){}
    try{bind("queueEnhance", queueEnhance);}catch(e){}
    try{bind("initSelectSearch", initSelectSearch);}catch(e){}
    try{bind("cacheKey", cacheKey);}catch(e){}
    try{bind("toast", toast);}catch(e){}
    try{bind("once", once);}catch(e){}
    try{bind("csvCell", csvCell);}catch(e){}
    try{bind("toCsv", toCsv);}catch(e){}
    try{bind("parseCsv", parseCsv);}catch(e){}
    try{bind("downloadFile", downloadFile);}catch(e){}
    try{bind("chVal", chVal);}catch(e){}
    try{bind("resolveRef", resolveRef);}catch(e){}
    try{bind("crc32", crc32);}catch(e){}
    try{bind("xmlEsc", xmlEsc);}catch(e){}
    try{bind("colLetter", colLetter);}catch(e){}
    try{bind("cellXml", cellXml);}catch(e){}
    try{bind("sheetXml", sheetXml);}catch(e){}
    try{bind("xlsxWrite", xlsxWrite);}catch(e){}
    try{bind("zipStored", zipStored);}catch(e){}
    try{bind("inflateRaw", inflateRaw);}catch(e){}
    try{bind("_r16", _r16);}catch(e){}
    try{bind("_r32", _r32);}catch(e){}
    try{bind("parseZip", parseZip);}catch(e){}
    try{bind("xlsxRead", xlsxRead);}catch(e){}
    try{bind("colIdx", colIdx);}catch(e){}
    try{bind("parseSheet", parseSheet);}catch(e){}
    try{bind("downloadBytes", downloadBytes);}catch(e){}
    try{bind("KCOLS", KCOLS);}catch(e){}
    try{bind("exportKpis", exportKpis);}catch(e){}
    try{bind("triggerKpiImport", triggerKpiImport);}catch(e){}
    try{bind("cancelImport", cancelImport);}catch(e){}
    try{bind("importProgressModal", importProgressModal);}catch(e){}
    try{bind("updateImportProgress", updateImportProgress);}catch(e){}
    try{bind("finishImportProgress", finishImportProgress);}catch(e){}
    try{bind("importKpis", importKpis);}catch(e){}
    try{bind("closeOverlay", closeOverlay);}catch(e){}
    try{bind("confirmModal", confirmModal);}catch(e){}
    try{bind("drawer", drawer);}catch(e){}
    try{bind("selOpts", selOpts);}catch(e){}
    try{bind("refOpts", refOpts);}catch(e){}
    try{bind("kpiDriverOpts", kpiDriverOpts);}catch(e){}
    try{bind("statusBadge", statusBadge);}catch(e){}
    try{bind("pageHead", pageHead);}catch(e){}
    try{bind("notConnected", notConnected);}catch(e){}
    try{bind("shell", shell);}catch(e){}
    try{bind("toggleNav", toggleNav);}catch(e){}
    try{bind("setCtx", setCtx);}catch(e){}
    try{bind("ctxFilter", ctxFilter);}catch(e){}
    try{bind("viewProcesses", viewProcesses);}catch(e){}
    try{bind("procTableHtml", procTableHtml);}catch(e){}
    try{bind("procRender", procRender);}catch(e){}
    try{bind("procSearch", procSearch);}catch(e){}
    try{bind("exportProcesses", exportProcesses);}catch(e){}
    try{bind("triggerProcImport", triggerProcImport);}catch(e){}
    try{bind("importProcesses", importProcesses);}catch(e){}
    try{bind("toggleSub", toggleSub);}catch(e){}
    try{bind("processDrawer", processDrawer);}catch(e){}
    try{bind("refreshProcParent", refreshProcParent);}catch(e){}
    try{bind("procFuncOpts", procFuncOpts);}catch(e){}
    try{bind("refreshProcFunc", refreshProcFunc);}catch(e){}
    try{bind("isn", isn);}catch(e){}
    try{bind("saveProcess", saveProcess);}catch(e){}
    try{bind("already", already);}catch(e){}
    try{bind("viewProcess", viewProcess);}catch(e){}
    try{bind("renderStream", renderStream);}catch(e){}
    try{bind("buildSnapshotJson", buildSnapshotJson);}catch(e){}
    try{bind("writeSnapshot", writeSnapshot);}catch(e){}
    try{bind("startRedesign", startRedesign);}catch(e){}
    try{bind("submitRedesign", submitRedesign);}catch(e){}
    try{bind("approveRedesign", approveRedesign);}catch(e){}
    try{bind("activityDrawer", activityDrawer);}catch(e){}
    try{bind("saveActivity", saveActivity);}catch(e){}
    try{bind("relatedDrawer", relatedDrawer);}catch(e){}
    try{bind("saveRelated", saveRelated);}catch(e){}
    try{bind("delRelatedEntity", delRelatedEntity);}catch(e){}
    try{bind("addWorkflowDrawer", addWorkflowDrawer);}catch(e){}
    try{bind("saveWorkflowLink", saveWorkflowLink);}catch(e){}
    try{bind("unlinkWorkflow", unlinkWorkflow);}catch(e){}
    try{bind("editWorkflow", editWorkflow);}catch(e){}
    try{bind("saveWorkflow", saveWorkflow);}catch(e){}
    try{bind("uploadWorkflowFile", uploadWorkflowFile);}catch(e){}
    try{bind("downloadWorkflowFile", downloadWorkflowFile);}catch(e){}
    try{bind("pcrDrawer", pcrDrawer);}catch(e){}
    try{bind("savePcr", savePcr);}catch(e){}
    try{bind("pcrDecision", pcrDecision);}catch(e){}
    try{bind("doPcrReject", doPcrReject);}catch(e){}
    try{bind("kpiTreeCmp", kpiTreeCmp);}catch(e){}
    try{bind("hierDnDStart", hierDnDStart);}catch(e){}
    try{bind("hierDnDEnd", hierDnDEnd);}catch(e){}
    try{bind("hierDnDOver", hierDnDOver);}catch(e){}
    try{bind("hierDnDLeave", hierDnDLeave);}catch(e){}
    try{bind("hierDnDDrop", hierDnDDrop);}catch(e){}
    try{bind("hierUndo", hierUndo);}catch(e){}
    try{bind("hierDiscard", hierDiscard);}catch(e){}
    try{bind("hierSave", hierSave);}catch(e){}
    try{bind("viewKpiHierarchy", viewKpiHierarchy);}catch(e){}
    try{bind("hierNodeClick", hierNodeClick);}catch(e){}
    try{bind("hierNodeDblClick", hierNodeDblClick);}catch(e){}
    try{bind("toggleHierFocus", toggleHierFocus);}catch(e){}
    try{bind("clearHierFocusIfBackground", clearHierFocusIfBackground);}catch(e){}
    try{bind("applyHierFocusStyles", applyHierFocusStyles);}catch(e){}
    try{bind("hierDragStart", hierDragStart);}catch(e){}
    try{bind("viewKpi", viewKpi);}catch(e){}
    try{bind("newKpi", newKpi);}catch(e){}
    try{bind("editKpi", editKpi);}catch(e){}
    try{bind("fieldSel", fieldSel);}catch(e){}
    try{bind("kpiBuilder", kpiBuilder);}catch(e){}
    try{bind("relatedSection", relatedSection);}catch(e){}
    try{bind("delRelated", delRelated);}catch(e){}
    try{bind("addPath", addPath);}catch(e){}
    try{bind("addRule", addRule);}catch(e){}
    try{bind("addDriver", addDriver);}catch(e){}
    try{bind("addCross", addCross);}catch(e){}
    try{bind("required", required);}catch(e){}
    try{bind("collectKpi", collectKpi);}catch(e){}
    try{bind("rebuildKpi", rebuildKpi);}catch(e){}
    try{bind("gotoReqTab", gotoReqTab);}catch(e){}
    try{bind("saveKpi", saveKpi);}catch(e){}
    try{bind("ensureSetupScope", ensureSetupScope);}catch(e){}
    try{bind("setSuRegion", setSuRegion);}catch(e){}
    try{bind("setSuBu", setSuBu);}catch(e){}
    try{bind("setupKpiRows", setupKpiRows);}catch(e){}
    try{bind("viewSetupKpis", viewSetupKpis);}catch(e){}
    try{bind("orgKpiModal", orgKpiModal);}catch(e){}
    try{bind("orgKpiTypeChanged", orgKpiTypeChanged);}catch(e){}
    try{bind("orgKpiCreate", orgKpiCreate);}catch(e){}
    try{bind("setupKpiTableHtml", setupKpiTableHtml);}catch(e){}
    try{bind("setupKcEdit", setupKcEdit);}catch(e){}
    try{bind("setupKcRecFilter", setupKcRecFilter);}catch(e){}
    try{bind("setupKcSearch", setupKcSearch);}catch(e){}
    try{bind("setupKcToggle", setupKcToggle);}catch(e){}
    try{bind("setupKcExpandAll", setupKcExpandAll);}catch(e){}
    try{bind("setupKcSetChoice", setupKcSetChoice);}catch(e){}
    try{bind("setupKcSetLookup", setupKcSetLookup);}catch(e){}
    try{bind("viewSetupBindings", viewSetupBindings);}catch(e){}
    try{bind("setupBindingsHtml", setupBindingsHtml);}catch(e){}
    try{bind("setupBindAddModal", setupBindAddModal);}catch(e){}
    try{bind("setupBindAdd", setupBindAdd);}catch(e){}
    try{bind("setupBindSet", setupBindSet);}catch(e){}
    try{bind("setupBindDel", setupBindDel);}catch(e){}
    try{bind("applyOrgLinkFixedLookups", applyOrgLinkFixedLookups);}catch(e){}
    try{bind("ensureOrgLinkMeta", ensureOrgLinkMeta);}catch(e){}
    try{bind("rawFetch", rawFetch);}catch(e){}
    try{bind("rawCreate", rawCreate);}catch(e){}
    try{bind("rawUpdate", rawUpdate);}catch(e){}
    try{bind("rawDelete", rawDelete);}catch(e){}
    try{bind("rawList", rawList);}catch(e){}
    try{bind("diagList", diagList);}catch(e){}
    try{bind("lookupValueCol", lookupValueCol);}catch(e){}
    try{bind("rawSelectCols", rawSelectCols);}catch(e){}
    try{bind("loadOrgMasters", loadOrgMasters);}catch(e){}
    try{bind("loadLinkRows", loadLinkRows);}catch(e){}
    try{bind("linkCfg", linkCfg);}catch(e){}
    try{bind("linkHead", linkHead);}catch(e){}
    try{bind("linkTableHtml", linkTableHtml);}catch(e){}
    try{bind("linkSetNum", linkSetNum);}catch(e){}
    try{bind("linkDel", linkDel);}catch(e){}
    try{bind("orgLinkAddModal", orgLinkAddModal);}catch(e){}
    try{bind("orgLinkAdd", orgLinkAdd);}catch(e){}
    try{bind("loadAchievement", loadAchievement);}catch(e){}
    try{bind("achievementBlock", achievementBlock);}catch(e){}
    try{bind("viewSetupOrgLinkage", viewSetupOrgLinkage);}catch(e){}
    try{bind("loadRefsIfNeeded", loadRefsIfNeeded);}catch(e){}
    try{bind("shellFor", shellFor);}catch(e){}
    try{bind("render", render);}catch(e){}
    try{bind("viewSnapshot", viewSnapshot);}catch(e){}
    try{bind("startLive", startLive);}catch(e){}
    try{bind("loadUser", loadUser);}catch(e){}
    try{bind("installParentModelDrivenNavHide", installParentModelDrivenNavHide);}catch(e){}
    try{bind("ensure", ensure);}catch(e){}
    try{bind("collapseNavRail", collapseNavRail);}catch(e){}
    try{bind("sched", sched);}catch(e){}
    try{bind("boot", boot);}catch(e){}
    try{bind("idOf", idOf);}catch(e){}
    try{bind("m", m);}catch(e){}
    try{bind("optList", optList);}catch(e){}
    try{bind("fv", fv);}catch(e){}
    try{bind("lid", lid);}catch(e){}
    try{bind("lnm", lnm);}catch(e){}
    try{bind("nameOf", nameOf);}catch(e){}
    try{bind("deptNameOf", deptNameOf);}catch(e){}
    try{bind("refName", refName);}catch(e){}
    try{bind("procSeqOf", procSeqOf);}catch(e){}
    try{bind("procIsSub", procIsSub);}catch(e){}
    try{bind("sync", sync);}catch(e){}
    try{bind("$", $);}catch(e){}
    try{bind("root", root);}catch(e){}
    try{bind("esc", esc);}catch(e){}
    try{bind("go", go);}catch(e){}
    try{bind("fmtDate", fmtDate);}catch(e){}
    try{bind("u16", u16);}catch(e){}
    try{bind("CHOICE_DEFS", CHOICE_DEFS);}catch(e){}
    try{bind("tick", tick);}catch(e){}
    try{bind("loading", loading);}catch(e){}
    try{bind("chip", chip);}catch(e){}
    try{bind("isSub", isSub);}catch(e){}
    try{bind("seqOf", seqOf);}catch(e){}
    try{bind("bySeq", bySeq);}catch(e){}
    try{bind("subsOf", subsOf);}catch(e){}
    try{bind("cov", cov);}catch(e){}
    try{bind("stepCircle", stepCircle);}catch(e){}
    try{bind("row", row);}catch(e){}
    try{bind("funcKeyOf", funcKeyOf);}catch(e){}
    try{bind("funcNameOf", funcNameOf);}catch(e){}
    try{bind("v", v);}catch(e){}
    try{bind("open", open);}catch(e){}
    try{bind("cnt", cnt);}catch(e){}
    try{bind("kpiTreeTypeClass", kpiTreeTypeClass);}catch(e){}
    try{bind("renderNode", renderNode);}catch(e){}
    try{bind("head", head);}catch(e){}
    try{bind("colOf", colOf);}catch(e){}
    try{bind("rowOfId", rowOfId);}catch(e){}
    try{bind("rowTop", rowTop);}catch(e){}
    try{bind("link", link);}catch(e){}
    try{bind("nm", nm);}catch(e){}
    try{bind("colX", colX);}catch(e){}
    try{bind("g", g);}catch(e){}
    try{bind("KDEFAULTS", KDEFAULTS);}catch(e){}
    try{bind("gv", gv);}catch(e){}
    try{bind("roleFuncId", roleFuncId);}catch(e){}
    try{bind("rolesOf", rolesOf);}catch(e){}
    try{bind("matchFunc", matchFunc);}catch(e){}
    try{bind("funcOf", funcOf);}catch(e){}
    try{bind("funcDeptOf", funcDeptOf);}catch(e){}
    try{bind("opt", opt);}catch(e){}
    try{bind("dirOpts", dirOpts);}catch(e){}
    try{bind("orgOutName", orgOutName);}catch(e){}
    try{bind("orgOutcName", orgOutcName);}catch(e){}
    try{bind("buLabel", buLabel);}catch(e){}
    try{bind("pretty", pretty);}catch(e){}
  }
  publishPulseGlobals();
  boot();
  return function stopPulse(){
    _disposed = true;
    _dispose.splice(0).forEach(function(fn){ try{ fn(); }catch(e){} });
  };
}
