export const STORAGE_KEY = 'kriyashakti_state_v1';

export const SEED_USERS = [
  { id: 'u_worker_1', name: 'Ramesh Kumar', role: 'worker', phone: '+91 98450 11223' },
  { id: 'u_sup_1', name: 'Suresh Gowda', role: 'supervisor', phone: '+91 98450 22334' },
  { id: 'u_con_1', name: 'Rajan Nair', role: 'contractor', phone: '+91 98450 33445' },
  { id: 'u_admin_1', name: 'Priya Sharma', role: 'admin', phone: '+91 98450 44556' },
];

export const SEED_AGREEMENT = {
  id: 'AGR-2026-01',
  workerId: 'u_worker_1',
  workerName: 'Ramesh Kumar',
  contractorId: 'u_con_1',
  contractorName: 'Rajan Nair',
  project: 'Whitefield Metro Block B',
  agreedRate: 800,
  durationDays: 30,
  paymentFrequency: 'Weekly',
  status: 'Accepted',
  acceptedAt: '2026-11-01T09:00:00.000Z',
};

export const SEED_RECORDS = [
  {
    id: 'KS-2026-0000',
    workerId: 'u_worker_1',
    workerName: 'Ramesh Kumar',
    contractor: 'Rajan',
    site: 'Whitefield Metro Block B',
    job: 'Electrician',
    startDate: '2026-11-01',
    days: 10,
    dailyHours: 8,
    validatedDays: 10,
    hours: 80,
    workNotes: 'Main conduit wiring and junction box installation — Block B.',
    rate: 800,
    status: 'Approved',
    version: 1,
    revisions: [],
    witnesses: [
      {
        id: 'WIT-0001',
        name: 'Suresh Gowda',
        role: 'supervisor',
        timestamp: '2026-11-11T17:15:00.000Z',
        recordId: 'KS-2026-0000',
        note: 'Witnessed full 10-day shift attendance on site register.',
      },
    ],
    disputeReason: null,
    source: 'seed',
    createdAt: '2026-11-10T18:00:00.000Z',
    validatedAt: '2026-11-11T17:15:00.000Z',
    approvedAt: '2026-11-12T18:00:00.000Z',
  },
];

export const SEED_PAYMENTS = [
  {
    id: 'PAY-2026-0000',
    workerId: 'u_worker_1',
    payer: 'Rajan',
    amount: 5000,
    method: 'Cash',
    reference: 'CASH-WEEK1-01',
    linkedRecordId: 'KS-2026-0000',
    recordedAt: '2026-11-14T17:30:00.000Z',
    source: 'seed',
  },
];

export const SEED_DEDUCTIONS = [];

export const SEED_GRIEVANCES = [];

export const SEED_AUDIT_CHAIN = [
  {
    id: 'AUD-0001',
    index: 0,
    timestamp: '2026-11-01T09:00:00.000Z',
    actorId: 'u_worker_1',
    actorRole: 'worker',
    action: 'AGREEMENT_ACCEPTED',
    recordId: 'AGR-2026-01',
    payload: {
      rate: 800,
      project: 'Whitefield Metro Block B',
    },
    previousHash: 'GENESIS',
    hash: '55ddd07bb423dd4607d67ee464cf5ad662e1600be928ad5ab91f6d8cfea84c58',
  },
  {
    id: 'AUD-0002',
    index: 1,
    timestamp: '2026-11-12T18:00:00.000Z',
    actorId: 'u_con_1',
    actorRole: 'contractor',
    action: 'WORK_RECORD_APPROVED',
    recordId: 'KS-2026-0000',
    payload: {
      days: 10,
      validatedDays: 10,
      rate: 800,
      earnedWages: 8000,
    },
    previousHash: '55ddd07bb423dd4607d67ee464cf5ad662e1600be928ad5ab91f6d8cfea84c58',
    hash: '25668d00f1cdcea6303a9ad6223dcc09ce4e1aa9b20190d490dcbb086aa4003d',
  },
  {
    id: 'AUD-0003',
    index: 2,
    timestamp: '2026-11-14T17:30:00.000Z',
    actorId: 'u_worker_1',
    actorRole: 'worker',
    action: 'PAYMENT_RECORDED',
    recordId: 'PAY-2026-0000',
    payload: {
      amount: 5000,
      method: 'Cash',
      linkedRecordId: 'KS-2026-0000',
    },
    previousHash: '25668d00f1cdcea6303a9ad6223dcc09ce4e1aa9b20190d490dcbb086aa4003d',
    hash: '2fb1a2ededd4039f457872a5db954af3e835ed101a7908a4d54fe4db89a3664b',
  },
];

