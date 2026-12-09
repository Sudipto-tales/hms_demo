/* HMS demo — Setup Flows + System Map / checkpoints / deployments sample data (Doc 09). All fictional. */

/* ---------- Step library (Doc 09 §1.1) ----------
 * mod: platform module key (step hidden if tenant lacks it) · tm: module key in the tenant app · nav: tenant screen */
const P_STEP_LIB = {
  profile:   { title: 'Organisation profile',        icon: 'building-2',     nav: 'settings',              rule: 'Address and registration no. filled', desc: 'Name, address, registration & licence numbers' },
  gst:       { title: 'Tax & GST',                   icon: 'percent',        nav: 'settings',              rule: 'GSTIN verified, or “not registered” chosen', desc: 'GSTIN, tax rules on services and medicines' },
  licence:   { title: 'Drug licence numbers',        icon: 'badge-check',    nav: 'settings',              rule: 'Form 20/21 licence no. + expiry entered', desc: 'Retail drug licence, pharmacist registration', cats: ['shop'] },
  branches:  { title: 'Branches',                    icon: 'git-branch',     nav: 'settings',              rule: '≥ 1 branch with address', desc: 'Sites of this organisation', mod: 'branches' },
  departments:{ title: 'Departments',                icon: 'layout-grid',    nav: 'departments',           rule: '≥ 3 departments', desc: 'OPD, IPD, lab, pharmacy…', cats: ['hospital', 'clinic'] },
  staff:     { title: 'Add employees',               icon: 'user-plus',      nav: 'staff:list',            rule: '≥ 2 employees added', desc: 'Everyone on the payroll, doctors and nurses too' },
  roles:     { title: 'Assign roles',                icon: 'shield-check',   nav: 'staff:roles',           rule: 'No employee waiting for a role', desc: 'Permission bundles per branch' },
  logins:    { title: 'Issue logins',                icon: 'key-round',      nav: 'staff:list',            rule: 'No invites pending', desc: 'Usernames sent by WhatsApp / email' },
  doctors:   { title: 'Doctors & schedules',         icon: 'stethoscope',    nav: 'doctors:list',          rule: '≥ 1 doctor with a weekly schedule', desc: 'Specialty, registration no., weekly slots', mod: 'doctors' },
  fees:      { title: 'Consultation fees & tariffs', icon: 'indian-rupee',   nav: 'settings',              rule: 'A fee for every doctor', desc: 'Consultation, procedure and service prices', cats: ['hospital', 'clinic'] },
  slots:     { title: 'Appointment slot rules',      icon: 'calendar-clock', nav: 'appointments:calendar', rule: 'Slot length + working hours set', desc: 'Slot length, working hours, holidays', mod: 'appointments', tm: 'appointments' },
  rxtemplate:{ title: 'Prescription template',       icon: 'file-text',      nav: 'prescriptions',         rule: 'Letterhead chosen', desc: 'Letterhead, signature, language', mod: 'prescriptions', tm: 'prescriptions' },
  wards:     { title: 'Wards & beds',                icon: 'bed-double',     nav: 'beds',                  rule: '≥ 1 ward with beds and a bed tariff', desc: 'Wards, beds, ICU, bed charges', mod: 'ipd', tm: 'ipd' },
  labcat:    { title: 'Lab test catalogue',          icon: 'flask-round',    nav: 'laboratory',            rule: '≥ 10 tests priced', desc: 'Tests, reference ranges, prices', mod: 'lab', tm: 'lab' },
  pharmacy:  { title: 'Pharmacy counters',           icon: 'store',          nav: 'pharmacies',            rule: '≥ 1 pharmacy login', desc: 'One login per counter', mod: 'counters', tm: 'pharmacy' },
  medmaster: { title: 'Medicine master upload',      icon: 'upload',         nav: 'pharmacy',              rule: '≥ 100 medicines imported', desc: 'CSV / Excel: brand, generic, HSN, GST %, schedule', mod: 'medmaster', tm: 'pharmacy' },
  stock:     { title: 'Opening stock',               icon: 'package',        nav: 'pharmacy',              rule: 'Batch + expiry for every item', desc: 'Quantities, batches and expiry dates', mod: 'stock', tm: 'pharmacy' },
  suppliers: { title: 'Suppliers',                   icon: 'truck',          nav: 'pharmacy',              rule: '≥ 1 supplier', desc: 'Distributors, GSTIN, credit days', mod: 'purchase', tm: 'pharmacy' },
  channels:  { title: 'SMS / WhatsApp / email',      icon: 'send',           nav: 'channels',              rule: 'OTP + reminder routes sent a test', desc: 'Providers and purpose routing' },
  payments:  { title: 'Patient payments',            icon: 'credit-card',    nav: 'payments:gateways',     rule: 'Gateway connected, or “cash only” chosen', desc: 'UPI / card gateway for patient bills' },
  posbill:   { title: 'Bill / invoice template',     icon: 'printer',        nav: 'payments:invoice',      rule: 'Template chosen', desc: 'Classic, minimal or modern' },
  payroll:   { title: 'Payroll setup',               icon: 'wallet',         nav: 'payroll',               rule: 'Salary structure + pay day', desc: 'Salary structures, PF/ESI, pay day', mod: 'payroll', tm: 'hr' },
  account:   { title: 'Billing contact & account',   icon: 'landmark',       nav: 'account',               rule: 'Billing address + bank verified', desc: 'Where HMS sends invoices' },
  golive:    { title: 'Go-live check',               icon: 'rocket',         nav: 'dashboard:overview',    rule: 'All required steps done → platform notified', desc: 'Request go-live; HMS reviews and confirms' },
};

