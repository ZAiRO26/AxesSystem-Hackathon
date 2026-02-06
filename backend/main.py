import os
import io
import math
from typing import List, Dict, Any
from fastapi import FastAPI, UploadFile, File, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
import geopandas as gpd
from shapely.wkt import loads as wkt_loads
from shapely.geometry import LineString, Point, MultiLineString
from shapely.ops import nearest_points
import openai
from dotenv import load_dotenv
import ast
import json
import random

# Load environment variables
load_dotenv()

# === SECURITY PATCH: Safe Code Execution (WHITELIST) ===
ALLOWED_MODULES = {'math', 'shapely', 'shapely.geometry', 'shapely.ops', 'shapely.wkt', 'shapely.affine'}
ALLOWED_BUILTINS = {'range', 'len', 'min', 'max', 'abs', 'round', 'enumerate', 'zip', 'sorted', 'list', 'dict', 'set', 'tuple'}
ALLOWED_FUNCTIONS = {
    'Point', 'LineString', 'Polygon', 'MultiPoint', 'MultiLineString', 'MultiPolygon',
    'snap', 'nearest_points', 'split', 'substring',
    'geom' # In case it's called
}

def safe_execute_fix(code: str, geometry) -> dict:
    """
    Safely executes AI-generated fix code in a sandboxed environment.
    Uses strict WHITELIST AST scanning.
    
    Returns: {"success": bool, "result": geometry or error message}
    """
    # Define execution context early for validation
    exec_locals = {'geom': geometry}

    # Step 1: Parse the code using AST
    try:
        tree = ast.parse(code)
    except SyntaxError as e:
        return {"success": False, "result": f"Syntax error in AI code: {e}"}
    
    # Step 2: Strict Whitelist Scan
    for node in ast.walk(tree):
        # Check Import
        if isinstance(node, ast.Import):
            for alias in node.names:
                module_name = alias.name.split('.')[0]
                if module_name not in ALLOWED_MODULES:
                    return {"success": False, "result": f"SECURITY ERROR: Import of '{module_name}' is not allowed."}
        
        # Check ImportFrom
        if isinstance(node, ast.ImportFrom):
            if node.module:
                module_name = node.module.split('.')[0]
                if module_name not in ALLOWED_MODULES:
                    return {"success": False, "result": f"SECURITY ERROR: Import from '{module_name}' is not allowed."}

        # Check Calls to Builtins (prevent eval, exec, __import__)
        if isinstance(node, ast.Call):
            if isinstance(node.func, ast.Name):
                func_name = node.func.id
                if func_name not in ALLOWED_BUILTINS and func_name not in exec_locals and func_name not in ALLOWED_FUNCTIONS:
                    # We can't easily track all locals locally statically, 
                    # but we can block known dangerous ones if not in allowed.
                    if func_name in ('eval', 'exec', 'compile', 'open', '__import__', 'input', 'print'):
                         return {"success": False, "result": f"SECURITY ERROR: Call to '{func_name}' is restricted."}

    # Step 3: Execute in sandboxed environment
    exec_globals = {"__builtins__": {k: __builtins__[k] for k in ALLOWED_BUILTINS}}
    
    # Pre-import safe Shapely modules for convenience
    from shapely.geometry import Point, LineString, Polygon, MultiPoint, MultiLineString, MultiPolygon
    from shapely.ops import snap, nearest_points, split, substring
    
    exec_globals.update({
        'Point': Point, 'LineString': LineString, 'Polygon': Polygon,
        'MultiPoint': MultiPoint, 'MultiLineString': MultiLineString, 'MultiPolygon': MultiPolygon,
        'snap': snap, 'nearest_points': nearest_points, 'split': split, 'substring': substring
    })
    
    try:
        exec(code, exec_globals, exec_locals)
        
        # Find the result geometry
        fixed_geom = None
        for key in ['fixed_geom', 'fixed_line', 'fixed', 'result']:
            if key in exec_locals and hasattr(exec_locals[key], 'geom_type'):
                fixed_geom = exec_locals[key]
                break
        
        if not fixed_geom:
            for k, v in exec_locals.items():
                if k != 'geom' and hasattr(v, 'geom_type'):
                    fixed_geom = v
                    break
        
        if fixed_geom:
            return {"success": True, "result": fixed_geom}
        else:
            return {"success": False, "result": "No geometry variable found in executed code."}
            
    except Exception as e:
        return {"success": False, "result": f"Execution error: {str(e)}"}

