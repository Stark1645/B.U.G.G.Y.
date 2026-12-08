import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';

export const AI_STATES = {
  IDLE: 'IDLE',
  LISTENING: 'LISTENING',
  THINKING: 'THINKING',
  SPEAKING: 'SPEAKING',
  EXECUTING: 'EXECUTING',
  ERROR: 'ERROR',
};

export const AI_STATUS_TEXT = {
  [AI_STATES.IDLE]: 'BUGGY IS READY',
  [AI_STATES.LISTENING]: 'LISTENING...',
  [AI_STATES.THINKING]: 'THINKING...',
  [AI_STATES.SPEAKING]: 'SPEAKING...',
  [AI_STATES.EXECUTING]: 'EXECUTING...',
  [AI_STATES.ERROR]: 'ERROR',
};

export const DEFAULT_ACTIVITY_TEXT = {
  [AI_STATES.IDLE]: 'Ready whenever you need me.',
  [AI_STATES.LISTENING]: 'Waiting for your command...',
  [AI_STATES.THINKING]: 'Analyzing your request...',
  [AI_STATES.SPEAKING]: 'Speaking response...',
  [AI_STATES.EXECUTING]: 'Running requested action...',
  [AI_STATES.ERROR]: 'Action interrupted. Ready when you want to retry.',
};

// Calm deterministic baseline bars shown when neither microphone nor TTS playback is active.
export const CALM_SPEC_BARS = [
  5, 6, 8, 9, 11, 13, 11, 14, 15, 16, 15, 14, 11, 13, 11, 9, 8, 6, 5, 5,
];

export const CALM_CORE_BARS = Array.from({ length: 40 }, (_, idx) => {
  const center = Math.abs(idx - 19.5) / 19.5;
  return Number((5 + (1 - center) * 3.5).toFixed(1));
});

const DEFAULT_CONTEXT_VALUE = {
  aiState: AI_STATES.IDLE,
  aiStatusText: AI_STATUS_TEXT[AI_STATES.IDLE],
  activityDescription: DEFAULT_ACTIVITY_TEXT[AI_STATES.IDLE],
  rawAgentState: 'IDLE',
  isListening: false,
  isSpeaking: false,
  isPreparingVoice: false,
  audioLevel: 0,
  specBars: CALM_SPEC_BARS,
  coreBars: CALM_CORE_BARS,
  errorInfo: null,
  syncRuntimeState: () => {},
  updateAudioData: () => {},
  resetAudioData: () => {},
  beginLocalAction: () => {},
  completeLocalAction: () => {},
  failLocalAction: () => {},
  setVoicePreparing: () => {},
  clearError: () => {},
  triggerRetry: () => {},
};

const AIStateContext = createContext(DEFAULT_CONTEXT_VALUE);

export function deriveCanonicalAIState({
  rawAgentState = 'IDLE',
  isListening = false,
  isSpeaking = false,
  isPreparingVoice = false,
  localAction = null,
  hasError = false,
}) {
  if (hasError || rawAgentState === 'FAILED' || rawAgentState === 'ERROR') {
    return AI_STATES.ERROR;
  }
  if (isSpeaking) {
    return AI_STATES.SPEAKING;
  }
  if (isListening) {
    return AI_STATES.LISTENING;
  }
  if (localAction && localAction.active) {
    return AI_STATES.EXECUTING;
  }
  if (rawAgentState === 'EXECUTING' || rawAgentState === 'VERIFYING') {
    return AI_STATES.EXECUTING;
  }
  if (
    isPreparingVoice ||
    rawAgentState === 'PLANNING' ||
    rawAgentState === 'UNDERSTANDING' ||
    rawAgentState === 'PROCESSING' ||
    rawAgentState === 'THINKING'
  ) {
    return AI_STATES.THINKING;
  }
  return AI_STATES.IDLE;
}

