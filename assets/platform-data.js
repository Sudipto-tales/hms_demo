/* HMS demo — Platform Console sample data (Doc 08). All fictional.
 * Categories → plans → modules, tenants, subscriptions, payment proofs,
 * receiving accounts, access requests, platform team and audit.
 */

/* ---------- Categories (Doc 08 §1) ---------- */
const P_CATEGORIES = {
  clinic:   { label: 'Clinic',       icon: 'stethoscope', tone: 'sky',     desc: 'Single doctor, polyclinic or day-care. OPD-first.' },
  shop:     { label: 'Medical Shop', icon: 'pill',        tone: 'emerald', desc: 'Retail pharmacy or chemist chain. POS + stock.' },
  hospital: { label: 'Hospital',     icon: 'hospital',    tone: 'violet',  desc: 'Multi-speciality, nursing home or chain. Everything.' },
};

/* ---------- Module catalogue (Doc 08 §2) ----------
 * cats: c = clinic, s = shop, h = hospital → 'i' included in category, 'a' add-on, '-' not offered */
const P_MODULES = [
  { key: 'core',        group: 'Core',        label: 'Core (dashboard, staff, roles, billing, payments, settings, audit)', c: 'i', s: 'i', h: 'i', built: true, core: true },
  { key: 'patients',    group: 'Clinical',    label: 'Patient Registry & Health Card', c: 'i', s: '-', h: 'i', built: true },
  { key: 'doctors',     group: 'Clinical',    label: 'Doctors & Schedules',            c: 'i', s: '-', h: 'i', built: true },
  { key: 'appointments',group: 'Clinical',    label: 'Appointments / OPD Queue',       c: 'i', s: '-', h: 'i', built: true },
  { key: 'emr',         group: 'Clinical',    label: 'Consultations (EMR)',            c: 'i', s: '-', h: 'i', built: true },
  { key: 'prescriptions',group:'Clinical',    label: 'Prescriptions & Paper Rx Scan',  c: 'i', s: 'a', h: 'i', built: true },
  { key: 'portal',      group: 'Clinical',    label: 'Patient Portal',                 c: 'a', s: '-', h: 'i', built: true },
  { key: 'lab',         group: 'Clinical',    label: 'Laboratory (LIS)',               c: 'a', s: '-', h: 'i', built: true },
  { key: 'radiology',   group: 'Clinical',    label: 'Radiology (RIS)',                c: '-', s: '-', h: 'i', built: true },
  { key: 'tele',        group: 'Clinical',    label: 'Teleconsultation',               c: 'a', s: '-', h: 'a', built: false },
  { key: 'ipd',         group: 'In-patient',  label: 'Bed Management / IPD',           c: '-', s: '-', h: 'i', built: true },
  { key: 'emergency',   group: 'In-patient',  label: 'Emergency',                      c: '-', s: '-', h: 'i', built: true },
  { key: 'nursing',     group: 'In-patient',  label: 'Nursing & MAR',                  c: '-', s: '-', h: 'i', built: false },
  { key: 'ot',          group: 'In-patient',  label: 'OT / Procedures',                c: '-', s: '-', h: 'i', built: false },
  { key: 'insurance',   group: 'In-patient',  label: 'Insurance & TPA Claims',         c: '-', s: '-', h: 'a', built: false },
  { key: 'bloodbank',   group: 'In-patient',  label: 'Blood Bank',                     c: '-', s: '-', h: 'a', built: false },
  { key: 'dispense',    group: 'Pharmacy',    label: 'Pharmacy Queue & Dispensing',    c: 'a', s: 'i', h: 'i', built: true },
  { key: 'counters',    group: 'Pharmacy',    label: 'Multi-counter Pharmacies',       c: '-', s: 'i', h: 'i', built: true },
  { key: 'medmaster',   group: 'Pharmacy',    label: 'Medicine Master (bulk upload)',  c: '-', s: 'i', h: 'i', built: false },
  { key: 'pos',         group: 'Pharmacy',    label: 'POS Counter Billing & Returns',  c: '-', s: 'i', h: 'a', built: false },
  { key: 'purchase',    group: 'Pharmacy',    label: 'Purchase, GRN & Suppliers',      c: '-', s: 'i', h: 'i', built: false },
  { key: 'stock',       group: 'Pharmacy',    label: 'Stock, Batch & Expiry Alerts',   c: '-', s: 'i', h: 'i', built: false },
  { key: 'khata',       group: 'Pharmacy',    label: 'Customer Credit (Khata)',        c: '-', s: 'a', h: '-', built: false },
  { key: 'schedh',      group: 'Pharmacy',    label: 'Schedule H/H1 Register',         c: '-', s: 'i', h: 'i', built: false },
  { key: 'attendance',  group: 'HR & Admin',  label: 'Attendance & Leave',             c: 'a', s: 'a', h: 'i', built: true },
  { key: 'payroll',     group: 'HR & Admin',  label: 'Payroll & Payslips',             c: 'a', s: 'a', h: 'i', built: true },
  { key: 'shifts',      group: 'HR & Admin',  label: 'Shifts / Roster',                c: '-', s: 'a', h: 'i', built: true },
  { key: 'branches',    group: 'HR & Admin',  label: 'Multi-branch',                   c: 'a', s: 'a', h: 'i', built: true },
  { key: 'reports',     group: 'HR & Admin',  label: 'Reports & Analytics',            c: 'a', s: 'i', h: 'i', built: true },
];
const P_MOD = Object.fromEntries(P_MODULES.map(m => [m.key, m]));