const pFlow = (label, cat, icon, tone, ver, list) => ({ label, cat, icon, tone, version: ver, status: 'published', updated: '18 Nov 2026', by: 'Ravi Kumar',
  settings: { gate: true, remind: 3, specialist: cat !== 'other' }, steps: list.split(' ').map(k => ({ key: k.replace('*', ''), required: k.endsWith('*') })) });
function pMakeFlows() {
  return {
    hospital: pFlow('Hospital', 'hospital', 'hospital', 'violet', 3, 'profile* gst* branches departments* staff* roles* logins* doctors* fees* slots wards* labcat pharmacy channels* payments posbill payroll account* golive*'),
    clinic:   pFlow('Clinic', 'clinic', 'stethoscope', 'sky', 2, 'profile* doctors* fees* slots* staff logins* rxtemplate* channels* payments posbill account* golive*'),
    shop:     pFlow('Medical Shop', 'shop', 'pill', 'emerald', 2, 'profile* licence* gst* medmaster* stock* suppliers staff logins* pharmacy posbill* payments account* golive*'),
    other:    pFlow('Other / custom', 'other', 'shapes', 'slate', 1, 'profile* staff* logins* account* golive*'),
  };
}
/* tenant → how many steps of its flow are done, days in setup */
const P_SETUP_PROGRESS = { sun: [99, 0], moon: [9, 0], lifeline: [99, 0], carewell: [99, 0], smile: [99, 0], 'apollo-meds': [99, 0], citycare: [99, 0], greenleaf: [99, 0], newlife: [4, 12] };

