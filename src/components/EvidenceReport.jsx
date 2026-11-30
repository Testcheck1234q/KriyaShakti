import React, { useState } from 'react';
import { Printer, X, ShieldCheck } from 'lucide-react';
import { getStrings } from '../data/i18n';
import { displayField, getRecordEarnedWages, getWageSummary } from '../data/seedData';

export default function EvidenceReport({
  isOpen,
  onClose,
  language,
  agreement,
  users,
  records,
  payments,
  deductions,
  grievances,
  auditChain,
  chainVerification,
}) {
  // Always render English side-by-side with worker's selected language (defaulting to 'hi' if UI is 'en')
  const [secondaryLang, setSecondaryLang] = useState(language === 'kn' ? 'kn' : 'hi');

  if (!isOpen) return null;

  const tEn = getStrings('en');
  const activeSecLang = language === 'hi' || language === 'kn' ? language : secondaryLang;
  const tSec = getStrings(activeSecLang);
  const worker = users.find((u) => u.role === 'worker');
  const summary = getWageSummary(records, payments, deductions);

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/75 overflow-y-auto p-2 sm:p-6 print:static print:bg-white print:p-0 print:overflow-visible">
      <div className="print-only-container max-w-4xl mx-auto bg-white text-[#111827] rounded-2xl shadow-2xl border border-stone-300 p-5 sm:p-8 space-y-6">
        {/* Controls hidden in print */}
        <div className="print:hidden flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-stone-200">
          <div className="flex items-center gap-2">
            <span className="text-xs font-bold text-stone-600">Bilingual Companion Language:</span>
            <button
              type="button"
              onClick={() => setSecondaryLang('hi')}
              className={`px-3 py-1 rounded-lg text-xs font-bold border ${
                activeSecLang === 'hi'
                  ? 'bg-[#D97706] text-white border-[#D97706]'
                  : 'bg-stone-100 text-stone-700 border-stone-300'
              }`}
            >
              English + हिन्दी
            </button>
            <button
              type="button"
              onClick={() => setSecondaryLang('kn')}
              className={`px-3 py-1 rounded-lg text-xs font-bold border ${
                activeSecLang === 'kn'
                  ? 'bg-[#D97706] text-white border-[#D97706]'
                  : 'bg-stone-100 text-stone-700 border-stone-300'
              }`}
            >
              English + ಕನ್ನಡ
            </button>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              data-testid="trigger-print-btn"
              onClick={() => window.print()}
              className="min-h-[48px] px-4 rounded-xl bg-[#D97706] hover:bg-amber-700 text-white font-bold text-sm inline-flex items-center gap-2"
            >
              <Printer className="w-4 h-4" />
              <span>{tEn.report.printBtn}</span>
            </button>
            <button
              type="button"
              data-testid="close-report-btn"
              onClick={onClose}
              className="min-h-[48px] px-4 rounded-xl bg-stone-200 hover:bg-stone-300 text-[#111827] font-bold text-sm inline-flex items-center gap-1.5"
            >
              <X className="w-4 h-4" />
              <span>{tEn.report.closeBtn}</span>
            </button>
          </div>
        </div>

        {/* Bilingual Header */}
        <div className="border-b-2 border-[#111827] pb-4 grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <p className="text-xs font-bold uppercase tracking-wider text-[#D97706]">KriyaShakti</p>
            <h1 className="text-lg font-extrabold text-[#111827]">{tEn.report.title}</h1>
            <p className="text-xs text-stone-600 mt-1">
              Generated: {new Date().toLocaleString('en-IN')}
            </p>
          </div>
          <div className="sm:border-l sm:border-stone-200 sm:pl-4">
            <p className="text-xs font-bold uppercase tracking-wider text-[#D97706]">
              {tSec.appName}
            </p>
            <h2 className="text-lg font-extrabold text-[#111827]">{tSec.report.title}</h2>
            <p className="text-xs text-stone-600 mt-1">
              Agreement: {agreement.id} · {agreement.project}
            </p>
          </div>
        </div>

        {/* Worker & Agreement Side-by-Side */}
        <div className="print-break-avoid grid grid-cols-1 sm:grid-cols-2 gap-4 bg-[#F8F7F4] p-4 rounded-xl border border-stone-200 text-xs">
          <div className="space-y-1">
            <h3 className="font-bold text-sm text-[#111827]">{tEn.report.workerDetails}</h3>
            <p>Worker: <strong>{worker?.name}</strong> ({worker?.phone})</p>
            <p>Contractor: <strong>{agreement.contractorName}</strong></p>
            <p>Agreed Daily Rate: <strong>₹{agreement.agreedRate}/day</strong> ({agreement.paymentFrequency})</p>
          </div>
          <div className="space-y-1 sm:border-l sm:border-stone-300 sm:pl-4">
            <h3 className="font-bold text-sm text-[#111827]">{tSec.report.workerDetails}</h3>
            <p>{tSec.roles.worker}: <strong>{worker?.name}</strong> ({worker?.phone})</p>
            <p>{tSec.work.contractor}: <strong>{agreement.contractorName}</strong></p>
            <p>{tSec.documents.agreedRate}: <strong>₹{agreement.agreedRate}</strong> ({agreement.paymentFrequency})</p>
          </div>
        </div>

        {/* Work Records Side-by-Side */}
        <div className="print-break-avoid space-y-2">
          <div className="grid grid-cols-2 gap-4">
            <h3 className="text-sm font-bold text-[#111827]">{tEn.report.workRecords}</h3>
            <h3 className="text-sm font-bold text-[#111827]">{tSec.report.workRecords}</h3>
          </div>
          <div className="space-y-2">
            {records.map((rec) => {
              const earned = getRecordEarnedWages(rec);
              const validated = rec.validatedDays !== null && rec.validatedDays !== undefined;
              return (
                <div
                  key={rec.id}
                  className="grid grid-cols-1 sm:grid-cols-2 gap-3 p-3 rounded-xl border border-stone-300 text-xs"
                >
                  <div>
                    <p className="font-bold">
                      {rec.id} (v{rec.version}) — Status: {rec.status}
                    </p>
                    <p>
                      Contractor: {displayField(rec.contractor)} | Site: {displayField(rec.site)} | Job:{' '}
                      {displayField(rec.job)}
                    </p>
                    <p>
                      Logged: {rec.days}d{rec.dailyHours ? ` (${rec.dailyHours} hrs/day)` : ''} | Validated:{' '}
                      {validated ? `${rec.validatedDays}d` : 'Pending'} | Rate: ₹{rec.rate} | Earned: ₹
                      {earned.toLocaleString('en-IN')}
                    </p>
                  </div>
                  <div className="sm:border-l sm:border-stone-200 sm:pl-3">
                    <p className="font-bold">
                      {rec.id} (v{rec.version}) — {rec.status}
                    </p>
                    <p>
                      {tSec.work.contractor}: {displayField(rec.contractor)} | {tSec.work.site}:{' '}
                      {displayField(rec.site)}
                    </p>
                    <p>
                      {tSec.work.daysWorked}: {rec.days}
                      {rec.dailyHours ? ` (${rec.dailyHours}h/d)` : ''} | {tSec.work.validatedDays}:{' '}
                      {validated ? rec.validatedDays : tSec.work.pendingValidation} |{' '}
                      {tSec.work.earned}: ₹{earned.toLocaleString('en-IN')}
                    </p>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Payments & Shortfall Summary */}
        <div className="print-break-avoid space-y-2">
          <div className="grid grid-cols-2 gap-4">
            <h3 className="text-sm font-bold text-[#111827]">{tEn.report.payments}</h3>
            <h3 className="text-sm font-bold text-[#111827]">{tSec.report.payments}</h3>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 p-3 rounded-xl border border-stone-300 text-xs bg-[#F8F7F4]">
            <div className="space-y-1">
              <p>Earned Wages: <strong>₹{summary.earnedWages.toLocaleString('en-IN')}</strong></p>
              <p>Total Paid: <strong>₹{summary.totalPaid.toLocaleString('en-IN')}</strong></p>
              <p className={summary.outstanding > 0 ? 'text-[#DC2626] font-bold' : 'text-[#059669] font-bold'}>
                Outstanding Shortfall: ₹{Math.max(0, summary.outstanding).toLocaleString('en-IN')}
              </p>
            </div>
            <div className="space-y-1 sm:border-l sm:border-stone-300 sm:pl-3">
              <p>{tSec.wages.earnedTotal}: <strong>₹{summary.earnedWages.toLocaleString('en-IN')}</strong></p>
              <p>{tSec.wages.paidTotal}: <strong>₹{summary.totalPaid.toLocaleString('en-IN')}</strong></p>
              <p className={summary.outstanding > 0 ? 'text-[#DC2626] font-bold' : 'text-[#059669] font-bold'}>
                {tSec.wages.outstandingBalance}: ₹{Math.max(0, summary.outstanding).toLocaleString('en-IN')}
              </p>
            </div>
          </div>

          {payments.map((p) => (
            <div key={p.id} className="text-xs px-3 py-1.5 border border-stone-200 rounded-lg flex justify-between">
              <span>
                {p.id} · {p.payer} ({p.method}) · Linked: {p.linkedRecordId}
              </span>
              <strong>₹{Number(p.amount).toLocaleString('en-IN')}</strong>
            </div>
          ))}
        </div>

        {/* Grievances */}
        {grievances.length > 0 && (
          <div className="print-break-avoid space-y-2">
            <div className="grid grid-cols-2 gap-4">
              <h3 className="text-sm font-bold text-[#111827]">{tEn.report.grievances}</h3>
              <h3 className="text-sm font-bold text-[#111827]">{tSec.report.grievances}</h3>
            </div>
            {grievances.map((gr) => (
              <div key={gr.id} className="p-3 rounded-xl border border-stone-300 text-xs space-y-1">
                <p className="font-bold">
                  {gr.id} · {gr.category} · Status: {gr.status}
                </p>
                <p>{gr.description}</p>
                {gr.resolutionNote && (
                  <p className="text-emerald-800">Resolution: {gr.resolutionNote}</p>
                )}
              </div>
            ))}
          </div>
        )}

        {/* Audit Hashes */}
        <div className="print-break-avoid space-y-2">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold text-[#111827]">
              {tEn.report.auditSummary} / {tSec.report.auditSummary}
            </h3>
            {chainVerification && (
              <span className="inline-flex items-center gap-1 text-xs font-bold text-[#059669]">
                <ShieldCheck className="w-4 h-4" />
                {chainVerification.valid
                  ? `Verified (${chainVerification.verifiedCount}/${chainVerification.totalCount})`
                  : 'Tampering Detected'}
              </span>
            )}
          </div>
          <div className="border border-stone-300 rounded-xl divide-y divide-stone-200 text-[11px]">
            {auditChain.map((b) => (
              <div key={b.id} className="p-2 flex flex-col sm:flex-row sm:items-center justify-between gap-1">
                <span>
                  <strong>#{b.index}</strong> {b.action} ({b.recordId}) · {new Date(b.timestamp).toLocaleString('en-IN')}
                </span>
                <span className="font-mono text-[10px] text-stone-600">{b.hash}</span>
              </div>
            ))}
          </div>
        </div>

        {/* Mandatory Legal Disclaimer */}
        <div className="print-break-avoid border-t-2 border-stone-300 pt-3 grid grid-cols-1 sm:grid-cols-2 gap-3 text-[11px] text-stone-600 italic">
          <p>{tEn.report.disclaimer}</p>
          <p>{tSec.report.disclaimer}</p>
        </div>
      </div>
    </div>
  );
}
