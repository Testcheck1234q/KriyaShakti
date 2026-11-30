import React, { useEffect, useRef, useState } from 'react';
import { Home, Briefcase, Wallet, FileText, AlertCircle, Settings } from 'lucide-react';
import {
  loadStateFromStorage,
  resetStateInStorage,
  STORAGE_KEY,
  getRecordEarnedWages,
} from './data/seedData';
import { getStrings } from './data/i18n';
import { parseVoiceTranscript } from './utils/voiceParser';
import { createAuditEntry, verifyAuditChain } from './utils/auditChain';
import { speak } from './utils/speechEngine';
import DemoBar from './components/DemoBar';
import VoiceCaptureModal from './components/VoiceCaptureModal';
import WorkerViews from './components/WorkerViews';
import RoleViews from './components/RoleViews';
import EvidenceReport from './components/EvidenceReport';
import SettingsDrawer from './components/SettingsDrawer';

const EMPTY_DRAFT_RECORD = {
  contractor: '',
  site: '',
  job: '',
  startDate: '',
  days: '',
  dailyHours: '',
  rate: '',
  total: null,
  source: 'manual',
};

export default function App() {
  const [state, setState] = useState(() => loadStateFromStorage());
  const stateRef = useRef(state);
  const mutationQueueRef = useRef(Promise.resolve());

  const [activeTab, setActiveTab] = useState('home');
  const [voiceModalOpen, setVoiceModalOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [voiceState, setVoiceState] = useState('IDLE');
  const [rawTranscript, setRawTranscript] = useState('');
  const [draftRecord, setDraftRecord] = useState(null);
  const [draftPayment, setDraftPayment] = useState(null);
  const [draftGrievance, setDraftGrievance] = useState(null);
  const [ambiguity, setAmbiguity] = useState(null);
  const [rangeWarning, setRangeWarning] = useState(null);
  const [retryCount, setRetryCount] = useState(0);
  const [voiceStatusMessage, setVoiceStatusMessage] = useState('');
  const [chainVerification, setChainVerification] = useState(null);
  const [reportOpen, setReportOpen] = useState(false);

  // Sync state to localStorage and keep stateRef updated
  useEffect(() => {
    stateRef.current = state;
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // Ignore storage quota errors
    }
  }, [state]);

  const activeUser =
    state.users.find((u) => u.id === state.activeUserId) || state.users[0];
  const t = getStrings(state.language);

  const commitWithAudit = (updaterFn, auditMetaBuilder) => {
    mutationQueueRef.current = mutationQueueRef.current.then(async () => {
      const current = stateRef.current;
      const updated = updaterFn(current);
      const auditMeta = auditMetaBuilder(current, updated);
      const block = await createAuditEntry(current.auditChain, {
        actorId: current.activeUserId,
        actorRole:
          (current.users.find((u) => u.id === current.activeUserId) || {}).role || 'worker',
        ...auditMeta,
      });
      const finalState = {
        ...updated,
        auditChain: [...current.auditChain, block],
      };
      stateRef.current = finalState;
      setState(finalState);
      setChainVerification(null);
    });
    return mutationQueueRef.current;
  };

  const resetVoiceDrafts = () => {
    setVoiceState('IDLE');
    setRawTranscript('');
    setDraftRecord(null);
    setDraftPayment(null);
    setDraftGrievance(null);
    setAmbiguity(null);
    setRangeWarning(null);
    setRetryCount(0);
    setVoiceStatusMessage('');
  };

  const handleOpenVoiceModal = (initialState = 'IDLE') => {
    resetVoiceDrafts();
    setVoiceState(initialState);
    setVoiceModalOpen(true);
  };

  const handleOpenManualEntry = () => {
    resetVoiceDrafts();
    setDraftRecord({ ...EMPTY_DRAFT_RECORD });
    setVoiceState('MANUAL_FORM');
    setVoiceModalOpen(true);
  };

  const handleOpenGrievanceVoice = () => {
    resetVoiceDrafts();
    setDraftGrievance({
      category: 'Unpaid Wages',
      description: 'Shortfall in wage payment after logged work.',
      evidenceFile: null,
    });
    setVoiceState('CONFIRMING_GRIEVANCE');
    setVoiceModalOpen(true);
  };

  const handleEnterErrorRetry = (msg = '') => {
    setRetryCount((prev) => {
      const next = prev + 1;
      if (next >= 2) {
        setDraftRecord((d) => d || { ...EMPTY_DRAFT_RECORD });
        setVoiceStatusMessage(t.voice.ttsSwitchManual);
        setVoiceState('MANUAL_FORM');
      } else {
        setVoiceStatusMessage(msg || t.voice.ttsRetry);
        setVoiceState('ERROR_RETRY');
      }
      return next;
    });
  };

  const handleJumpToManual = (msg = '') => {
    setDraftRecord((d) => d || { ...EMPTY_DRAFT_RECORD });
    if (msg) setVoiceStatusMessage(msg);
    setVoiceState('MANUAL_FORM');
  };

  const pickDefaultLinkedRecordId = (records, payments) => {
    const reversed = [...records].reverse();
    for (const r of reversed) {
      const earned = getRecordEarnedWages(r);
      const paid = payments
        .filter((p) => p.linkedRecordId === r.id)
        .reduce((s, p) => s + Number(p.amount || 0), 0);
      if (earned > paid) return r.id;
    }
    return reversed[0]?.id || 'KS-2026-0000';
  };

  const handleProcessTranscript = (
    transcript,
    { source = 'wispr_flow', confidence = 0.95, overrideState = null, fromTokenEdit = false } = {}
  ) => {
    const effectiveState = overrideState || voiceState;
    if (!fromTokenEdit) {
      setRawTranscript(transcript);
    }
    setVoiceStatusMessage('');

    const parseState =
      fromTokenEdit && effectiveState === 'CONFIRMING_RECORD' ? 'IDLE' : effectiveState;

    const result = parseVoiceTranscript(transcript, {
      currentVoiceState: parseState,
      confidence,
      draftRecord,
    });

    if (result.error === 'LOW_CONFIDENCE' || result.error === 'TOO_SHORT') {
      handleEnterErrorRetry();
      return;
    }

    if (result.error === 'UNRECOGNIZED') {
      handleEnterErrorRetry('Could not recognize work, payment, or grievance details.');
      return;
    }

    if (result.intent === 'confirm_yes') {
      if (effectiveState === 'CONFIRMING_PAYMENT') {
        handleConfirmPayment();
      } else if (effectiveState === 'CONFIRMING_GRIEVANCE') {
        handleSubmitGrievance();
      } else {
        handleSaveWorkRecord();
      }
      return;
    }

    if (result.intent === 'confirm_no') {
      if (effectiveState === 'CONFIRMING_RECORD') {
        setVoiceState('AWAITING_CORRECTION');
      } else {
        setVoiceStatusMessage('Edit the details below or speak again.');
      }
      return;
    }

    if (result.intent === 'correction') {
      if (result.ambiguity) {
        setAmbiguity(result.ambiguity);
        setRangeWarning(null);
        setVoiceState('DISAMBIGUATING');
        return;
      }
      const patched = { ...result.patchedRecord, source };
      setDraftRecord(patched);
      setAmbiguity(null);
      if (result.rangeWarning) {
        setRangeWarning(result.rangeWarning);
        setVoiceState('DISAMBIGUATING');
      } else {
        setRangeWarning(null);
        setVoiceState('CONFIRMING_RECORD');
      }
      return;
    }

    if (result.intent === 'navigate') {
      setVoiceModalOpen(false);
      resetVoiceDrafts();
      setState((prev) => ({ ...prev, activeUserId: 'u_worker_1' }));
      setActiveTab(result.targetTab);
      return;
    }

    if (result.intent === 'grievance') {
      setDraftGrievance({
        category: result.suggestedCategory || 'Unpaid Wages',
        description: result.description || transcript,
        evidenceFile: null,
      });
      setVoiceState('CONFIRMING_GRIEVANCE');
      return;
    }

    if (result.intent === 'payment') {
      setDraftPayment({
        payer: result.payer || '',
        amount: result.amount ?? '',
        method: result.method || 'Cash',
        reference: '',
        linkedRecordId: pickDefaultLinkedRecordId(stateRef.current.records, stateRef.current.payments),
        source,
      });
      setVoiceState('CONFIRMING_PAYMENT');
      return;
    }

    if (result.intent === 'work_log') {
      const nextDraft = {
        contractor: result.contractor || '',
        site: result.site || '',
        job: result.job || '',
        startDate: result.startDate || '',
        days: result.days ?? '',
        dailyHours: result.dailyHours ?? '',
        rate: result.rate ?? '',
        total: result.total,
        source,
      };
      setDraftRecord(nextDraft);
      setAmbiguity(result.ambiguity || null);
      setRangeWarning(result.rangeWarning || null);

      if (result.ambiguity || result.rangeWarning) {
        setVoiceState('DISAMBIGUATING');
      } else {
        setVoiceState('CONFIRMING_RECORD');
      }
    }
  };

  const handleSimulateVoice = (text, key) => {
    if (!voiceModalOpen) {
      resetVoiceDrafts();
      setVoiceModalOpen(true);
      if (key === 'correction') {
        setDraftRecord({ ...EMPTY_DRAFT_RECORD });
        setVoiceStatusMessage('Apply correction after logging a draft, or enter details manually.');
        setVoiceState('MANUAL_FORM');
        return;
      }
      setTimeout(() => {
        handleProcessTranscript(text, {
          source: 'demo_sim',
          confidence: 0.96,
          overrideState: 'IDLE',
        });
      }, 20);
      return;
    }

    if (
      key === 'correction' &&
      (voiceState === 'CONFIRMING_RECORD' || voiceState === 'AWAITING_CORRECTION') &&
      draftRecord
    ) {
      handleProcessTranscript(text, {
        source: 'demo_sim',
        confidence: 0.96,
        overrideState: 'AWAITING_CORRECTION',
      });
      return;
    }

    handleProcessTranscript(text, {
      source: 'demo_sim',
      confidence: 0.96,
    });
  };

  const handleSelectAmbiguityOption = (field, value) => {
    setDraftRecord((prev) => {
      const next = { ...(prev || EMPTY_DRAFT_RECORD), [field]: value };
      next.total =
        Number(next.days) > 0 && Number(next.rate) > 0
          ? Number(next.days) * Number(next.rate)
          : null;
      return next;
    });
    setAmbiguity(null);
    setRangeWarning(null);
    setVoiceState('CONFIRMING_RECORD');
  };

  const handleAcceptRangeWarning = () => {
    setRangeWarning(null);
    setVoiceState('CONFIRMING_RECORD');
  };

  const handleSaveWorkRecord = async () => {
    const rec = draftRecord;
    const daysNum = Number(rec?.days);
    const rateNum = Number(rec?.rate);
    const dailyHoursNum =
      rec?.dailyHours !== '' && rec?.dailyHours !== null && rec?.dailyHours !== undefined
        ? Number(rec.dailyHours)
        : null;

    if (!rec || !daysNum || !rateNum) {
      setVoiceStatusMessage('Please enter both days worked and daily rate.');
      setVoiceState('MANUAL_FORM');
      return;
    }

    const newId = `KS-2026-${String(stateRef.current.nextRecordSeq).padStart(4, '0')}`;
    const now = new Date().toISOString();
    const contractorVal = (rec.contractor || '').trim();
    const siteVal = (rec.site || '').trim();
    const jobVal = (rec.job || '').trim();
    const startDateVal = (rec.startDate || '').trim();

    await commitWithAudit(
      (curr) => ({
        ...curr,
        nextRecordSeq: curr.nextRecordSeq + 1,
        records: [
          ...curr.records,
          {
            id: newId,
            workerId: 'u_worker_1',
            workerName: 'Ramesh Kumar',
            contractor: contractorVal,
            site: siteVal,
            job: jobVal,
            startDate: startDateVal,
            days: daysNum,
            dailyHours: dailyHoursNum,
            validatedDays: null,
            hours: dailyHoursNum ? daysNum * dailyHoursNum : null,
            workNotes: '',
            rate: rateNum,
            status: 'Submitted',
            version: 1,
            revisions: [],
            witnesses: [],
            disputeReason: null,
            source: rec.source || 'wispr_flow',
            createdAt: now,
          },
        ],
      }),
      () => ({
        action: 'WORK_RECORD_CREATED',
        recordId: newId,
        timestamp: now,
        payload: {
          days: daysNum,
          dailyHours: dailyHoursNum,
          rate: rateNum,
          contractor: contractorVal || 'Not stated',
          site: siteVal || 'Not stated',
          source: rec.source || 'wispr_flow',
        },
      })
    );

    setVoiceModalOpen(false);
    resetVoiceDrafts();
    setActiveTab('work');
    if (stateRef.current.autoTts) {
      speak(`Saved work record ${newId}.`, state.language);
    }
  };

  const handleConfirmPayment = async () => {
    const amountNum = Number(draftPayment?.amount);
    if (!draftPayment || !amountNum) return;
    const payId = `PAY-2026-${String(stateRef.current.nextPaymentSeq).padStart(4, '0')}`;
    const now = new Date().toISOString();
    const payerVal = (draftPayment.payer || '').trim();

    await commitWithAudit(
      (curr) => ({
        ...curr,
        nextPaymentSeq: curr.nextPaymentSeq + 1,
        payments: [
          ...curr.payments,
          {
            id: payId,
            workerId: 'u_worker_1',
            payer: payerVal,
            amount: amountNum,
            method: draftPayment.method || 'Cash',
            reference: draftPayment.reference || '',
            linkedRecordId: draftPayment.linkedRecordId || 'KS-2026-0000',
            recordedAt: now,
            source: draftPayment.source || 'wispr_flow',
          },
        ],
      }),
      () => ({
        action: 'PAYMENT_RECORDED',
        recordId: payId,
        timestamp: now,
        payload: {
          amount: amountNum,
          method: draftPayment.method || 'Cash',
          linkedRecordId: draftPayment.linkedRecordId || 'KS-2026-0000',
        },
      })
    );

    setVoiceModalOpen(false);
    resetVoiceDrafts();
    setActiveTab('wages');
    if (stateRef.current.autoTts) {
      speak(`Saved payment of ${amountNum} rupees.`, state.language);
    }
  };

  const handleSubmitGrievance = async () => {
    if (!draftGrievance) return;
    const grId = `GR-${String(stateRef.current.nextGrievanceSeq).padStart(4, '0')}`;
    const now = new Date().toISOString();

    await commitWithAudit(
      (curr) => ({
        ...curr,
        nextGrievanceSeq: curr.nextGrievanceSeq + 1,
        grievances: [
          ...curr.grievances,
          {
            id: grId,
            workerId: 'u_worker_1',
            category: draftGrievance.category || 'Unpaid Wages',
            description: draftGrievance.description || 'Wage grievance',
            status: 'Submitted',
            resolutionNote: '',
            evidenceFile: draftGrievance.evidenceFile || null,
            attachedEvidence: {
              workRecords: curr.records.map((r) => r.id),
              payments: curr.payments.map((p) => p.id),
            },
            createdAt: now,
            updatedAt: now,
          },
        ],
      }),
      () => ({
        action: 'GRIEVANCE_SUBMITTED',
        recordId: grId,
        timestamp: now,
        payload: {
          category: draftGrievance.category || 'Unpaid Wages',
          linkedRecordsCount: stateRef.current.records.length,
        },
      })
    );

    setVoiceModalOpen(false);
    resetVoiceDrafts();
    setActiveTab('grievances');
    if (stateRef.current.autoTts) {
      speak(`Submitted grievance ${grId}.`, state.language);
    }
  };

  // Supervisor Actions
  const handleValidateAttendance = async (recordId, { validatedDays, dailyHours, hours, workNotes }) => {
    const now = new Date().toISOString();
    await commitWithAudit(
      (curr) => ({
        ...curr,
        records: curr.records.map((r) =>
          r.id === recordId
            ? {
                ...r,
                validatedDays: Number(validatedDays),
                dailyHours: dailyHours ? Number(dailyHours) : r.dailyHours,
                hours: Number(hours),
                workNotes,
                status: 'Employer Approval',
                validatedAt: now,
              }
            : r
        ),
      }),
      () => ({
        action: 'WORK_RECORD_VALIDATED',
        recordId,
        timestamp: now,
        payload: {
          validatedDays: Number(validatedDays),
          dailyHours: dailyHours ? Number(dailyHours) : null,
          hours: Number(hours),
        },
      })
    );
  };

  const handleWitnessAcknowledge = async (recordId, note) => {
    const now = new Date().toISOString();
    const witnessEntry = {
      id: `WIT-${Date.now()}`,
      name: activeUser.name,
      role: activeUser.role,
      timestamp: now,
      recordId,
      note: note || 'Witness Acknowledgement only — cannot approve wages',
    };
    await commitWithAudit(
      (curr) => ({
        ...curr,
        records: curr.records.map((r) =>
          r.id === recordId ? { ...r, witnesses: [...(r.witnesses || []), witnessEntry] } : r
        ),
      }),
      () => ({
        action: 'WITNESS_ACKNOWLEDGED',
        recordId,
        timestamp: now,
        payload: { witnessName: activeUser.name, role: activeUser.role },
      })
    );
  };

  // Contractor Actions
  const handleContractorDecision = async (recordId, newStatus, reason) => {
    const now = new Date().toISOString();
    await commitWithAudit(
      (curr) => ({
        ...curr,
        records: curr.records.map((r) =>
          r.id === recordId
            ? {
                ...r,
                status: newStatus,
                disputeReason: reason || null,
                approvedAt: newStatus === 'Approved' ? now : r.approvedAt,
              }
            : r
        ),
      }),
      (curr) => {
        const rec = curr.records.find((r) => r.id === recordId);
        return {
          action:
            newStatus === 'Approved'
              ? 'WORK_RECORD_APPROVED'
              : newStatus === 'Disputed'
              ? 'WORK_RECORD_DISPUTED'
              : 'WORK_RECORD_CORRECTION_REQUESTED',
          recordId,
          timestamp: now,
          payload: {
            status: newStatus,
            reason: reason || '',
            earnedWages: rec ? getRecordEarnedWages(rec) : 0,
          },
        };
      }
    );
  };

  // Worker Immutable Revision
  const handleSubmitRevision = async (recordId, { days, dailyHours, rate, note }) => {
    const now = new Date().toISOString();
    await commitWithAudit(
      (curr) => ({
        ...curr,
        records: curr.records.map((r) => {
          if (r.id !== recordId) return r;
          const snapshot = {
            version: r.version,
            days: r.days,
            dailyHours: r.dailyHours ?? null,
            validatedDays: r.validatedDays,
            rate: r.rate,
            status: r.status,
            disputeReason: r.disputeReason,
            note,
            archivedAt: now,
          };
          return {
            ...r,
            version: r.version + 1,
            days,
            dailyHours: dailyHours ?? r.dailyHours ?? null,
            rate,
            validatedDays: null,
            status: 'Submitted',
            disputeReason: null,
            revisions: [...(r.revisions || []), snapshot],
          };
        }),
      }),
      () => ({
        action: 'WORK_RECORD_REVISED',
        recordId,
        timestamp: now,
        payload: { days, dailyHours: dailyHours ?? null, rate, note },
      })
    );
  };

  // Admin & Worker Grievance Actions
  const handleUpdateGrievance = async (grId, status, resolutionNote) => {
    const now = new Date().toISOString();
    await commitWithAudit(
      (curr) => ({
        ...curr,
        grievances: curr.grievances.map((g) =>
          g.id === grId ? { ...g, status, resolutionNote, updatedAt: now } : g
        ),
      }),
      () => ({
        action: 'GRIEVANCE_UPDATED',
        recordId: grId,
        timestamp: now,
        payload: { status, resolutionNote },
      })
    );
  };

  const handleReopenGrievance = async (grId) => {
    const now = new Date().toISOString();
    await commitWithAudit(
      (curr) => ({
        ...curr,
        grievances: curr.grievances.map((g) =>
          g.id === grId ? { ...g, status: 'Under Review', updatedAt: now } : g
        ),
      }),
      () => ({
        action: 'GRIEVANCE_REOPENED',
        recordId: grId,
        timestamp: now,
        payload: { status: 'Under Review' },
      })
    );
  };

  const handleVerifyAuditChain = async () => {
    const res = await verifyAuditChain(stateRef.current.auditChain);
    setChainVerification(res);
  };

  const handleResetData = () => {
    const fresh = resetStateInStorage();
    stateRef.current = fresh;
    setState(fresh);
    setActiveTab('home');
    setChainVerification(null);
    setReportOpen(false);
    setVoiceModalOpen(false);
    setSettingsOpen(false);
    resetVoiceDrafts();
  };

  const navItems = [
    { id: 'home', label: t.nav.home, Icon: Home },
    { id: 'work', label: t.nav.work, Icon: Briefcase },
    { id: 'wages', label: t.nav.wages, Icon: Wallet },
    { id: 'documents', label: t.nav.documents, Icon: FileText },
    { id: 'grievances', label: t.nav.grievances, Icon: AlertCircle },
  ];

  return (
    <div className="min-h-screen bg-[#E8EEF7] flex flex-col items-center">
      {/* Top Demo Control Bar */}
      <DemoBar
        users={state.users}
        activeUserId={state.activeUserId}
        onSelectUser={(uid) => setState((prev) => ({ ...prev, activeUserId: uid }))}
        language={state.language}
        onSelectLanguage={(lang) => setState((prev) => ({ ...prev, language: lang }))}
        onResetData={handleResetData}
        onSimulateVoice={handleSimulateVoice}
      />

      {/* Mobile Frame Wrapper (max-w-[430px] centered on desktop) */}
      <div className="print:hidden w-full max-w-[430px] flex-1 bg-[#F4F7FB] text-[#0F172A] shadow-xl border-x border-slate-200 flex flex-col">
        {/* App Header */}
        <header className="px-4 py-3 bg-white border-b border-slate-200 flex items-center justify-between gap-2">
          <div>
            <h1 className="text-base font-extrabold tracking-tight text-[#0F172A]">
              {t.appName}
            </h1>
            <p className="text-[11px] font-medium text-slate-500">{t.tagline}</p>
          </div>
          <div className="flex items-center gap-2">
            <span className="px-2.5 py-1 rounded-full text-[11px] font-bold bg-indigo-50 text-[#4F46E5] border border-indigo-200">
              {t.roles[activeUser.role]}
            </span>
            <button
              type="button"
              data-testid="open-settings-btn"
              onClick={() => setSettingsOpen(true)}
              aria-label="Open settings and audio FAQs"
              className="min-h-[48px] min-w-[48px] inline-flex items-center justify-center rounded-xl bg-[#F4F7FB] hover:bg-slate-200 border border-slate-200 text-[#0F172A]"
            >
              <Settings className="w-5 h-5" />
            </button>
          </div>
        </header>

        {/* Scrollable Content */}
        <main className="flex-1 p-4 pb-24 overflow-y-auto">
          {activeUser.role === 'worker' ? (
            <WorkerViews
              activeTab={activeTab}
              setActiveTab={setActiveTab}
              language={state.language}
              activeUser={activeUser}
              agreement={state.agreement}
              records={state.records}
              payments={state.payments}
              deductions={state.deductions}
              grievances={state.grievances}
              auditChain={state.auditChain}
              chainVerification={chainVerification}
              onVerifyAuditChain={handleVerifyAuditChain}
              onOpenVoiceModal={() => handleOpenVoiceModal('IDLE')}
              onOpenManualEntry={handleOpenManualEntry}
              onOpenGrievanceVoice={handleOpenGrievanceVoice}
              onOpenReport={async () => {
                await handleVerifyAuditChain();
                setReportOpen(true);
              }}
              onSubmitRevision={handleSubmitRevision}
              onReopenGrievance={handleReopenGrievance}
            />
          ) : (
            <RoleViews
              activeUser={activeUser}
              language={state.language}
              users={state.users}
              records={state.records}
              payments={state.payments}
              deductions={state.deductions}
              grievances={state.grievances}
              auditChain={state.auditChain}
              onValidateAttendance={handleValidateAttendance}
              onWitnessAcknowledge={handleWitnessAcknowledge}
              onContractorDecision={handleContractorDecision}
              onUpdateGrievance={handleUpdateGrievance}
            />
          )}
        </main>

        {/* Bottom Navigation (Worker Role) */}
        {activeUser.role === 'worker' && (
          <nav
            aria-label="Worker Navigation"
            className="sticky bottom-0 z-30 bg-white border-t border-slate-200 grid grid-cols-5"
          >
            {navItems.map(({ id, label, Icon }) => {
              const isActive = activeTab === id;
              return (
                <button
                  key={id}
                  type="button"
                  data-testid={`nav-${id}`}
                  onClick={() => setActiveTab(id)}
                  className={`min-h-[56px] flex flex-col items-center justify-center gap-0.5 px-1 text-[10px] font-bold transition ${
                    isActive
                      ? 'text-[#4F46E5] bg-indigo-50/70 border-t-2 border-[#4F46E5]'
                      : 'text-slate-600 hover:text-[#0F172A]'
                  }`}
                >
                  <Icon className="w-4 h-4" />
                  <span className="truncate max-w-full">{label}</span>
                </button>
              );
            })}
          </nav>
        )}
      </div>

      {/* Voice Capture & Verification Modal */}
      <VoiceCaptureModal
        isOpen={voiceModalOpen}
        voiceState={voiceState}
        setVoiceState={setVoiceState}
        language={state.language}
        speechMode={state.speechMode || 'mixed'}
        autoTts={state.autoTts ?? true}
        rawTranscript={rawTranscript}
        setRawTranscript={setRawTranscript}
        draftRecord={draftRecord}
        setDraftRecord={setDraftRecord}
        draftPayment={draftPayment}
        setDraftPayment={setDraftPayment}
        draftGrievance={draftGrievance}
        setDraftGrievance={setDraftGrievance}
        ambiguity={ambiguity}
        rangeWarning={rangeWarning}
        retryCount={retryCount}
        statusMessage={voiceStatusMessage}
        records={state.records}
        payments={state.payments}
        onProcessTranscript={handleProcessTranscript}
        onSelectAmbiguityOption={handleSelectAmbiguityOption}
        onAcceptRangeWarning={handleAcceptRangeWarning}
        onSaveWorkRecord={handleSaveWorkRecord}
        onConfirmPayment={handleConfirmPayment}
        onSubmitGrievance={handleSubmitGrievance}
        onClose={() => {
          setVoiceModalOpen(false);
          resetVoiceDrafts();
        }}
        onEnterErrorRetry={handleEnterErrorRetry}
        onJumpToManual={handleJumpToManual}
      />

      {/* Side Settings & Audio FAQ Drawer */}
      <SettingsDrawer
        isOpen={settingsOpen}
        onClose={() => setSettingsOpen(false)}
        language={state.language}
        onSelectLanguage={(lang) => setState((prev) => ({ ...prev, language: lang }))}
        speechMode={state.speechMode || 'mixed'}
        onSelectSpeechMode={(mode) => setState((prev) => ({ ...prev, speechMode: mode }))}
        autoTts={state.autoTts ?? true}
        onToggleAutoTts={(val) => setState((prev) => ({ ...prev, autoTts: val }))}
      />

      {/* Bilingual Printable Evidence Report */}
      <EvidenceReport
        isOpen={reportOpen}
        onClose={() => setReportOpen(false)}
        language={state.language}
        agreement={state.agreement}
        users={state.users}
        records={state.records}
        payments={state.payments}
        deductions={state.deductions}
        grievances={state.grievances}
        auditChain={state.auditChain}
        chainVerification={chainVerification}
      />
    </div>
  );
}
