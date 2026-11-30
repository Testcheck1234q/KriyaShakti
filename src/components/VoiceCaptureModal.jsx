import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Mic,
  MicOff,
  Volume2,
  VolumeX,
  X,
  AlertTriangle,
  Edit3,
  Upload,
  FileText,
  Sparkles,
  ChevronDown,
  ChevronUp,
} from 'lucide-react';
import { getStrings, SPEECH_MODES } from '../data/i18n';
import { parseVoiceTranscript } from '../utils/voiceParser';
import {
  isSpeechRecognitionSupported,
  speak,
  startListening,
  stopListening,
  stopSpeaking,
} from '../utils/speechEngine';

const GRIEVANCE_CATEGORIES = [
  'Unpaid Wages',
  'Underpaid',
  'Delayed Payment',
  'Attendance Dispute',
  'Unauthorised Deduction',
  'Disputed Record',
];

const FRIENDLY_STEP_TITLES = {
  IDLE: 'Speak or Type Your Work',
  LISTENING: 'Listening Now...',
  ERROR_RETRY: 'Did Not Catch That',
  DISAMBIGUATING: 'Quick Question',
  CONFIRMING_RECORD: 'Check & Save Entry',
  AWAITING_CORRECTION: 'What Needs Fixing?',
  CONFIRMING_PAYMENT: 'Confirm Money Received',
  CONFIRMING_GRIEVANCE: 'Report Unpaid Wages',
  MANUAL_FORM: 'Manual Work Entry',
};

const QUICK_EXAMPLES = [
  {
    label: '5d · 8h · ₹500 · Kabir · Bengaluru',
    text: 'I worked 5 days, 8 hours a day at 500 rupees, my contractor was Kabir and site was in Bengaluru',
  },
  { label: 'Rajan paid ₹5,000', text: 'Rajan ne paanch hazaar diye' },
  { label: 'Pay not received', text: 'Pay nahi mila' },
];

const CONTRACTOR_CHIPS = ['Rajan Nair', 'Vikram Shetty'];
const SITE_CHIPS = ['Whitefield Metro Block B', 'Bengaluru'];