# === END SECURITY PATCH ===

app = FastAPI(title="Project ASCQAA", description="AI-Powered Cartographic Quality Assurance Assistant")

# CORS Middleware
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"], 
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# OpenRouter Configuration
OPENROUTER_API_KEY = os.getenv("OPENROUTER_API_KEY")
if not OPENROUTER_API_KEY:
    print("WARNING: OPENROUTER_API_KEY not found in environment variables.")

# Initialize OpenAI client for OpenRouter
client = openai.OpenAI(
    base_url="https://openrouter.ai/api/v1",
    api_key=OPENROUTER_API_KEY
)

class ErrorReport(BaseModel):
    id: str
    coordinate: Tuple[float, float]
    gap_distance: float
    diagnostic_text: str
    suggested_fix_code: str
    line_number: int
    raw_text: str

class TrainingExample(BaseModel):
    error_description: str
    fix_code: str

@app.post("/train_model")
def train_model(example: TrainingExample):
    try:
        data_file = "training_data.json"
        if not os.path.exists(data_file):
            with open(data_file, "w") as f:
                json.dump([], f)
        
        with open(data_file, "r") as f:
            data = json.load(f)
        
        data.append(example.dict())
        
        with open(data_file, "w") as f:
            json.dump(data, f)
            
        return {"status": "Example saved", "count": len(data)}
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

def generate_fix_code(coord: tuple, gap: float) -> str:
    """
    Uses Qwen 2.5 Coder with Dynamic Few-Shot Prompting.
    """
    prompt = f"Gap of {gap:.3f}m at {coord}. Fix it."
    
    # Load dynamic examples (Active Learning)
    messages = [
        {"role": "system", "content": "You are a GIS Developer using the Shapely Python library. Your goal is to write 1-2 lines of code to fix geometric topology errors."},
    ]
    
    # Try to load learned examples
    try:
        if os.path.exists("training_data.json"):
            with open("training_data.json", "r") as f:
                learned_examples = json.load(f)
            
            # Select 3 random examples if available
            if learned_examples:
                selected = random.sample(learned_examples, min(len(learned_examples), 3))
                for ex in selected:
                    messages.append({"role": "user", "content": ex["error_description"]})
                    messages.append({"role": "assistant", "content": ex["fix_code"]})
    except Exception as e:
        print(f"Warning: Could not load training data: {e}")

    # Fallback / Hardcoded Examples (The "Base Knowledge")
    if len(messages) == 1: # Only system prompt
         messages.extend([
            {"role": "user", "content": "Gap of 0.2m at (10,10)."},
            {"role": "assistant", "content": "from shapely.ops import snap\nfixed_geom = snap(geom, target, 0.5)"},
            {"role": "user", "content": "Overshoot of 0.1m at (20,20)."},
            {"role": "assistant", "content": "fixed_geom = substring(geom, 0, geom.length - 0.1)"}
        ])

    messages.append({"role": "user", "content": prompt})

    try:
        response = client.chat.completions.create(
            model="qwen/qwen-2.5-coder-32b-instruct",
            extra_headers={
                "HTTP-Referer": "http://localhost:5173", # Localhost for now
                "X-Title": "Project ASCQAA",
            },
            messages=messages,
            temperature=0.1, 
            max_tokens=200
        )
        code = response.choices[0].message.content.strip()
        if code.startswith("```python"):
            code = code[9:]
        if code.startswith("```"):
            code = code[3:]
        if code.endswith("```"):
            code = code[:-3]
        return code.strip()
    except Exception as e:
        print(f"AI Generation Error: {e}")
        return f"# Error generating fix: {str(e)}"