export const AIStateProvider = ({ children }) => {
  const [runtime, setRuntime] = useState({
    rawAgentState: 'IDLE',
    isListening: false,
    isSpeaking: false,
    customActivity: '',
    runtimeError: null,
  });
  const [isPreparingVoice, setIsPreparingVoice] = useState(false);
  const [localAction, setLocalAction] = useState({
    active: false,
    label: '',
    notice: '',
    error: null,
  });
  const [audioMetrics, setAudioMetrics] = useState({
    audioLevel: 0,
    specBars: CALM_SPEC_BARS,
    coreBars: CALM_CORE_BARS,
  });

  const noticeTimerRef = useRef(null);

  useEffect(() => {
    return () => {
      if (noticeTimerRef.current) {
        clearTimeout(noticeTimerRef.current);
      }
    };
  }, []);

  const syncRuntimeState = useCallback((next = {}) => {
    setRuntime((prev) => {
      const updated = {
        rawAgentState: next.rawAgentState !== undefined ? next.rawAgentState : prev.rawAgentState,
        isListening: next.isListening !== undefined ? Boolean(next.isListening) : prev.isListening,
        isSpeaking: next.isSpeaking !== undefined ? Boolean(next.isSpeaking) : prev.isSpeaking,
        customActivity: next.customActivity !== undefined ? next.customActivity : prev.customActivity,
        runtimeError: next.runtimeError !== undefined ? next.runtimeError : prev.runtimeError,
      };
      if (
        updated.rawAgentState === prev.rawAgentState &&
        updated.isListening === prev.isListening &&
        updated.isSpeaking === prev.isSpeaking &&
        updated.customActivity === prev.customActivity &&
        updated.runtimeError?.message === prev.runtimeError?.message
      ) {
        return prev;
      }
      return updated;
    });
  }, []);

  const updateAudioData = useCallback((nextLevel, nextSpecBars, nextCoreBars) => {
    setAudioMetrics((prev) => ({
      audioLevel: typeof nextLevel === 'number' ? Math.max(0, Math.min(1, nextLevel)) : prev.audioLevel,
      specBars: Array.isArray(nextSpecBars) ? nextSpecBars : prev.specBars,
      coreBars: Array.isArray(nextCoreBars) ? nextCoreBars : prev.coreBars,
    }));
  }, []);

  const resetAudioData = useCallback(() => {
    setAudioMetrics((prev) => {
      if (
        prev.audioLevel === 0 &&
        prev.specBars === CALM_SPEC_BARS &&
        prev.coreBars === CALM_CORE_BARS
      ) {
        return prev;
      }
      return {
        audioLevel: 0,
        specBars: CALM_SPEC_BARS,
        coreBars: CALM_CORE_BARS,
      };
    });
  }, []);

  const beginLocalAction = useCallback((label) => {
    if (noticeTimerRef.current) {
      clearTimeout(noticeTimerRef.current);
      noticeTimerRef.current = null;
    }
    setLocalAction({
      active: true,
      label: label || 'Running requested action...',
      notice: '',
      error: null,
    });
  }, []);

  const completeLocalAction = useCallback((noticeText = '') => {
    if (noticeTimerRef.current) {
      clearTimeout(noticeTimerRef.current);
      noticeTimerRef.current = null;
    }
    setLocalAction({
      active: false,
      label: '',
      notice: noticeText || '',
      error: null,
    });
    if (noticeText) {
      noticeTimerRef.current = setTimeout(() => {
        setLocalAction((prev) =>
          prev.active ? prev : { ...prev, notice: '' }
        );
      }, 4000);
    }
  }, []);

  const failLocalAction = useCallback((message, retryAction = null) => {
    if (noticeTimerRef.current) {
      clearTimeout(noticeTimerRef.current);
      noticeTimerRef.current = null;
    }
    setLocalAction({
      active: false,
      label: '',
      notice: '',
      error: {
        message: message || 'Operation failed.',
        retryAction: typeof retryAction === 'function' ? retryAction : null,
      },
    });
  }, []);

  const clearError = useCallback(() => {
    setLocalAction((prev) => (prev.error ? { ...prev, error: null } : prev));
    setRuntime((prev) => (prev.runtimeError ? { ...prev, runtimeError: null } : prev));
  }, []);

  const activeError = runtime.runtimeError || localAction.error || null;

  const aiState = useMemo(
    () =>
      deriveCanonicalAIState({
        rawAgentState: runtime.rawAgentState,
        isListening: runtime.isListening,
        isSpeaking: runtime.isSpeaking,
        isPreparingVoice,
        localAction,
        hasError: Boolean(activeError),
      }),
    [runtime.rawAgentState, runtime.isListening, runtime.isSpeaking, isPreparingVoice, localAction, activeError]
  );

  const aiStatusText = AI_STATUS_TEXT[aiState] || AI_STATUS_TEXT[AI_STATES.IDLE];

  const activityDescription = useMemo(() => {
    if (aiState === AI_STATES.ERROR) {
      return activeError?.message || DEFAULT_ACTIVITY_TEXT[AI_STATES.ERROR];
    }
    if (aiState === AI_STATES.SPEAKING) {
      return runtime.customActivity || DEFAULT_ACTIVITY_TEXT[AI_STATES.SPEAKING];
    }
    if (aiState === AI_STATES.LISTENING) {
      return runtime.customActivity || DEFAULT_ACTIVITY_TEXT[AI_STATES.LISTENING];
    }
    if (aiState === AI_STATES.EXECUTING) {
      if (localAction.active && localAction.label) return localAction.label;
      return runtime.customActivity || DEFAULT_ACTIVITY_TEXT[AI_STATES.EXECUTING];
    }
    if (aiState === AI_STATES.THINKING) {
      if (isPreparingVoice) return 'Preparing voice response...';
      return runtime.customActivity || DEFAULT_ACTIVITY_TEXT[AI_STATES.THINKING];
    }
    if (localAction.notice) {
      return localAction.notice;
    }
    return runtime.customActivity || DEFAULT_ACTIVITY_TEXT[AI_STATES.IDLE];
  }, [aiState, activeError, runtime.customActivity, localAction, isPreparingVoice]);

  const triggerRetry = useCallback(() => {
    const fn = activeError?.retryAction;
    clearError();
    if (typeof fn === 'function') {
      fn();
    }
  }, [activeError, clearError]);

  const value = useMemo(
    () => ({
      aiState,
      aiStatusText,
      activityDescription,
      rawAgentState: runtime.rawAgentState,
      isListening: runtime.isListening,
      isSpeaking: runtime.isSpeaking,
      isPreparingVoice,
      audioLevel: audioMetrics.audioLevel,
      specBars: audioMetrics.specBars,
      coreBars: audioMetrics.coreBars,
      errorInfo: activeError,
      syncRuntimeState,
      updateAudioData,
      resetAudioData,
      beginLocalAction,
      completeLocalAction,
      failLocalAction,
      setVoicePreparing: setIsPreparingVoice,
      clearError,
      triggerRetry,
    }),
    [
      aiState,
      aiStatusText,
      activityDescription,
      runtime.rawAgentState,
      runtime.isListening,
      runtime.isSpeaking,
      isPreparingVoice,
      audioMetrics,
      activeError,
      syncRuntimeState,
      updateAudioData,
      resetAudioData,
      beginLocalAction,
      completeLocalAction,
      failLocalAction,
      clearError,
      triggerRetry,
    ]
  );

  return <AIStateContext.Provider value={value}>{children}</AIStateContext.Provider>;
};

export function useAIState() {
  return useContext(AIStateContext);
}

export default AIStateContext;
