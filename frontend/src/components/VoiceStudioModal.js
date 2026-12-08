import React, { useState, useEffect } from 'react';
import { Volume2, Play, Check, Sliders, X, Sparkles, Mic, Cloud, HardDrive } from 'lucide-react';
import { VoiceAPI } from '../services/api';

const VoiceStudioModal = ({ isOpen, onClose, onVoiceSelected, onPlayAudio }) => {
  const [catalog, setCatalog] = useState([]);
  const [currentVoiceId, setCurrentVoiceId] = useState('en-US-ChristopherNeural');
  const [testSentence, setTestSentence] = useState('At your service, boss. Systems fully operational.');
  const [speed, setSpeed] = useState(1.0);
  const [pitch, setPitch] = useState(1.0);
  const [loadingVoiceId, setLoadingVoiceId] = useState(null);
  const [statusNotice, setStatusNotice] = useState('');

  const loadCatalog = async () => {
    try {
      const data = await VoiceAPI.getCatalog();
      setCatalog(data.catalog || []);
      if (data.current_voice_id) {
        setCurrentVoiceId(data.current_voice_id);
      }
    } catch (e) {
      console.error('Failed to load voice catalog:', e);
    }
  };

  useEffect(() => {
    if (isOpen) {
      loadCatalog();
    }
  }, [isOpen]);

  if (!isOpen) return null;

  const handlePreviewVoice = async (voiceId) => {
    setLoadingVoiceId(voiceId);
    setStatusNotice(`Synthesizing preview with ${voiceId}...`);
    try {
      const blob = await VoiceAPI.previewAudioBlob(testSentence, voiceId, speed, pitch);
      if (blob && blob.size > 0) {
        if (onPlayAudio) {
          onPlayAudio(blob);
        } else {
          const audioUrl = URL.createObjectURL(blob);
          const audio = new Audio(audioUrl);
          audio.play();
        }
        setStatusNotice('Playing preview.');
      } else {
        setStatusNotice('Preview synthesis completed via local speech.');
      }
    } catch (e) {
      console.error('Preview error:', e);
      setStatusNotice('Error generating voice preview.');
    } finally {
      setLoadingVoiceId(null);
    }
  };

  const handleSelectVoice = async (voiceId) => {
    try {
      await VoiceAPI.selectVoice(voiceId);
      setCurrentVoiceId(voiceId);
      setStatusNotice(`Active voice updated to: ${voiceId}`);
      if (onVoiceSelected) onVoiceSelected(voiceId);
    } catch (e) {
      console.error('Failed to select voice:', e);
      setStatusNotice('Failed to update active voice.');
    }
  };

  return (
    <div className="holo-modal-overlay" onClick={onClose}>
      <div className="holo-modal-window" onClick={(e) => e.stopPropagation()}>
        {/* Header */}
        <div className="holo-modal-header">
          <h2 className="holo-modal-title">
            <Volume2 size={20} color="var(--holo-cyan)" />
            VOICE STUDIO — AI SYNTHESIZER MATRIX
          </h2>
          <button className="holo-modal-close" onClick={onClose}>
            <X size={20} />
          </button>
        </div>

        {/* Content */}
        <div className="holo-modal-content">
          {/* Comparison Sentence & Controls */}
          <div style={{
            background: 'rgba(6, 12, 32, 0.8)',
            border: '1px solid rgba(0, 242, 254, 0.3)',
            borderRadius: '12px',
            padding: '16px',
            marginBottom: '20px'
          }}>
            <div style={{ fontSize: '13px', fontWeight: 600, color: 'var(--holo-cyan)', marginBottom: 8, display: 'flex', alignItems: 'center', gap: 6 }}>
              <Sliders size={14} /> VOICE COMPARISON TEST BENCH
            </div>
            
            <div style={{ display: 'flex', gap: 12, marginBottom: 12 }}>
              <input
                type="text"
                value={testSentence}
                onChange={(e) => setTestSentence(e.target.value)}
                placeholder="Enter comparison sentence..."
                style={{
                  flex: 1,
                  background: 'rgba(13, 24, 54, 0.9)',
                  border: '1px solid rgba(0, 242, 254, 0.3)',
                  borderRadius: '8px',
                  padding: '8px 14px',
                  color: '#ffffff',
                  fontSize: '13px',
                  outline: 'none'
                }}
              />
            </div>

            <div style={{ display: 'flex', gap: 24, alignItems: 'center', fontSize: '12px', color: '#94a3b8' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <span>Speaking Rate ({speed}x):</span>
                <input
                  type="range"
                  min="0.5"
                  max="1.5"
                  step="0.05"
                  value={speed}
                  onChange={(e) => setSpeed(parseFloat(e.target.value))}
                />
              </div>

              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <span>Pitch Offset ({pitch}x):</span>
                <input
                  type="range"
                  min="0.8"
                  max="1.2"
                  step="0.05"
                  value={pitch}
                  onChange={(e) => setPitch(parseFloat(e.target.value))}
                />
              </div>

              {statusNotice && (
                <div style={{ color: 'var(--holo-cyan)', marginLeft: 'auto', fontFamily: 'var(--holo-font-mono)' }}>
                  {statusNotice}
                </div>
              )}
            </div>
          </div>

          {/* Voice Cards Grid */}
          <div className="voice-grid">
            {catalog.map((voice) => {
              const isSelected = voice.id === currentVoiceId;
              const isLoading = loadingVoiceId === voice.id;
              const isCloud = voice.type.includes('Cloud') || voice.type.includes('API');

              return (
                <div key={voice.id} className={`voice-card ${isSelected ? 'selected' : ''}`}>
                  {isSelected && <span className="voice-badge-active">ACTIVE</span>}

                  <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                    {isCloud ? <Cloud size={14} color="var(--holo-cyan)" /> : <HardDrive size={14} color="#a855f7" />}
                    <span className="voice-type-badge">{voice.type}</span>
                  </div>

                  <div style={{ fontWeight: 700, fontSize: '15px', color: '#ffffff' }}>
                    {voice.name}
                  </div>

                  <div style={{ fontSize: '12px', color: 'var(--holo-cyan-intense)', fontFamily: 'var(--holo-font-mono)' }}>
                    {voice.locale} • {voice.gender} • {voice.accent}
                  </div>

                  <div style={{ fontSize: '12px', color: '#94a3b8', lineHeight: 1.4, flex: 1 }}>
                    {voice.description}
                  </div>

                  <div style={{ display: 'flex', gap: 8, marginTop: 8 }}>
                    <button
                      className="voice-play-btn"
                      onClick={() => handlePreviewVoice(voice.id)}
                      disabled={isLoading}
                      style={{ flex: 1 }}
                    >
                      <Play size={13} /> {isLoading ? 'Generating...' : 'Listen Preview'}
                    </button>

                    {!isSelected && (
                      <button
                        className="voice-select-btn"
                        onClick={() => handleSelectVoice(voice.id)}
                      >
                        Set Active
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
};

export default VoiceStudioModal;