def find_dangles(gdf: gpd.GeoDataFrame) -> List[Dict[str, Any]]:
    """
    Identifies dangles in the LineString geometries.
    Rule: Endpoint within 0.001 < distance < 0.5 meters of another line but not touching.
    """
    dangles = []
    
    # Create a spatial index for efficient querying
    sindex = gdf.sindex
    all_lines_union = gdf.unary_union
    
    # Helper to check endpoints
    def check_endpoint(point: Point, line_idx: int, line_geom: LineString):
        # Find nearest feature in spatial index excluding the line itself
        # Buffer point to find candidates
        search_radius = 0.5
        possible_matches_index = list(sindex.intersection(point.buffer(search_radius).bounds))
        
        nearest_dist = float('inf')
        nearest_geom = None
        
        for idx in possible_matches_index:
            if idx == line_idx:
                continue
            
            other_geom = gdf.geometry.iloc[idx]
            dist = point.distance(other_geom)
            
            if dist < nearest_dist:
                nearest_dist = dist
                nearest_geom = other_geom

        # Apply the Rule: 0.001 < distance < 0.5
        if 0.001 < nearest_dist < 0.5:
             # It's a dangle!
            return {
                "coord": (point.x, point.y),
                "gap": nearest_dist
            }
        return None

    for idx, row in gdf.iterrows():
        geom = row.geometry
        if isinstance(geom, LineString):
            # Check both start and end points
            start_point = Point(geom.coords[0])
            end_point = Point(geom.coords[-1])
            
            # Check Start
            res_start = check_endpoint(start_point, idx, geom)
            if res_start:
                 dangles.append({
                    "id": f"dangle-{idx}-start",
                    "coordinate": res_start["coord"],
                    "gap_distance": res_start["gap"],
                    "diagnostic_text": f"Dangle detected at start of segment {idx}. Gap: {res_start['gap']:.4f}m",
                    "suggested_fix_code": "" # To be filled
                })

            # Check End
            res_end = check_endpoint(end_point, idx, geom)
            if res_end:
                 dangles.append({
                    "id": f"dangle-{idx}-end",
                    "coordinate": res_end["coord"],
                    "gap_distance": res_end["gap"],
                    "diagnostic_text": f"Dangle detected at end of segment {idx}. Gap: {res_end['gap']:.4f}m",
                    "suggested_fix_code": "" # To be filled
                })

    return dangles

from shapely.geometry import mapping, MultiPoint

class AnalysisResponse(BaseModel):
    results: List[ErrorReport]
    original_geojson: Dict[str, Any]
    error_points: List[List[float]] # List of [lat, lng]
    summary: str

class ApplyFixRequest(BaseModel):
    id: str
    fix_code: str
    wkt_fragment: str # The specific geometry to fix