/* ---------- Plans per category ---------- */
const P_PLANS = {
  clinic_basic: { cat: 'clinic',   label: 'Clinic Basic',      m: 1499, y: 14990, limits: { branches: 1, users: 5,   storage: 10 },
                  modules: ['core', 'patients', 'doctors', 'appointments', 'emr', 'prescriptions'] },
  clinic_plus:  { cat: 'clinic',   label: 'Clinic Plus',       m: 2999, y: 29990, limits: { branches: 2, users: 15,  storage: 20 }, popular: true,
                  modules: ['core', 'patients', 'doctors', 'appointments', 'emr', 'prescriptions', 'portal', 'lab', 'reports'] },
  shop_lite:    { cat: 'shop',     label: 'Shop Lite',         m: 999,  y: 9990,  limits: { branches: 1, users: 3,   storage: 5 },
                  modules: ['core', 'dispense', 'medmaster', 'pos', 'stock', 'schedh'] },
  shop_pro:     { cat: 'shop',     label: 'Shop Pro',          m: 2499, y: 24990, limits: { branches: 5, users: 15,  storage: 20 }, popular: true,
                  modules: ['core', 'dispense', 'counters', 'medmaster', 'pos', 'purchase', 'stock', 'schedh', 'reports', 'prescriptions'] },
  hosp_std:     { cat: 'hospital', label: 'Hospital Standard', m: 6999, y: 69990, limits: { branches: 2, users: 75,  storage: 100 },
                  modules: ['core', 'patients', 'doctors', 'appointments', 'emr', 'prescriptions', 'portal', 'lab', 'ipd', 'emergency', 'dispense', 'counters', 'attendance', 'payroll', 'shifts', 'branches', 'reports'] },
  hosp_pro:     { cat: 'hospital', label: 'Hospital Pro',      m: 9999, y: 99990, limits: { branches: 5, users: 150, storage: 200 }, popular: true,
                  modules: P_MODULES.filter(x => x.h === 'i').map(x => x.key) },
  enterprise:   { cat: 'hospital', label: 'Enterprise',        m: 0,    y: 0,     limits: { branches: 99, users: 9999, storage: 2000 }, custom: true,
                  modules: P_MODULES.filter(x => x.h !== '-').map(x => x.key) },
};

/* ---------- Theme presets (Doc 08 §5) ---------- */
const P_PALETTES = [
  { key: 'teal',    label: 'Teal',    primary: '#0f766e', accent: '#f59e0b' },
  { key: 'ocean',   label: 'Ocean',   primary: '#0369a1', accent: '#06b6d4' },
  { key: 'indigo',  label: 'Indigo',  primary: '#4f46e5', accent: '#ec4899' },
  { key: 'rose',    label: 'Rose',    primary: '#be123c', accent: '#f97316' },
  { key: 'emerald', label: 'Emerald', primary: '#047857', accent: '#84cc16' },
  { key: 'amber',   label: 'Amber',   primary: '#b45309', accent: '#0ea5e9' },
  { key: 'slate',   label: 'Slate',   primary: '#334155', accent: '#14b8a6' },
];

const P_REASONS = ['Non-payment', 'Contract ended', 'Policy / ToS violation', 'Security incident', 'Tenant’s own request', 'Other'];
const P_REACTIVATE_REASONS = ['Payment received', 'Issue resolved', 'Contract renewed', 'Deactivated by mistake', 'Other'];

