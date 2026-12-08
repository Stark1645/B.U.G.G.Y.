import React, { useState } from 'react';
import { Mic, MicOff, Send } from 'lucide-react';

const CyberCommandBar = ({ isListening, onToggleMic, onSubmitCommand }) => {
  const [inputVal, setInputVal] = useState('');

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!inputVal.trim()) return;
    if (onSubmitCommand) {
      onSubmitCommand(inputVal.trim());
    }
    setInputVal('');
  };

  return (
    <div className="holo-bottom-bar">
      <form className="holo-input-container" onSubmit={handleSubmit}>
        <button
          type="button"
          className={`holo-mic-btn ${isListening ? 'active' : ''}`}
          onClick={onToggleMic}
          title={isListening ? 'Listening... click to pause' : 'Activate voice interface'}
        >
          {isListening ? <Mic size={20} /> : <MicOff size={20} />}
        </button>

        <input
          type="text"
          className="holo-input"
          placeholder="Talk to BUGGY, share what's on your mind, or give an order..."
          value={inputVal}
          onChange={(e) => setInputVal(e.target.value)}
        />

        <button type="submit" className="holo-send-btn" title="Transmit to BUGGY">
          <Send size={18} />
        </button>
      </form>
    </div>
  );
};

export default CyberCommandBar;
