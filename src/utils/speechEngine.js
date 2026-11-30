// Wrapper around Web Speech Recognition + SpeechSynthesis with mic/TTS collision prevention.
import { parseVoiceTranscript } from './voiceParser';

const SPEECH_LOCALE_MAP = {
  mixed: 'en-IN',
  en: 'en-IN',
  hi: 'hi-IN',
  kn: 'kn-IN',
};

const NO_SPEECH_TIMEOUT_MS = 7000;
const POST_SPEECH_SILENCE_MS = 1800;
const TTS_CANCEL_SETTLE_MS = 150;

let activeRecognition = null;
let activeSubmitPending = null;
let activeRestartTimer = null;
let activeStartDelayTimer = null;
let activeNoSpeechTimer = null;
let activeSilenceCommitTimer = null;
let activeStoppedByUser = false;
let fallbackTimer = null;

export function isSpeechRecognitionSupported() {
  if (typeof window === 'undefined') return false;
  return Boolean(window.SpeechRecognition || window.webkitSpeechRecognition);
}

export function isSpeechSynthesisSupported() {
  if (typeof window === 'undefined') return false;
  return 'speechSynthesis' in window && typeof window.SpeechSynthesisUtterance !== 'undefined';
}

function clearListeningTimers() {
  if (activeRestartTimer) {
    clearTimeout(activeRestartTimer);
    activeRestartTimer = null;
  }
  if (activeStartDelayTimer) {
    clearTimeout(activeStartDelayTimer);
    activeStartDelayTimer = null;
  }
  if (activeNoSpeechTimer) {
    clearTimeout(activeNoSpeechTimer);
    activeNoSpeechTimer = null;
  }
  if (activeSilenceCommitTimer) {
    clearTimeout(activeSilenceCommitTimer);
    activeSilenceCommitTimer = null;
  }
}

export function stopListening({ flushPending = false } = {}) {
  activeStoppedByUser = true;
  clearListeningTimers();

  if (flushPending && typeof activeSubmitPending === 'function') {
    const fn = activeSubmitPending;
    activeSubmitPending = null;
    if (activeRecognition) {
      try {
        activeRecognition.onresult = null;
        activeRecognition.onerror = null;
        activeRecognition.onend = null;
        activeRecognition.stop();
      } catch {
        // Ignore already stopped recognition instances
      }
      activeRecognition = null;
    }
    fn();
    return;
  }

  activeSubmitPending = null;
  if (activeRecognition) {
    try {
      activeRecognition.onresult = null;
      activeRecognition.onerror = null;
      activeRecognition.onend = null;
      activeRecognition.abort();
    } catch {
      // Ignore already stopped recognition instances
    }
    activeRecognition = null;
  }
}

export function stopSpeaking(onStateChange) {
  if (fallbackTimer) {
    clearTimeout(fallbackTimer);
    fallbackTimer = null;
  }
  if (isSpeechSynthesisSupported()) {
    try {
      window.speechSynthesis.cancel();
    } catch {
      // Ignore synthesis cancel failures
    }
  }
  if (typeof onStateChange === 'function') {
    onStateChange(false);
  }
}

/**
 * Speaks text in the selected language with audio-collision guard:
 * - Immediately stops Web Speech mic if active
 * - Cancels queued speech
 * - Selects matching voice (hi-IN / kn-IN / en-IN)
 * - Triggers onEndCallback strictly inside utterance.onend (with safe fallback timeout)
 */