/* ---------- Platform team (Doc 08 §3.1) ---------- */
const P_ROLES = {
  owner:   { label: 'Owner',   tone: 'teal',   desc: 'Everything, incl. receiving accounts and team' },
  finance: { label: 'Finance', tone: 'amber',  desc: 'Payments, subscriptions, invoices' },
  support: { label: 'Support', tone: 'sky',    desc: 'Password resets, persona access, read tenants' },
  developer: { label: 'Developer', tone: 'violet', desc: 'System map, alerts, deployments' },
  viewer:  { label: 'Viewer',  tone: 'slate',  desc: 'Read-only' },
};
const P_PERMS = {
  owner:   ['*'],
  finance: ['payment:verify', 'sub:toggle', 'view'],
  support: ['reset:approve', 'persona', 'view'],
  developer: ['system', 'deploy', 'view'],
  viewer:  ['view'],
};

/* ---------- Seed (rebuilt on reset) ---------- */
function pDays(n) { const d = new Date(); d.setDate(d.getDate() + n); return d.toISOString().slice(0, 10); }
function pMakeState() {
  const T = (slug, name, cat, plan, o = {}) => ({
    slug, name, cat, plan, cycle: o.cycle || 'yearly', status: o.status || 'active', subStatus: o.subStatus || 'active',
    renews: pDays(o.renew ?? 120), since: o.since || '2025-04-01', city: o.city || 'Kolkata',
    owner: o.owner, phone: o.phone || '98300' + String(Math.abs(slug.split('').reduce((a, c) => a * 31 + c.charCodeAt(0), 7)) % 100000).padStart(5, '0'),
    email: (o.owner || 'admin').toLowerCase().replace(/^dr\.\s*/, '').replace(/[^a-z ]/g, '').trim().replace(/\s+/g, '.') + '@' + slug + '.example.com',
    gstin: o.gstin || '19AAB' + 'CS' + String(1000 + slug.length * 371).slice(0, 4) + 'K1Z' + (slug.length % 9),
    theme: o.theme || { primary: '#0f766e', accent: '#f59e0b', preset: 'teal' },
    users: o.users, branches: o.branches || 1, patients: o.patients || 0, storage: o.storage || 1, lastActive: o.lastActive || 'Today, 09:40',
    overrides: o.overrides || {}, consent: o.consent ?? true, statusLog: o.statusLog || [], notes: o.notes || [],
  });
  const tenants = [
    T('sun', 'Sun Hospital', 'hospital', 'hosp_pro', { owner: 'Dr. Anita Sen', renew: 212, since: '2024-04-01', branches: 2, patients: 3482, storage: 88,
      users: { Admin: 1, Doctor: 38, Nurse: 34, Receptionist: 12, Accountant: 5, Pharmacist: 6, 'Lab Technician': 8, HR: 3, Other: 19 }, theme: { primary: '#0f766e', accent: '#f59e0b', preset: 'teal' },
      notes: [{ by: 'Ravi Kumar', at: '12 Nov', text: 'Wants Insurance & TPA as soon as it ships. Offer 3 months free trial of add-on.' }] }),
    T('moon', 'Moon Clinic', 'clinic', 'clinic_plus', { owner: 'Sumit Ghosh', renew: 5, city: 'Howrah', cycle: 'monthly', patients: 912, storage: 6,
      users: { Admin: 1, Doctor: 3, Nurse: 1, Receptionist: 1 }, theme: { primary: '#0369a1', accent: '#06b6d4', preset: 'ocean' } }),
    T('lifeline', 'Lifeline Pharmacy', 'shop', 'shop_pro', { owner: 'Rakesh Jain', renew: 64, city: 'Durgapur', branches: 3, storage: 4,
      users: { Admin: 1, Pharmacist: 6, Accountant: 1 }, theme: { primary: '#047857', accent: '#84cc16', preset: 'emerald' } }),
    T('carewell', 'CareWell Nursing Home', 'hospital', 'hosp_std', { owner: 'Dr. Meena Pillai', renew: -3, subStatus: 'grace', city: 'Asansol', branches: 1, patients: 1210, storage: 31,
      users: { Admin: 1, Doctor: 22, Nurse: 30, Receptionist: 5, Accountant: 2, Other: 12 }, theme: { primary: '#4f46e5', accent: '#ec4899', preset: 'indigo' } }),
    T('smile', 'Smile Dental Clinic', 'clinic', 'clinic_basic', { owner: 'Dr. Farhan Ali', renew: -14, subStatus: 'expired', city: 'Siliguri', cycle: 'monthly', patients: 388, storage: 2,
      users: { Admin: 1, Doctor: 2, Receptionist: 1 }, theme: { primary: '#be123c', accent: '#f97316', preset: 'rose' } }),
    T('apollo-meds', 'Ganga Medicals', 'shop', 'shop_lite', { owner: 'Prakash Saha', renew: 22, city: 'Bardhaman', storage: 1,
      users: { Admin: 1, Pharmacist: 2 }, theme: { primary: '#b45309', accent: '#0ea5e9', preset: 'amber' } }),
    T('citycare', 'CityCare Multispeciality', 'hospital', 'enterprise', { owner: 'Dr. Rahul Bose', renew: 300, branches: 6, patients: 18240, storage: 640, consent: false,
      users: { Admin: 2, Doctor: 410, Nurse: 520, Receptionist: 48, Accountant: 20, Pharmacist: 30, 'Lab Technician': 44, HR: 9, Other: 260 }, theme: { primary: '#334155', accent: '#14b8a6', preset: 'slate' } }),
    T('greenleaf', 'Greenleaf Family Clinic', 'clinic', 'clinic_plus', { owner: 'Dr. Ishita Roy', renew: 41, status: 'inactive', city: 'Kalyani', patients: 640, storage: 4,
      users: { Admin: 1, Doctor: 4, Receptionist: 2 }, theme: { primary: '#0f766e', accent: '#f59e0b', preset: 'teal' },
      statusLog: [{ to: 'inactive', reason: 'Policy / ToS violation', note: 'Shared one login across 6 people after two warnings.', by: 'Ravi Kumar', at: '26 Nov 2026' }] }),
    T('newlife', 'NewLife Chemists', 'shop', 'shop_pro', { owner: 'Anjali Verma', renew: 0, subStatus: 'trial', city: 'Kolkata', since: pDays(-12), storage: 0.4,
      users: { Admin: 1, Pharmacist: 1 }, theme: { primary: '#047857', accent: '#84cc16', preset: 'emerald' } }),
  ];
  tenants.find(t => t.slug === 'newlife').renews = pDays(2);

  const accounts = [
    { id: 'ACC-1', type: 'bank', label: 'HDFC Current', holder: 'HMS Cloud Technologies Pvt Ltd', bank: 'HDFC Bank', number: '50200071234419', ifsc: 'HDFC0001234', branch: 'Park Street, Kolkata', isDefault: true, active: true },
    { id: 'ACC-2', type: 'upi',  label: 'Business UPI', holder: 'HMS Cloud Technologies Pvt Ltd', vpa: 'hmscloud@hdfcbank', isDefault: false, active: true },
    { id: 'ACC-3', type: 'bank', label: 'ICICI Collections', holder: 'HMS Cloud Technologies Pvt Ltd', bank: 'ICICI Bank', number: '039105003311', ifsc: 'ICIC0000391', branch: 'Salt Lake, Kolkata', isDefault: false, active: false },
  ];

  const payments = [
    { id: 'PAY-3108', tenant: 'moon', invoice: 'HMS/26-27/00141', amount: 3539, utr: 'HDFCN52634018822', method: 'NEFT', paidOn: pDays(-1), account: 'ACC-1', submitted: '2 h ago', by: 'Sumit Ghosh', status: 'pending', proof: 'neft-receipt.pdf', period: 'Dec 2026 · monthly' },
    { id: 'PAY-3107', tenant: 'carewell', invoice: 'HMS/26-27/00139', amount: 82588, utr: '433812907761', method: 'UPI', paidOn: pDays(-2), account: 'ACC-2', submitted: '1 d ago', by: 'Dr. Meena Pillai', status: 'pending', proof: 'upi-screenshot.jpg', period: '2026-27 · yearly' },
    { id: 'PAY-3106', tenant: 'smile', invoice: 'HMS/26-27/00133', amount: 1000, utr: 'SBIN226611904', method: 'IMPS', paidOn: pDays(-3), account: 'ACC-1', submitted: '3 d ago', by: 'Dr. Farhan Ali', status: 'pending', proof: 'imps.png', period: 'Nov 2026 · monthly', note: 'Invoice is ₹1,769 — looks partial' },
    { id: 'PAY-3101', tenant: 'lifeline', invoice: 'HMS/26-27/00120', amount: 29488, utr: 'ICIC77120055', method: 'NEFT', paidOn: pDays(-40), account: 'ACC-1', submitted: '40 d ago', by: 'Rakesh Jain', status: 'verified', verifiedBy: 'Priya Nair', verifiedAmount: 29488, period: '2026-27 · yearly' },
    { id: 'PAY-3099', tenant: 'apollo-meds', invoice: 'HMS/26-27/00117', amount: 11788, utr: '433800019912', method: 'UPI', paidOn: pDays(-52), account: 'ACC-2', submitted: '52 d ago', by: 'Prakash Saha', status: 'rejected', rejectReason: 'UTR not found in bank statement', period: '2026-27 · yearly' },
    { id: 'PAY-3098', tenant: 'apollo-meds', invoice: 'HMS/26-27/00117', amount: 11788, utr: '433800019931', method: 'UPI', paidOn: pDays(-50), account: 'ACC-2', submitted: '50 d ago', by: 'Prakash Saha', status: 'verified', verifiedBy: 'Priya Nair', verifiedAmount: 11788, period: '2026-27 · yearly' },
  ];

  const requests = [
    { id: 'RR-551', type: 'reset', tenant: 'moon', user: 'Sumit Ghosh', role: 'Tenant Admin', at: '6 min ago', channel: 'WhatsApp ••••3021', status: 'pending', attempt: 1 },
    { id: 'RR-550', type: 'reset', tenant: 'lifeline', user: 'Rakesh Jain', role: 'Tenant Admin', at: '1 h ago', channel: 'Email r•••@lifeline…', status: 'pending', attempt: 2 },
    { id: 'RR-548', type: 'reset', tenant: 'sun', user: 'Dr. Anita Sen', role: 'Tenant Admin', at: 'Yesterday', channel: 'Email a•••@sun…', status: 'completed', decidedBy: 'Ravi Kumar' },
    { id: 'PA-212', type: 'persona', tenant: 'sun', user: 'Priya Das', role: 'Receptionist', at: '20 min ago', reason: 'Booking screen shows wrong slots for Dr. Rao', status: 'pending', consent: true },
    { id: 'PA-210', type: 'persona', tenant: 'citycare', user: 'Dr. Rahul Bose', role: 'Tenant Admin', at: '2 d ago', reason: 'Payroll export mismatch', status: 'blocked', consent: false },
  ];

  const team = [
    { id: 'PU-1', name: 'Ravi Kumar',   email: 'ravi@hms.example',   role: 'owner',   mfa: true,  last: 'Now', status: 'active' },
    { id: 'PU-2', name: 'Priya Nair',   email: 'priya@hms.example',  role: 'finance', mfa: true,  last: 'Today, 10:12', status: 'active' },
    { id: 'PU-3', name: 'Arif Hassan',  email: 'arif@hms.example',   role: 'support', mfa: true,  last: 'Today, 09:50', status: 'active' },
    { id: 'PU-4', name: 'Sneha Paul',   email: 'sneha@hms.example',  role: 'support', mfa: false, last: '—', status: 'invited' },
    { id: 'PU-6', name: 'Dev Banerjee', email: 'dev@hms.example',    role: 'developer', mfa: true, last: 'Today, 11:24', status: 'active' },
    { id: 'PU-5', name: 'Kunal Mehta',  email: 'kunal@hms.example',  role: 'viewer',  mfa: true,  last: '3 d ago', status: 'active' },
  ];

  const audit = [
    { icon: 'ban', tone: 'rose', text: '<b>Ravi Kumar</b> deactivated <b>Greenleaf Family Clinic</b> — Policy / ToS violation', at: '26 Nov, 16:02' },
    { icon: 'badge-check', tone: 'emerald', text: '<b>Priya Nair</b> verified ₹29,488 from <b>Lifeline Pharmacy</b> (NEFT ICIC77120055)', at: '21 Oct, 11:40' },
    { icon: 'key-round', tone: 'violet', text: '<b>Ravi Kumar</b> approved password reset for <b>Dr. Anita Sen</b> (Sun Hospital) — window 5 min', at: 'Yesterday, 18:20' },
    { icon: 'palette', tone: 'teal', text: '<b>Ravi Kumar</b> changed <b>Moon Clinic</b> theme to Ocean', at: '18 Nov, 12:05' },
  ];

  return { tenants, accounts, payments, requests, team, audit, me: 'PU-1', persona: null };
}
