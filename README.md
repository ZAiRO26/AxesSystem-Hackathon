# ASCQAA: Automated System for Cartographic QA Assistant

> **The "Auto-Correct" for Map Data.**

ASCQAA (Automated System for Cartographic Quality Assurance Assistant) is a high-performance, browser-based tool that revolutionizes map data validation. By fusing deterministic math with Generative AI, it automates the detection and **remediation** of geometric errors in vector map data.

## 🚀 The Elevator Pitch
Traditional GIS tools only *find* errors. ASCQAA *fixes* them.

Leveraging the **Qwen 2.5 Coder 32B** model, ASCQAA analyzes "Dangles" (connectivity gaps) in road networks and instantly generates the precise, executable Python code needed to close them. It lowers the barrier to entry for complex topological repairs, turning hours of manual work into seconds of automated processing.

## 🏗️ System Architecture

ASCQAA operates on a "Hybrid Intelligence" architecture:

```mermaid
graph TD
    User[User / Cartographer] -->|Drag & Drop .wkt| Frontend[React + Vite UI]
    Frontend -->|POST /analyze| Backend[FastAPI Server]
    Backend -->|Parse & Detect| Shapely[Shapely Geometry Engine]
    Shapely -->|Flag Dangles| Logic{Error Detected?}
    Logic -->|Yes| AI[Qwen 2.5 Coder AI]
    AI -->|Generate Fix Script| Backend
    Logic -->|No| Backend
    Backend -->|JSON Report| Frontend
    Frontend -->|Display Smart Card| User
```

## ✨ Key Feature: Generative Rectification

Most validators just say: `Error: Gap at (x,y)`.
**ASCQAA says:**
> "Gap of 0.3m detected. Here is the code to fix it:"

```python
from shapely.ops import snap
# AI-Generated Fix
fixed_geometry = snap(source_line, target_line, 0.5)
```

We use **Few-Shot Prompting** to ensure the AI understands the `shapely` library and writes professional, "Senior Developer" quality code every time.

## 🛠️ Setup Guide

Follow these steps to launch the system locally.

### Prerequisites
-   Python 3.8+
-   Node.js 18+
-   An OpenRouter API Key (configured in `backend/.env`)

### 1. Launch the Backend
```bash
cd backend
# Create virtual env (optional but recommended)
python -m venv venv
# Windows: venv\Scripts\activate | Mac/Linux: source venv/bin/activate

# Install dependencies
pip install -r requirements.txt

# Start the API Server
uvicorn main:app --reload
```
*Server will start at `http://localhost:8000`*

### 2. Launch the Frontend
```bash
cd frontend
# Install dependencies
npm install

# Start the Dev Server
npm run dev
```
*App will open at `http://localhost:5173`*

## 🧪 How to Test
1.  Open the web app.
2.  Drag and drop the provided `streets_xgen.wkt` file.
3.  Watch as the system identifies geometry errors and the AI writes the fix code in real-time.

---
*Built for the Axes Systems Hackathon 2026*