/* ---------- System map (Doc 09 §2) ---------- */
const SYS_COLS = [10, 230, 450, 670, 890, 1110];
const SYS_LAYERS = ['Edge', 'Core platform', 'Modules', 'Modules', 'Data & jobs', 'External'];
const n = (key, col, row, label, icon, o = {}) => ({ key, col, row, label, icon, pkg: o.pkg || '', team: o.team || 'Core', fns: o.fns || [], checks: o.checks || [], runbook: o.runbook || '' });
const ck = (name, value, threshold, status = 'ok') => ({ name, value, threshold, status });
function pMakeSystem() {
  const nodes = [
    n('dns', 0, 0, 'DNS & TLS', 'globe', { team: 'Infra', checks: [ck('Wildcard cert *.hms.com expiry', '58 days', '> 14 days'), ck('DNS resolve time', '12 ms', '< 100 ms')], runbook: 'Cert renews via certbot DNS-01. If expiry < 14 d: check the renew cron and the DNS API token.' }),
    n('nginx', 0, 1, 'nginx · load balancer', 'network', { team: 'Infra', checks: [ck('5xx rate', '0.02%', '< 1%'), ck('p95 latency', '180 ms', '< 800 ms')], runbook: '5xx spike: check upstream API replicas; nginx error.log; recent deploy.' }),
    n('spa', 0, 2, 'Web app (React SPA)', 'monitor', { team: 'Frontend', pkg: 'web/', checks: [ck('Bundle served', '200 OK', '200'), ck('Browser JS error rate', '0.1%', '< 1%')], runbook: 'JS error spike: open RUM, filter by release; roll back SPA only if needed.' }),
    n('api', 1, 0, 'Go API (REST)', 'server', { pkg: 'cmd/api', fns: [['router.Serve()', 0, 42]], checks: [ck('/healthz', 'healthy · 3/3 replicas', 'all healthy'), ck('Error rate', '0.3%', '< 1%'), ck('p95 latency', '240 ms', '< 800 ms')] }),
    n('resolver', 1, 1, 'Tenant resolver', 'split', { pkg: 'internal/tenancy', fns: [['ResolveHost()', 0, 2], ['LoadTenant()', 0, 4]], checks: [ck('Tenant cache hit', '99.1%', '> 95%'), ck('Suspended-tenant blocks honoured', '100%', '100%')], runbook: 'Wrong tenant data = Sev-1. Freeze writes, check Host header handling and cache keys.' }),
    n('auth', 1, 2, 'Auth & sessions', 'key-round', { pkg: 'internal/auth', fns: [['Login()', 0, 120], ['VerifyOTP()', 1, 30], ['ApproveResetWindow()', 0, 8], ['MintPersonaToken()', 0, 6]], checks: [ck('Login success rate', '97%', '> 90%'), ck('OTP delivered < 30 s', '98%', '> 95%'), ck('Single-session evictions working', 'yes', 'yes')] }),
    n('rbac', 1, 3, 'RBAC & module gate', 'shield-check', { pkg: 'internal/rbac', fns: [['Can()', 0, 1], ['ModuleOn()', 0, 1]], checks: [ck('Module-gate mismatches', '0', '0'), ck('403 rate', '0.4%', '< 3%')] }),
    n('m_patients', 2, 0, 'Patients & EMR', 'heart-pulse', { pkg: 'internal/patients', team: 'Clinical', fns: [['RegisterPatient()', 0, 38], ['SaveEncounter()', 0, 55], ['NextMRN()', 0, 3]], checks: [ck('MRN sequence gaps', '0', '0'), ck('RLS self-test (no tenant → 0 rows)', '0 rows', '0 rows')] }),
    n('m_appts', 2, 1, 'Appointments / OPD', 'calendar-check', { pkg: 'internal/appointments', team: 'Clinical', fns: [['BookAppointment()', 0, 64], ['CheckIn()', 0, 21], ['Reschedule()', 0, 40], ['QueueReminders()', 0, 15]], checks: [ck('Double-booked slots', '0', '0'), ck('Function errors (5 min)', '0', '≤ 5')] }),
    n('m_rx', 2, 2, 'Prescriptions & Rx scan', 'file-text', { pkg: 'internal/prescriptions', team: 'Clinical', fns: [['IssuePrescription()', 0, 48], ['UploadScan()', 0, 410], ['SendToPharmacy()', 0, 22]], checks: [ck('Scan upload success', '99.6%', '> 97%'), ck('Function errors (5 min)', '0', '≤ 5')] }),
    n('m_lab', 2, 3, 'Lab & Radiology', 'flask-round', { pkg: 'internal/lab', team: 'Clinical', fns: [['OrderTests()', 0, 30], ['RecordResult()', 0, 28], ['VerifyAndRelease()', 0, 35]], checks: [ck('Results awaiting verification > 4 h', '3', '< 20'), ck('Function errors (5 min)', '0', '≤ 5')] }),
    n('m_ipd', 2, 4, 'In-patient & Emergency', 'bed-double', { pkg: 'internal/ipd', team: 'Clinical', fns: [['Admit()', 0, 70], ['Transfer()', 0, 52], ['Discharge()', 0, 90], ['Triage()', 0, 18]], checks: [ck('Bed board sync lag', '1 s', '< 10 s'), ck('Function errors (5 min)', '0', '≤ 5')] }),
    n('m_pharm', 3, 0, 'Pharmacy & POS', 'pill', { pkg: 'internal/pharmacy', team: 'Pharmacy', fns: [['Dispense()', 0, 60], ['PosSale()', 0, 45], ['ReceiveGRN()', 0, 80], ['PickBatchFEFO()', 0, 6]], checks: [ck('Stock ledger balances', 'balanced', 'balanced'), ck('Function errors (5 min)', '0', '≤ 5')], runbook: 'Dispense errors: check the latest release notes for pharmacy changes; roll back if it started after a deploy. Stock ledger is append-only — never fix balances by hand.' }),
    n('m_bill', 3, 1, 'Billing & Payments', 'receipt', { pkg: 'internal/billing', team: 'Billing', fns: [['CreateInvoice()', 0, 35], ['CollectPayment()', 0, 60], ['HandleWebhook()', 0, 20], ['Refund()', 0, 70]], checks: [ck('Invoice number gaps', '0', '0'), ck('Payment webhook success', '99.8%', '> 98%')] }),
    n('m_hr', 3, 2, 'HR & Payroll', 'briefcase', { pkg: 'internal/hr', team: 'People', fns: [['RecordAttendance()', 0, 12], ['RunPayroll()', 0, 4200], ['PublishPayslips()', 0, 900]], checks: [ck('Last payroll job', 'succeeded', 'succeeded')] }),
    n('m_notify', 3, 3, 'Notifications', 'bell-ring', { pkg: 'internal/notify', team: 'Core', fns: [['Enqueue()', 0, 3], ['RouteByPurpose()', 0, 2]], checks: [ck('Queue → provider hand-off', '99.5%', '> 95%')] }),
    n('m_platform', 3, 4, 'Platform & Subscriptions', 'shield-half', { pkg: 'internal/platform', team: 'Platform', fns: [['ProvisionTenant()', 0, 3800], ['VerifyPayment()', 0, 40], ['ExpireSubscriptions()', 0, 600], ['SendRenewalReminders()', 0, 900]], checks: [ck('Renewal reminder job', 'ran 06:00', 'daily'), ck('Expiry job', 'ran 00:05', 'daily')] }),
    n('pg', 4, 0, 'PostgreSQL (RLS)', 'database', { team: 'Infra', checks: [ck('Replication lag', '0.4 s', '< 30 s'), ck('Connections', '62 / 200', '< 160'), ck('Disk used', '41%', '< 85%')], runbook: 'Lag: check replica I/O and long queries (pg_stat_activity). Disk: vacuum, archive old audit partitions.' }),
    n('redis', 4, 1, 'Redis (sessions, cache)', 'zap', { team: 'Infra', checks: [ck('Memory', '38%', '< 80%'), ck('Evictions (1 h)', '0', '0')] }),
    n('jobs', 4, 2, 'Asynq workers', 'cpu', { pkg: 'cmd/worker', team: 'Core', fns: [['notify:send', 0, 300], ['report:generate', 0, 5000], ['payroll:run', 0, 4200]], checks: [ck('Queue depth', '1,240', '< 1,000', 'warn'), ck('Failed jobs (1 h)', '3', '< 20')], runbook: 'Backlog: scale workers (docker compose up --scale worker=4); check for a stuck long job.' }),
    n('s3', 4, 3, 'Object storage', 'hard-drive', { team: 'Infra', checks: [ck('Upload success', '99.9%', '> 99%'), ck('Bucket encryption', 'on', 'on')] }),
    n('sms', 5, 0, 'SMS / WhatsApp providers', 'message-circle', { team: 'Integrations', checks: [ck('WhatsApp delivery', '99.2%', '> 95%'), ck('SMS delivery (DLT)', '98.7%', '> 95%')], runbook: 'Provider down: fail over to SMS for OTP purpose (Communication › routing); post a status banner.' }),
    n('mail', 5, 1, 'Email (SES)', 'mail', { team: 'Integrations', checks: [ck('Bounce rate', '0.8%', '< 5%')] }),
    n('gateway', 5, 2, 'Payment gateways', 'credit-card', { team: 'Integrations', checks: [ck('Webhook signature failures', '0', '0'), ck('Gateway API errors', '0.1%', '< 2%')] }),
    n('backup', 5, 3, 'Backups', 'archive', { team: 'Infra', checks: [ck('Last backup', '3 h ago', '< 26 h'), ck('Last restore test', '6 days ago', '< 14 days')] }),
  ];
  const edges = 'dns>nginx nginx>spa nginx>api api>resolver resolver>auth auth>rbac auth>redis auth>m_notify rbac>m_patients rbac>m_appts rbac>m_rx rbac>m_lab rbac>m_ipd rbac>m_pharm rbac>m_bill rbac>m_hr rbac>m_platform m_appts>m_patients m_appts>m_notify m_rx>m_pharm m_rx>s3 m_lab>s3 m_lab>m_notify m_lab>m_bill m_ipd>m_bill m_pharm>m_bill m_pharm>pg m_bill>pg m_bill>gateway m_hr>pg m_platform>pg m_platform>m_notify m_notify>jobs m_patients>pg jobs>sms jobs>mail pg>backup'
    .split(' ').map(e => e.split('>'));
  const alerts = [
    { id: 'AL-118', sev: 'warning', node: 'jobs', check: 'Queue depth', msg: 'Asynq queue depth 1,240 (threshold 1,000) — reports are generating slowly', since: '25 min ago', tenants: ['sun', 'citycare'], status: 'open' },
    { id: 'AL-117', sev: 'critical', node: 'sms', check: 'WhatsApp delivery', msg: 'WhatsApp delivery dropped to 61% for 9 min (provider incident)', since: 'Yesterday, 21:10', tenants: ['sun', 'moon', 'carewell'], status: 'resolved', resolvedBy: 'Dev Banerjee', note: 'Provider recovered; OTP failed over to SMS during the window.' },
  ];
  const releases = [
    { ver: 'v2.14.3', commit: 'a1b2c3d', env: 'production', at: 'Today, 11:20', by: 'CI · merged by Dev Banerjee', notes: 'Pharmacy: FEFO batch picker · Billing: GST rounding fix · migration 0087_pharmacy_fefo (additive)', status: 'live' },
    { ver: 'v2.14.2', commit: '9f8e7d6', env: 'production', at: '24 Nov, 18:05', by: 'CI · merged by Arif Hassan', notes: 'Access requests: 5-min window countdown · Bug fixes', status: 'previous' },
    { ver: 'v2.14.1', commit: '5c4b3a2', env: 'production', at: '19 Nov, 12:40', by: 'CI · merged by Dev Banerjee', notes: 'Subscriptions: grace & expired screens', status: 'old' },
    { ver: 'v2.15.0-rc.2', commit: 'e4d5f6a', env: 'staging', at: 'Today, 15:02', by: 'CI · branch release/2.15', notes: 'Setup flows driven by platform · System map API · OpenTelemetry wrapper', status: 'staging' },
  ];
  return { nodes, edges, alerts, releases, flow: 'none', sel: 'm_pharm' };
}

