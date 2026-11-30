import React, { useState } from 'react';
import {
  Mic,
  AlertTriangle,
  CheckCircle2,
  ShieldCheck,
  ShieldAlert,
  FileText,
  Printer,
  RefreshCw,
  Clock,
  IndianRupee,
  Edit,
  Eye,
} from 'lucide-react';
import { getStrings } from '../data/i18n';
import { displayField, getRecordEarnedWages, getWageSummary } from '../data/seedData';

function StatusBadge({ status }) {
  const styles = {
    Approved: 'bg-teal-100 text-teal-900 border-teal-300',
    Paid: 'bg-teal-100 text-teal-900 border-teal-300',
    'Employer Approval': 'bg-indigo-100 text-indigo-900 border-indigo-300',
    Submitted: 'bg-sky-100 text-sky-900 border-sky-300',
    Disputed: 'bg-rose-100 text-rose-900 border-rose-300',
    'Correction Requested': 'bg-amber-100 text-amber-900 border-amber-300',
    'Under Review': 'bg-indigo-100 text-indigo-900 border-indigo-300',
    Escalated: 'bg-rose-100 text-rose-900 border-rose-300',
    Resolved: 'bg-teal-100 text-teal-900 border-teal-300',
  };
  return (
    <span
      className={`inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-bold border ${
        styles[status] || 'bg-slate-100 text-slate-800 border-slate-300'
      }`}
    >
      {status}
    </span>
  );
}

function WorkProgressBar({ record, payments }) {
  const earned = getRecordEarnedWages(record);
  const recPaid = payments
    .filter((p) => p.linkedRecordId === record.id)
    .reduce((s, p) => s + Number(p.amount || 0), 0);
  const isVerified = record.validatedDays !== null && record.validatedDays !== undefined;
  const isPaid = isVerified && earned > 0 && recPaid >= earned;

  const steps = [
    { label: 'Logged', done: true },
    { label: 'Verified', done: isVerified && record.status === 'Approved' },
    { label: 'Paid', done: isPaid },
  ];

  return (
    <div className="grid grid-cols-3 gap-1.5 pt-1">
      {steps.map((st, idx) => (
        <div key={st.label} className="space-y-1">
          <div
            className={`h-1.5 rounded-full ${
              st.done ? 'bg-[#0D9488]' : idx === 1 && isVerified ? 'bg-[#4F46E5]' : 'bg-slate-200'
            }`}
          />
          <p
            className={`text-[10px] font-bold text-center ${
              st.done ? 'text-[#0D9488]' : 'text-slate-500'
            }`}
          >
            {st.label}
          </p>
        </div>
      ))}
    </div>
  );
}

