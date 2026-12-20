// Seed data for the in-memory Dataverse. Field names match btmWebResource.js (T / F / PRIMARY).
// Lookups are written as { lk: [targetLogical, id] }.

export const SCHEMA = {
  primaryId: { businessunit: 'businessunitid' },
  primaryName: {
    strategy_process: 'strategy_name', strategy_kpis: 'strategy_name', anoyer_role: 'anoyer_name',
    hr_function: 'hr_name', cr603_chklst_departments: 'hr_name', cr603_sections: 'cr603_name',
    btm_processactivity: 'btm_activitycode', btm_workflow: 'btm_workflowcode', btm_workflowprocess: 'btm_name',
    btm_processrelatedentity: 'btm_linkcode', btm_processsnapshot: 'btm_name', btm_kpidriverbinding: 'btm_name',
    btm_kpiprocesspath: 'btm_name', btm_kpicrossfunction: 'btm_name', btm_decisionrule: 'btm_rulename',
    btm_processchangerequest: 'btm_name', btm_entity: 'btm_entityname', businessunit: 'name', crd04_regions: 'crd04_name',
    pm_orgoutput: 'pm_name', pm_orgoutcome: 'pm_name', pm_orgoutputoutcome: 'pm_name',
    pm_outputcontribution: 'pm_name', pm_outcomecontribution: 'pm_name',
    pm_orgoutputachievment: 'pm_name', pm_orgoutcomeachievment: 'pm_name',
  },
  // Only the Org Linkage tables are discovered from relationship metadata by the app.
  lookups: {
    pm_outputcontribution: { pm_sourcekpi: 'strategy_kpis', pm_targetoutput: 'pm_orgoutput', pm_businessunit: 'businessunit' },
    pm_outcomecontribution: { pm_sourcekpi: 'strategy_kpis', pm_targetoutcome: 'pm_orgoutcome', pm_businessunit: 'businessunit' },
    pm_orgoutputoutcome: { pm_orgoutput: 'pm_orgoutput', pm_orgoutcome: 'pm_orgoutcome' },
    pm_orgoutputachievment: { pm_orgoutput: 'pm_orgoutput', pm_businessunit: 'businessunit' },
    pm_orgoutcomeachievment: { pm_orgoutcome: 'pm_orgoutcome', pm_businessunit: 'businessunit' },
  },
  numeric: {
    pm_outputcontribution: [{ name: 'pm_weight', label: 'Weight' }],
    pm_outcomecontribution: [{ name: 'pm_weight', label: 'Weight' }],
    pm_orgoutputoutcome: [{ name: 'pm_weight', label: 'Weight' }],
    // Ranges as set on the real columns; Dataverse refuses a value outside them (Bug 90614).
    btm_kpiprocesspath: [{ name: 'btm_sequence', label: 'Sequence', type: 'Integer', min: 1, max: 999 }],
    btm_kpidriverbinding: [{ name: 'btm_driverweight', label: 'Driver Weight', type: 'Decimal', min: 0, max: 100 }],
  },
  // Text column limits, served as metadata and enforced on write like Dataverse does.
  text: {
    strategy_process: [{ name: 'strategy_name', label: 'Process Name', max: 100 }, { name: 'btm_description', label: 'Description', max: 2000, memo: true }],
    // The generated Context ID (KPI_Context_<code>_<function>) is longer than 30, so it must be cut to fit.
    strategy_kpis: [{ name: 'strategy_name', label: 'KPI Name', max: 850 }, { name: 'btm_kpicontextid', label: 'KPI Context ID', max: 30 }],
    btm_kpidriverbinding: [{ name: 'btm_relationshipdescription', label: 'Relationship Description', max: 50 }],
  },
};