/* business processes drawn over the map */
const SYS_FLOWS = {
  none:   { label: 'All connections', path: '' },
  signin: { label: 'Tenant sign-in', path: 'dns>nginx nginx>api api>resolver resolver>auth auth>redis auth>rbac auth>m_notify m_notify>jobs jobs>sms' },
  opd:    { label: 'OPD visit (book → Rx → bill)', path: 'nginx>api api>resolver resolver>auth auth>rbac rbac>m_appts m_appts>m_patients m_patients>pg m_appts>m_notify m_notify>jobs jobs>sms rbac>m_rx m_rx>m_pharm m_pharm>m_bill m_bill>pg' },
  shop:   { label: 'Medical shop sale (POS)', path: 'nginx>api api>resolver resolver>auth auth>rbac rbac>m_pharm m_pharm>pg m_pharm>m_bill m_bill>gateway m_bill>pg' },
  lab:    { label: 'Lab report delivery', path: 'rbac>m_lab m_lab>s3 m_lab>m_bill m_lab>m_notify m_notify>jobs jobs>mail' },
  sub:    { label: 'Subscription payment', path: 'nginx>api api>resolver resolver>auth auth>rbac rbac>m_platform m_platform>pg m_platform>m_notify m_notify>jobs jobs>mail pg>backup' },
};

