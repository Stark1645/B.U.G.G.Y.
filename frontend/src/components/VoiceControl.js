import React, { useState, useEffect, useRef } from 'react';
import { Mic, MicOff, Volume2, VolumeX, Send, Sparkles } from 'lucide-react';
import { AgentAPI, VoiceAPI } from '../services/api';

const VoiceControl = ({ onGoalSubmitted, activeTaskState }) => {
  const [isListening, setIsListening] = useState(false);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [transcript, setTranscript] = useState('');
  const [commandText, setCommandText] = useState('');
  const [statusMessage, setStatusMessage] = useState('VOICE STANDBY — CLICK OR SAY "HEY BUGGY"');
  const recognitionRef = useRef(null);

  // Initialize Web Speech API
  useEffect(() => {
    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (SpeechRecognition) {
      const recognition = new SpeechRecognition();
      recognition.continuous = true;
      recognition.interimResults = true;
      recognition.lang = 'en-US';

      recognition.onstart = () => {
        setIsListening(true);
        setStatusMessage('LISTENING TO BOSS...');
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
        setTranscript(currentText);

        if (final) {
          handleVoiceCommand(final);
        }
      };

      recognition.onerror = (event) => {
        console.warn('Speech recognition error:', event.error);
        if (event.error === 'not-allowed') {
          setStatusMessage('MIC ACCESS DENIED. USE KEYBOARD.');
        }
      };

      recognition.onend = () => {
        setIsListening(false);
        setStatusMessage('VOICE STANDBY');
      };

      recognitionRef.current = recognition;
    } else {
      setStatusMessage('SPEECH RECOGNITION NOT SUPPORTED IN BROWSER. USE KEYBOARD.');
    }

    return () => {
      if (recognitionRef.current) {
        recognitionRef.current.abort();
      }
    };
  }, []);

  const toggleListening = () => {
    if (!recognitionRef.current) return;
    if (isListening) {
      recognitionRef.current.stop();
    } else {
      try {
        recognitionRef.current.start();
      } catch (e) {
        console.error(e);
      }
    }
  };

  const handleVoiceCommand = async (spokenText) => {
    let cleanText = spokenText.trim();
    if (!cleanText) return;

    setStatusMessage('PROCESSING COMMAND...');
    try {
      const res = await AgentAPI.submitGoal(cleanText, 'voice');
      if (onGoalSubmitted) onGoalSubmitted(res);
      
      // Speak reply if available
      if (res.reply_speech && 'speechSynthesis' in window) {
        speakText(res.reply_speech);
      }
      setTranscript('');
    } catch (e) {
      console.error('Error submitting voice goal:', e);
      setStatusMessage('FAILED TO PROCESS COMMAND');
    }
  };

  const handleKeyboardSubmit = async (e) => {
    e.preventDefault();
    if (!commandText.trim()) return;

    const goal = commandText.trim();
    setCommandText('');
    setStatusMessage('EXECUTING TASK...');

    try {
      const res = await AgentAPI.submitGoal(goal, 'text');
      if (onGoalSubmitted) onGoalSubmitted(res);
      if (res.reply_speech && 'speechSynthesis' in window) {
        speakText(res.reply_speech);
      }
    } catch (e) {
      console.error('Error submitting goal:', e);
      setStatusMessage('EXECUTION ERROR');
    }
  };

  const speakText = (text) => {
    setIsSpeaking(true);
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.rate = 1.0;
    utterance.onend = () => setIsSpeaking(false);
    utterance.onerror = () => setIsSpeaking(false);
    window.speechSynthesis.speak(utterance);
  };

  return (
    <div className="glass-panel voice-panel">
      <div className="voice-status-text">
        <Sparkles size={14} style={{ display: 'inline', marginRight: 6 }} />
        {statusMessage}
      </div>

      <div className="voice-orb-container">
        <div className={`orb-ring ${isListening ? 'active' : ''}`} />
        <button
          className={`voice-orb ${isListening ? 'listening' : ''} ${isSpeaking ? 'speaking' : ''}`}
          onClick={toggleListening}
          title="Click to toggle voice listening"
        >
          {isListening ? <Mic size={36} /> : <MicOff size={34} />}
        </button>
      </div>

      <div className="voice-transcript">
        {transcript ? `"${transcript}"` : activeTaskState ? `Agent State: ${activeTaskState}` : 'Ready for your command, boss.'}
      </div>

      <form className="voice-input-fallback" onSubmit={handleKeyboardSubmit}>
        <input
          type="text"
          className="command-input"
          placeholder="Or type a command (e.g. 'BUGGY, open Notepad', 'Clean Downloads')..."
          value={commandText}
          onChange={(e) => setCommandText(e.target.value)}
        />
        <button type="submit" className="command-send-btn" title="Execute">
          <Send size={16} />
        </button>
      </form>
    </div>
  );
};

export default VoiceControl;