export default function VoiceCaptureModal({
  isOpen,
  voiceState,
  setVoiceState,
  language,
  speechMode = 'mixed',
  autoTts = true,
  rawTranscript,
  setRawTranscript,
  draftRecord,
  setDraftRecord,
  draftPayment,
  setDraftPayment,
  draftGrievance,
  setDraftGrievance,
  ambiguity,
  rangeWarning,
  retryCount,
  statusMessage,
  records,
  payments,
  onProcessTranscript,
  onSelectAmbiguityOption,
  onAcceptRangeWarning,
  onSaveWorkRecord,
  onConfirmPayment,
  onSubmitGrievance,
  onClose,
  onEnterErrorRetry,
  onJumpToManual,
}) {
  const t = getStrings(language);
  const dictationRef = useRef(null);
  const debounceTimerRef = useRef(null);

  const [dictationText, setDictationText] = useState('');
  const [isAutoProcessing, setIsAutoProcessing] = useState(false);
  const [interimText, setInterimText] = useState('');
  const [speechDetected, setSpeechDetected] = useState(false);
  const [listenSecondsLeft, setListenSecondsLeft] = useState(7);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [editingTokenIdx, setEditingTokenIdx] = useState(null);
  const [editingTokenVal, setEditingTokenVal] = useState('');
  const [showTokens, setShowTokens] = useState(false);
  const [lastSource, setLastSource] = useState('wispr_flow');
  const [micBlockedReason, setMicBlockedReason] = useState('');
  const [listeningTarget, setListeningTarget] = useState(null);

  const micSupported = isSpeechRecognitionSupported() && !micBlockedReason;
  const activeSpeechLocale =
    SPEECH_MODES.find((m) => m.code === speechMode)?.locale || 'en-IN';

  // Live preview of what the dictation box currently detects
  const livePreview = useMemo(() => {
    const trimmed = dictationText.trim();
    if (trimmed.length < 4) return null;
    const parsed = parseVoiceTranscript(trimmed, {
      currentVoiceState: voiceState === 'AWAITING_CORRECTION' ? 'AWAITING_CORRECTION' : 'IDLE',
      confidence: 0.95,
      draftRecord,
    });
    if (parsed.error) return null;
    if (parsed.intent === 'work_log' && (parsed.days || parsed.rate || parsed.dailyHours)) {
      const parts = [
        `${parsed.days ?? '?'}d`,
        parsed.dailyHours ? `${parsed.dailyHours}h/d` : null,
        `₹${parsed.rate ?? '?'}`,
        parsed.contractor || null,
        parsed.site || null,
      ].filter(Boolean);
      return `${parts.join(' · ')}${parsed.total ? ` = ₹${parsed.total}` : ''}`;
    }
    if (parsed.intent === 'payment' && parsed.amount) {
      return `Payment: ₹${parsed.amount} (${parsed.method}) ${parsed.payer ? `from ${parsed.payer}` : ''}`;
    }
    if (parsed.intent === 'grievance') {
      return `Grievance: ${parsed.suggestedCategory}`;
    }
    if (parsed.intent === 'navigate') {
      return `Open ${parsed.targetTab} tab`;
    }
    return null;
  }, [dictationText, voiceState, draftRecord]);

  // Auto-focus Wispr Flow dictation box when modal opens in IDLE / AWAITING_CORRECTION (never auto-start mic)
  useEffect(() => {
    if (!isOpen) return;
    if (voiceState === 'IDLE' || voiceState === 'AWAITING_CORRECTION') {
      const id = setTimeout(() => {
        dictationRef.current?.focus();
      }, 60);
      return () => clearTimeout(id);
    }
  }, [isOpen, voiceState]);

  useEffect(() => {
    setMicBlockedReason('');
  }, [language, speechMode]);

  // 7-second visual countdown ONLY while waiting for first speech
  useEffect(() => {
    if (!isOpen || voiceState !== 'LISTENING' || speechDetected) return;
    setListenSecondsLeft(7);
    const interval = setInterval(() => {
      setListenSecondsLeft((prev) => (prev > 1 ? prev - 1 : 1));
    }, 1000);
    return () => clearInterval(interval);
  }, [isOpen, voiceState, speechDetected]);

  // Cleanup when modal closes
  useEffect(() => {
    if (!isOpen) {
      setDictationText('');
      setIsAutoProcessing(false);
      setInterimText('');
      setSpeechDetected(false);
      setEditingTokenIdx(null);
      setShowTokens(false);
      setListeningTarget(null);
      if (debounceTimerRef.current) clearTimeout(debounceTimerRef.current);
      stopListening();
      stopSpeaking(setIsSpeaking);
    }
  }, [isOpen]);

  const speakPrompt = (text, onEnd) => {
    if (!autoTts) {
      if (typeof onEnd === 'function') onEnd();
      return;
    }
    speak(text, language, onEnd, setIsSpeaking);
  };

  // Trigger TTS readback on state transitions (never auto-starts mic without button press)
  useEffect(() => {
    if (!isOpen || !autoTts) return;

    if (voiceState === 'CONFIRMING_RECORD' && draftRecord) {
      const days = Number(draftRecord.days || 0);
      const rate = Number(draftRecord.rate || 0);
      const dailyHours = draftRecord.dailyHours ? Number(draftRecord.dailyHours) : null;
      const total = days && rate ? days * rate : 0;
      if (days && rate) {
        speakPrompt(
          t.voice.ttsConfirmRecord({
            days,
            dailyHours,
            rate,
            contractor: draftRecord.contractor || '',
            site: draftRecord.site || '',
            total,
          })
        );
      } else {
        const missingMsg = !days
          ? 'Please enter or speak the number of days worked.'
          : 'Please enter or speak the daily rate in rupees.';
        speakPrompt(missingMsg);
      }
    } else if (voiceState === 'ERROR_RETRY') {
      speakPrompt(retryCount >= 2 ? t.voice.ttsSwitchManual : t.voice.ttsRetry);
    } else if (voiceState === 'DISAMBIGUATING') {
      if (ambiguity?.options?.length >= 2) {
        speakPrompt(t.voice.ttsDisambiguate(ambiguity.options[0], ambiguity.options[1]));
      } else if (rangeWarning) {
        speakPrompt(t.voice.ttsRateRange(rangeWarning.value));
      }
    } else if (voiceState === 'AWAITING_CORRECTION') {
      speakPrompt(t.voice.ttsWhichWrong);
    } else if (voiceState === 'CONFIRMING_PAYMENT' && draftPayment) {
      speakPrompt(t.voice.ttsConfirmPayment(draftPayment.amount || 0, draftPayment.method || 'Cash'));
    } else if (voiceState === 'CONFIRMING_GRIEVANCE') {
      speakPrompt(t.voice.ttsConfirmGrievance);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    isOpen,
    autoTts,
    voiceState,
    draftRecord?.days,
    draftRecord?.dailyHours,
    draftRecord?.rate,
    draftRecord?.total,
    retryCount,
    ambiguity,
    rangeWarning,
  ]);

  if (!isOpen) return null;

  const handleDictationChange = (e) => {
    const val = e.target.value;
    if (voiceState === 'LISTENING') {
      stopListening();
      setInterimText('');
      setSpeechDetected(false);
      setVoiceState('IDLE');
    }
    setDictationText(val);
    setLastSource('wispr_flow');

    if (debounceTimerRef.current) {
      clearTimeout(debounceTimerRef.current);
    }

    if (val.trim().length > 0) {
      setIsAutoProcessing(true);
      debounceTimerRef.current = setTimeout(() => {
        setIsAutoProcessing(false);
        const textToRun = val.trim();
        setDictationText('');
        onProcessTranscript(textToRun, { source: 'wispr_flow', confidence: 0.95 });
      }, 700);
    } else {
      setIsAutoProcessing(false);
    }
  };

  const handleDictationKeyDown = (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleImmediateProcess();
    }
  };

  const handleImmediateProcess = () => {
    if (debounceTimerRef.current) {
      clearTimeout(debounceTimerRef.current);
      debounceTimerRef.current = null;
    }
    setIsAutoProcessing(false);
    const textToRun = dictationText.trim();
    if (!textToRun) return;
    setDictationText('');
    onProcessTranscript(textToRun, { source: 'wispr_flow', confidence: 0.95 });
  };

  const handleStartMic = (overrideTargetState = null) => {
    if (!micSupported) return;
    const prevState = overrideTargetState || voiceState;
    const target = prevState === 'LISTENING' ? 'IDLE' : prevState;
    setListeningTarget(target);
    setSpeechDetected(false);
    setInterimText('');
    setLastSource('web_speech');
    setVoiceState('LISTENING');

    startListening({
      langCode: speechMode || 'mixed',
      onSpeechDetected: () => setSpeechDetected(true),
      onInterim: (txt) => setInterimText(txt),
      onResult: ({ transcript, confidence, source }) => {
        setInterimText('');
        setSpeechDetected(false);
        setListeningTarget(null);
        onProcessTranscript(transcript, {
          source,
          confidence,
          overrideState: target,
        });
      },
      onError: (errCode) => {
        setInterimText('');
        setSpeechDetected(false);
        setListeningTarget(null);
        if (errCode === 'not-allowed' || errCode === 'service-not-allowed') {
          setMicBlockedReason(
            'Browser microphone permission is blocked here. Use the Wispr Flow box below or open in Chrome/Edge.'
          );
          setVoiceState(target === 'IDLE' ? 'IDLE' : target);
          setTimeout(() => dictationRef.current?.focus(), 60);
        } else if (errCode === 'network') {
          setMicBlockedReason(
            'Built-in browser voice requires Chrome/Edge (this embedded browser blocks speech servers). Use your Wispr Flow hotkey in the box below or open http://localhost:5173/ in Chrome/Edge.'
          );
          setVoiceState(target === 'IDLE' ? 'IDLE' : target);
          setTimeout(() => dictationRef.current?.focus(), 60);
        } else if (errCode === 'language-not-supported') {
          setMicBlockedReason(
            `Browser speech recognition does not support "${activeSpeechLocale}" on this device. Switch Speech Mode in Settings or use the Wispr Flow box.`
          );
          setVoiceState(target === 'IDLE' ? 'IDLE' : target);
          setTimeout(() => dictationRef.current?.focus(), 60);
        } else if (errCode === 'audio-capture') {
          onEnterErrorRetry('No microphone detected (audio-capture). Check mic or type in Wispr Flow box.');
        } else {
          if (
            target === 'CONFIRMING_RECORD' ||
            target === 'CONFIRMING_PAYMENT' ||
            target === 'CONFIRMING_GRIEVANCE'
          ) {
            setVoiceState(target);
          } else {
            onEnterErrorRetry(
              'I could not hear clearly in 7 seconds. Tap Mic and speak closer, or use Wispr Flow box.'
            );
          }
        }
      },
      onEnd: () => {
        setInterimText('');
        setSpeechDetected(false);
        setListeningTarget(null);
        setVoiceState((prev) => (prev === 'LISTENING' ? target : prev));
      },
    });
  };

  const handleDoneListening = () => {
    stopListening({ flushPending: true });
    setInterimText('');
    setSpeechDetected(false);
  };

  const tokens = rawTranscript ? rawTranscript.trim().split(/\s+/) : [];

  const handleSaveTokenEdit = (idx) => {
    const nextTokens = [...tokens];
    const cleaned = editingTokenVal.trim();
    if (cleaned) {
      nextTokens[idx] = cleaned;
    }
    const updated = nextTokens.join(' ');
    setEditingTokenIdx(null);
    setEditingTokenVal('');
    setRawTranscript(updated);
    onProcessTranscript(updated, { source: lastSource, confidence: 0.96, fromTokenEdit: true });
  };

  const handleFileUpload = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      setDraftGrievance((prev) => ({
        ...prev,
        evidenceFile: {
          name: file.name,
          type: file.type,
          dataUrl: typeof reader.result === 'string' ? reader.result : '',
        },
      }));
    };
    reader.readAsDataURL(file);
  };

  const renderWorkFieldsEditor = (testIdPrefix) => {
    const daysNum = Number(draftRecord.days || 0);
    const rateNum = Number(draftRecord.rate || 0);
    const computedTotal = daysNum > 0 && rateNum > 0 ? daysNum * rateNum : null;

    return (
      <div className="space-y-3 text-xs">
        <div className="grid grid-cols-2 gap-2.5">
          <label className="block">
            <span className="text-slate-600 font-semibold">{t.work.daysWorked} *</span>
            <input
              type="number"
              min="1"
              data-testid={`${testIdPrefix}-days`}
              value={draftRecord.days ?? ''}
              placeholder="e.g. 5"
              onChange={(e) => {
                const raw = e.target.value;
                const days = raw === '' ? '' : Number(raw);
                setDraftRecord((prev) => ({
                  ...prev,
                  days,
                  total:
                    Number(days) > 0 && Number(prev.rate) > 0
                      ? Number(days) * Number(prev.rate)
                      : null,
                }));
              }}
              className="mt-0.5 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 font-bold text-sm focus:outline-none focus:ring-2 focus:ring-[#4F46E5]"
            />
          </label>

          <label className="block">
            <span className="text-slate-600 font-semibold">{t.work.dailyHours}</span>
            <input
              type="number"
              min="1"
              max="24"
              step="0.5"
              data-testid={`${testIdPrefix}-daily-hours`}
              value={draftRecord.dailyHours ?? ''}
              placeholder="Not stated — e.g. 8"
              onChange={(e) => {
                const raw = e.target.value;
                const dailyHours = raw === '' ? '' : Number(raw);
                setDraftRecord((prev) => ({ ...prev, dailyHours }));
              }}
              className="mt-0.5 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 font-bold text-sm focus:outline-none focus:ring-2 focus:ring-[#4F46E5]"
            />
          </label>

          <label className="block">
            <span className="text-slate-600 font-semibold">{t.work.dailyRate} (₹) *</span>
            <input
              type="number"
              min="1"
              data-testid={`${testIdPrefix}-rate`}
              value={draftRecord.rate ?? ''}
              placeholder="e.g. 500"
              onChange={(e) => {
                const raw = e.target.value;
                const rate = raw === '' ? '' : Number(raw);
                setDraftRecord((prev) => ({
                  ...prev,
                  rate,
                  total:
                    Number(prev.days) > 0 && Number(rate) > 0
                      ? Number(prev.days) * Number(rate)
                      : null,
                }));
              }}
              className="mt-0.5 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 font-bold text-sm focus:outline-none focus:ring-2 focus:ring-[#4F46E5]"
            />
          </label>

          <label className="block">
            <span className="text-slate-600 font-semibold">{t.work.job}</span>
            <input
              type="text"
              data-testid={`${testIdPrefix}-job`}
              value={draftRecord.job ?? ''}
              placeholder="Not stated — tap to type"
              onChange={(e) =>
                setDraftRecord((prev) => ({ ...prev, job: e.target.value }))
              }
              className="mt-0.5 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 font-semibold focus:outline-none focus:ring-2 focus:ring-[#4F46E5]"
            />
          </label>
        </div>

        {/* Contractor with quick-tap suggestion chips */}
        <div>
          <label className="block">
            <span className="text-slate-600 font-semibold">{t.work.contractor}</span>
            <input
              type="text"
              data-testid={`${testIdPrefix}-contractor`}
              value={draftRecord.contractor ?? ''}
              placeholder="Not stated — tap to type"
              onChange={(e) =>
                setDraftRecord((prev) => ({ ...prev, contractor: e.target.value }))
              }
              className="mt-0.5 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 font-semibold focus:outline-none focus:ring-2 focus:ring-[#4F46E5]"
            />
          </label>
          <div className="flex flex-wrap gap-1.5 mt-1.5">
            {CONTRACTOR_CHIPS.map((name) => (
              <button
                key={name}
                type="button"
                onClick={() =>
                  setDraftRecord((prev) => ({ ...prev, contractor: name }))
                }
                className="px-2.5 py-1 rounded-lg bg-indigo-50 hover:bg-indigo-100 border border-indigo-200 text-[11px] font-semibold text-[#4F46E5]"
              >
                {name}
              </button>
            ))}
          </div>
        </div>

        {/* Site with quick-tap suggestion chips */}
        <div>
          <label className="block">
            <span className="text-slate-600 font-semibold">{t.work.site}</span>
            <input
              type="text"
              data-testid={`${testIdPrefix}-site`}
              value={draftRecord.site ?? ''}
              placeholder="Not stated — tap to type"
              onChange={(e) =>
                setDraftRecord((prev) => ({ ...prev, site: e.target.value }))
              }
              className="mt-0.5 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 font-semibold focus:outline-none focus:ring-2 focus:ring-[#4F46E5]"
            />
          </label>
          <div className="flex flex-wrap gap-1.5 mt-1.5">
            {SITE_CHIPS.map((loc) => (
              <button
                key={loc}
                type="button"
                onClick={() => setDraftRecord((prev) => ({ ...prev, site: loc }))}
                className="px-2.5 py-1 rounded-lg bg-indigo-50 hover:bg-indigo-100 border border-indigo-200 text-[11px] font-semibold text-[#4F46E5]"
              >
                {loc}
              </button>
            ))}
          </div>
        </div>

        <label className="block">
          <span className="text-slate-600 font-semibold">{t.work.startDate}</span>
          <input
            type="text"
            data-testid={`${testIdPrefix}-start-date`}
            value={draftRecord.startDate ?? ''}
            placeholder="Not stated — tap to type"
            onChange={(e) =>
              setDraftRecord((prev) => ({ ...prev, startDate: e.target.value }))
            }
            className="mt-0.5 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 font-semibold focus:outline-none focus:ring-2 focus:ring-[#4F46E5]"
          />
        </label>

        {computedTotal !== null && (
          <div className="p-2.5 rounded-xl bg-teal-50 border border-teal-200 text-center text-xs font-bold text-teal-900">
            Total Earned Preview: ₹{computedTotal.toLocaleString('en-IN')}
          </div>
        )}
      </div>
    );
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-950/65 flex items-end sm:items-center justify-center p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label={t.voice.modalTitle}
    >
      <div className="w-full max-w-[430px] max-h-[92vh] overflow-y-auto bg-[#F4F7FB] text-[#0F172A] rounded-t-2xl sm:rounded-2xl shadow-2xl border border-slate-200 p-4 space-y-3.5">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-slate-200 pb-3">
          <div>
            <h2 className="text-base font-extrabold text-[#0F172A]">
              {FRIENDLY_STEP_TITLES[voiceState] || t.voice.modalTitle}
            </h2>
            <div className="flex flex-wrap items-center gap-1.5 mt-0.5">
              <span
                data-testid="voice-state-badge"
                className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-semibold bg-indigo-50 text-[#4F46E5] border border-indigo-200"
              >
                {voiceState}
              </span>
              <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-semibold bg-slate-100 text-slate-600 border border-slate-200">
                {activeSpeechLocale}
              </span>
              {isSpeaking && (
                <div className="inline-flex items-center gap-1.5">
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold bg-teal-100 text-teal-900">
                    <Volume2 className="w-3 h-3 animate-pulse" />
                    {t.voice.speaking}
                  </span>
                  <button
                    type="button"
                    onClick={() => stopSpeaking(setIsSpeaking)}
                    className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold bg-rose-100 text-[#E11D48] hover:bg-rose-200"
                  >
                    <VolumeX className="w-3 h-3" />
                    {t.voice.stopAudio}
                  </button>
                </div>
              )}
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close voice modal"
            className="min-h-[48px] min-w-[48px] inline-flex items-center justify-center rounded-xl border border-slate-200 bg-white hover:bg-slate-100"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Status Message / Mic Diagnostic */}
        {(statusMessage || micBlockedReason) && (
          <div className="p-3 rounded-xl bg-amber-50 border border-amber-300 text-xs sm:text-sm font-medium text-amber-950 flex items-start gap-2">
            <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
            <span>{micBlockedReason || statusMessage}</span>
          </div>
        )}

        {/* Primary Easy Mic Control at Top */}
        {(voiceState === 'IDLE' ||
          (voiceState === 'LISTENING' &&
            (!listeningTarget ||
              listeningTarget === 'IDLE' ||
              listeningTarget === 'AWAITING_CORRECTION')) ||
          voiceState === 'AWAITING_CORRECTION') && (
          <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm space-y-3 text-center">
            {voiceState === 'LISTENING' ? (
              <div className="space-y-3 py-1">
                <div
                  data-testid="voice-waveform"
                  className="flex items-center justify-center gap-1.5 h-12"
                >
                  {[0, 1, 2, 3, 4].map((bar) => (
                    <span
                      key={bar}
                      className="voice-bar w-2.5 h-10 rounded-full bg-[#4F46E5]"
                      style={{ animationDelay: `${bar * 0.12}s` }}
                    />
                  ))}
                </div>
                <p className="text-sm font-bold text-[#4F46E5]">
                  {speechDetected
                    ? 'Voice detected — speak freely (auto-fills on pause or Stop)'
                    : `${t.voice.listening} (${listenSecondsLeft}s timeout if silent)`}
                </p>
                <p className="text-sm text-[#0F172A] bg-[#F4F7FB] rounded-xl px-3 py-2.5 border border-slate-200 min-h-[44px]">
                  {interimText
                    ? `"${interimText}"`
                    : 'Say e.g. "I worked 5 days, 8 hours a day at 500 rupees for Kabir in Bengaluru"'}
                </p>
                <button
                  type="button"
                  onClick={handleDoneListening}
                  className="min-h-[52px] w-full rounded-xl bg-[#E11D48] hover:bg-rose-700 text-white font-bold text-sm inline-flex items-center justify-center gap-2 shadow"
                >
                  <MicOff className="w-4 h-4" />
                  <span>{interimText ? 'Stop & Fill Form' : 'Stop Listening'}</span>
                </button>
              </div>
            ) : (
              <div className="space-y-2">
                <button
                  type="button"
                  data-testid="mic-btn"
                  disabled={!micSupported}
                  onClick={() => handleStartMic()}
                  className={`min-h-[56px] w-full rounded-2xl font-bold text-base px-4 inline-flex items-center justify-center gap-2.5 transition shadow-sm ${
                    micSupported
                      ? 'bg-[#4F46E5] hover:bg-indigo-700 text-white'
                      : 'bg-slate-200 text-slate-600 cursor-not-allowed'
                  }`}
                >
                  {micSupported ? (
                    <>
                      <Mic className="w-5 h-5" />
                      <span>{t.voice.micBtn}</span>
                    </>
                  ) : (
                    <>
                      <MicOff className="w-5 h-5" />
                      <span className="text-xs">{t.voice.micUnavailable}</span>
                    </>
                  )}
                </button>
                {voiceState === 'IDLE' && (
                  <div className="pt-1 text-left">
                    <p className="text-[11px] font-semibold text-slate-500 mb-1.5">
                      Tap an example or say it aloud:
                    </p>
                    <div className="flex flex-wrap gap-1.5">
                      {QUICK_EXAMPLES.map((ex) => (
                        <button
                          key={ex.text}
                          type="button"
                          onClick={() =>
                            onProcessTranscript(ex.text, { source: 'wispr_flow', confidence: 0.95 })
                          }
                          className="px-2.5 py-1.5 rounded-xl bg-[#F4F7FB] hover:bg-indigo-50 border border-slate-200 text-xs font-medium text-[#0F172A]"
                        >
                          {ex.label}
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
        )}

        {/* Wispr Flow OS Dictation Box */}
        {(voiceState === 'IDLE' ||
          voiceState === 'AWAITING_CORRECTION' ||
          voiceState === 'LISTENING') && (
          <div className="bg-white rounded-2xl border border-slate-200 p-3.5 space-y-2 shadow-sm">
            <div className="flex items-center justify-between">
              <label
                htmlFor="wispr-dictation-box"
                className="text-xs font-bold text-slate-700 flex items-center gap-1.5"
              >
                <Sparkles className="w-3.5 h-3.5 text-[#4F46E5]" />
                {t.voice.wisprLabel}
              </label>
              {isAutoProcessing && (
                <span className="text-xs font-semibold text-[#4F46E5] animate-pulse">
                  {t.voice.autoProcessing}
                </span>
              )}
            </div>
            <textarea
              id="wispr-dictation-box"
              ref={dictationRef}
              data-testid="wispr-dictation-box"
              rows={2}
              value={dictationText}
              onChange={handleDictationChange}
              onKeyDown={handleDictationKeyDown}
              placeholder="Click or use Wispr Flow hotkey to speak..."
              className="w-full rounded-xl border border-slate-300 bg-[#F4F7FB] px-3 py-2 text-sm text-[#0F172A] focus:outline-none focus:ring-2 focus:ring-[#4F46E5]"
            />
            {livePreview && (
              <div className="px-2.5 py-1.5 rounded-lg bg-teal-50 border border-teal-200 text-xs font-semibold text-teal-900">
                Detected: {livePreview}
              </div>
            )}
            <div className="flex items-center gap-2">
              <button
                type="button"
                data-testid="process-speech-btn"
                disabled={!dictationText.trim()}
                onClick={handleImmediateProcess}
                className="min-h-[48px] flex-1 rounded-xl bg-[#0F172A] hover:bg-slate-800 disabled:bg-slate-200 disabled:text-slate-400 text-white font-bold text-sm px-4 transition"
              >
                {t.voice.processBtn}
              </button>
              <button
                type="button"
                onClick={() => onJumpToManual()}
                className="min-h-[48px] px-3 rounded-xl bg-[#F4F7FB] hover:bg-slate-200 border border-slate-200 text-xs font-bold text-slate-700"
              >
                Manual Form
              </button>
            </div>
          </div>
        )}

        {/* STATE: ERROR_RETRY */}
        {voiceState === 'ERROR_RETRY' && (
          <div className="bg-rose-50 border border-rose-300 rounded-2xl p-4 space-y-3">
            <p className="text-sm font-bold text-rose-900">
              {retryCount >= 2 ? t.voice.ttsSwitchManual : t.voice.ttsRetry}
            </p>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                data-testid="try-again-btn"
                onClick={() => setVoiceState('IDLE')}
                className="min-h-[48px] rounded-xl bg-[#4F46E5] hover:bg-indigo-700 text-white font-bold text-sm"
              >
                {t.voice.tryAgainBtn}
              </button>
              <button
                type="button"
                data-testid="switch-manual-btn"
                onClick={() => onJumpToManual()}
                className="min-h-[48px] rounded-xl bg-[#0F172A] text-white font-bold text-sm"
              >
                {t.voice.manualBtn}
              </button>
            </div>
          </div>
        )}

        {/* STATE: DISAMBIGUATING */}
        {voiceState === 'DISAMBIGUATING' && (
          <div className="bg-indigo-50 border-2 border-[#4F46E5] rounded-2xl p-4 space-y-3">
            <p className="text-sm font-bold text-[#0F172A]">
              {ambiguity
                ? t.voice.ttsDisambiguate(ambiguity.options[0], ambiguity.options[1])
                : rangeWarning
                ? t.voice.ttsRateRange(rangeWarning.value)
                : 'Confirm value'}
            </p>
            {ambiguity && (
              <div className="grid grid-cols-2 gap-3">
                {ambiguity.options.map((opt) => (
                  <button
                    key={opt}
                    type="button"
                    data-testid={`disambiguate-${opt}`}
                    onClick={() => onSelectAmbiguityOption(ambiguity.field, opt)}
                    className="min-h-[52px] rounded-xl bg-white hover:bg-indigo-100 border-2 border-[#4F46E5] text-[#0F172A] font-bold text-base shadow-sm"
                  >
                    ₹{opt}
                  </button>
                ))}
              </div>
            )}
            {rangeWarning && !ambiguity && (
              <div className="grid grid-cols-2 gap-3">
                <button
                  type="button"
                  onClick={onAcceptRangeWarning}
                  className="min-h-[48px] rounded-xl bg-[#4F46E5] text-white font-bold text-sm"
                >
                  Confirm ₹{rangeWarning.value}
                </button>
                <button
                  type="button"
                  onClick={() => onJumpToManual()}
                  className="min-h-[48px] rounded-xl bg-white border border-slate-300 text-[#0F172A] font-bold text-sm"
                >
                  Enter Rate
                </button>
              </div>
            )}
          </div>
        )}

        {/* STATE: CONFIRMING_RECORD (remains visible while listening for Yes/No reply) */}
        {(voiceState === 'CONFIRMING_RECORD' ||
          (voiceState === 'LISTENING' && listeningTarget === 'CONFIRMING_RECORD')) &&
          draftRecord && (
            <div className="bg-white border-2 border-[#0D9488] rounded-2xl p-4 space-y-3 shadow-sm">
              <div className="bg-teal-50 border border-teal-200 rounded-xl p-3 text-center">
                <p className="text-xs font-semibold text-teal-800">Summary Heard</p>
                <p className="text-lg font-extrabold text-[#0F172A] mt-0.5">
                  {draftRecord.days || '?'} days
                  {draftRecord.dailyHours ? ` (${draftRecord.dailyHours}h/d)` : ''} × ₹
                  {draftRecord.rate || '?'}/day ={' '}
                  <span className="text-[#0D9488]">
                    {Number(draftRecord.days) > 0 && Number(draftRecord.rate) > 0
                      ? `₹${(Number(draftRecord.days) * Number(draftRecord.rate)).toLocaleString('en-IN')}`
                      : '?'}
                  </span>
                </p>
              </div>

              {renderWorkFieldsEditor('confirm')}

              {voiceState === 'LISTENING' && listeningTarget === 'CONFIRMING_RECORD' ? (
                <div className="p-3 rounded-xl bg-indigo-50 border border-indigo-200 flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 text-xs font-bold text-[#4F46E5]">
                    <Mic className="w-4 h-4 animate-pulse" />
                    <span>
                      {interimText
                        ? `"${interimText}"`
                        : `Listening for "Yes / Haan" or "No / Nahi" (${listenSecondsLeft}s)`}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={handleDoneListening}
                    className="px-3 py-1.5 rounded-lg bg-[#E11D48] text-white text-xs font-bold shrink-0"
                  >
                    Stop
                  </button>
                </div>
              ) : (
                micSupported && (
                  <button
                    type="button"
                    onClick={() => handleStartMic('CONFIRMING_RECORD')}
                    className="min-h-[48px] w-full rounded-xl bg-[#F4F7FB] hover:bg-slate-200 border border-slate-200 text-xs font-bold text-slate-800 inline-flex items-center justify-center gap-1.5"
                  >
                    <Mic className="w-4 h-4 text-[#4F46E5]" />
                    <span>Say &ldquo;Yes / Haan&rdquo; or &ldquo;No / Nahi&rdquo;</span>
                  </button>
                )
              )}

              <div className="grid grid-cols-2 gap-2.5 pt-1">
                <button
                  type="button"
                  data-testid="confirm-yes-btn"
                  onClick={onSaveWorkRecord}
                  className="min-h-[52px] rounded-xl bg-[#0D9488] hover:bg-teal-700 text-white font-bold text-sm"
                >
                  {t.voice.yesBtn}
                </button>
                <button
                  type="button"
                  data-testid="confirm-no-btn"
                  onClick={() => setVoiceState('AWAITING_CORRECTION')}
                  className="min-h-[52px] rounded-xl bg-[#E11D48] hover:bg-rose-700 text-white font-bold text-sm"
                >
                  {t.voice.noBtn}
                </button>
              </div>
            </div>
          )}

        {/* STATE: AWAITING_CORRECTION */}
        {voiceState === 'AWAITING_CORRECTION' && draftRecord && (
          <div className="bg-indigo-50 border border-indigo-200 rounded-2xl p-3 space-y-1.5 text-xs">
            <p className="font-bold text-[#0F172A]">{t.voice.ttsWhichWrong}</p>
            <p className="text-slate-700">
              Current: <strong>{draftRecord.days || '—'} days</strong>
              {draftRecord.dailyHours ? ` (${draftRecord.dailyHours}h/day)` : ''} ×{' '}
              <strong>₹{draftRecord.rate || '—'}/day</strong> ({draftRecord.contractor || 'Not stated'})
            </p>
            <p className="text-slate-600">
              Say or type e.g. &ldquo;Rate is 900&rdquo;, &ldquo;hours is 10&rdquo;, or &ldquo;ghante das hai&rdquo;.
            </p>
          </div>
        )}

        {/* STATE: CONFIRMING_PAYMENT */}
        {(voiceState === 'CONFIRMING_PAYMENT' ||
          (voiceState === 'LISTENING' && listeningTarget === 'CONFIRMING_PAYMENT')) &&
          draftPayment && (
            <div className="bg-white border-2 border-[#4F46E5] rounded-2xl p-4 space-y-3">
              <div className="bg-indigo-50 border border-indigo-200 rounded-xl p-3 text-center">
                <p className="text-xs font-semibold text-indigo-900">Money Received</p>
                <p className="text-xl font-extrabold text-[#0F172A]">
                  ₹{Number(draftPayment.amount || 0).toLocaleString('en-IN')} ({draftPayment.method})
                </p>
                <p className="text-xs text-slate-600">
                  From: {draftPayment.payer?.trim() ? draftPayment.payer : 'Not stated'}
                </p>
              </div>

              <div className="grid grid-cols-2 gap-2 text-xs">
                <label className="block">
                  <span className="text-slate-600 font-semibold">Who Paid</span>
                  <input
                    type="text"
                    value={draftPayment.payer ?? ''}
                    placeholder="Not stated — tap to type"
                    onChange={(e) =>
                      setDraftPayment((prev) => ({ ...prev, payer: e.target.value }))
                    }
                    className="mt-0.5 w-full rounded-xl border border-slate-300 px-3 py-2 font-semibold"
                  />
                </label>
                <label className="block">
                  <span className="text-slate-600 font-semibold">Amount (₹)</span>
                  <input
                    type="number"
                    value={draftPayment.amount ?? ''}
                    placeholder="e.g. 5000"
                    onChange={(e) =>
                      setDraftPayment((prev) => ({
                        ...prev,
                        amount: e.target.value === '' ? '' : Number(e.target.value),
                      }))
                    }
                    className="mt-0.5 w-full rounded-xl border border-slate-300 px-3 py-2 font-bold"
                  />
                </label>
              </div>

              <div>
                <span className="text-xs text-slate-600 font-semibold block mb-1">How Paid</span>
                <div className="grid grid-cols-3 gap-2">
                  {['Cash', 'UPI', 'Bank'].map((m) => (
                    <button
                      key={m}
                      type="button"
                      onClick={() => setDraftPayment((prev) => ({ ...prev, method: m }))}
                      className={`min-h-[48px] rounded-xl font-bold text-sm border ${
                        draftPayment.method === m
                          ? 'bg-[#4F46E5] text-white border-[#4F46E5]'
                          : 'bg-[#F4F7FB] text-[#0F172A] border-slate-200'
                      }`}
                    >
                      {m}
                    </button>
                  ))}
                </div>
              </div>

              <label className="block text-xs">
                <span className="text-slate-600 font-semibold">For Which Work Entry</span>
                <select
                  value={draftPayment.linkedRecordId || ''}
                  onChange={(e) =>
                    setDraftPayment((prev) => ({ ...prev, linkedRecordId: e.target.value }))
                  }
                  className="mt-0.5 w-full rounded-xl border border-slate-300 px-3 py-2 font-semibold bg-white"
                >
                  {records.map((r) => (
                    <option key={r.id} value={r.id}>
                      {r.id} — {r.contractor?.trim() || 'Not stated'} ({r.validatedDays ?? r.days}d @ ₹{r.rate})
                    </option>
                  ))}
                </select>
              </label>

              {voiceState === 'LISTENING' && listeningTarget === 'CONFIRMING_PAYMENT' ? (
                <div className="p-3 rounded-xl bg-indigo-50 border border-indigo-200 flex items-center justify-between gap-2">
                  <span className="text-xs font-bold text-[#4F46E5]">
                    {interimText
                      ? `"${interimText}"`
                      : `Listening for "Yes / Confirm" (${listenSecondsLeft}s)...`}
                  </span>
                  <button
                    type="button"
                    onClick={handleDoneListening}
                    className="px-3 py-1.5 rounded-lg bg-[#E11D48] text-white text-xs font-bold shrink-0"
                  >
                    Stop
                  </button>
                </div>
              ) : (
                micSupported && (
                  <button
                    type="button"
                    onClick={() => handleStartMic('CONFIRMING_PAYMENT')}
                    className="min-h-[48px] w-full rounded-xl bg-[#F4F7FB] hover:bg-slate-200 border border-slate-200 text-xs font-bold text-slate-800 inline-flex items-center justify-center gap-1.5"
                  >
                    <Mic className="w-4 h-4 text-[#4F46E5]" />
                    <span>Say &ldquo;Yes / Confirm&rdquo; to Save Payment</span>
                  </button>
                )
              )}

              <button
                type="button"
                data-testid="confirm-payment-btn"
                onClick={onConfirmPayment}
                className="min-h-[52px] w-full rounded-xl bg-[#0D9488] hover:bg-teal-700 text-white font-bold text-sm"
              >
                {t.voice.confirmPaymentBtn}
              </button>
            </div>
          )}

        {/* STATE: CONFIRMING_GRIEVANCE */}
        {(voiceState === 'CONFIRMING_GRIEVANCE' ||
          (voiceState === 'LISTENING' && listeningTarget === 'CONFIRMING_GRIEVANCE')) &&
          draftGrievance && (
            <div className="bg-white border-2 border-[#E11D48] rounded-2xl p-4 space-y-3">
              <h3 className="text-sm font-bold text-[#E11D48]">Report Unpaid Wages</h3>

              <label className="block text-xs">
                <span className="text-slate-600 font-semibold">Issue Type</span>
                <select
                  value={draftGrievance.category}
                  onChange={(e) =>
                    setDraftGrievance((prev) => ({ ...prev, category: e.target.value }))
                  }
                  className="mt-0.5 w-full rounded-xl border border-slate-300 px-3 py-2 font-semibold bg-white"
                >
                  {GRIEVANCE_CATEGORIES.map((cat) => (
                    <option key={cat} value={cat}>
                      {cat}
                    </option>
                  ))}
                </select>
              </label>

              <label className="block text-xs">
                <span className="text-slate-600 font-semibold">What Happened</span>
                <textarea
                  rows={2}
                  value={draftGrievance.description ?? ''}
                  placeholder="Describe missing wages..."
                  onChange={(e) =>
                    setDraftGrievance((prev) => ({ ...prev, description: e.target.value }))
                  }
                  className="mt-0.5 w-full rounded-xl border border-slate-300 px-3 py-2"
                />
              </label>

              <div className="bg-[#F4F7FB] border border-slate-200 rounded-xl p-2.5 space-y-1.5">
                <p className="text-[11px] font-bold uppercase text-slate-600">
                  {t.grievances.attachedEvidence}
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {records.map((r) => (
                    <span
                      key={r.id}
                      className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold bg-indigo-100 text-indigo-900"
                    >
                      <FileText className="w-3 h-3" />
                      {r.id} ({r.validatedDays ?? 0}d val.)
                    </span>
                  ))}
                  {payments.map((p) => (
                    <span
                      key={p.id}
                      className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold bg-teal-100 text-teal-900"
                    >
                      {p.id}: ₹{p.amount} ({p.method})
                    </span>
                  ))}
                </div>
              </div>

              <div className="text-xs space-y-1.5">
                <label className="inline-flex items-center gap-2 px-3 py-2 rounded-xl border border-slate-200 bg-[#F4F7FB] hover:bg-slate-200 cursor-pointer font-semibold min-h-[48px]">
                  <Upload className="w-4 h-4" />
                  <span>Attach Photo / Bill (Optional)</span>
                  <input type="file" accept="image/*,.pdf" onChange={handleFileUpload} className="hidden" />
                </label>
                {draftGrievance.evidenceFile && (
                  <div className="flex items-center gap-2 p-2 rounded-lg bg-[#F4F7FB] border border-slate-200">
                    {draftGrievance.evidenceFile.dataUrl?.startsWith('data:image/') && (
                      <img
                        src={draftGrievance.evidenceFile.dataUrl}
                        alt={draftGrievance.evidenceFile.name}
                        className="w-10 h-10 object-cover rounded border"
                      />
                    )}
                    <span className="text-xs font-medium truncate">
                      {draftGrievance.evidenceFile.name}
                    </span>
                  </div>
                )}
              </div>

              {voiceState === 'LISTENING' && listeningTarget === 'CONFIRMING_GRIEVANCE' ? (
                <div className="p-3 rounded-xl bg-indigo-50 border border-indigo-200 flex items-center justify-between gap-2">
                  <span className="text-xs font-bold text-[#4F46E5]">
                    {interimText
                      ? `"${interimText}"`
                      : `Listening for "Yes / Submit" (${listenSecondsLeft}s)...`}
                  </span>
                  <button
                    type="button"
                    onClick={handleDoneListening}
                    className="px-3 py-1.5 rounded-lg bg-[#E11D48] text-white text-xs font-bold shrink-0"
                  >
                    Stop
                  </button>
                </div>
              ) : (
                micSupported && (
                  <button
                    type="button"
                    onClick={() => handleStartMic('CONFIRMING_GRIEVANCE')}
                    className="min-h-[48px] w-full rounded-xl bg-[#F4F7FB] hover:bg-slate-200 border border-slate-200 text-xs font-bold text-slate-800 inline-flex items-center justify-center gap-1.5"
                  >
                    <Mic className="w-4 h-4 text-[#4F46E5]" />
                    <span>Say &ldquo;Yes / Submit&rdquo; to File Grievance</span>
                  </button>
                )
              )}

              <button
                type="button"
                data-testid="submit-grievance-btn"
                onClick={onSubmitGrievance}
                className="min-h-[52px] w-full rounded-xl bg-[#E11D48] hover:bg-rose-700 text-white font-bold text-sm"
              >
                {t.voice.submitGrievanceBtn}
              </button>
            </div>
          )}

        {/* STATE: MANUAL_FORM */}
        {voiceState === 'MANUAL_FORM' && draftRecord && (
          <div className="bg-white border border-slate-200 rounded-2xl p-4 space-y-3 shadow-sm">
            <h3 className="text-sm font-bold text-[#0F172A]">Manual Work Entry</h3>
            {renderWorkFieldsEditor('manual')}
            <button
              type="button"
              data-testid="save-manual-btn"
              onClick={onSaveWorkRecord}
              disabled={!Number(draftRecord.days) || !Number(draftRecord.rate)}
              className="min-h-[52px] w-full rounded-xl bg-[#4F46E5] hover:bg-indigo-700 disabled:bg-slate-300 text-white font-bold text-sm"
            >
              {t.voice.saveManualBtn}
            </button>
          </div>
        )}

        {/* Collapsible Tap-to-Edit Transcript Tokens */}
        {tokens.length > 0 && voiceState !== 'IDLE' && voiceState !== 'LISTENING' && (
          <div className="bg-white rounded-xl border border-slate-200 p-2.5">
            <button
              type="button"
              onClick={() => setShowTokens((s) => !s)}
              className="w-full flex items-center justify-between text-xs font-semibold text-slate-600"
            >
              <span className="inline-flex items-center gap-1.5">
                <Edit3 className="w-3.5 h-3.5 text-[#4F46E5]" />
                Heard: &ldquo;{rawTranscript}&rdquo;
              </span>
              {showTokens ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
            </button>
            {showTokens && (
              <div className="mt-2 space-y-1.5">
                <p className="text-[11px] text-slate-500">{t.voice.transcriptTokensHint}</p>
                <div className="flex flex-wrap gap-1.5" data-testid="transcript-tokens">
                  {tokens.map((tok, idx) => (
                    <div key={`${tok}-${idx}`} className="relative">
                      <button
                        type="button"
                        onClick={() => {
                          setEditingTokenIdx(idx);
                          setEditingTokenVal(tok);
                        }}
                        className="px-2.5 py-1 rounded-lg bg-[#F4F7FB] hover:bg-indigo-50 border border-slate-200 text-xs font-semibold text-[#0F172A] transition"
                      >
                        {tok}
                      </button>
                      {editingTokenIdx === idx && (
                        <div className="absolute left-0 top-full mt-1 z-20 bg-white border border-slate-300 rounded-xl shadow-lg p-2 flex items-center gap-1.5 min-w-[190px]">
                          <input
                            type="text"
                            value={editingTokenVal}
                            onChange={(e) => setEditingTokenVal(e.target.value)}
                            className="w-24 border border-slate-300 rounded px-2 py-1 text-xs"
                            autoFocus
                          />
                          <button
                            type="button"
                            onClick={() => handleSaveTokenEdit(idx)}
                            className="px-2 py-1 rounded bg-[#0D9488] text-white text-xs font-bold"
                          >
                            Save
                          </button>
                          <button
                            type="button"
                            onClick={() => setEditingTokenIdx(null)}
                            className="px-1.5 py-1 rounded bg-slate-200 text-xs"
                          >
                            ×
                          </button>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
