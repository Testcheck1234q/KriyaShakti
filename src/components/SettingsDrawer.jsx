import React, { useEffect, useState } from 'react';
import {
  X,
  Volume2,
  VolumeX,
  HelpCircle,
  ChevronDown,
  ChevronUp,
  Languages,
  Mic,
  Settings as SettingsIcon,
} from 'lucide-react';
import { LANGUAGES, SPEECH_MODES, getStrings } from '../data/i18n';
import { speak, stopSpeaking } from '../utils/speechEngine';

export default function SettingsDrawer({
  isOpen,
  onClose,
  language,
  onSelectLanguage,
  speechMode,
  onSelectSpeechMode,
  autoTts,
  onToggleAutoTts,
}) {
  const t = getStrings(language);
  const [openFaqIdx, setOpenFaqIdx] = useState(0);
  const [speakingKey, setSpeakingKey] = useState(null); // 'guide' | `faq-${idx}` | null

  useEffect(() => {
    if (!isOpen) {
      stopSpeaking();
      setSpeakingKey(null);
    }
  }, [isOpen]);

  if (!isOpen) return null;

  const handleToggleAudio = (key, text) => {
    if (speakingKey === key) {
      stopSpeaking();
      setSpeakingKey(null);
      return;
    }
    setSpeakingKey(key);
    speak(
      text,
      language,
      () => setSpeakingKey((curr) => (curr === key ? null : curr)),
      (isSpk) => {
        if (!isSpk) setSpeakingKey((curr) => (curr === key ? null : curr));
      }
    );
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-950/60 flex justify-end print:hidden"
      role="dialog"
      aria-modal="true"
      aria-label={t.settings.title}
    >
      <div className="w-full max-w-[400px] h-full bg-[#F4F7FB] text-[#0F172A] shadow-2xl border-l border-slate-200 flex flex-col overflow-hidden">
        {/* Header */}
        <div className="px-4 py-3.5 bg-white border-b border-slate-200 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <SettingsIcon className="w-5 h-5 text-[#4F46E5]" />
            <h2 className="text-base font-extrabold text-[#0F172A]">{t.settings.title}</h2>
          </div>
          <button
            type="button"
            data-testid="close-settings-btn"
            onClick={() => {
              stopSpeaking();
              setSpeakingKey(null);
              onClose();
            }}
            aria-label="Close settings"
            className="min-h-[48px] min-w-[48px] inline-flex items-center justify-center rounded-xl border border-slate-200 bg-[#F4F7FB] hover:bg-slate-200"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Scrollable Body */}
        <div className="flex-1 overflow-y-auto p-4 space-y-4">
          {/* App Language */}
          <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm space-y-2.5">
            <h3 className="text-xs font-bold uppercase tracking-wide text-slate-600 flex items-center gap-1.5">
              <Languages className="w-4 h-4 text-[#4F46E5]" />
              {t.settings.languageTitle}
            </h3>
            <div className="grid grid-cols-3 gap-2">
              {LANGUAGES.map((lang) => (
                <button
                  key={lang.code}
                  type="button"
                  onClick={() => onSelectLanguage(lang.code)}
                  className={`min-h-[48px] rounded-xl font-bold text-xs border transition ${
                    language === lang.code
                      ? 'bg-[#4F46E5] text-white border-[#4F46E5]'
                      : 'bg-[#F4F7FB] text-[#0F172A] border-slate-200 hover:bg-slate-100'
                  }`}
                >
                  {lang.label}
                </button>
              ))}
            </div>
          </div>

          {/* Speech Recognition Mode + Auto-TTS */}
          <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm space-y-3">
            <h3 className="text-xs font-bold uppercase tracking-wide text-slate-600 flex items-center gap-1.5">
              <Mic className="w-4 h-4 text-[#4F46E5]" />
              {t.settings.speechModeTitle}
            </h3>
            <div className="space-y-2">
              {SPEECH_MODES.map((mode) => (
                <button
                  key={mode.code}
                  type="button"
                  data-testid={`speech-mode-${mode.code}`}
                  onClick={() => onSelectSpeechMode(mode.code)}
                  className={`min-h-[48px] w-full text-left px-3 py-2 rounded-xl text-xs font-bold border transition ${
                    speechMode === mode.code
                      ? 'bg-indigo-50 text-[#4F46E5] border-[#4F46E5]'
                      : 'bg-[#F4F7FB] text-slate-700 border-slate-200 hover:bg-slate-100'
                  }`}
                >
                  {mode.label}
                </button>
              ))}
            </div>

            <label className="flex items-center justify-between pt-2 border-t border-slate-100 cursor-pointer min-h-[48px]">
              <span className="text-xs font-bold text-[#0F172A]">{t.settings.autoTtsLabel}</span>
              <input
                type="checkbox"
                checked={autoTts}
                onChange={(e) => onToggleAutoTts(e.target.checked)}
                className="w-5 h-5 accent-[#4F46E5]"
              />
            </label>
          </div>

          {/* 3-Step Help Guide */}
          <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-sm font-bold text-[#0F172A] flex items-center gap-1.5">
                <HelpCircle className="w-4 h-4 text-[#4F46E5]" />
                <span>{t.settings.helpTitle}</span>
              </h3>
            </div>
            <div className="space-y-2 text-xs text-slate-700">
              {t.settings.helpSteps.map((step, i) => (
                <div key={i} className="p-2.5 rounded-xl bg-[#F4F7FB] border border-slate-200">
                  {step}
                </div>
              ))}
            </div>
            <button
              type="button"
              data-testid="listen-help-guide-btn"
              onClick={() => handleToggleAudio('guide', t.settings.helpSpeechText)}
              className={`min-h-[48px] w-full rounded-xl font-bold text-xs inline-flex items-center justify-center gap-2 transition ${
                speakingKey === 'guide'
                  ? 'bg-[#E11D48] text-white'
                  : 'bg-[#4F46E5] hover:bg-indigo-700 text-white'
              }`}
            >
              {speakingKey === 'guide' ? (
                <>
                  <VolumeX className="w-4 h-4" />
                  <span>{t.settings.stopListeningBtn}</span>
                </>
              ) : (
                <>
                  <Volume2 className="w-4 h-4" />
                  <span>{t.settings.listenGuideBtn}</span>
                </>
              )}
            </button>
          </div>

          {/* 6 Audio-Enabled FAQs */}
          <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm space-y-2.5">
            <h3 className="text-sm font-bold text-[#0F172A]">{t.settings.faqTitle}</h3>
            <div className="space-y-2">
              {t.settings.faqs.map((faq, idx) => {
                const isOpenItem = openFaqIdx === idx;
                const faqKey = `faq-${idx}`;
                const isThisSpeaking = speakingKey === faqKey;
                return (
                  <div
                    key={idx}
                    className="rounded-xl border border-slate-200 bg-[#F4F7FB] overflow-hidden"
                  >
                    <button
                      type="button"
                      onClick={() => setOpenFaqIdx(isOpenItem ? null : idx)}
                      className="w-full px-3 py-3 text-left flex items-center justify-between gap-2 text-xs font-bold text-[#0F172A] min-h-[48px]"
                    >
                      <span>{faq.q}</span>
                      {isOpenItem ? (
                        <ChevronUp className="w-4 h-4 shrink-0 text-slate-500" />
                      ) : (
                        <ChevronDown className="w-4 h-4 shrink-0 text-slate-500" />
                      )}
                    </button>
                    {isOpenItem && (
                      <div className="px-3 pb-3 space-y-2 border-t border-slate-200/80 pt-2 bg-white">
                        <p className="text-xs text-slate-700 leading-relaxed">{faq.a}</p>
                        <button
                          type="button"
                          data-testid={`faq-listen-${idx}`}
                          onClick={() => handleToggleAudio(faqKey, `${faq.q}. ${faq.a}`)}
                          className={`min-h-[48px] px-4 rounded-xl font-bold text-xs inline-flex items-center gap-1.5 transition ${
                            isThisSpeaking
                              ? 'bg-[#E11D48] text-white'
                              : 'bg-indigo-50 text-[#4F46E5] border border-indigo-200 hover:bg-indigo-100'
                          }`}
                        >
                          {isThisSpeaking ? (
                            <>
                              <VolumeX className="w-4 h-4" />
                              <span>{t.settings.stopListeningBtn}</span>
                            </>
                          ) : (
                            <>
                              <Volume2 className="w-4 h-4" />
                              <span>{t.settings.listenBtn}</span>
                            </>
                          )}
                        </button>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