/* incidents the demo can trigger */
const SYS_INCIDENTS = [
  { key: 'badrelease', label: 'Bad release: pharmacy dispense crash', icon: 'bug', node: 'm_pharm', check: 'Function errors (5 min)', value: '212', fn: 'Dispense()', sev: 'critical',
    msg: 'Dispense() failing — 212 errors in 5 min', signature: 'panic: runtime error: invalid memory address or nil pointer dereference\n  internal/pharmacy.(*Service).PickBatchFEFO(0x0, …) fefo.go:88\n  internal/pharmacy.(*Service).Dispense(…) dispense.go:141', release: 'v2.14.3', tenants: ['sun', 'lifeline', 'apollo-meds', 'newlife'] },
  { key: 'whatsapp', label: 'WhatsApp provider down', icon: 'message-circle-off', node: 'sms', check: 'WhatsApp delivery', value: '12%', sev: 'critical', msg: 'WhatsApp delivery at 12% for 6 min — OTP and reminders delayed', tenants: ['sun', 'moon', 'carewell', 'smile', 'citycare'] },
  { key: 'dblag', label: 'Database replica lag', icon: 'database', node: 'pg', check: 'Replication lag', value: '38 s', sev: 'warning', msg: 'Replica lag 38 s (threshold 30 s) — reports may show stale data', tenants: [] },
  { key: 'webhook', label: 'Payment webhooks failing', icon: 'credit-card', node: 'gateway', check: 'Webhook signature failures', value: '41', sev: 'critical', msg: '41 webhook signature failures — online payments not being marked paid', tenants: ['sun', 'citycare'] },
];
