import React, { useState } from 'react';
import { CheckCircle2, Eye, AlertTriangle, ShieldAlert, FileText, Users } from 'lucide-react';
import { getStrings } from '../data/i18n';
import { displayField, getRecordEarnedWages, getWageSummary } from '../data/seedData';

function KpiCard({ label, value, tone = 'slate' }) {
  const toneClasses = {
    slate: 'bg-white border-slate-200 text-[#0F172A]',
    indigo: 'bg-indigo-50/70 border-indigo-200 text-[#4F46E5]',
    teal: 'bg-teal-50/70 border-teal-200 text-[#0D9488]',
    rose: 'bg-rose-50/70 border-rose-200 text-[#E11D48]',
  };
  return (
    <div className={`rounded-2xl border p-3 shadow-sm ${toneClasses[tone] || toneClasses.slate}`}>
      <p className="text-[11px] font-semibold text-slate-600">{label}</p>
      <p className="text-base font-extrabold mt-0.5">{value}</p>
    </div>
  );
}

export default function RoleViews({
  activeUser,
  language,
  users = [],
  records,
  payments = [],
  deductions = [],
  grievances,
  auditChain = [],
  onValidateAttendance,
  onWitnessAcknowledge,
  onContractorDecision,
  onUpdateGrievance,
}) {
  const t = getStrings(language);
  const workers = users.filter((u) => u.role === 'worker');
  const wageSummary = getWageSummary(records, payments, deductions);

  const [supInputs, setSupInputs] = useState({});
  const [decisionModal, setDecisionModal] = useState(null);
  const [reasonText, setReasonText] = useState('');
  const [reasonError, setReasonError] = useState('');
  const [adminEdits, setAdminEdits] = useState({});

  if (activeUser.role === 'supervisor') {
    const pendingValidations = records.filter((r) => r.status === 'Submitted').length;
    const validatedEntries = records.filter(
      (r) => r.validatedDays !== null && r.validatedDays !== undefined
    ).length;
    const witnessLogs = records.reduce((sum, r) => sum + (r.witnesses?.length || 0), 0);

    return (
      <div className="space-y-4">
        <div className="bg-indigo-50 border-2 border-[#4F46E5] rounded-2xl p-3 flex items-start gap-2">
          <Eye className="w-5 h-5 text-[#4F46E5] shrink-0 mt-0.5" />
          <div>
            <h2 className="text-sm font-bold text-[#0F172A]">{t.supervisor.title}</h2>
            <p className="text-xs font-semibold text-indigo-900">{t.supervisor.witnessBanner}</p>
          </div>
        </div>

        {/* Supervisor Live KPIs */}
        <div className="grid grid-cols-2 gap-2">
          <KpiCard label="Total Workers" value={workers.length} tone="slate" />
          <KpiCard label="Pending Validations" value={pendingValidations} tone="indigo" />
          <KpiCard label="Validated Entries" value={validatedEntries} tone="teal" />
          <KpiCard label="Witness Logs" value={witnessLogs} tone="slate" />
        </div>

        {/* Attendance & Hours Validation Queue */}
        {records.map((rec) => {
          const defaultDailyHours = rec.dailyHours ?? 8;
          const vals = supInputs[rec.id] || {
            validatedDays: rec.validatedDays ?? rec.days ?? 0,
            dailyHours: defaultDailyHours,
            hours: rec.hours ?? (rec.days || 0) * defaultDailyHours,
            workNotes: rec.workNotes || 'Site attendance verified against register.',
          };
          const updateField = (field, value) => {
            setSupInputs((prev) => {
              const next = { ...vals, [field]: value };
              if (field === 'validatedDays' || field === 'dailyHours') {
                const d = Number(field === 'validatedDays' ? value : next.validatedDays) || 0;
                const h = Number(field === 'dailyHours' ? value : next.dailyHours) || 0;
                next.hours = d * h;
              }
              return { ...prev, [rec.id]: next };
            });
          };

          return (
            <div
              key={rec.id}
              data-testid={`supervisor-card-${rec.id}`}
              className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm space-y-3"
            >
              <div className="flex items-center justify-between">
                <strong className="text-sm text-[#0F172A]">
                  {rec.id} · {rec.workerName}
                </strong>
                <span className="px-2 py-0.5 rounded-full text-[11px] font-bold bg-slate-100 border border-slate-200">
                  {rec.status}
                </span>
              </div>

              <p className="text-xs text-slate-600">
                Logged: <strong>{rec.days} days</strong>
                {rec.dailyHours ? ` (${rec.dailyHours} hrs/day)` : ''} @ ₹{rec.rate}/day ·{' '}
                {displayField(rec.contractor)} · {displayField(rec.site)}
              </p>

              <div className="grid grid-cols-3 gap-2 text-xs">
                <label className="block">
                  <span className="text-slate-600 font-medium">{t.supervisor.validatedDaysLabel}</span>
                  <input
                    type="number"
                    min="0"
                    value={vals.validatedDays}
                    onChange={(e) =>
                      updateField('validatedDays', e.target.value === '' ? '' : Number(e.target.value))
                    }
                    className="mt-0.5 w-full rounded-lg border border-slate-300 px-2 py-1.5 font-bold"
                  />
                </label>
                <label className="block">
                  <span className="text-slate-600 font-medium">{t.supervisor.dailyHoursLabel}</span>
                  <input
                    type="number"
                    min="1"
                    max="24"
                    value={vals.dailyHours}
                    onChange={(e) =>
                      updateField('dailyHours', e.target.value === '' ? '' : Number(e.target.value))
                    }
                    className="mt-0.5 w-full rounded-lg border border-slate-300 px-2 py-1.5 font-bold"
                  />
                </label>
                <label className="block">
                  <span className="text-slate-600 font-medium">{t.supervisor.hoursLabel}</span>
                  <input
                    type="number"
                    min="0"
                    value={vals.hours}
                    onChange={(e) =>
                      updateField('hours', e.target.value === '' ? '' : Number(e.target.value))
                    }
                    className="mt-0.5 w-full rounded-lg border border-slate-300 px-2 py-1.5 font-bold"
                  />
                </label>
              </div>

              <label className="block text-xs">
                <span className="text-slate-600 font-medium">{t.supervisor.notesLabel}</span>
                <input
                  type="text"
                  value={vals.workNotes}
                  onChange={(e) => updateField('workNotes', e.target.value)}
                  className="mt-0.5 w-full rounded-lg border border-slate-300 px-2.5 py-1.5"
                />
              </label>

              <div className="space-y-2 pt-1">
                {rec.status === 'Submitted' && (
                  <button
                    type="button"
                    data-testid={`supervisor-validate-${rec.id}`}
                    onClick={() =>
                      onValidateAttendance(rec.id, {
                        validatedDays: Number(vals.validatedDays || 0),
                        dailyHours: Number(vals.dailyHours || 0),
                        hours: Number(vals.hours || 0),
                        workNotes: vals.workNotes,
                      })
                    }
                    className="min-h-[48px] w-full rounded-xl bg-[#0D9488] hover:bg-teal-700 text-white font-bold text-sm inline-flex items-center justify-center gap-2"
                  >
                    <CheckCircle2 className="w-4 h-4" />
                    <span>{t.supervisor.validateBtn}</span>
                  </button>
                )}

                <button
                  type="button"
                  data-testid={`supervisor-witness-${rec.id}`}
                  onClick={() => onWitnessAcknowledge(rec.id, vals.workNotes)}
                  className="min-h-[48px] w-full rounded-xl bg-[#4F46E5] hover:bg-indigo-700 text-white font-bold text-xs inline-flex items-center justify-center gap-2"
                >
                  <Eye className="w-4 h-4" />
                  <span>{t.supervisor.witnessBtn}</span>
                </button>
              </div>

              {rec.witnesses?.length > 0 && (
                <div className="p-2 rounded-lg bg-indigo-50 border border-indigo-200 text-[11px] text-indigo-900">
                  <strong>{t.supervisor.witnessBanner}</strong>
                  <div className="mt-1 space-y-0.5">
                    {rec.witnesses.map((w) => (
                      <div key={w.id}>
                        {w.name} ({w.role}) · {new Date(w.timestamp).toLocaleString()}
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          );
        })}

        {/* Site Workers Roster */}
        <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm space-y-2">
          <h3 className="text-sm font-bold text-[#0F172A] flex items-center gap-1.5">
            <Users className="w-4 h-4 text-[#4F46E5]" />
            <span>Site Workers Roster</span>
          </h3>
          {workers.map((w) => (
            <div
              key={w.id}
              className="p-2.5 rounded-xl bg-[#F4F7FB] border border-slate-200 flex items-center justify-between text-xs"
            >
              <div>
                <p className="font-bold text-[#0F172A]">{w.name}</p>
                <p className="text-slate-500">{w.phone}</p>
              </div>
              <span className="px-2 py-0.5 rounded-full bg-teal-100 text-teal-900 font-bold text-[11px]">
                {records.filter((r) => r.workerId === w.id).length} entries
              </span>
            </div>
          ))}
        </div>
      </div>
    );
  }

  if (activeUser.role === 'contractor') {
    const pendingApprovals = records.filter((r) => r.status === 'Employer Approval').length;

    return (
      <div className="space-y-4">
        <div className="bg-white border border-slate-200 rounded-2xl p-3.5 shadow-sm">
          <h2 className="text-sm font-extrabold text-[#0F172A]">{t.contractor.title}</h2>
          <p className="text-xs text-slate-600 mt-0.5">
            Signed in as {activeUser.name}. Approve verified records or enter a mandatory reason to dispute/correct.
          </p>
        </div>

        {/* Contractor Live KPIs */}
        <div className="grid grid-cols-2 gap-2">
          <KpiCard label="Active Workers" value={workers.length} tone="slate" />
          <KpiCard label="Pending Approvals" value={pendingApprovals} tone="indigo" />
          <KpiCard
            label="Total Payable"
            value={`₹${wageSummary.earnedWages.toLocaleString('en-IN')}`}
            tone="teal"
          />
          <KpiCard
            label="Paid / Shortfall"
            value={`₹${wageSummary.totalPaid.toLocaleString('en-IN')} / ₹${Math.max(0, wageSummary.outstanding).toLocaleString('en-IN')}`}
            tone={wageSummary.outstanding > 0 ? 'rose' : 'teal'}
          />
        </div>

        {records.map((rec) => {
          const isValidated = rec.validatedDays !== null && rec.validatedDays !== undefined;
          const earned = getRecordEarnedWages(rec);

          return (
            <div
              key={rec.id}
              data-testid={`contractor-card-${rec.id}`}
              className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm space-y-3"
            >
              <div className="flex items-center justify-between">
                <strong className="text-sm text-[#0F172A]">
                  {rec.id} · {rec.workerName}
                </strong>
                <span className="px-2 py-0.5 rounded-full text-[11px] font-bold bg-slate-100 border border-slate-200">
                  {rec.status}
                </span>
              </div>

              <div className="text-xs text-slate-700 space-y-0.5">
                <p>
                  Logged: {rec.days}d{rec.dailyHours ? ` (${rec.dailyHours}h/d)` : ''} · Verified:{' '}
                  <strong>{isValidated ? `${rec.validatedDays}d` : 'Waiting for check'}</strong> ·
                  Rate: ₹{rec.rate}/day
                </p>
                <p>
                  Site: <strong>{displayField(rec.site)}</strong> · Contractor:{' '}
                  <strong>{displayField(rec.contractor)}</strong>
                </p>
                <p>
                  Payable Earned Wages:{' '}
                  <strong>{isValidated ? `₹${earned.toLocaleString('en-IN')}` : 'Waiting for check'}</strong>
                </p>
              </div>

              {rec.disputeReason && (
                <div className="p-2 rounded-lg bg-rose-50 border border-rose-200 text-xs text-rose-900">
                  <strong>Reason:</strong> {rec.disputeReason}
                </div>
              )}

              {rec.status !== 'Approved' && (
                <div className="space-y-2 pt-1">
                  <button
                    type="button"
                    data-testid={`contractor-approve-${rec.id}`}
                    disabled={!isValidated}
                    onClick={() => onContractorDecision(rec.id, 'Approved', '')}
                    className="min-h-[48px] w-full rounded-xl bg-[#0D9488] hover:bg-teal-700 disabled:bg-slate-200 disabled:text-slate-500 text-white font-bold text-sm"
                  >
                    {isValidated ? t.contractor.approveBtn : 'Approve (Requires Supervisor Check)'}
                  </button>

                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      data-testid={`contractor-dispute-${rec.id}`}
                      onClick={() => {
                        setDecisionModal({ recordId: rec.id, status: 'Disputed' });
                        setReasonText('');
                        setReasonError('');
                      }}
                      className="min-h-[48px] rounded-xl bg-[#E11D48] hover:bg-rose-700 text-white font-bold text-xs"
                    >
                      {t.contractor.disputeBtn}
                    </button>
                    <button
                      type="button"
                      data-testid={`contractor-correction-${rec.id}`}
                      onClick={() => {
                        setDecisionModal({ recordId: rec.id, status: 'Correction Requested' });
                        setReasonText('');
                        setReasonError('');
                      }}
                      className="min-h-[48px] rounded-xl bg-[#4F46E5] hover:bg-indigo-700 text-white font-bold text-xs"
                    >
                      {t.contractor.correctionBtn}
                    </button>
                  </div>
                </div>
              )}
            </div>
          );
        })}

        {/* Worker Wage Overview */}
        <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm space-y-2">
          <h3 className="text-sm font-bold text-[#0F172A]">Worker Wage Overview</h3>
          {workers.map((w) => {
            const wRecords = records.filter((r) => r.workerId === w.id);
            const wPayments = payments.filter((p) => p.workerId === w.id);
            const wSummary = getWageSummary(wRecords, wPayments, deductions);
            return (
              <div
                key={w.id}
                className="p-3 rounded-xl bg-[#F4F7FB] border border-slate-200 text-xs flex items-center justify-between"
              >
                <div>
                  <p className="font-bold text-[#0F172A]">{w.name}</p>
                  <p className="text-slate-600">
                    Earned: ₹{wSummary.earnedWages.toLocaleString('en-IN')} · Paid: ₹
                    {wSummary.totalPaid.toLocaleString('en-IN')}
                  </p>
                </div>
                <strong
                  className={wSummary.outstanding > 0 ? 'text-[#E11D48]' : 'text-[#0D9488]'}
                >
                  {wSummary.outstanding > 0
                    ? `Owed ₹${wSummary.outstanding.toLocaleString('en-IN')}`
                    : 'Settled'}
                </strong>
              </div>
            );
          })}
        </div>

        {/* Mandatory Non-Empty Reason Modal */}
        {decisionModal && (
          <div className="fixed inset-0 z-50 bg-slate-950/60 flex items-center justify-center p-4">
            <div className="w-full max-w-[390px] bg-white rounded-2xl p-4 space-y-3 shadow-xl border border-slate-200">
              <h3 className="text-sm font-bold text-[#0F172A] flex items-center gap-1.5">
                <AlertTriangle className="w-4 h-4 text-[#E11D48]" />
                <span>
                  {decisionModal.status} — {decisionModal.recordId}
                </span>
              </h3>
              <textarea
                rows={3}
                value={reasonText}
                onChange={(e) => {
                  setReasonText(e.target.value);
                  setReasonError('');
                }}
                placeholder={t.contractor.reasonPlaceholder}
                className="w-full rounded-xl border border-slate-300 p-2.5 text-sm"
                autoFocus
              />
              {reasonError && <p className="text-xs font-bold text-[#E11D48]">{reasonError}</p>}
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => {
                    if (!reasonText.trim()) {
                      setReasonError(t.contractor.reasonRequired);
                      return;
                    }
                    onContractorDecision(decisionModal.recordId, decisionModal.status, reasonText.trim());
                    setDecisionModal(null);
                  }}
                  className="min-h-[48px] rounded-xl bg-[#E11D48] text-white font-bold text-sm"
                >
                  Confirm
                </button>
                <button
                  type="button"
                  onClick={() => setDecisionModal(null)}
                  className="min-h-[48px] rounded-xl bg-slate-200 text-[#0F172A] font-bold text-sm"
                >
                  Cancel
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    );
  }

  // Admin Dashboard
  const contractorsAndSups = users.filter(
    (u) => u.role === 'contractor' || u.role === 'supervisor'
  ).length;
  const pendingApprovals = records.filter(
    (r) => r.status === 'Submitted' || r.status === 'Employer Approval'
  ).length;
  const openGrievances = grievances.filter((g) => g.status !== 'Resolved').length;

  return (
    <div className="space-y-4">
      <div className="bg-[#0F172A] text-white rounded-2xl p-3.5 flex items-start gap-2">
        <ShieldAlert className="w-5 h-5 text-indigo-400 shrink-0 mt-0.5" />
        <div>
          <h2 className="text-sm font-bold">{t.admin.title}</h2>
          <p className="text-xs text-slate-300">
            Officer: {activeUser.name} · Live oversight across workers, grievances, and audit blocks.
          </p>
        </div>
      </div>

      {/* Admin 6 Live KPI Cards */}
      <div className="grid grid-cols-2 gap-2">
        <KpiCard label="Total Workers" value={workers.length} tone="slate" />
        <KpiCard label="Contractors & Supervisors" value={contractorsAndSups} tone="slate" />
        <KpiCard label="Pending Approvals" value={pendingApprovals} tone="indigo" />
        <KpiCard label="Open Grievances" value={openGrievances} tone={openGrievances > 0 ? 'rose' : 'teal'} />
        <KpiCard
          label="Total Unpaid Shortfall"
          value={`₹${Math.max(0, wageSummary.outstanding).toLocaleString('en-IN')}`}
          tone={wageSummary.outstanding > 0 ? 'rose' : 'teal'}
        />
        <KpiCard label="Verified Audit Blocks" value={auditChain.length} tone="teal" />
      </div>

      {/* Grievance Desk */}
      {grievances.length === 0 ? (
        <div className="bg-white rounded-2xl border border-slate-200 p-6 text-center text-sm text-slate-500">
          {t.grievances.noGrievances}
        </div>
      ) : (
        grievances.map((gr) => {
          const edit = adminEdits[gr.id] || {
            status: gr.status,
            resolutionNote: gr.resolutionNote || '',
          };
          const setEdit = (patch) =>
            setAdminEdits((prev) => ({
              ...prev,
              [gr.id]: { ...edit, ...patch },
            }));

          return (
            <div
              key={gr.id}
              data-testid={`admin-grievance-${gr.id}`}
              className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm space-y-3"
            >
              <div className="flex items-center justify-between">
                <strong className="text-sm text-[#0F172A]">
                  {gr.id} · {gr.category}
                </strong>
                <span className="px-2 py-0.5 rounded-full text-[11px] font-bold bg-rose-100 text-rose-900">
                  {gr.status}
                </span>
              </div>

              <p className="text-xs text-slate-700">{gr.description}</p>

              <div className="flex flex-wrap gap-1.5 text-[11px]">
                {gr.attachedEvidence?.workRecords?.map((rid) => (
                  <span
                    key={rid}
                    className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-indigo-100 text-indigo-900 font-semibold"
                  >
                    <FileText className="w-3 h-3" />
                    {rid}
                  </span>
                ))}
                {gr.attachedEvidence?.payments?.map((pid) => (
                  <span key={pid} className="px-2 py-0.5 rounded-full bg-teal-100 text-teal-900 font-semibold">
                    {pid}
                  </span>
                ))}
              </div>

              <label className="block text-xs">
                <span className="text-slate-600 font-medium">{t.admin.statusLabel}</span>
                <select
                  value={edit.status}
                  onChange={(e) => setEdit({ status: e.target.value })}
                  className="mt-0.5 w-full rounded-lg border border-slate-300 px-2.5 py-2 bg-white font-semibold"
                >
                  {['Submitted', 'Under Review', 'Escalated', 'Resolved'].map((st) => (
                    <option key={st} value={st}>
                      {st}
                    </option>
                  ))}
                </select>
              </label>

              <label className="block text-xs">
                <span className="text-slate-600 font-medium">{t.grievances.resolutionNote}</span>
                <textarea
                  rows={2}
                  value={edit.resolutionNote}
                  onChange={(e) => setEdit({ resolutionNote: e.target.value })}
                  placeholder={t.admin.resolutionPlaceholder}
                  className="mt-0.5 w-full rounded-lg border border-slate-300 px-2.5 py-1.5"
                />
              </label>

              <button
                type="button"
                data-testid={`admin-save-${gr.id}`}
                onClick={() => onUpdateGrievance(gr.id, edit.status, edit.resolutionNote)}
                className="min-h-[48px] w-full rounded-xl bg-[#4F46E5] hover:bg-indigo-700 text-white font-bold text-sm"
              >
                {t.admin.saveUpdateBtn}
              </button>
            </div>
          );
        })
      )}

      {/* Consolidated Site Wage Table */}
      <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm space-y-2">
        <h3 className="text-sm font-bold text-[#0F172A]">Consolidated Site Wage Table</h3>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-[11px] border-collapse">
            <thead>
              <tr className="border-b border-slate-200 text-slate-500">
                <th className="py-1.5 pr-2">ID</th>
                <th className="py-1.5 pr-2">Site</th>
                <th className="py-1.5 pr-2">Days / Hrs</th>
                <th className="py-1.5 pr-2">Earned</th>
                <th className="py-1.5">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {records.map((r) => (
                <tr key={r.id}>
                  <td className="py-1.5 pr-2 font-bold">{r.id}</td>
                  <td className="py-1.5 pr-2">{displayField(r.site)}</td>
                  <td className="py-1.5 pr-2">
                    {r.days}d{r.dailyHours ? ` · ${r.dailyHours}h` : ''}
                  </td>
                  <td className="py-1.5 pr-2 font-bold">
                    ₹{getRecordEarnedWages(r).toLocaleString('en-IN')}
                  </td>
                  <td className="py-1.5">{r.status}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
