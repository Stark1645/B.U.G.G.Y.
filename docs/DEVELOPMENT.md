# B.U.G.G.Y. Development Guide

---

## 1. Prerequisites
- **OS**: Windows 11
- **Python**: 3.10+ (Tested on Python 3.14)
- **Node.js**: v18+ (Tested on Node.js v24 & npm 11)
- **Ollama**: Local Ollama server with `qwen3:4b` model located at `E:\OllamaModels`

---

## 2. Environment Setup

### 2.1 Backend Setup
```powershell
# From project root E:\B.U.G.G.Y
python -m pip install -r requirements.txt
```

### 2.2 Frontend Setup
```powershell
# Install Webpack & React dependencies
npm.cmd install
```

---

## 3. Running the Test Suite
All unit, security, tool, memory, and acceptance tests can be executed with `pytest`:

```powershell
# Run all unit tests
python -m pytest backend/tests

# Run end-to-end integration acceptance tests
python -m pytest tests/integration/test_acceptance.py
```

---

## 4. Starting the System
1. **Ensure Ollama is running**:
   ```powershell
   ollama serve
   ```
2. **Start BUGGY Agent Backend**:
   ```powershell
   python -m uvicorn backend.app.main:app --host 127.0.0.1 --port 8000 --reload
   ```
3. **Start Command Centre Frontend**:
   ```powershell
   npm.cmd start
   ```
   Open `http://localhost:3000` in your web browser.