export default function WorkerViews({
  activeTab,
  setActiveTab,
  language,
  activeUser,
  agreement,
  records,
  payments,
  deductions,
  grievances,
  auditChain,
  chainVerification,
  onVerifyAuditChain,
  onOpenVoiceModal,
  onOpenManualEntry,
  onOpenGrievanceVoice,
  onOpenReport,
  onSubmitRevision,
  onReopenGrievance,
}) {
  const t = getStrings(language);
  const summary = getWageSummary(records, payments, deductions);

  const [revisingRecordId, setRevisingRecordId] = useState(null);
  const [revDays, setRevDays] = useState('');
  const [revDailyHours, setRevDailyHours] = useState('');
  const [revRate, setRevRate] = useState('');
  const [revNote, setRevNote] = useState('');

  const startRevision = (record) => {
    setRevisingRecordId(record.id);
    setRevDays(record.days !== null && record.days !== undefined ? String(record.days) : '');
    setRevDailyHours(
      record.dailyHours !== null && record.dailyHours !== undefined ? String(record.dailyHours) : ''
    );
    setRevRate(record.rate !== null && record.rate !== undefined ? String(record.rate) : '');
    setRevNote('');
  };

  const submitRevision = (record) => {
    const days = Number(revDays);
    const rate = Number(revRate);
    const dailyHours = revDailyHours !== '' ? Number(revDailyHours) : null;
    if (!days || !rate) return;
    onSubmitRevision(record.id, {
      days,
      dailyHours,
      rate,
      note: revNote.trim() || 'Worker revised entry',
    });
    setRevisingRecordId(null);
  };

  if (activeTab === 'home') {
    return (
      <div className="space-y-4">
        {/* Greeting + Agreement Pill */}
        <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm space-y-3">
          <div className="flex items-start justify-between gap-2">
            <div>
              <p className="text-xs font-semibold text-slate-500">{t.home.greeting},</p>
              <h2 className="text-lg font-extrabold text-[#0F172A]">{activeUser.name}</h2>
            </div>
            <span className="px-2.5 py-1 rounded-full text-xs font-bold bg-teal-50 text-[#0D9488] border border-teal-200">
              {agreement.id} · {agreement.status}
            </span>
          </div>

          <div className="bg-[#F4F7FB] rounded-xl p-3 border border-slate-200 text-xs space-y-1">
            <p className="font-bold text-[#0F172A]">
              {t.home.activeAgreement}: {agreement.project}
            </p>
            <p className="text-slate-600">
              {agreement.contractorName} · ₹{agreement.agreedRate}/day · {agreement.paymentFrequency}
            </p>
          </div>

          {/* Primary Voice CTA + Manual Entry */}
          <button
            type="button"
            data-testid="home-speak-btn"
            onClick={() => onOpenVoiceModal()}
            className="min-h-[58px] w-full rounded-2xl bg-[#4F46E5] hover:bg-indigo-700 text-white font-bold text-base shadow-md flex items-center justify-center gap-2.5 px-4 transition"
          >
            <Mic className="w-5 h-5" />
            <span>{t.home.speakBtn}</span>
          </button>
          <button
            type="button"
            data-testid="home-manual-btn"
            onClick={() => onOpenManualEntry?.()}
            className="min-h-[48px] w-full rounded-xl bg-[#F4F7FB] hover:bg-slate-200 border border-slate-200 text-[#0F172A] font-bold text-sm flex items-center justify-center gap-2 px-4 transition"
          >
            <Edit className="w-4 h-4 text-[#4F46E5]" />
            <span>{t.home.manualEntryBtn}</span>
          </button>
          <p className="text-xs text-center text-slate-500">{t.home.speakHint}</p>
        </div>

        {/* Wage KPIs */}
        <div className="grid grid-cols-3 gap-2">
          <div className="bg-white rounded-2xl border border-slate-200 p-3 shadow-sm">
            <p className="text-[11px] font-semibold text-slate-500">{t.home.earnedWages}</p>
            <p className="text-base font-extrabold text-[#0F172A] mt-0.5">
              ₹{summary.earnedWages.toLocaleString('en-IN')}
            </p>
          </div>
          <div className="bg-white rounded-2xl border border-slate-200 p-3 shadow-sm">
            <p className="text-[11px] font-semibold text-slate-500">{t.home.totalPaid}</p>
            <p className="text-base font-extrabold text-[#0D9488] mt-0.5">
              ₹{summary.totalPaid.toLocaleString('en-IN')}
            </p>
          </div>
          <div
            className={`rounded-2xl border p-3 shadow-sm ${
              summary.outstanding > 0
                ? 'bg-rose-50 border-rose-300'
                : 'bg-white border-slate-200'
            }`}
          >
            <p className="text-[11px] font-semibold text-slate-600">{t.home.outstanding}</p>
            <p
              data-testid="home-outstanding-amount"
              className={`text-base font-extrabold mt-0.5 ${
                summary.outstanding > 0 ? 'text-[#E11D48]' : 'text-[#0D9488]'
              }`}
            >
              ₹{Math.max(0, summary.outstanding).toLocaleString('en-IN')}
            </p>
          </div>
        </div>

        {/* Shortfall Alert Card on Home if > 0 */}
        {summary.outstanding > 0 && (
          <div className="bg-rose-50 border-2 border-[#E11D48] rounded-2xl p-3.5 space-y-2">
            <div className="flex items-start gap-2">
              <AlertTriangle className="w-5 h-5 text-[#E11D48] shrink-0 mt-0.5" />
              <div>
                <p className="text-sm font-bold text-rose-900">
                  {t.wages.shortfallAlertTitle}: ₹{summary.outstanding.toLocaleString('en-IN')}
                </p>
                <p className="text-xs text-rose-800">{t.wages.shortfallAlertDesc}</p>
              </div>
            </div>
            <button
              type="button"
              onClick={onOpenGrievanceVoice}
              className="min-h-[48px] w-full rounded-xl bg-[#E11D48] hover:bg-rose-700 text-white font-bold text-sm"
            >
              {t.home.raiseGrievance}
            </button>
          </div>
        )}

        {/* Recent Records */}
        <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm space-y-2.5">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold text-[#0F172A]">{t.home.recentActivity}</h3>
            <button
              type="button"
              onClick={() => setActiveTab('work')}
              className="text-xs font-bold text-[#4F46E5] hover:underline"
            >
              View All
            </button>
          </div>
          {records.map((rec) => {
            const earned = getRecordEarnedWages(rec);
            return (
              <div
                key={rec.id}
                className="p-3 rounded-xl bg-[#F4F7FB] border border-slate-200 space-y-2"
              >
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-bold text-[#0F172A]">{rec.id}</span>
                      <StatusBadge status={rec.status} />
                    </div>
                    <p className="text-xs text-slate-600 mt-0.5">
                      {displayField(rec.contractor)} · {rec.days} days
                      {rec.dailyHours ? ` (${rec.dailyHours}h/d)` : ''} @ ₹{rec.rate}/day
                    </p>
                    <p className="text-[11px] text-slate-500 mt-0.5">
                      {displayField(rec.site)}
                    </p>
                  </div>
                  <div className="text-right">
                    {rec.validatedDays !== null && rec.validatedDays !== undefined ? (
                      <p className="text-sm font-extrabold text-[#0F172A]">
                        ₹{earned.toLocaleString('en-IN')}
                      </p>
                    ) : (
                      <p className="text-[11px] font-semibold text-[#4F46E5]">
                        {t.home.pendingValidation}
                      </p>
                    )}
                  </div>
                </div>
                <WorkProgressBar record={rec} payments={payments} />
              </div>
            );
          })}
        </div>

        <button
          type="button"
          onClick={() => setActiveTab('documents')}
          className="min-h-[48px] w-full rounded-xl bg-white border border-slate-200 hover:bg-slate-100 text-[#0F172A] font-bold text-sm flex items-center justify-center gap-2 shadow-sm"
        >
          <FileText className="w-4 h-4 text-[#4F46E5]" />
          <span>{t.home.openDocuments}</span>
        </button>
      </div>
    );
  }

  if (activeTab === 'work') {
    return (
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-base font-extrabold text-[#0F172A]">{t.work.title}</h2>
          <button
            type="button"
            onClick={() => onOpenVoiceModal()}
            className="min-h-[48px] px-3.5 rounded-xl bg-[#4F46E5] text-white font-bold text-xs inline-flex items-center gap-1.5"
          >
            <Mic className="w-4 h-4" />
            <span>{t.work.addVoice}</span>
          </button>
        </div>

        {records.map((rec) => {
          const isValidated = rec.validatedDays !== null && rec.validatedDays !== undefined;
          const earned = getRecordEarnedWages(rec);
          const needsRevision = rec.status === 'Disputed' || rec.status === 'Correction Requested';

          return (
            <div
              key={rec.id}
              data-testid={`work-card-${rec.id}`}
              className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm space-y-3"
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span className="text-sm font-extrabold text-[#0F172A]">{rec.id}</span>
                  <span className="text-[11px] font-semibold px-1.5 py-0.5 rounded bg-slate-100 text-slate-700">
                    v{rec.version}
                  </span>
                </div>
                <StatusBadge status={rec.status} />
              </div>

              <WorkProgressBar record={rec} payments={payments} />

              <div className="grid grid-cols-2 gap-2 text-xs">
                <div>
                  <span className="text-slate-500">{t.work.contractor}:</span>{' '}
                  <strong className="text-[#0F172A]">{displayField(rec.contractor)}</strong>
                </div>
                <div>
                  <span className="text-slate-500">{t.work.site}:</span>{' '}
                  <strong className="text-[#0F172A]">{displayField(rec.site)}</strong>
                </div>
                <div>
                  <span className="text-slate-500">{t.work.job}:</span>{' '}
                  <strong className="text-[#0F172A]">{displayField(rec.job)}</strong>
                </div>
                <div>
                  <span className="text-slate-500">{t.work.startDate}:</span>{' '}
                  <strong className="text-[#0F172A]">{displayField(rec.startDate)}</strong>
                </div>
                <div>
                  <span className="text-slate-500">{t.work.daysWorked}:</span>{' '}
                  <strong className="text-[#0F172A]">{rec.days}</strong>
                </div>
                <div>
                  <span className="text-slate-500">{t.work.dailyHours}:</span>{' '}
                  <strong className="text-[#0F172A]">
                    {rec.dailyHours ? `${rec.dailyHours} hrs/day` : 'Not stated'}
                  </strong>
                </div>
                <div>
                  <span className="text-slate-500">{t.work.dailyRate}:</span>{' '}
                  <strong className="text-[#0F172A]">₹{rec.rate}</strong>
                </div>
                <div>
                  <span className="text-slate-500">{t.work.validatedDays}:</span>{' '}
                  <strong className={isValidated ? 'text-[#0D9488]' : 'text-[#4F46E5]'}>
                    {isValidated ? rec.validatedDays : t.work.pendingValidation}
                  </strong>
                </div>
                <div className="col-span-2">
                  <span className="text-slate-500">{t.work.earned}:</span>{' '}
                  <strong className={isValidated ? 'text-[#0F172A]' : 'text-[#4F46E5]'}>
                    {isValidated ? `₹${earned.toLocaleString('en-IN')}` : t.work.pendingValidation}
                  </strong>
                </div>
              </div>

              {rec.witnesses?.length > 0 && (
                <div className="flex flex-wrap gap-1.5">
                  {rec.witnesses.map((w) => (
                    <span
                      key={w.id}
                      className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold bg-indigo-50 text-indigo-900 border border-indigo-200"
                    >
                      <Eye className="w-3 h-3" />
                      {t.work.witnessBadge}: {w.name}
                    </span>
                  ))}
                </div>
              )}

              {rec.disputeReason && (
                <div className="p-2.5 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-900">
                  <strong>{t.work.disputeReason}:</strong> {rec.disputeReason}
                </div>
              )}

              {needsRevision && revisingRecordId !== rec.id && (
                <button
                  type="button"
                  onClick={() => startRevision(rec)}
                  className="min-h-[48px] w-full rounded-xl bg-[#4F46E5] text-white font-bold text-xs inline-flex items-center justify-center gap-1.5"
                >
                  <Edit className="w-4 h-4" />
                  <span>{t.work.reviseBtn}</span>
                </button>
              )}

              {revisingRecordId === rec.id && (
                <div className="p-3 rounded-xl bg-indigo-50 border border-indigo-200 space-y-2 text-xs">
                  <p className="font-bold text-[#0F172A]">Create New Revision (v{rec.version + 1})</p>
                  <div className="grid grid-cols-3 gap-2">
                    <label>
                      <span className="text-slate-600">Days</span>
                      <input
                        type="number"
                        value={revDays}
                        onChange={(e) => setRevDays(e.target.value)}
                        className="mt-0.5 w-full rounded-lg border border-slate-300 px-2 py-1.5 bg-white font-bold"
                      />
                    </label>
                    <label>
                      <span className="text-slate-600">Hrs/Day</span>
                      <input
                        type="number"
                        min="1"
                        max="24"
                        value={revDailyHours}
                        placeholder="8"
                        onChange={(e) => setRevDailyHours(e.target.value)}
                        className="mt-0.5 w-full rounded-lg border border-slate-300 px-2 py-1.5 bg-white font-bold"
                      />
                    </label>
                    <label>
                      <span className="text-slate-600">Rate (₹)</span>
                      <input
                        type="number"
                        value={revRate}
                        onChange={(e) => setRevRate(e.target.value)}
                        className="mt-0.5 w-full rounded-lg border border-slate-300 px-2 py-1.5 bg-white font-bold"
                      />
                    </label>
                  </div>
                  <input
                    type="text"
                    value={revNote}
                    onChange={(e) => setRevNote(e.target.value)}
                    placeholder="Revision note..."
                    className="w-full rounded-lg border border-slate-300 px-2 py-1.5 bg-white"
                  />
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => submitRevision(rec)}
                      className="min-h-[48px] rounded-xl bg-[#0D9488] text-white font-bold"
                    >
                      Save v{rec.version + 1}
                    </button>
                    <button
                      type="button"
                      onClick={() => setRevisingRecordId(null)}
                      className="min-h-[48px] rounded-xl bg-white border border-slate-300 font-bold"
                    >
                      Cancel
                    </button>
                  </div>
                </div>
              )}

              {rec.revisions?.length > 0 && (
                <div className="pt-2 border-t border-slate-200 space-y-1">
                  <p className="text-[11px] font-bold text-slate-500 uppercase">
                    {t.work.revisions}
                  </p>
                  {rec.revisions.map((rev, i) => (
                    <p key={i} className="text-[11px] text-slate-600">
                      v{rev.version}: {rev.days}d{rev.dailyHours ? ` (${rev.dailyHours}h/d)` : ''} × ₹
                      {rev.rate} ({rev.status}) — {rev.note || 'Archived'}
                    </p>
                  ))}
                </div>
              )}
            </div>
          );
        })}
      </div>
    );
  }

  if (activeTab === 'wages') {
    return (
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-base font-extrabold text-[#0F172A]">{t.wages.title}</h2>
          <button
            type="button"
            onClick={() => onOpenVoiceModal()}
            className="min-h-[48px] px-3.5 rounded-xl bg-[#4F46E5] text-white font-bold text-xs inline-flex items-center gap-1.5"
          >
            <IndianRupee className="w-4 h-4" />
            <span>{t.wages.logPaymentVoice}</span>
          </button>
        </div>

        {/* Ledger Summary */}
        <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm space-y-2.5 text-sm">
          <div className="flex justify-between">
            <span className="text-slate-600">{t.wages.earnedTotal}</span>
            <strong className="text-[#0F172A]">₹{summary.earnedWages.toLocaleString('en-IN')}</strong>
          </div>
          <div className="flex justify-between">
            <span className="text-slate-600">{t.wages.paidTotal}</span>
            <strong className="text-[#0D9488]">₹{summary.totalPaid.toLocaleString('en-IN')}</strong>
          </div>
          <div className="flex justify-between">
            <span className="text-slate-600">{t.wages.deductionsTotal}</span>
            <strong className="text-slate-800">
              ₹{summary.approvedDeductions.toLocaleString('en-IN')}
            </strong>
          </div>
          <div className="pt-2 border-t border-slate-200 flex justify-between items-center">
            <span className="font-bold text-[#0F172A]">{t.wages.outstandingBalance}</span>
            <span
              data-testid="wages-outstanding"
              className={`text-lg font-extrabold ${
                summary.outstanding > 0 ? 'text-[#E11D48]' : 'text-[#0D9488]'
              }`}
            >
              ₹{Math.max(0, summary.outstanding).toLocaleString('en-IN')}
            </span>
          </div>
        </div>

        {/* High-contrast Rose Shortfall Alert */}
        {summary.outstanding > 0 && (
          <div
            data-testid="shortfall-alert-card"
            className="bg-rose-50 border-2 border-[#E11D48] rounded-2xl p-4 space-y-2.5 shadow-sm"
          >
            <div className="flex items-start gap-2.5">
              <AlertTriangle className="w-5 h-5 text-[#E11D48] shrink-0 mt-0.5" />
              <div>
                <h3 className="text-sm font-bold text-rose-900">
                  {t.wages.shortfallAlertTitle} (₹{summary.outstanding.toLocaleString('en-IN')})
                </h3>
                <p className="text-xs text-rose-800 mt-0.5">{t.wages.shortfallAlertDesc}</p>
              </div>
            </div>
            <button
              type="button"
              data-testid="raise-grievance-btn"
              onClick={onOpenGrievanceVoice}
              className="min-h-[48px] w-full rounded-xl bg-[#E11D48] hover:bg-rose-700 text-white font-bold text-sm"
            >
              {t.wages.raiseGrievance}
            </button>
          </div>
        )}

        {/* Per-Record Payable Breakdown */}
        <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm space-y-2.5">
          <h3 className="text-sm font-bold text-[#0F172A]">{t.wages.recordBreakdown}</h3>
          {records.map((rec) => {
            const isValidated = rec.validatedDays !== null && rec.validatedDays !== undefined;
            const earned = getRecordEarnedWages(rec);
            const recPayments = payments.filter((p) => p.linkedRecordId === rec.id);
            const recPaid = recPayments.reduce((s, p) => s + Number(p.amount || 0), 0);
            const recOutstanding = earned - recPaid;
            const recStatus = !isValidated
              ? 'Waiting for check'
              : recPayments.length > 0 && recOutstanding <= 0
              ? 'Paid'
              : recOutstanding > 0
              ? `Shortfall ₹${recOutstanding.toLocaleString('en-IN')}`
              : rec.status;

            return (
              <div
                key={rec.id}
                className="p-3 rounded-xl bg-[#F4F7FB] border border-slate-200 text-xs space-y-1"
              >
                <div className="flex items-center justify-between">
                  <strong className="text-[#0F172A]">{rec.id}</strong>
                  <span
                    className={`px-2 py-0.5 rounded-full font-bold text-[11px] ${
                      recStatus === 'Paid'
                        ? 'bg-teal-100 text-teal-900'
                        : recStatus.startsWith('Shortfall')
                        ? 'bg-rose-100 text-rose-900'
                        : 'bg-indigo-100 text-indigo-900'
                    }`}
                  >
                    {recStatus}
                  </span>
                </div>
                <p className="text-slate-600">
                  Earned: {isValidated ? `₹${earned.toLocaleString('en-IN')}` : 'Waiting for check'} · Paid: ₹
                  {recPaid.toLocaleString('en-IN')}
                </p>
              </div>
            );
          })}
        </div>

        {/* Payments List */}
        <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm space-y-2.5">
          <h3 className="text-sm font-bold text-[#0F172A]">{t.wages.paymentsList}</h3>
          {payments.length === 0 ? (
            <p className="text-xs text-slate-500">{t.wages.noPayments}</p>
          ) : (
            payments.map((p) => (
              <div
                key={p.id}
                className="p-3 rounded-xl bg-[#F4F7FB] border border-slate-200 flex items-center justify-between text-xs"
              >
                <div>
                  <p className="font-bold text-[#0F172A]">
                    {p.id} · {displayField(p.payer)} ({p.method})
                  </p>
                  <p className="text-slate-500">
                    Record: {p.linkedRecordId} · {new Date(p.recordedAt).toLocaleDateString()}
                  </p>
                </div>
                <strong className="text-sm text-[#0D9488]">
                  +₹{Number(p.amount).toLocaleString('en-IN')}
                </strong>
              </div>
            ))
          )}
        </div>
      </div>
    );
  }

  if (activeTab === 'documents') {
    return (
      <div className="space-y-4">
        <h2 className="text-base font-extrabold text-[#0F172A]">{t.documents.title}</h2>

        {/* Agreement Card */}
        <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm space-y-2 text-xs">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold text-[#0F172A]">{t.documents.agreementTitle}</h3>
            <StatusBadge status={agreement.status} />
          </div>
          <p className="font-semibold text-slate-700">
            {agreement.id} — {agreement.project}
          </p>
          <div className="grid grid-cols-2 gap-2 pt-1">
            <div>
              <span className="text-slate-500">{t.documents.agreedRate}:</span>{' '}
              <strong>₹{agreement.agreedRate}/day</strong>
            </div>
            <div>
              <span className="text-slate-500">{t.documents.duration}:</span>{' '}
              <strong>{agreement.durationDays} days</strong>
            </div>
            <div>
              <span className="text-slate-500">{t.documents.frequency}:</span>{' '}
              <strong>{agreement.paymentFrequency}</strong>
            </div>
            <div>
              <span className="text-slate-500">{t.work.contractor}:</span>{' '}
              <strong>{agreement.contractorName}</strong>
            </div>
          </div>
        </div>

        {/* Audit Chain Verification + Evidence Report */}
        <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm space-y-3">
          <button
            type="button"
            data-testid="verify-audit-chain-btn"
            onClick={onVerifyAuditChain}
            className="min-h-[48px] w-full rounded-xl bg-[#0F172A] hover:bg-slate-800 text-white font-bold text-sm inline-flex items-center justify-center gap-2"
          >
            <RefreshCw className="w-4 h-4 text-indigo-400" />
            <span>{t.documents.verifyChainBtn}</span>
          </button>

          {chainVerification && (
            <div
              data-testid="audit-verification-badge"
              className={`p-3 rounded-xl border-2 flex items-center gap-2 text-xs font-bold ${
                chainVerification.valid
                  ? 'bg-teal-50 border-[#0D9488] text-teal-900'
                  : 'bg-rose-50 border-[#E11D48] text-rose-900'
              }`}
            >
              {chainVerification.valid ? (
                <>
                  <ShieldCheck className="w-5 h-5 text-[#0D9488] shrink-0" />
                  <span>
                    {t.documents.chainVerified} ({chainVerification.verifiedCount}/
                    {chainVerification.totalCount} {t.documents.blocksIntact})
                  </span>
                </>
              ) : (
                <>
                  <ShieldAlert className="w-5 h-5 text-[#E11D48] shrink-0" />
                  <span>
                    {t.documents.tamperingDetected}: {chainVerification.reason}
                  </span>
                </>
              )}
            </div>
          )}

          <button
            type="button"
            data-testid="open-evidence-report-btn"
            onClick={onOpenReport}
            className="min-h-[48px] w-full rounded-xl bg-[#4F46E5] hover:bg-indigo-700 text-white font-bold text-sm inline-flex items-center justify-center gap-2"
          >
            <Printer className="w-4 h-4" />
            <span>{t.documents.printReportBtn}</span>
          </button>
        </div>

        {/* Audit Trail */}
        <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm space-y-2.5">
          <h3 className="text-sm font-bold text-[#0F172A]">{t.documents.auditTrailTitle}</h3>
          <div className="space-y-2">
            {auditChain.map((block) => (
              <div
                key={block.id}
                className="p-2.5 rounded-xl bg-[#F4F7FB] border border-slate-200 text-[11px] space-y-1"
              >
                <div className="flex items-center justify-between">
                  <strong className="text-[#0F172A]">
                    #{block.index} · {block.action}
                  </strong>
                  <span className="text-slate-500">{block.recordId}</span>
                </div>
                <div className="flex items-center gap-1 text-slate-500">
                  <Clock className="w-3 h-3" />
                  <span>{new Date(block.timestamp).toLocaleString()}</span>
                  <span>· {block.actorRole}</span>
                </div>
                <p className="font-mono text-[10px] text-slate-600 break-all">
                  Hash: {block.hash.slice(0, 24)}… | Prev: {block.previousHash.slice(0, 12)}…
                </p>
              </div>
            ))}
          </div>
        </div>
      </div>
    );
  }

  // Grievances Tab
  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h2 className="text-base font-extrabold text-[#0F172A]">{t.grievances.title}</h2>
        <button
          type="button"
          onClick={onOpenGrievanceVoice}
          className="min-h-[48px] px-3.5 rounded-xl bg-[#E11D48] text-white font-bold text-xs inline-flex items-center gap-1.5"
        >
          <Mic className="w-4 h-4" />
          <span>{t.grievances.newGrievanceBtn}</span>
        </button>
      </div>

      {grievances.length === 0 ? (
        <div className="bg-white rounded-2xl border border-slate-200 p-6 text-center text-sm text-slate-500">
          {t.grievances.noGrievances}
        </div>
      ) : (
        grievances.map((gr) => (
          <div
            key={gr.id}
            data-testid={`grievance-card-${gr.id}`}
            className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm space-y-2.5"
          >
            <div className="flex items-center justify-between">
              <strong className="text-sm text-[#0F172A]">
                {gr.id} · {gr.category}
              </strong>
              <StatusBadge status={gr.status} />
            </div>
            <p className="text-xs text-slate-700">{gr.description}</p>

            {/* Attached Evidence */}
            <div className="bg-[#F4F7FB] rounded-xl p-2.5 border border-slate-200 space-y-1">
              <p className="text-[11px] font-bold text-slate-600 uppercase">
                {t.grievances.attachedEvidence}
              </p>
              <div className="flex flex-wrap gap-1.5 text-[11px]">
                {gr.attachedEvidence?.workRecords?.map((rid) => (
                  <span key={rid} className="px-2 py-0.5 rounded-full bg-indigo-100 text-indigo-900 font-semibold">
                    Work: {rid}
                  </span>
                ))}
                {gr.attachedEvidence?.payments?.map((pid) => (
                  <span key={pid} className="px-2 py-0.5 rounded-full bg-teal-100 text-teal-900 font-semibold">
                    Pay: {pid}
                  </span>
                ))}
              </div>
            </div>

            {gr.evidenceFile && (
              <div className="flex items-center gap-2 text-xs">
                {gr.evidenceFile.dataUrl?.startsWith('data:image/') && (
                  <img
                    src={gr.evidenceFile.dataUrl}
                    alt={gr.evidenceFile.name}
                    className="w-10 h-10 object-cover rounded border"
                  />
                )}
                <span className="text-slate-600">
                  {t.grievances.evidenceFile}: {gr.evidenceFile.name}
                </span>
              </div>
            )}

            {gr.resolutionNote && (
              <div className="p-2.5 rounded-xl bg-teal-50 border border-teal-200 text-xs text-teal-950">
                <strong>{t.grievances.resolutionNote}:</strong> {gr.resolutionNote}
              </div>
            )}

            {gr.status === 'Resolved' && (
              <button
                type="button"
                onClick={() => onReopenGrievance(gr.id)}
                className="min-h-[48px] w-full rounded-xl bg-[#4F46E5] hover:bg-indigo-700 text-white font-bold text-xs inline-flex items-center justify-center gap-1.5"
              >
                <CheckCircle2 className="w-4 h-4" />
                <span>{t.grievances.reopenBtn}</span>
              </button>
            )}
          </div>
        ))
      )}
    </div>
  );
}