/* Choice labels: real Dataverse returns them as FormattedValue annotations. */
const m = (...labels) => Object.fromEntries(labels.map((l, i) => [i + 1, l]));
const SECTOR = m('BD', 'Charity', 'Management', 'Medical', 'Non-Medical', 'Paramedical', 'RCM', 'Special Need', 'Strategy & Transformation', 'Vocational Qualification');
SCHEMA.choices = {
  strategy_process: {
    strategy_processtype: { 620930000: 'Main Process', 620930001: 'Sub Process' },
    btm_status: m('Draft', 'Active', 'Under Redesign', 'Retired'),
    btm_sector: SECTOR,
    btm_policycoveragetype: m('Advisory', 'Mandatory'),
    strategy_scope: { 620930000: 'Group', 620930001: 'KSA', 620930002: 'Egypt' },
  },
  strategy_kpis: {
    cr18c_recordtype: { 1: 'KPI', 2: 'Data' },
    strategy_kpitype: { 620930000: 'Outcome', 620930001: 'Output', 620930002: 'Sub Outcome', 620930003: 'Sub Output', 620930004: 'Process', 620930005: 'Sub Process', 620930006: 'Input' },
    strategy_aggregatetype: { 989230000: 'Percentage', 989230001: 'Value' },
    strategy_kpilevel: { 620930000: 'Old', 620930001: 'New' },
    btm_kpilayer: m('Cause', 'Driver', 'Effect'),
    btm_polarity: m('Higher is Better', 'Lower is Better'),
    btm_unitofmeasure: m('%', 'Currency (SAR)', 'Currency (EGP)', 'Count', 'Days', 'Score', 'Ratio'),
    btm_status: m('Draft', 'Pending BI Review', 'Active', 'Under Redesign', 'Retired'),
    btm_setupphase: m('Initial Setup', 'Redesign'),
    btm_thresholdseverity: m('Low', 'Medium', 'High', 'Critical'),
    btm_sourcesystem: m('BI', 'HMIS', 'CRM Dynamics', 'DT', 'Manual', 'Other'),
    btm_refreshfrequency: m('Real-time', 'Hourly', 'Daily', 'Weekly', 'Monthly'),
    btm_measurementfrequency: m('Daily', 'Weekly', 'Monthly', 'Quarterly', 'Annually'),
    btm_techowner: m('BI', 'HMIS Team', 'CRM Dynamics', 'DT'),
    btm_pmhandoffstatus: m('Pending P&M', 'Measurement Active'),
    btm_region: m('KSA', 'Egypt'),
    btm_sector: SECTOR,
  },
  btm_processactivity: {
    btm_activitytype: m('Manual', 'Automated', 'Decision', 'Hybrid'),
    btm_linkedsystem: m('PowerApps', 'Dotcare', 'CRM Dynamics', 'External Tool', 'Zapier / Make', 'SharePoint', 'Other'),
    btm_status: m('Active', 'Under Redesign', 'Retired'),
  },
  btm_workflow: { btm_status: m('Draft', 'Active', 'Retired') },
  btm_processrelatedentity: { btm_status: m('Active', 'Retired') },
  btm_processsnapshot: { btm_snapshottype: m('As-Is', 'To-Be', 'Implemented') },
  btm_kpidriverbinding: { btm_impactdirection: m('Positive', 'Negative') },
  btm_kpiprocesspath: { btm_pathtype: m('Primary', 'Related') },
  btm_decisionrule: { btm_conditionoperator: m('Above', 'Below', 'Between', 'Equals'), btm_actiontype: m('Investigate', 'Escalate', 'Alert', 'Create Task') },
  btm_processchangerequest: { btm_status: m('Draft', 'Approved', 'Rejected') },
  btm_entity: { btm_entitycategory: m('Clinical', 'Financial', 'Administrative', 'Operational', 'Master Data', 'Other') },
};

const g = (n) => '00000000-0000-4000-8000-' + String(n).padStart(12, '0');

/* Stable ids the specs refer to. */
export const ID = {
  regionKsa: g(1), regionEgypt: g(2), regionGroup: g(3),
  buKsa: g(11), buEgypt: g(12), buHospKsa: g(13), buHospEgypt: g(14), buGroupHq: g(15),
  deptAccount: g(20), deptFinance: g(21), deptOps: g(22),
  funcRevenue: g(31), funcAccounting: g(32), funcPatient: g(33),
  roleFinMgr: g(41), roleBi: g(42), roleOpsLead: g(43),
  sectionBilling: g(51),
  entPatient: g(61), entInvoice: g(62),
  wfClaims: g(71),
  procClaims: g(81), procReview: g(82), procOps: g(83),
  kpiCollection: g(101), kpiClaims: g(102), kpiDenial: g(103), kpiBlank: g(104), kpiWait: g(105), kpiSatisfaction: g(106),
  drvClaimsToCollection: g(121),
  rule1: g(131),
  path1: g(141),
  cf1: g(151),
  act1: g(161), act2: g(162),
  pcr1: g(171),
  wfp1: g(181),
  rel1: g(191),
  outRevenue: g(201), outcFinancial: g(211),
  ocKsa: g(221), oo1: g(231),
  achOut1: g(241), achOut2: g(242), achOutc1: g(243),
};

