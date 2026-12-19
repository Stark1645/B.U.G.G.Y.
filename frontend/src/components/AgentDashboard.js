import React, { useState, useEffect, useRef } from 'react';
import { Mic, MicOff, Send, RefreshCw, X } from 'lucide-react';
import {
  AIStateProvider,
  AI_STATES,
  CALM_SPEC_BARS,
  useAIState,
} from '../context/AIStateContext';
import HolographicCore from './HolographicCore';
import BinaryDustField from './BinaryDustField';
import TopNavBar from './TopNavBar';
import SidebarNav from './SidebarNav';
import LeftInfoPanel from './LeftInfoPanel';
import RightInfoPanel from './RightInfoPanel';
import BottomActionBar from './BottomActionBar';
import FloatingAssistant from './FloatingAssistant';
import VoiceStudioModal from './VoiceStudioModal';
import {
  TaskHUDDrawer,
  DiagnosticsHUDDrawer,
  TerminalLogHUDDrawer,
  CompanionChatDrawer,
  MemoryProfileDrawer,
  FilesDrawer,
  AppsDrawer,
  SettingsDrawer,
} from './HolographicHUD';
import ApprovalDialog from './ApprovalDialog';
import {
  AgentAPI,
  TasksAPI,
  ApprovalsAPI,
  HealthAPI,
  VoiceAPI,
  MemoryAPI,
  CompanionAPI,
  createWebSocketConnection,
} from '../services/api';
import '../styles/hologram.css';

function computeLocalTimeGreeting() {
  const hour = new Date().getHours();
  if (hour >= 5 && hour < 12) return 'Good morning, boss. Ready when you are.';
  if (hour >= 12 && hour < 17) return 'Good afternoon, boss. What are we working on?';
  if (hour >= 17 && hour < 22) return 'Good evening, boss. What is the plan?';
  return "Still working, boss? I'm here.";
}