export function createInitialState() {
  return {
    activeUserId: 'u_worker_1',
    language: 'en',
    speechMode: 'mixed',
    autoTts: true,
    users: SEED_USERS.map((u) => ({ ...u })),
    agreement: { ...SEED_AGREEMENT },
    records: SEED_RECORDS.map((r) => ({
      ...r,
      revisions: [...r.revisions],
      witnesses: r.witnesses.map((w) => ({ ...w })),
    })),
    payments: SEED_PAYMENTS.map((p) => ({ ...p })),
    deductions: [...SEED_DEDUCTIONS],
    grievances: [...SEED_GRIEVANCES],
    auditChain: SEED_AUDIT_CHAIN.map((a) => ({ ...a, payload: { ...a.payload } })),
    nextRecordSeq: 1,
    nextGrievanceSeq: 1,
    nextPaymentSeq: 1,
  };
}

export function loadStateFromStorage() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      const fresh = createInitialState();
      localStorage.setItem(STORAGE_KEY, JSON.stringify(fresh));
      return fresh;
    }
    const parsed = JSON.parse(raw);
    if (!parsed || !Array.isArray(parsed.records) || !Array.isArray(parsed.auditChain)) {
      const fresh = createInitialState();
      localStorage.setItem(STORAGE_KEY, JSON.stringify(fresh));
      return fresh;
    }
    return {
      ...parsed,
      speechMode: parsed.speechMode || 'mixed',
      autoTts: parsed.autoTts ?? true,
      records: parsed.records.map((r) => ({
        ...r,
        dailyHours: r.dailyHours ?? (r.id === 'KS-2026-0000' ? 8 : null),
      })),
    };
  } catch {
    return createInitialState();
  }
}

export function resetStateInStorage() {
  const fresh = createInitialState();
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(fresh));
  } catch {
    // Ignore storage quota errors
  }
  return fresh;
}

export function displayField(value, fallback = 'Not stated') {
  if (value === null || value === undefined) return fallback;
  const str = String(value).trim();
  return str === '' ? fallback : str;
}

/**
 * Wage calculation invariant:
 * earnedWages = (record.validatedDays ?? 0) * record.rate
 * NEVER use unvalidated logged days for payable wages.
 */
export function getRecordEarnedWages(record) {
  if (!record || record.validatedDays === null || record.validatedDays === undefined) {
    return 0;
  }
  return Number(record.validatedDays) * Number(record.rate || 0);
}

/**
 * Computes total earned wages, total paid, approved deductions, and outstanding balance.
 */
export function getWageSummary(records = [], payments = [], deductions = []) {
  const earnedWages = records.reduce((sum, r) => sum + getRecordEarnedWages(r), 0);
  const totalPaid = payments.reduce((sum, p) => sum + Number(p.amount || 0), 0);
  const approvedDeductions = deductions
    .filter((d) => d.approved)
    .reduce((sum, d) => sum + Number(d.amount || 0), 0);
  const outstanding = earnedWages - totalPaid - approvedDeductions;
  const isPaid = payments.length > 0 && earnedWages > 0 && outstanding <= 0;

  return {
    earnedWages,
    totalPaid,
    approvedDeductions,
    outstanding,
    isPaid,
  };
}
