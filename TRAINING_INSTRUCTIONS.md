# ASCQAA Training & Few-Shot Prompting Instructions

## Overview
ASCQAA uses a **Few-Shot Prompting** strategy to train the Qwen 2.5 Coder model on Axes Systems' specific cartographic standards without the need for expensive model fine-tuning. By injecting "Golden Examples" into the prompt context, we guide the AI to generate code that matches our exact coding style and logic requirements.

## Architecture
The system logic is contained in `backend/main.py` within the `generate_fix_code` function.

```python
def generate_fix_code(coord: tuple, gap: float) -> str:
    prompt = (
        f"A road segment ends at {coord}, which is {gap:.3f}m away from the nearest connector. "
        "Write a concise Shapely python snippet to extend this line to close the gap..."
    )
    # ...
```

## How to Add "Golden Examples" (Few-Shot Training)
To improve the AI's accuracy, you can add examples to the `messages` list sent to the OpenRouter API.

### Step 1: Identify a Frequent Error Pattern
Find a case where the AI currently struggles or produces generic code (e.g., complex intersection logic).

### Step 2: Write the "Golden Fix"
Manually write the perfect Shapely code snippet that resolves this specific error type.

### Step 3: Update `backend/main.py`
Modify the `messages` list in `generate_fix_code` to include this example as a "system-user-assistant" triplet or just adds to the context.

**Example Implementation:**

```python
    messages=[
        {"role": "system", "content": "You are a Python GIS expert specializing in Shapely geometry fixes."},
        
        # --- FEW-SHOT EXAMPLES START ---
        
        # Example 1: Simple Extension
        {"role": "user", "content": "A road segment ends at (10.0, 10.0), gap 0.3m. Extend line."},
        {"role": "assistant", "content": "from shapely.ops import snap\nfixed_line = snap(line, target_line, 0.5)"},
        
        # Example 2: Snap to Vertex
        {"role": "user", "content": "Dangle at (50.1, 20.2), close enough to vertex."},
        {"role": "assistant", "content": "new_coords = list(line.coords)\nnew_coords[-1] = (50.1, 20.25)\nfixed_line = LineString(new_coords)"},
        
        # --- FEW-SHOT EXAMPLES END ---
        
        {"role": "user", "content": prompt}
    ]
```

## Best Practices
1.  **Diversity**: Provide examples for different types of errors (dangles, overshoots, undershoots).
2.  **Conciseness**: Keep example responses short and executable. The AI mimics length.
3.  **Comments**: If you want the AI to comment its code, include comments in your examples.

## Testing
After adding examples, restart the backend (`uvicorn main:app --reload`) and re-analyze `streets_xgen.wkt` to verify that the generated code now follows the new pattern.