const AgentDashboardInner = () => {
  const aiCtx = useAIState();
  const [viewMode, setViewMode] = useState('floating');
  const [activeNav, setActiveNav] = useState('home');
  const [isWindowHidden, setIsWindowHidden] = useState(
    typeof document !== 'undefined' ? document.hidden : false
  );
  const [networkOnline, setNetworkOnline] = useState(
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );

  // Core Agent & Companion State
  const [currentTask, setCurrentTask] = useState(null);
  const [agentState, setAgentState] = useState('IDLE');
  const [statusMessage, setStatusMessage] = useState(computeLocalTimeGreeting);
  const [lastUserLine, setLastUserLine] = useState('');
  const [liveTranscript, setLiveTranscript] = useState('');
  const [inputText, setInputText] = useState('');
  const [learnedBadge, setLearnedBadge] = useState('');
  const [logs, setLogs] = useState([]);
  const [chatHistory, setChatHistory] = useState([]);
  const [memories, setMemories] = useState([]);
  const [taskList, setTaskList] = useState([]);
  const [health, setHealth] = useState(null);
  const [backendOnline, setBackendOnline] = useState(true);
  const [pendingApprovals, setPendingApprovals] = useState([]);
  const [nowTime, setNowTime] = useState(new Date());
  const [companyMode, setCompanyMode] = useState(true);

  // Voice & Audio States
  const [isListening, setIsListening] = useState(false);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [voiceError, setVoiceError] = useState(false);
  const [speechSupported, setSpeechSupported] = useState(false);
  const [specBars, setSpecBars] = useState(CALM_SPEC_BARS);
  const [activeAnalyser, setActiveAnalyser] = useState(null);
  const [subtitleState, setSubtitleState] = useState(null);

  // Holographic Drawers / Views
  const [isVoiceStudioOpen, setIsVoiceStudioOpen] = useState(false);
  const [isTaskHUDOpen, setIsTaskHUDOpen] = useState(false);
  const [isDiagnosticsOpen, setIsDiagnosticsOpen] = useState(false);
  const [isTerminalLogOpen, setIsTerminalLogOpen] = useState(false);
  const [isChatOpen, setIsChatOpen] = useState(false);
  const [isMemoryOpen, setIsMemoryOpen] = useState(false);
  const [isFilesOpen, setIsFilesOpen] = useState(false);
  const [isAppsOpen, setIsAppsOpen] = useState(false);
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);

  // Refs
  const audioContextRef = useRef(null);
  const ttsAnalyserRef = useRef(null);
  const micAnalyserRef = useRef(null);
  const micStreamRef = useRef(null);
  const currentAudioElementRef = useRef(null);
  const recognitionRef = useRef(null);
  const isRefreshingRef = useRef(false);
  const inputRef = useRef(null);
  const lastActivityRef = useRef(Date.now());
  const hasInteractedRef = useRef(false);
  const hasGreetedRef = useRef(false);
  const lastGoalRef = useRef(null);
  const lastSpokenTaskRef = useRef('');
  const speakTextRef = useRef(null);
  const subtitleTimerRef = useRef(null);

  // Pause CSS animations when window is minimized/hidden
  useEffect(() => {
    const onVisChange = () => setIsWindowHidden(document.hidden);
    const onOnline = () => setNetworkOnline(true);
    const onOffline = () => setNetworkOnline(false);

    document.addEventListener('visibilitychange', onVisChange);
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);

    return () => {
      document.removeEventListener('visibilitychange', onVisChange);
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, []);

  // Live Clock Tick
  useEffect(() => {
    const timer = setInterval(() => setNowTime(new Date()), 15000);
    return () => clearInterval(timer);
  }, []);

  // Real Audio-Level Spectrum Update (from active Mic or TTS AnalyserNode; never random noise)
  useEffect(() => {
    if (isWindowHidden) {
      aiCtx.resetAudioData();
      return undefined;
    }

    const analyser = isSpeaking
      ? ttsAnalyserRef.current
      : isListening
        ? micAnalyserRef.current
        : null;
    setActiveAnalyser(analyser);

    if (analyser) {
      let rafId = null;
      const dataArray = new Uint8Array(analyser.frequencyBinCount);
      let lastUpdate = 0;

      const sampleAudio = (ts) => {
        if (ts - lastUpdate >= 55) {
          lastUpdate = ts;
          analyser.getByteFrequencyData(dataArray);

          const step20 = Math.max(1, Math.floor(dataArray.length / 20));
          const bars = [];
          let energy = 0;
          for (let i = 0; i < 20; i++) {
            const val = dataArray[i * step20] || 0;
            energy += val;
            bars.push(Math.max(4, Math.min(44, Math.round((val / 255) * 44))));
          }

          const step40 = Math.max(1, Math.floor(dataArray.length / 40));
          const coreBars = [];
          for (let i = 0; i < 40; i++) {
            const val = dataArray[i * step40] || 0;
            coreBars.push(Math.max(5, Math.min(34, (val / 255) * 32)));
          }

          const normalizedLevel = Math.min(1, energy / (20 * 140));
          setSpecBars(bars);
          aiCtx.updateAudioData(normalizedLevel, bars, coreBars);
        }
        rafId = requestAnimationFrame(sampleAudio);
      };

      rafId = requestAnimationFrame(sampleAudio);
      return () => {
        if (rafId) cancelAnimationFrame(rafId);
      };
    }

    setSpecBars(CALM_SPEC_BARS);
    aiCtx.resetAudioData();
    return undefined;
  }, [isSpeaking, isListening, isWindowHidden, aiCtx.updateAudioData, aiCtx.resetAudioData]);

  const stopMicStream = () => {
    if (micStreamRef.current) {
      micStreamRef.current.getTracks().forEach((t) => t.stop());
      micStreamRef.current = null;
    }
    micAnalyserRef.current = null;
  };

  const startMicAnalyser = async () => {
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) return;
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      micStreamRef.current = stream;
      if (!audioContextRef.current) {
        const AudioContext = window.AudioContext || window.webkitAudioContext;
        audioContextRef.current = new AudioContext();
      }
      const ctx = audioContextRef.current;
      if (ctx.state === 'suspended') await ctx.resume();
      const source = ctx.createMediaStreamSource(stream);
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 64;
      analyser.smoothingTimeConstant = 0.78;
      source.connect(analyser);
      micAnalyserRef.current = analyser;
      setActiveAnalyser(analyser);
    } catch (e) {
      console.warn('Mic level capture unavailable:', e);
    }
  };

  // Initialize Web Speech API
  useEffect(() => {
    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (SpeechRecognition) {
      setSpeechSupported(true);
      const recognition = new SpeechRecognition();
      recognition.continuous = true;
      recognition.interimResults = true;
      recognition.lang = 'en-US';

      recognition.onstart = () => {
        setVoiceError(false);
        setIsListening(true);
      };
      recognition.onresult = (event) => {
        let interim = '';
        let final = '';
        for (let i = event.resultIndex; i < event.results.length; ++i) {
          if (event.results[i].isFinal) {
            final += event.results[i][0].transcript;
          } else {
            interim += event.results[i][0].transcript;
          }
        }
        const currentText = (final || interim).trim();
        setLiveTranscript(currentText);
        if (final) {
          setLiveTranscript('');
          handleExecuteGoal(final, 'voice');
        }
      };
      recognition.onerror = (event) => {
        console.warn('Speech recognition warning:', event.error);
        if (event.error === 'not-allowed' || event.error === 'audio-capture') {
          setVoiceError(true);
        }
      };
      recognition.onend = () => {
        setIsListening(false);
        stopMicStream();
      };
      recognitionRef.current = recognition;
    }

    return () => {
      stopMicStream();
    };
  }, []);

  const refreshCompanionData = async () => {
    try {
      const [histRes, memRes, tasksRes] = await Promise.all([
        CompanionAPI.getHistory(30),
        MemoryAPI.listMemories(),
        TasksAPI.listTasks(20),
      ]);
      if (histRes?.messages) setChatHistory(histRes.messages);
      if (memRes?.memories) setMemories(memRes.memories);
      if (Array.isArray(tasksRes)) setTaskList(tasksRes);
    } catch (e) {
      console.warn('Companion data refresh warning:', e);
    }
  };

  const refreshAgentState = async (includeHealth = false) => {
    if (isRefreshingRef.current) return;
    isRefreshingRef.current = true;
    try {
      const [activeRes, approvalsRes] = await Promise.all([
        AgentAPI.getActiveTask(),
        ApprovalsAPI.getPending(),
      ]);

      setBackendOnline(true);

      if (activeRes.active_task) {
        setCurrentTask(activeRes.active_task);
        setAgentState(activeRes.active_task.state);
      } else {
        setAgentState((prev) =>
          ['UNDERSTANDING', 'PLANNING', 'PROCESSING', 'EXECUTING', 'VERIFYING'].includes(prev)
            ? 'IDLE'
            : prev
        );
      }

      if (approvalsRes.pending_approvals) {
        setPendingApprovals(approvalsRes.pending_approvals);
      }

      if (includeHealth) {
        const healthData = await HealthAPI.getHealth();
        setHealth(healthData);
      }
    } catch (e) {
      setBackendOnline(false);
      console.warn('Refresh state warning:', e);
    } finally {
      isRefreshingRef.current = false;
    }
  };

  useEffect(() => {
    if (!hasGreetedRef.current) {
      hasGreetedRef.current = true;
      CompanionAPI.getGreeting()
        .then((data) => {
          if (data?.greeting && !hasInteractedRef.current) {
            setStatusMessage(data.greeting);
          }
        })
        .catch(() => {
          if (!hasInteractedRef.current) {
            setStatusMessage(computeLocalTimeGreeting());
          }
        });
    }

    refreshAgentState(true);
    refreshCompanionData();

    const stateInterval = setInterval(() => refreshAgentState(false), 5000);
    const healthInterval = setInterval(() => refreshAgentState(true), 15000);

    const ws = createWebSocketConnection((eventData) => {
      if (eventData.event_type === 'task_update') {
        setLogs((prev) => [...prev.slice(-100), eventData]);
        setAgentState(eventData.state);
        const isCompanionEvent = Boolean(eventData.details && eventData.details.mode === 'companion');
        if (!isCompanionEvent) {
          setStatusMessage(eventData.message);
          const isTerminalOrApproval = ['COMPLETED', 'FAILED', 'AWAITING_APPROVAL'].includes(eventData.state);
          const dedupeKey = `${eventData.task_id}:${eventData.state}`;
          if (isTerminalOrApproval && eventData.task_id && lastSpokenTaskRef.current !== dedupeKey) {
            lastSpokenTaskRef.current = dedupeKey;
            const spokenReply = (eventData.details && eventData.details.reply_speech) || eventData.message;
            if (spokenReply && speakTextRef.current) {
              speakTextRef.current(spokenReply, true);
            }
          }
        }
        if (eventData.task_id && !eventData.task_id.startsWith('chat_')) {
          TasksAPI.getTask(eventData.task_id)
            .then((t) => {
              setCurrentTask(t);
              setAgentState(t.state);
            })
            .catch(() => {});
        }
      }
    });

    return () => {
      clearInterval(stateInterval);
      clearInterval(healthInterval);
      if (subtitleTimerRef.current) clearTimeout(subtitleTimerRef.current);
      ws.close();
      stopAudioPlayback();
    };
  }, []);

  // Gentle Company Mode check-in
  useEffect(() => {
    if (!companyMode) return;
    const checkTimer = setInterval(async () => {
      const idleMs = Date.now() - lastActivityRef.current;
      if (idleMs >= 180000 && agentState === 'IDLE' && !isListening && !isSpeaking) {
        lastActivityRef.current = Date.now();
        try {
          const res = await CompanionAPI.getCheckin();
          if (res?.message) setStatusMessage(res.message);
        } catch (e) {
          // Silent
        }
      }
    }, 30000);
    return () => clearInterval(checkTimer);
  }, [companyMode, agentState, isListening, isSpeaking]);

  // Synchronize centralized AI visual state with live runtime + audio/task states
  useEffect(() => {
    let customActivity = '';
    if (isListening) {
      customActivity = liveTranscript
        ? `Hearing: "${liveTranscript}"`
        : 'Waiting for your command...';
    } else if (isSpeaking) {
      customActivity = 'Delivering voice response...';
    } else if (agentState === 'EXECUTING' || agentState === 'VERIFYING') {
      customActivity = currentTask?.original_goal
        ? `Executing: ${currentTask.original_goal}`
        : 'Running requested action...';
    } else if (
      ['PLANNING', 'UNDERSTANDING', 'PROCESSING', 'THINKING'].includes(agentState)
    ) {
      customActivity = 'Analyzing your request...';
    }

    let runtimeError = null;
    if (voiceError) {
      runtimeError = {
        message: 'Microphone access blocked or unavailable.',
        retryAction: () => {
          setVoiceError(false);
          toggleListening();
        },
      };
    } else if (agentState === 'FAILED' || agentState === 'ERROR') {
      runtimeError = {
        message: statusMessage || 'Operation interrupted.',
        retryAction: lastGoalRef.current
          ? () => handleExecuteGoal(lastGoalRef.current.goal, lastGoalRef.current.source)
          : () => refreshAgentState(true),
      };
    }

    aiCtx.syncRuntimeState({
      rawAgentState: agentState,
      isListening,
      isSpeaking,
      customActivity,
      runtimeError,
    });
  }, [
    agentState,
    isListening,
    isSpeaking,
    voiceError,
    liveTranscript,
    currentTask,
    statusMessage,
    aiCtx.syncRuntimeState,
  ]);

  const switchViewMode = (newMode) => {
    setViewMode(newMode);
    if (window.pywebview?.api?.switch_mode) {
      window.pywebview.api.switch_mode(newMode);
    }
  };

  const toggleListening = () => {
    if (!recognitionRef.current) {
      inputRef.current?.focus();
      return;
    }
    if (isListening) {
      recognitionRef.current.stop();
      stopMicStream();
    } else {
      stopAudioPlayback();
      startMicAnalyser();
      try {
        recognitionRef.current.start();
      } catch (e) {
        console.error(e);
      }
    }
  };

  const playSynthesizedAudio = (audioBlob) => {
    stopAudioPlayback();
    const audioUrl = URL.createObjectURL(audioBlob);
    const audio = new Audio(audioUrl);
    currentAudioElementRef.current = audio;

    try {
      if (!audioContextRef.current) {
        const AudioContext = window.AudioContext || window.webkitAudioContext;
        audioContextRef.current = new AudioContext();
      }
      const ctx = audioContextRef.current;
      if (ctx.state === 'suspended') ctx.resume();
      const source = ctx.createMediaElementSource(audio);
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 64;
      analyser.smoothingTimeConstant = 0.78;
      source.connect(analyser);
      analyser.connect(ctx.destination);
      ttsAnalyserRef.current = analyser;
      setActiveAnalyser(analyser);
    } catch (e) {
      console.warn('AudioContext warning:', e);
    }

    setIsSpeaking(true);
    const cleanupBlob = () => {
      try {
        URL.revokeObjectURL(audioUrl);
      } catch (e) {
        // Ignore cleanup warnings
      }
    };
    audio.onended = () => {
      setIsSpeaking(false);
      ttsAnalyserRef.current = null;
      setActiveAnalyser(isListening ? micAnalyserRef.current : null);
      cleanupBlob();
    };
    audio.onerror = () => {
      setIsSpeaking(false);
      ttsAnalyserRef.current = null;
      setActiveAnalyser(isListening ? micAnalyserRef.current : null);
      cleanupBlob();
    };
    audio.play().catch((e) => console.warn('Audio play warning:', e));
  };

  const stopAudioPlayback = () => {
    if (currentAudioElementRef.current) {
      currentAudioElementRef.current.pause();
      currentAudioElementRef.current = null;
    }
    setIsSpeaking(false);
    ttsAnalyserRef.current = null;
    setActiveAnalyser(isListening ? micAnalyserRef.current : null);
    aiCtx.setVoicePreparing(false);
  };

  const showSubtitle = (text, mode = 'subtitle', volumeInfo = null) => {
    const cleanText = (text || '').trim();
    if (!cleanText) return;
    if (subtitleTimerRef.current) clearTimeout(subtitleTimerRef.current);
    const readMs = Math.max(4500, Math.min(16000, cleanText.length * 60));
    setSubtitleState({
      text: cleanText,
      mode,
      volumePercent: volumeInfo?.volume_percent ?? null,
      isMuted: Boolean(volumeInfo?.is_muted),
      ts: Date.now(),
    });
    subtitleTimerRef.current = setTimeout(() => {
      setSubtitleState(null);
    }, readMs);
  };

  const speakText = async (text, interrupt = false) => {
    const cleanText = (text || '').trim();
    if (!cleanText) return;
    if (interrupt) {
      stopAudioPlayback();
    }

    // Volume-aware output: if Windows volume is muted or below threshold, show readable subtitles instead of speaking
    let volumeInfo = null;
    try {
      volumeInfo = await VoiceAPI.getOutputMode();
    } catch (e) {
      volumeInfo = null;
    }

    if (volumeInfo && volumeInfo.output_mode === 'subtitle') {
      setStatusMessage(cleanText);
      showSubtitle(cleanText, 'subtitle', volumeInfo);
      return;
    }

    showSubtitle(cleanText, 'caption', volumeInfo);
    aiCtx.setVoicePreparing(true);
    try {
      const audioBlob = await VoiceAPI.synthesizeAudioBlob(cleanText);
      if (audioBlob && audioBlob.size > 0) {
        playSynthesizedAudio(audioBlob);
      }
    } catch (err) {
      console.warn('Voice synthesis error:', err);
      // Browser speech fallback only if backend synthesis request itself failed
      if (typeof window !== 'undefined' && window.speechSynthesis) {
        try {
          if (interrupt) window.speechSynthesis.cancel();
          const utter = new SpeechSynthesisUtterance(cleanText);
          utter.onstart = () => setIsSpeaking(true);
          utter.onend = () => setIsSpeaking(false);
          utter.onerror = () => setIsSpeaking(false);
          window.speechSynthesis.speak(utter);
        } catch (se) {
          console.warn('Browser speech fallback error:', se);
        }
      }
    } finally {
      aiCtx.setVoicePreparing(false);
    }
  };

  speakTextRef.current = speakText;

  const handleSpeakStatus = async () => {
    if (isSpeaking) {
      stopAudioPlayback();
      return;
    }
    if (!statusMessage) return;
    await speakText(statusMessage, false);
  };

  const handleExecuteGoal = async (goalText, source = 'text') => {
    const cleanGoal = goalText.trim();
    if (!cleanGoal) return;

    hasInteractedRef.current = true;
    lastActivityRef.current = Date.now();
    lastGoalRef.current = { goal: cleanGoal, source };
    setVoiceError(false);
    aiCtx.clearError();
    setLastUserLine(cleanGoal);
    setLearnedBadge('');
    setAgentState('THINKING');
    setStatusMessage('Analyzing your request...');

    try {
      const res = await AgentAPI.submitGoal(cleanGoal, source);
      setBackendOnline(true);
      if (res.task) {
        setCurrentTask(res.task);
        setAgentState(res.task.state);
      } else {
        setAgentState(res.state || 'IDLE');
      }

      setStatusMessage(res.message);

      if (res.learned_memories && res.learned_memories.length > 0) {
        setLearnedBadge(`Remembered: ${res.learned_memories.join(' • ')}`);
      }

      refreshCompanionData();

      if (res.reply_speech) {
        await speakText(res.reply_speech, false);
      }
    } catch (e) {
      console.error('Goal submission error:', e);
      setAgentState('ERROR');
      setStatusMessage('Connection error: backend agent unreachable.');
    }
  };

  const handleEmergencyStop = async () => {
    stopAudioPlayback();
    aiCtx.clearError();
    aiCtx.resetAudioData();
    if (isListening && recognitionRef.current) {
      recognitionRef.current.stop();
      stopMicStream();
    }
    try {
      await AgentAPI.emergencyStop();
      setAgentState('CANCELLED');
      setStatusMessage('Stopped active operations, speech, and listening, boss.');
      refreshAgentState(false);
    } catch (e) {
      console.error('Emergency stop error:', e);
    }
  };

  const handleFormSubmit = (e) => {
    e.preventDefault();
    if (!inputText.trim()) return;
    const text = inputText.trim();
    setInputText('');
    handleExecuteGoal(text, 'text');
  };

  const handleNavSelect = (navId) => {
    setActiveNav(navId);
    if (navId === 'home') return;
    if (navId === 'system') {
      refreshAgentState(true);
      setIsDiagnosticsOpen(true);
    } else if (navId === 'files') {
      setIsFilesOpen(true);
    } else if (navId === 'apps') {
      setIsAppsOpen(true);
    } else if (navId === 'log') {
      setIsTerminalLogOpen(true);
    } else if (navId === 'tasks') {
      setIsTaskHUDOpen(true);
    } else if (navId === 'memory') {
      refreshCompanionData();
      setIsMemoryOpen(true);
    } else if (navId === 'voice') {
      setIsVoiceStudioOpen(true);
    } else if (navId === 'settings') {
      setIsSettingsOpen(true);
    }
  };

  // Canonical centralized visual state drives HUD status & activity banner
  const voiceStatus = aiCtx.aiState;
  const currentActionLabel =
    voiceStatus === AI_STATES.EXECUTING ? aiCtx.activityDescription : '';

  // Real Today Metrics
  const lifeFocusCount = memories.filter((m) => m.category === 'life_event').length;
  const workspaceCount = memories.filter((m) => m.category === 'workspace').length;
  const activeTaskCount = taskList.filter(
    (t) => !['COMPLETED', 'FAILED', 'CANCELLED'].includes(t.state)
  ).length;
  const reminderCount = memories.filter(
    (m) => m.category === 'fact' || m.category === 'mood_journal'
  ).length;

  const formattedTime = nowTime.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  const formattedDate = nowTime.toLocaleDateString([], {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
  const shortDate = nowTime.toLocaleDateString([], {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });

  if (viewMode === 'floating') {
    return (
      <div className={`holo-floating-stage ${isWindowHidden ? 'paused-animations' : ''}`}>
        <FloatingAssistant
          agentState={agentState}
          isListening={isListening}
          isSpeaking={isSpeaking}
          onToggleMic={toggleListening}
          currentTask={currentTask}
          transcript={liveTranscript}
          statusMessage={statusMessage}
          onExpandToFullscreen={() => switchViewMode('fullscreen')}
          onOpenSettings={() => {
            switchViewMode('fullscreen');
            setIsSettingsOpen(true);
          }}
          onEmergencyStop={handleEmergencyStop}
          onSubmitCommand={(cmd) => handleExecuteGoal(cmd, 'text')}
          audioAnalyser={activeAnalyser}
          subtitle={subtitleState}
        />

        <ApprovalDialog
          pendingApprovals={pendingApprovals}
          onDecision={async (taskId, approved) => {
            await ApprovalsAPI.decide(taskId, approved);
            refreshAgentState(false);
          }}
        />
      </div>
    );
  }

  return (
    <div className={`cyber-stage ${isWindowHidden ? 'paused-animations' : ''}`}>
      {/* Dynamic Binary 0/1 Dust Particle Background (Reacts to Real Audio Frequencies) */}
      <div className="cyber-bg-atmosphere" aria-hidden="true">
        <BinaryDustField
          audioAnalyser={activeAnalyser}
          aiState={aiCtx.aiState}
          isSpeaking={isSpeaking}
          isListening={isListening}
          paused={isWindowHidden}
        />
        <div className="cyber-bg-scanline" />
      </div>

      <div className="cyber-hud-frame">
        {/* 1. Top Navigation / Status Bar */}
        <TopNavBar
          voiceStatus={voiceStatus}
          isListening={isListening}
          isSpeaking={isSpeaking}
          specBars={specBars}
          onToggleListening={toggleListening}
          networkOnline={networkOnline}
          batteryPercent={health?.battery_percent ?? null}
          batteryPlugged={health?.battery_plugged ?? false}
          formattedTime={formattedTime}
          formattedDate={formattedDate}
          isFloating={viewMode === 'floating'}
          onToggleFloat={() => switchViewMode('floating')}
          onEmergencyStop={handleEmergencyStop}
        />

        {/* 2-5. Main 4-Zone Body */}
        <div className="cyber-body">
          <SidebarNav activeNav={activeNav} onSelectNav={handleNavSelect} />

          <LeftInfoPanel
            health={health}
            onRunApp={() => handleNavSelect('apps')}
            onScanCode={() => handleExecuteGoal('BUGGY, find my Java projects', 'text')}
            onOpenChat={() => {
              refreshCompanionData();
              setIsChatOpen(true);
            }}
            onAutomate={() => handleExecuteGoal('BUGGY, clean up my Downloads folder', 'text')}
            onOpenPlan={() => {
              refreshCompanionData();
              setIsMemoryOpen(true);
            }}
            onOpenVoices={() => setIsVoiceStudioOpen(true)}
          />

          <main className="cyber-center-stage">
            <HolographicCore
              agentState={agentState}
              isListening={isListening}
              isSpeaking={isSpeaking}
              currentActionLabel={currentActionLabel}
              onCoreClick={toggleListening}
              audioAnalyser={activeAnalyser}
              paused={isWindowHidden}
            />

            <div className="cyber-hero-title-block">
              <div className="cyber-hero-wordmark">
                <span className="cyber-bracket">[</span>
                <span>BUGGY</span>
                <span className="cyber-bracket">]</span>
              </div>
              <div className="cyber-hero-subtitle">YOUR PERSONAL AI AGENT</div>
            </div>

            {/* Sophisticated Multi-Ring Holographic Projector Platform */}
            <div className="cyber-floor-platform" aria-hidden="true">
              <div className="cyber-floor-cone" />
              <div className="cyber-floor-disc" />
              <div className="cyber-floor-ring-outer" />
            </div>

            {/* Live AI Activity Indicator (Reflects Actual Internal & Tool State) */}
            <div className={`cyber-activity-indicator state-${aiCtx.aiState.toLowerCase()}`}>
              <span className="cyber-activity-dot" aria-hidden="true" />
              <span className="cyber-activity-state">{aiCtx.aiStatusText}</span>
              <span className="cyber-activity-sep" aria-hidden="true">•</span>
              <span className="cyber-activity-desc">{aiCtx.activityDescription}</span>
              {aiCtx.aiState === AI_STATES.ERROR && (
                <div className="cyber-activity-actions">
                  {aiCtx.errorInfo?.retryAction && (
                    <button
                      type="button"
                      className="cyber-activity-btn"
                      onClick={aiCtx.triggerRetry}
                      title="Retry failed action"
                    >
                      <RefreshCw size={11} /> Retry
                    </button>
                  )}
                  <button
                    type="button"
                    className="cyber-activity-btn dismiss"
                    onClick={() => {
                      setVoiceError(false);
                      setAgentState('IDLE');
                      aiCtx.clearError();
                    }}
                    title="Dismiss error"
                  >
                    <X size={11} />
                  </button>
                </div>
              )}
            </div>

            <div className="cyber-companion-bubble">
              {lastUserLine && (
                <div
                  style={{
                    fontSize: '10.5px',
                    color: 'var(--text-secondary)',
                    fontFamily: 'var(--holo-font-mono)',
                    marginBottom: 2,
                  }}
                >
                  YOU: &ldquo;{lastUserLine}&rdquo;
                </div>
              )}
              <div>
                {isListening && liveTranscript ? `"${liveTranscript}"` : statusMessage}
              </div>
              {learnedBadge && (
                <div
                  style={{
                    fontSize: '10.5px',
                    color: 'var(--status-success)',
                    marginTop: 3,
                    fontFamily: 'var(--holo-font-mono)',
                  }}
                >
                  {learnedBadge}
                </div>
              )}
            </div>

            <form className="cyber-inline-input-row" onSubmit={handleFormSubmit}>
              <button
                type="button"
                className={`cyber-inline-mic ${isListening ? 'active' : ''}`}
                onClick={toggleListening}
                title={isListening ? 'Listening... click to pause' : 'Activate microphone'}
              >
                {isListening ? <Mic size={14} /> : <MicOff size={14} />}
              </button>
              <input
                ref={inputRef}
                type="text"
                className="cyber-inline-input"
                placeholder="Talk to BUGGY like a friend or give an order..."
                value={inputText}
                onChange={(e) => setInputText(e.target.value)}
              />
              <button type="submit" className="cyber-inline-send" title="Send to BUGGY">
                <Send size={13} />
              </button>
            </form>
          </main>

          <RightInfoPanel
            backendOnline={backendOnline}
            ollamaOnline={Boolean(health?.ollama_online)}
            voiceInputSupported={speechSupported}
            companyMode={companyMode}
            shortDate={shortDate}
            activeTaskCount={activeTaskCount}
            projectFocusCount={lifeFocusCount + workspaceCount}
            chatTurnsCount={chatHistory.length}
            memoriesCount={reminderCount}
            specBars={specBars}
            isSpeaking={isSpeaking}
            hasSpokenMessage={Boolean(statusMessage)}
            onOpenTasks={() => setIsTaskHUDOpen(true)}
            onOpenMemory={() => {
              refreshCompanionData();
              setIsMemoryOpen(true);
            }}
            onOpenChat={() => {
              refreshCompanionData();
              setIsChatOpen(true);
            }}
            onPlayPauseVoice={handleSpeakStatus}
            onOpenVoiceStudio={() => setIsVoiceStudioOpen(true)}
          />
        </div>

        <BottomActionBar
          onTalkToBuggy={() => {
            toggleListening();
            inputRef.current?.focus();
          }}
          onOpenApps={() => handleNavSelect('apps')}
          onRunTask={() => handleNavSelect('tasks')}
          onCompanionChat={() => {
            refreshCompanionData();
            setIsChatOpen(true);
          }}
          onSystemControl={() => handleNavSelect('system')}
        />
      </div>

      {/* Holographic Drawers / Views */}
      <VoiceStudioModal
        isOpen={isVoiceStudioOpen}
        onClose={() => {
          setIsVoiceStudioOpen(false);
          setActiveNav('home');
        }}
        onVoiceSelected={() => refreshAgentState(false)}
        onPlayAudio={(blob) => playSynthesizedAudio(blob)}
      />

      <CompanionChatDrawer
        isOpen={isChatOpen}
        onClose={() => setIsChatOpen(false)}
        messages={chatHistory}
        onSendMessage={(msg) => handleExecuteGoal(msg, 'text')}
      />

      <MemoryProfileDrawer
        isOpen={isMemoryOpen}
        onClose={() => {
          setIsMemoryOpen(false);
          setActiveNav('home');
        }}
        memories={memories}
        onAddMemory={async (cat, key, val) => {
          await MemoryAPI.createMemory(cat, key, val);
          refreshCompanionData();
        }}
        onDeleteMemory={async (id) => {
          await MemoryAPI.deleteMemory(id);
          refreshCompanionData();
        }}
      />

      <TaskHUDDrawer
        isOpen={isTaskHUDOpen}
        onClose={() => {
          setIsTaskHUDOpen(false);
          setActiveNav('home');
        }}
        currentTask={currentTask}
        onCancelTask={async (tid) => {
          await TasksAPI.cancelTask(tid);
          refreshAgentState(false);
        }}
      />

      <DiagnosticsHUDDrawer
        isOpen={isDiagnosticsOpen}
        onClose={() => {
          setIsDiagnosticsOpen(false);
          setActiveNav('home');
        }}
        health={health}
      />

      <TerminalLogHUDDrawer
        isOpen={isTerminalLogOpen}
        onClose={() => {
          setIsTerminalLogOpen(false);
          setActiveNav('home');
        }}
        logs={logs}
      />

      <FilesDrawer
        isOpen={isFilesOpen}
        onClose={() => {
          setIsFilesOpen(false);
          setActiveNav('home');
        }}
        onRunGoal={(goal) => handleExecuteGoal(goal, 'text')}
        onActivityStart={(msg) => aiCtx.beginLocalAction(msg)}
        onActivitySuccess={(msg) => aiCtx.completeLocalAction(msg)}
        onActivityError={(msg, retryFn) => aiCtx.failLocalAction(msg, retryFn)}
      />

      <AppsDrawer
        isOpen={isAppsOpen}
        onClose={() => {
          setIsAppsOpen(false);
          setActiveNav('home');
        }}
        onActivityStart={(msg) => aiCtx.beginLocalAction(msg)}
        onActivitySuccess={(msg) => aiCtx.completeLocalAction(msg)}
        onActivityError={(msg, retryFn) => aiCtx.failLocalAction(msg, retryFn)}
      />

      <SettingsDrawer
        isOpen={isSettingsOpen}
        onClose={() => {
          setIsSettingsOpen(false);
          setActiveNav('home');
        }}
        companyMode={companyMode}
        onToggleCompanyMode={() => setCompanyMode((v) => !v)}
        health={health}
        onOpenVoiceStudio={() => setIsVoiceStudioOpen(true)}
      />

      <ApprovalDialog
        pendingApprovals={pendingApprovals}
        onDecision={async (taskId, approved) => {
          await ApprovalsAPI.decide(taskId, approved);
          refreshAgentState(false);
        }}
      />
    </div>
  );
};

const AgentDashboard = () => (
  <AIStateProvider>
    <AgentDashboardInner />
  </AIStateProvider>
);

export default AgentDashboard;
