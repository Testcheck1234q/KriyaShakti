import React, { useState } from 'react';
import { RotateCcw, Sparkles, UserCheck, Languages, ChevronDown, ChevronUp } from 'lucide-react';
import { LANGUAGES, getStrings } from '../data/i18n';

export default function DemoBar({
  users,
  activeUserId,
  onSelectUser,
  language,
  onSelectLanguage,
  onResetData,
  onSimulateVoice,
}) {
  const t = getStrings(language);
  const [showSamples, setShowSamples] = useState(true);

  const demoUtterances = [
    {
      key: 'workLog',
      labelKey: 'simWorkLog',
      text: 'Maine Rajan contractor ke site pe das din kaam kiya, aath sau rupaye din',
    },
    {
      key: 'correction',
      labelKey: 'simCorrection',
      text: 'Rate is nine hundred',
    },
    {
      key: 'payment',
      labelKey: 'simPayment',
      text: 'Rajan ne paanch hazaar diye',
    },
    {
      key: 'grievance',
      labelKey: 'simGrievance',
      text: 'Pay nahi mila',
    },
  ];

  return (
    <div className="print:hidden w-full bg-[#0F172A] text-white border-b border-slate-800 px-3 py-2 text-xs">
      <div className="max-w-[430px] mx-auto space-y-1.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-1.5">
            <UserCheck className="w-3.5 h-3.5 text-indigo-400 shrink-0" />
            <select
              aria-label="Role Switcher"
              data-testid="role-switcher"
              value={activeUserId}
              onChange={(e) => onSelectUser(e.target.value)}
              className="bg-slate-800 text-white border border-slate-700 rounded-lg px-2 py-1 text-xs font-medium focus:outline-none focus:ring-2 focus:ring-[#4F46E5]"
            >
              {users.map((u) => (
                <option key={u.id} value={u.id}>
                  {t.roles[u.role]} — {u.name}
                </option>
              ))}
            </select>
          </div>

          <div className="flex items-center gap-1.5">
            <Languages className="w-3.5 h-3.5 text-indigo-400 shrink-0" />
            <div className="inline-flex rounded-lg bg-slate-800 p-0.5 border border-slate-700">
              {LANGUAGES.map((lang) => (
                <button
                  key={lang.code}
                  type="button"
                  data-testid={`lang-${lang.code}`}
                  onClick={() => onSelectLanguage(lang.code)}
                  className={`px-2 py-0.5 rounded-md text-[11px] font-semibold transition ${
                    language === lang.code
                      ? 'bg-[#4F46E5] text-white'
                      : 'text-slate-300 hover:text-white'
                  }`}
                >
                  {lang.short}
                </button>
              ))}
            </div>

            <button
              type="button"
              data-testid="reset-data-btn"
              onClick={onResetData}
              title={t.demo.resetData}
              className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-200 font-medium"
            >
              <RotateCcw className="w-3 h-3" />
              <span>{t.demo.resetData}</span>
            </button>
          </div>
        </div>

        <div className="pt-1 border-t border-slate-800">
          <button
            type="button"
            onClick={() => setShowSamples((s) => !s)}
            className="w-full flex items-center justify-between text-[11px] text-indigo-300 font-semibold py-0.5"
          >
            <span className="inline-flex items-center gap-1">
              <Sparkles className="w-3 h-3" />
              {t.demo.simBadge}
            </span>
            {showSamples ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
          </button>

          {showSamples && (
            <div className="grid grid-cols-2 gap-1.5 mt-1.5">
              {demoUtterances.map((item) => (
                <button
                  key={item.key}
                  type="button"
                  data-testid={`demo-voice-${item.key}`}
                  onClick={() => onSimulateVoice(item.text, item.key)}
                  className="text-left px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-100 font-medium truncate transition"
                  title={item.text}
                >
                  {t.demo[item.labelKey]}
                </button>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