export function speak(text, langCode = 'en', onEndCallback, onSpeakingStateChange) {
  stopListening();
  if (fallbackTimer) {
    clearTimeout(fallbackTimer);
    fallbackTimer = null;
  }

  if (!text || !isSpeechSynthesisSupported()) {
    if (typeof onSpeakingStateChange === 'function') onSpeakingStateChange(false);
    if (typeof onEndCallback === 'function') onEndCallback();
    return;
  }

  try {
    window.speechSynthesis.cancel();
    const utterance = new window.SpeechSynthesisUtterance(text);
    const targetLocale = SPEECH_LOCALE_MAP[langCode] || 'en-IN';
    utterance.lang = targetLocale;
    utterance.rate = 0.95;

    const voices = window.speechSynthesis.getVoices() || [];
    const exactVoice = voices.find((v) => v.lang?.toLowerCase() === targetLocale.toLowerCase());
    const prefixVoice = voices.find((v) =>
      v.lang?.toLowerCase().startsWith(targetLocale.split('-')[0].toLowerCase())
    );
    if (exactVoice || prefixVoice) {
      utterance.voice = exactVoice || prefixVoice;
    }

    let finished = false;
    const finish = () => {
      if (finished) return;
      finished = true;
      if (fallbackTimer) {
        clearTimeout(fallbackTimer);
        fallbackTimer = null;
      }
      if (typeof onSpeakingStateChange === 'function') onSpeakingStateChange(false);
      if (typeof onEndCallback === 'function') onEndCallback();
    };

    utterance.onend = finish;
    utterance.onerror = finish;

    if (typeof onSpeakingStateChange === 'function') onSpeakingStateChange(true);
    window.speechSynthesis.speak(utterance);

    const estimatedMs = Math.min(Math.max(text.length * 75, 2200), 9000);
    fallbackTimer = setTimeout(finish, estimatedMs);
  } catch {
    if (typeof onSpeakingStateChange === 'function') onSpeakingStateChange(false);
    if (typeof onEndCallback === 'function') onEndCallback();
  }
}

function scoreAlternative(transcript) {
  if (!transcript || !transcript.trim()) return -1;
  const parsed = parseVoiceTranscript(transcript, { currentVoiceState: 'IDLE', confidence: 0.9 });
  let score = 0;
  if (!parsed.error) score += 2;
  if (typeof parsed.days === 'number') score += 3;
  if (typeof parsed.dailyHours === 'number') score += 3;
  if (typeof parsed.rate === 'number') score += 3;
  if (parsed.contractor) score += 2;
  if (parsed.site) score += 2;
  if (typeof parsed.amount === 'number') score += 3;
  if (/\d/.test(transcript)) score += 1;
  return score;
}

function pickBestAlternative(result) {
  let best = result[0];
  let bestScore = scoreAlternative(best?.transcript);
  const limit = Math.min(result.length, 3);
  for (let j = 1; j < limit; j++) {
    const alt = result[j];
    const s = scoreAlternative(alt?.transcript);
    if (s > bestScore) {
      best = alt;
      bestScore = s;
    }
  }
  return best;
}

/**
 * Starts browser Web Speech API recognition:
 * - Cancels TTS and waits 150ms before opening mic
 * - Listens ONLY when triggered by user button press
 * - Uses continuous = true, interimResults = true, maxAlternatives = 5
 * - 7-second no-speech watchdog ONLY if zero words/voice are heard
 * - Once speaking starts, keeps listening across pauses and auto-commits after 1800ms silence or Stop press
 */
