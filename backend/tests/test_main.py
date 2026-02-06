"""
Project ASCQAA - Automated Test Suite
Tests for security, functional integrity, and edge cases.

Run with: pytest tests/test_main.py -v
"""

import pytest
from fastapi.testclient import TestClient
import sys
import os

# Add parent directory to path for imports
sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

from main import app, safe_execute_fix
from shapely.geometry import LineString

client = TestClient(app)


# ==================== SECURITY TESTS ====================

class TestSecurityHardening:
    """Tests for the security wrapper safe_execute_fix()"""
    
    def test_poison_pill_import_os_blocked(self):
        """CRITICAL: Ensure 'import os' is blocked"""
        malicious_code = "import os\nos.system('echo HACKED')"
        geom = LineString([(0, 0), (1, 1)])
        
        result = safe_execute_fix(malicious_code, geom)
        
        assert result["success"] == False
        assert "SECURITY ERROR" in result["result"]
        assert "os" in result["result"]
    
    def test_poison_pill_from_subprocess_blocked(self):
        """CRITICAL: Ensure 'from subprocess import' is blocked"""
        malicious_code = "from subprocess import call\ncall(['ls'])"
        geom = LineString([(0, 0), (1, 1)])
        
        result = safe_execute_fix(malicious_code, geom)
        
        assert result["success"] == False
        assert "SECURITY ERROR" in result["result"]
    
    def test_poison_pill_import_shutil_blocked(self):
        """Ensure shutil imports are blocked"""
        malicious_code = "import shutil\nshutil.rmtree('/tmp')"
        geom = LineString([(0, 0), (1, 1)])
        
        result = safe_execute_fix(malicious_code, geom)
        
        assert result["success"] == False
        assert "SECURITY ERROR" in result["result"]
    
    def test_poison_pill_eval_blocked(self):
        """Ensure eval() calls are blocked"""
        malicious_code = "result = eval('__import__(\"os\").system(\"echo HACKED\")')"
        geom = LineString([(0, 0), (1, 1)])
        
        result = safe_execute_fix(malicious_code, geom)
        
        assert result["success"] == False
        assert "SECURITY ERROR" in result["result"]
    
    def test_safe_shapely_code_allowed(self):
        """Ensure legitimate Shapely code works"""
        safe_code = "fixed_geom = LineString([(0, 0), (2, 2)])"
        geom = LineString([(0, 0), (1, 1)])
        
        result = safe_execute_fix(safe_code, geom)
        
        assert result["success"] == True
        assert hasattr(result["result"], 'geom_type')
        assert result["result"].geom_type == "LineString"
    
    def test_snap_function_allowed(self):
        """Ensure shapely.ops.snap is available"""
        safe_code = "fixed_geom = snap(geom, Point(1, 1), 0.5)"
        geom = LineString([(0, 0), (0.9, 0.9)])
        
        result = safe_execute_fix(safe_code, geom)
        
        # snap should work without errors
        assert result["success"] == True


# ==================== FILE UPLOAD TESTS ====================

class TestFileUpload:
    """Tests for the /analyze endpoint file validation"""
    
    def test_upload_valid_wkt(self):
        """Upload a valid WKT file - should return 200"""
        wkt_content = b"LINESTRING(0 0, 1 1, 2 2)\nLINESTRING(2 2.1, 3 3)"
        
        response = client.post(
            "/analyze",
            files={"file": ("test.wkt", wkt_content, "text/plain")}
        )
        
        assert response.status_code == 200
        data = response.json()
        assert "results" in data
        assert "original_geojson" in data
    
    def test_upload_invalid_extension(self):
        """Upload a file with wrong extension - should return 400"""
        exe_content = b"\x4d\x5a\x90\x00"  # PE header bytes
        
        response = client.post(
            "/analyze",
            files={"file": ("malware.exe", exe_content, "application/octet-stream")}
        )
        
        assert response.status_code == 400
        assert "Only .wkt files" in response.json()["detail"]
    
    def test_upload_disguised_malware(self):
        """Upload malicious binary disguised as .wkt - should handle gracefully"""
        malicious_content = b"\x4d\x5a\x90\x00FAKE_VIRUS_PAYLOAD"
        
        response = client.post(
            "/analyze",
            files={"file": ("fake.wkt", malicious_content, "text/plain")}
        )
        
        # Should either parse gracefully or return 500 with processing error
        # Should NOT crash the server
        assert response.status_code in [200, 500]
    
    def test_upload_empty_file(self):
        """Upload empty WKT file - should return error"""
        empty_content = b""
        
        response = client.post(
            "/analyze",
            files={"file": ("empty.wkt", empty_content, "text/plain")}
        )
        
        assert response.status_code == 500
        assert "No valid geometries" in response.json()["detail"] or "Processing error" in response.json()["detail"]


# ==================== FUNCTIONAL TESTS ====================

class TestFunctionalIntegrity:
    """Tests for core functionality"""
    
    def test_root_endpoint(self):
        """Test the health check endpoint"""
        response = client.get("/")
        
        assert response.status_code == 200
        assert response.json()["status"] == "ASCQAA Backend Online"
    
    def test_train_model_endpoint(self):
        """Test the training data submission"""
        response = client.post(
            "/train_model",
            json={
                "error_description": "Test gap at (0,0)",
                "fix_code": "fixed_geom = snap(geom, target, 0.5)"
            }
        )
        
        assert response.status_code == 200
        assert "Example saved" in response.json()["status"]
    
    def test_apply_fix_with_blocked_code(self):
        """Test /apply_fix endpoint rejects malicious code"""
        response = client.post(
            "/apply_fix",
            json={
                "id": "test-1",
                "fix_code": "import os\nos.system('echo HACKED')",
                "wkt_fragment": "LINESTRING(0 0, 1 1)"
            }
        )
        
        assert response.status_code == 400
        assert "SECURITY ERROR" in response.json()["detail"]
    
    def test_apply_fix_with_valid_code(self):
        """Test /apply_fix endpoint accepts valid Shapely code"""
        response = client.post(
            "/apply_fix",
            json={
                "id": "test-2",
                "fix_code": "fixed_geom = LineString([(0, 0), (1, 1)])",
                "wkt_fragment": "LINESTRING(0 0, 0.5 0.5)"
            }
        )
        
        assert response.status_code == 200
        assert response.json()["status"] == "success"
        assert "fixed_geojson" in response.json()


# ==================== EDGE CASE TESTS ====================

class TestEdgeCases:
    """Tests for edge cases and error handling"""
    
    def test_malformed_wkt_geometry(self):
        """Test handling of invalid WKT syntax"""
        bad_wkt = b"LINESTRING(not valid at all)"
        
        response = client.post(
            "/analyze",
            files={"file": ("bad.wkt", bad_wkt, "text/plain")}
        )
        
        # Should return error, not crash
        assert response.status_code in [200, 500]
    
    def test_syntax_error_in_fix_code(self):
        """Test handling of syntactically invalid Python in fix code"""
        result = safe_execute_fix("def broken(:", LineString([(0, 0), (1, 1)]))
        
        assert result["success"] == False
        assert "Syntax error" in result["result"]


if __name__ == "__main__":
    pytest.main([__file__, "-v"])
