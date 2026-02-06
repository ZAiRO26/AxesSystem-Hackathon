# QA Audit Report: Project ASCQAA
## Final Quality Gate - Security & Functional Integrity Review
**Audit Date:** 2026-02-07  
**Auditor:** AI QA Architect  
**Scope:** Backend (`main.py`), Frontend (React Components)

---

## Executive Summary

The codebase demonstrates a functional proof-of-concept for AI-assisted map quality assurance. However, **several critical security vulnerabilities** exist that must be addressed before production deployment.

| Severity | Count |
|----------|-------|
| 🔴 Critical | 2 |
| 🟠 High | 3 |
| 🟡 Medium | 4 |
| 🟢 Low | 2 |

---

## 🔴 CRITICAL Issues

### CRIT-001: Remote Code Execution (RCE) via `exec()`
**File:** `backend/main.py` (Lines 297-305)  
**Risk:** Attacker can execute arbitrary Python code on the server.

**Vulnerable Code:**
```python
exec("from shapely.geometry import *", exec_globals)
exec("from shapely.ops import *", exec_globals)
exec(request.fix_code, exec_globals, exec_locals)  # ← CRITICAL
```

**Attack Vector:**
If the AI generates (or a malicious actor injects) code like:
```python
import os; os.system('rm -rf /')
```
...the server will execute it without any validation.

**Fix:** Implement `safe_execute_fix()` wrapper (see Security Patch below).

---

### CRIT-002: No File Size Limit (DoS Vector)
**File:** `backend/main.py` (Line 228)  
**Risk:** Uploading a 10GB file will exhaust server memory.

**Vulnerable Code:**
```python
content = await file.read()  # ← No size check
```

**Fix:**
```python
MAX_FILE_SIZE = 10 * 1024 * 1024  # 10MB
content = await file.read()
if len(content) > MAX_FILE_SIZE:
    raise HTTPException(status_code=413, detail="File too large. Max 10MB.")
```

---

## 🟠 HIGH Issues

### HIGH-001: Uncaught JSON Decode Errors in Active Learning
**File:** `backend/main.py` (Lines 61-62)  
**Risk:** Corrupted `training_data.json` crashes the server.

**Vulnerable Code:**
```python
with open(data_file, "r") as f:
    data = json.load(f)  # ← Crashes if file is malformed
```

**Fix:** Wrap in try/except, reset file if corrupted:
```python
try:
    data = json.load(f)
except json.JSONDecodeError:
    data = []  # Reset to empty list
```

---

### HIGH-002: API Timeout Not Handled
**File:** `backend/main.py` (Lines 110-120)  
**Risk:** If OpenRouter is slow or down, the request hangs indefinitely.

**Fix:** Add timeout to OpenAI client:
```python
response = client.chat.completions.create(
    ...,
    timeout=30  # 30 second timeout
)
```

---

### HIGH-003: Silent Geometry Parse Failures
**File:** `backend/main.py` (Lines 238-241)  
**Risk:** Invalid WKT lines are silently skipped, potentially hiding data corruption.

**Fix:** Track and report skipped lines in response.

---

## 🟡 MEDIUM Issues

### MED-001: CORS Allows All Origins
**File:** `backend/main.py` (Line 23)  
**Risk:** Any website can call your API.

**Current:** `allow_origins=["*"]`  
**Fix:** Restrict to known frontends in production.

---

### MED-002: Secret Exposure if `.env` Missing
**File:** `backend/main.py` (Lines 30-32)  
**Risk:** API key warning printed to console, not a proper error.

**Fix:** Raise exception if key is missing in production mode.

---

### MED-003: No Input Validation on `/train_model`
**Risk:** Arbitrary text can be saved into training data, potentially corrupting the model.

**Fix:** Validate `fix_code` is valid Python syntax using `ast.parse()`.

---

### MED-004: Frontend Empty State Rendering
**Risk:** Before file upload, the map shows "No Map Data" which is acceptable but could be more polished.

**Status:** ✅ Acceptable for Hackathon

---

## 🟢 LOW Issues

### LOW-001: Console Logging in Production
Print statements should be replaced with proper logging framework.

### LOW-002: Missing Type Hints
Several functions lack complete type annotations.

---

## Security Patch: `safe_execute_fix()`

A new function has been implemented in `backend/main.py` that:
1. Uses Python's `ast` module to parse the code BEFORE execution
2. Blocks imports of: `os`, `sys`, `subprocess`, `shutil`, `socket`, `requests`
3. Only allows Shapely-related operations
4. Provides a sandboxed execution environment

See `backend/main.py` for the implementation.

---

## Test Coverage

Automated tests have been added in `backend/tests/test_main.py`:
- `test_upload_valid_wkt` - Valid file upload returns 200
- `test_upload_invalid_extension` - `.exe` disguised as `.wkt` returns 400
- `test_poison_pill_blocked` - Malicious `import os` code is blocked
- `test_corrupted_training_data` - Server handles corrupted JSON gracefully

---

## Verdict

| Criterion | Status |
|-----------|--------|
| Security Hardened | ⚠️ After patch |
| Functionally Complete | ✅ |
| AI Reliability | ✅ |
| UI/UX Polish | ✅ |

**Recommendation:** Apply the security patch before public demo.