export function startListening({
  langCode = 'mixed',
  onInterim,
  onSpeechDetected,
  onResult,
  onError,
  onEnd,
}) {
  if (!isSpeechRecognitionSupported()) {
    if (typeof onError === 'function') onError('unsupported');
    return false;
  }

  stopSpeaking();
  stopListening();

  const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
  const startedAt = Date.now();
  activeStoppedByUser = false;

  let finalized = false;
  let sawSpeech = false;
  let accumulatedFinal = '';
  let latestCombined = '';
  let latestConfidence = 0;

  const commitTranscript = (txt, conf) => {
    const trimmed = (txt || '').trim();
    if (!trimmed || finalized) return false;
    finalized = true;
    activeSubmitPending = null;
    clearListeningTimers();
    const normalizedConfidence = !conf || conf === 0 ? 0.88 : conf;
    stopListening();
    if (typeof onResult === 'function') {
      onResult({
        transcript: trimmed,
        confidence: normalizedConfidence,
        source: 'web_speech',
      });
    }
    return true;
  };

  activeSubmitPending = () => {
    if (finalized) return;
    if (latestCombined.trim()) {
      commitTranscript(latestCombined, latestConfidence || 0.88);
    } else {
      finalized = true;
      clearListeningTimers();
      if (typeof onEnd === 'function') onEnd();
    }
  };

  // 7-second watchdog ONLY if zero words/voice have been detected
  activeNoSpeechTimer = setTimeout(() => {
    if (!finalized && !sawSpeech && !activeStoppedByUser) {
      finalized = true;
      activeSubmitPending = null;
      stopListening();
      if (typeof onError === 'function') {
        onError('no-speech');
      }
    }
  }, NO_SPEECH_TIMEOUT_MS);

  const launchAttempt = () => {
    if (finalized || activeStoppedByUser) return;

    const recognition = new SpeechRecognition();
    recognition.continuous = true;
    recognition.interimResults = true;
    recognition.maxAlternatives = 5;
    recognition.lang = SPEECH_LOCALE_MAP[langCode] || 'en-IN';

    let sessionFinal = '';

    recognition.onresult = (event) => {
      let interim = '';
      let finals = '';
      let confidence = 0;

      for (let i = 0; i < event.results.length; i++) {
        const result = event.results[i];
        const alt = pickBestAlternative(result);
        if (result.isFinal) {
          finals += ` ${alt.transcript}`;
          confidence = typeof alt.confidence === 'number' ? alt.confidence : 0;
        } else {
          interim += ` ${alt.transcript}`;
        }
      }

      sessionFinal = finals.trim();
      const fullText = [accumulatedFinal, sessionFinal, interim.trim()]
        .filter(Boolean)
        .join(' ')
        .trim();

      if (fullText) {
        if (!sawSpeech) {
          sawSpeech = true;
          if (activeNoSpeechTimer) {
            clearTimeout(activeNoSpeechTimer);
            activeNoSpeechTimer = null;
          }
          if (typeof onSpeechDetected === 'function') {
            onSpeechDetected();
          }
        }
        latestCombined = fullText;
        if (confidence > 0) latestConfidence = confidence;
        if (typeof onInterim === 'function') {
          onInterim(fullText);
        }

        // Reset 1800ms post-speech silence auto-commit timer so natural pauses auto-fill the form
        if (activeSilenceCommitTimer) {
          clearTimeout(activeSilenceCommitTimer);
        }
        activeSilenceCommitTimer = setTimeout(() => {
          if (!finalized && !activeStoppedByUser && latestCombined.trim()) {
            commitTranscript(latestCombined, latestConfidence || 0.88);
          }
        }, POST_SPEECH_SILENCE_MS);
      }
    };

    recognition.onerror = (event) => {
      const err = event.error || 'unknown';
      if (err === 'aborted') return;

      if (err === 'no-speech') {
        if (sawSpeech || Date.now() - startedAt < NO_SPEECH_TIMEOUT_MS) {
          return;
        }
      }

      finalized = true;
      activeSubmitPending = null;
      clearListeningTimers();
      activeRecognition = null;
      if (typeof onError === 'function') {
        onError(err);
      }
    };

    recognition.onend = () => {
      if (activeRecognition === recognition) {
        activeRecognition = null;
      }
      if (sessionFinal) {
        accumulatedFinal = [accumulatedFinal, sessionFinal].filter(Boolean).join(' ').trim();
      }
      if (finalized || activeStoppedByUser) return;

      // Auto-restart transparently if Chrome dropped onend prematurely while user is still speaking
      if (sawSpeech || Date.now() - startedAt < NO_SPEECH_TIMEOUT_MS) {
        activeRestartTimer = setTimeout(() => {
          launchAttempt();
        }, 100);
        return;
      }

      finalized = true;
      activeSubmitPending = null;
      clearListeningTimers();
      if (typeof onError === 'function') {
        onError('no-speech');
      }
    };

    activeRecognition = recognition;
    try {
      recognition.start();
    } catch {
      activeRecognition = null;
      finalized = true;
      activeSubmitPending = null;
      clearListeningTimers();
      if (typeof onError === 'function') onError('audio-capture');
    }
  };

  // Wait 150ms after cancelling TTS so browser speech synthesis never blocks mic acquisition
  activeStartDelayTimer = setTimeout(() => {
    launchAttempt();
  }, TTS_CANCEL_SETTLE_MS);

  return true;
}