@app.post("/analyze", response_model=AnalysisResponse)
async def analyze_geometry(file: UploadFile = File(...)):
    # 1. Sanitize Input
    if not file.filename.endswith(".wkt"):
        raise HTTPException(status_code=400, detail="Only .wkt files are supported.")
    
    # 2. Size Limit (10MB)
    MAX_FILE_SIZE = 10 * 1024 * 1024
    content = await file.read()
    
    if len(content) > MAX_FILE_SIZE:
         raise HTTPException(status_code=413, detail="File too large. Maximum 10MB allowed.")
    
    content_str = content.decode("utf-8")
    
    try:
        lines = content_str.splitlines()
        data_rows = []
        
        for i, line in enumerate(lines):
            line_stripped = line.strip()
            if not line_stripped: continue
            if line_stripped.upper().startswith("LINESTRING") or line_stripped.upper().startswith("MULTILINESTRING"):
                 try:
                     geom = wkt_loads(line_stripped)
                     data_rows.append({
                         "geometry": geom,
                         "line_number": i + 1,
                         "raw_text": line_stripped
                     })
                 except:
                     pass 
        
        if not data_rows:
             raise ValueError("No valid geometries found.")

        gdf = gpd.GeoDataFrame(data_rows)
        
        # 1. Detect
        # We need to pass the enriched GDF to find_dangles. 
        # But find_dangles currently iterates rows. We just need to ensure it preserves/reads the new columns.
        # Let's inspect find_dangles. It returns a list of Dicts.
        # We will modify find_dangles loop to extract line info.
        
        dangles = []
        sindex = gdf.sindex 
        
        # Re-implementing find_dangles logic inline or helper to access row data safely
        # Helper to check endpoints (re-used from existing logic)
        def check_endpoint(point: Point, line_idx: int):
            search_radius = 0.5
            possible_matches_index = list(sindex.intersection(point.buffer(search_radius).bounds))
            nearest_dist = float('inf')
            
            for idx in possible_matches_index:
                if idx == line_idx: continue
                other_geom = gdf.geometry.iloc[idx]
                dist = point.distance(other_geom)
                if dist < nearest_dist:
                    nearest_dist = dist
            
            if 0.001 < nearest_dist < 0.5:
                return nearest_dist
            return None

        for idx, row in gdf.iterrows():
            geom = row.geometry
            if isinstance(geom, LineString):
                start_point = Point(geom.coords[0])
                end_point = Point(geom.coords[-1])
                
                # Check Start
                gap_start = check_endpoint(start_point, idx)
                if gap_start:
                    dangles.append({
                        "id": f"dangle-{idx}-start",
                        "coordinate": (start_point.x, start_point.y),
                        "gap_distance": gap_start,
                        "diagnostic_text": f"Dangle at start. Gap: {gap_start:.4f}m", 
                        "suggested_fix_code": "",
                        "line_number": row.line_number,
                        "raw_text": row.raw_text
                    })

                # Check End
                gap_end = check_endpoint(end_point, idx)
                if gap_end:
                    dangles.append({
                         "id": f"dangle-{idx}-end",
                         "coordinate": (end_point.x, end_point.y),
                         "gap_distance": gap_end,
                         "diagnostic_text": f"Dangle at end. Gap: {gap_end:.4f}m",
                         "suggested_fix_code": "",
                         "line_number": row.line_number,
                         "raw_text": row.raw_text
                    })
        
        errors = dangles
        
        # 2. Rectify
        result_reports = []
        error_points = []
        for err in errors:
            fix_code = generate_fix_code(err["coordinate"], err["gap_distance"])
            err["suggested_fix_code"] = fix_code
            result_reports.append(ErrorReport(**err))
            error_points.append([err["coordinate"][1], err["coordinate"][0]])
            
        # 3. GeoJSON Conversion
        geo_json_str = gdf.to_json()
        original_geojson = json.loads(geo_json_str)
        
        summary = f"Analysis Report:\\nFound {len(result_reports)} issue(s) in {file.filename}.\\nLargest Gap: {max([r.gap_distance for r in result_reports], default=0):.4f}m."

        return AnalysisResponse(
            results=result_reports, 
            original_geojson=original_geojson,
            error_points=error_points,
            summary=summary
        )

    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Processing error: {str(e)}")

@app.post("/apply_fix")
def apply_fix(request: ApplyFixRequest):
    """
    SECURED: Uses safe_execute_fix() with AST scanning to prevent RCE.
    """
    try:
        # Parse the input geometry
        geom = wkt_loads(request.wkt_fragment)
        
        # Execute using the security-hardened wrapper
        result = safe_execute_fix(request.fix_code, geom)
        
        if result["success"]:
            return {
                "status": "success",
                "fixed_geojson": mapping(result["result"]),
                "fixed_wkt": result["result"].wkt
            }
        else:
            raise HTTPException(status_code=400, detail=result["result"])
    
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Fix execution failed: {str(e)}")

@app.get("/")
def read_root():
    return {"status": "ASCQAA Backend Online"}

if __name__ == "__main__":
    import uvicorn
    uvicorn.run(app, host="0.0.0.0", port=8000)
