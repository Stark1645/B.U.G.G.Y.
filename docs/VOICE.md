# B.U.G.G.Y. Voice System Architecture

---

## 1. Overview
BUGGY features a dual-layer natural voice architecture:
1. **Edge Neural Cloud Voices**: Free, hyper-realistic neural speech synthesis powered by Microsoft Edge's natural voices (e.g., `en-US-ChristopherNeural` JARVIS-style, `en-GB-RyanNeural`, `en-US-JennyNeural` FRIDAY-style, `ta-IN-ValluvarNeural` for Tamil). No subscription or API keys required.
2. **Third-Party AI Providers (Configurable)**: Native backend hooks for ElevenLabs and Cartesia with API key authentication.
3. **Local Offline Fallback**: Windows SAPI5 (`Microsoft Zira Desktop`) when offline.
4. **Voice Studio**: Complete holographic UI for browsing voices, adjusting speed/pitch, previewing comparison sentences, and saving selected voice to persistent SQLite memory.

---

## 2. Voice Pipeline Workflow

```
USER SPEECH (Microphone)
       │
       ▼
WAKE-WORD DETECTION ("Hey BUGGY" / "BUGGY")
       │
       ▼
SPEECH-TO-TEXT (Web Speech API / Native Transcription)
       │
       ▼
INTENT UNDERSTANDING ENGINE
       │
       ▼
AGENT ORCHESTRATION & TOOL EXECUTION
       │
       ▼
TEXT-TO-SPEECH (Windows SAPI5 "Microsoft Zira Desktop" / Web Speech Synthesis)
       │
       ▼
SPOKEN RESPONSE & VERIFICATION REPORT
```

---

## 3. Multilingual Intent Support
BUGGY supports:
1. **English**: Direct operational commands ("Open Notepad", "Inspect Downloads", "Find Java projects").
2. **Tamil & Thanglish**: Conversational and operational directives:
   - "Downloads folder clean pannu" -> Inspects and previews folder organization.
   - "Notepad open pannunga" -> Launches Notepad.
   - "Java projects enga irukku paaru" -> Scans for Java workspaces.
   - "Niruthi / Stop / Cancel" -> Triggers immediate task cancellation.

---

## 4. Voice Controls & Indicators
The Command Centre frontend features:
- **Central Voice Orb**: Visual pulsing sphere indicating listening state.
- **Waveform Animation**: Real-time feedback during voice input.
- **Speaking Indicator**: Color-shifted purple aura during speech synthesis.
- **Microphone Mute / Unmute**: Instant toggle control.