const lk = (target, id) => ({ lk: [target, id] });

export function buildSeed() {
  return {
    crd04_regions: [
      { id: ID.regionKsa, crd04_name: 'KSA' },
      { id: ID.regionEgypt, crd04_name: 'Egypt' },
      { id: ID.regionGroup, crd04_name: 'Group' },
    ],
    businessunit: [
      { id: ID.buKsa, name: 'Andalusia KSA', cr603_region: lk('crd04_regions', ID.regionKsa) },
      { id: ID.buEgypt, name: 'Andalusia Egypt', cr603_region: lk('crd04_regions', ID.regionEgypt) },
      // Same name in two regions: the Business Unit filter must tell them apart.
      { id: ID.buHospKsa, name: 'Andalusia Hospitals', cr603_region: lk('crd04_regions', ID.regionKsa) },
      { id: ID.buHospEgypt, name: 'Andalusia Hospitals', cr603_region: lk('crd04_regions', ID.regionEgypt) },
      { id: ID.buGroupHq, name: 'Andalusia Group HQ', cr603_region: lk('crd04_regions', ID.regionGroup) },
    ],
    cr603_chklst_departments: [      { id: g(29) }, // nameless, see anoyer_role

      // Sorts first and has no functions — the Setup pages must not open on it.
      { id: ID.deptAccount, hr_name: 'Account Management' },
      { id: ID.deptFinance, hr_name: 'Finance' },
      { id: ID.deptOps, hr_name: 'Operations' },
    ],
    hr_function: [      { id: g(39), hr_department: lk('cr603_chklst_departments', ID.deptFinance) }, // nameless, see anoyer_role

      { id: ID.funcRevenue, hr_name: 'Revenue Cycle', hr_department: lk('cr603_chklst_departments', ID.deptFinance) },
      { id: ID.funcAccounting, hr_name: 'Accounting', hr_department: lk('cr603_chklst_departments', ID.deptFinance) },
      { id: ID.funcPatient, hr_name: 'Patient Services', hr_department: lk('cr603_chklst_departments', ID.deptOps) },
    ],
    anoyer_role: [      { id: g(49) }, // saved without a name, as some live reference records are: never offered in a list (Bug 84649)

      { id: ID.roleFinMgr, anoyer_name: 'Finance Manager' },
      { id: ID.roleBi, anoyer_name: 'BI Analyst' },
      { id: ID.roleOpsLead, anoyer_name: 'Operations Lead' },
    ],
    cr603_sections: [{ id: ID.sectionBilling, cr603_name: 'Billing' }],
    btm_entity: [
      { id: ID.entPatient, btm_entityname: 'Patient', btm_entitycategory: 1, btm_description: 'Patient master record' },
      { id: ID.entInvoice, btm_entityname: 'Invoice', btm_entitycategory: 2, btm_description: 'Billing invoice' },
    ],
    btm_workflow: [
      { id: ID.wfClaims, btm_workflowcode: 'WF-001', btm_workflowname: 'Claims Workflow', btm_version: '1.0', btm_status: 2, btm_owner: 'Finance' },
    ],
    strategy_process: [
      {
        id: ID.procClaims, strategy_name: 'Claims Submission', btm_processcode: 'PRC-001', strategy_processtype: 620930000,
        strategy_department: lk('cr603_chklst_departments', ID.deptFinance), strategy_function: lk('hr_function', ID.funcRevenue),
        btm_processrole: lk('anoyer_role', ID.roleFinMgr), btm_status: 2, btm_description: 'Submit insurance claims', strategy_sequence: 1,
      },
      {
        id: ID.procReview, strategy_name: 'Claim Review', btm_processcode: 'PRC-002', strategy_processtype: 620930001,
        strategy_mainprocess: lk('strategy_process', ID.procClaims),
        strategy_department: lk('cr603_chklst_departments', ID.deptFinance), strategy_function: lk('hr_function', ID.funcRevenue),
        btm_processrole: lk('anoyer_role', ID.roleFinMgr), btm_status: 1, btm_description: 'Review a claim before submission', strategy_sequence: 2,
      },
      {
        id: ID.procOps, strategy_name: 'Patient Check-in', btm_processcode: 'PRC-010', strategy_processtype: 620930000,
        strategy_department: lk('cr603_chklst_departments', ID.deptOps), strategy_function: lk('hr_function', ID.funcPatient),
        btm_processrole: lk('anoyer_role', ID.roleOpsLead), btm_status: 2, btm_description: 'Front desk check-in', strategy_sequence: 1,
      },
    ],
    strategy_kpis: [
      {
        id: ID.kpiCollection, strategy_name: 'Collection Rate', cr18c_kpicode: 'KPI-001', btm_kpicontextid: 'FIN-REV-001',
        strategy_kpitype: 620930000, btm_kpilayer: 3, btm_polarity: 1, strategy_aggregatetype: 989230000, btm_status: 3,
        btm_unitofmeasure: 1, btm_kpiformula: 'Collected / Billed', btm_numerator: 'Collected', btm_denominator: 'Billed',
        btm_businessdefinition: 'Share of billed revenue collected', btm_kpibusinessname: 'Cash collection', btm_thresholdseverity: 3,
        strategy_department: lk('cr603_chklst_departments', ID.deptFinance), strategy_function: lk('hr_function', ID.funcRevenue),
        strategy_process: lk('strategy_process', ID.procClaims), strategy_region: lk('crd04_regions', ID.regionKsa),
        btm_kpiownerrole: lk('anoyer_role', ID.roleFinMgr),
      },
      {
        id: ID.kpiClaims, strategy_name: 'Claims Submitted', cr18c_kpicode: 'KPI-002', cr18c_recordtype: 1, strategy_kpitype: 620930001, btm_kpilayer: 2,
        btm_polarity: 1, strategy_aggregatetype: 989230001, btm_status: 1,
        strategy_department: lk('cr603_chklst_departments', ID.deptFinance), strategy_function: lk('hr_function', ID.funcRevenue),
        strategy_process: lk('strategy_process', ID.procClaims),
      },
      {
        id: ID.kpiDenial, strategy_name: 'Denial Rate & Rework', cr18c_kpicode: 'KPI-003', strategy_kpitype: 620930004, btm_kpilayer: 1,
        btm_polarity: 2, strategy_aggregatetype: 989230000, btm_status: 2,
        strategy_department: lk('cr603_chklst_departments', ID.deptFinance), strategy_function: lk('hr_function', ID.funcRevenue),
      },
      {
        id: ID.kpiBlank, strategy_name: 'Unclassified KPI', cr18c_kpicode: 'KPI-004', cr18c_recordtype: 2,
        strategy_department: lk('cr603_chklst_departments', ID.deptFinance), strategy_function: lk('hr_function', ID.funcRevenue),
      },
      {
        id: ID.kpiWait, strategy_name: 'Average Wait Time', cr18c_kpicode: 'KPI-010', strategy_kpitype: 620930001, btm_kpilayer: 2,
        btm_polarity: 2, strategy_aggregatetype: 989230001, btm_status: 3,
        strategy_department: lk('cr603_chklst_departments', ID.deptOps), strategy_function: lk('hr_function', ID.funcPatient),
      },
      {
        id: ID.kpiSatisfaction, strategy_name: 'Patient Satisfaction', cr18c_kpicode: 'KPI-011', strategy_kpitype: 620930000, btm_kpilayer: 3,
        btm_polarity: 1, strategy_aggregatetype: 989230000, btm_status: 3,
        strategy_department: lk('cr603_chklst_departments', ID.deptOps), strategy_function: lk('hr_function', ID.funcPatient),
      },
    ],
    btm_kpidriverbinding: [
      {
        id: ID.drvClaimsToCollection, btm_name: 'Claims → Collection', btm_impactdirection: 1, btm_driverweight: 60, btm_investigationorder: 1,
        btm_relationshipdescription: 'More claims submitted on time lifts collection',
        btm_kpi: lk('strategy_kpis', ID.kpiCollection), btm_driverkpi: lk('strategy_kpis', ID.kpiClaims),
      },
    ],
    btm_decisionrule: [
      {
        id: ID.rule1, btm_rulename: 'Collection below 80%', btm_conditionoperator: 2, btm_thresholdvalue: 80, btm_duration: 2,
        btm_actiontype: 1, btm_duedays: 5, btm_kpi: lk('strategy_kpis', ID.kpiCollection), btm_actionowner: lk('anoyer_role', ID.roleFinMgr),
      },
    ],
    btm_kpiprocesspath: [
      { id: ID.path1, btm_name: 'Primary path', btm_pathtype: 1, btm_sequence: 1, btm_kpi: lk('strategy_kpis', ID.kpiCollection), btm_process: lk('strategy_process', ID.procClaims) },
    ],
    btm_kpicrossfunction: [
      { id: ID.cf1, btm_name: 'Accounting contributes', btm_contributiontype: 1, btm_kpi: lk('strategy_kpis', ID.kpiCollection), btm_contributingfunction: lk('hr_function', ID.funcAccounting), btm_crossfunctionrole: lk('anoyer_role', ID.roleBi) },
    ],
    btm_processactivity: [
      { id: ID.act1, btm_activitycode: 'ACT-001', btm_activityname: 'Prepare claim', btm_sequenceorder: 1, btm_activitytype: 1, btm_status: 1, btm_description: 'Collect documents', btm_parentprocess: lk('strategy_process', ID.procClaims), btm_performerrole: lk('anoyer_role', ID.roleFinMgr) },
      { id: ID.act2, btm_activitycode: 'ACT-002', btm_activityname: 'Submit to insurer', btm_sequenceorder: 2, btm_activitytype: 2, btm_status: 1, btm_description: 'Send claim', btm_parentprocess: lk('strategy_process', ID.procClaims), btm_performerrole: lk('anoyer_role', ID.roleFinMgr) },
    ],
    btm_processchangerequest: [
      { id: ID.pcr1, btm_name: 'CR-001', btm_need: 'Automate claim checks', btm_status: 1, btm_process: lk('strategy_process', ID.procClaims) },
    ],
    btm_workflowprocess: [
      { id: ID.wfp1, btm_name: 'WF-001 ↔ PRC-001', btm_workflow: lk('btm_workflow', ID.wfClaims), btm_process: lk('strategy_process', ID.procClaims) },
    ],
    btm_processrelatedentity: [
      { id: ID.rel1, btm_linkcode: 'REL-001', btm_status: 1, btm_description: 'Claims reference invoices', btm_parentprocess: lk('strategy_process', ID.procClaims), btm_entitytype: lk('btm_entity', ID.entInvoice) },
    ],
    btm_processsnapshot: [],
    pm_orgoutput: [{ id: ID.outRevenue, pm_name: 'Revenue Growth' }],
    pm_orgoutcome: [{ id: ID.outcFinancial, pm_name: 'Financial Sustainability' }],
    pm_outputcontribution: [
      { id: ID.ocKsa, pm_name: 'Claims → Revenue Growth', pm_weight: 50, pm_sourcekpi: lk('strategy_kpis', ID.kpiClaims), pm_targetoutput: lk('pm_orgoutput', ID.outRevenue), pm_businessunit: lk('businessunit', ID.buKsa) },
    ],
    pm_outcomecontribution: [],
    pm_orgoutputoutcome: [
      { id: ID.oo1, pm_name: 'Revenue → Sustainability', pm_weight: 100, pm_orgoutput: lk('pm_orgoutput', ID.outRevenue), pm_orgoutcome: lk('pm_orgoutcome', ID.outcFinancial) },
    ],
    pm_orgoutputachievment: [
      { id: ID.achOut1, pm_name: 'Revenue Growth Oct', pm_year: 2026, pm_month: 10, pm_actual: 90, pm_target: 100, pm_baseline: 80, pm_historical: 85, pm_orgoutput: lk('pm_orgoutput', ID.outRevenue), pm_businessunit: lk('businessunit', ID.buKsa) },
      { id: ID.achOut2, pm_name: 'Revenue Growth Nov', pm_year: 2026, pm_month: 11, pm_actual: 95, pm_target: 100, pm_baseline: 80, pm_historical: 85, pm_orgoutput: lk('pm_orgoutput', ID.outRevenue), pm_businessunit: lk('businessunit', ID.buKsa) },
    ],
    pm_orgoutcomeachievment: [
      { id: ID.achOutc1, pm_name: 'Sustainability Nov', pm_year: 2026, pm_month: 11, pm_actual: 70, pm_target: 75, pm_orgoutcome: lk('pm_orgoutcome', ID.outcFinancial), pm_businessunit: lk('businessunit', ID.buEgypt) },
    ],
  };
}
