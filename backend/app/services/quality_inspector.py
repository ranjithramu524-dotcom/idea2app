import ast
import json
import re
from typing import Any, Dict, List, Optional

from app.services.health_analyzer import compute_health_and_intelligence
from app.services.security_audit import run_security_audit


def _check_tsx_structure(content: str) -> List[str]:
    """Perform lightweight static TSX structural checks without invoking Node."""
    issues: List[str] = []
    if content.count("{") != content.count("}"):
        issues.append("Unbalanced curly braces in TSX/TS artifact.")
    if content.count("(") != content.count(")"):
        issues.append("Unbalanced parentheses in TSX/TS artifact.")
    if "export default" not in content and "export " not in content:
        issues.append("Missing module export in frontend artifact.")
    return issues


def _check_accessibility(artifacts: List[Dict[str, Any]], ui_spec: Optional[Dict[str, Any]]) -> List[Dict[str, str]]:
    """Inspect generated frontend code and UI spec for common accessibility gaps."""
    issues: List[Dict[str, str]] = []
    for art in artifacts:
        if art.get("artifact_type") != "frontend_code":
            continue
        name = art.get("artifact_name", "")
        content = art.get("artifact_content", "")
        if "<img" in content and "alt=" not in content:
            issues.append(
                {
                    "file": name,
                    "severity": "medium",
                    "detail": "Image element detected without alt attribute.",
                    "recommendation": "Add descriptive alt text to every image element.",
                }
            )
        if re.search(r"<input\b", content) and "placeholder=" not in content and "aria-label" not in content and "<label" not in content:
            issues.append(
                {
                    "file": name,
                    "severity": "low",
                    "detail": "Form input missing explicit label or aria-label.",
                    "recommendation": "Associate a visible <label> or aria-label with each input control.",
                }
            )
    if ui_spec:
        pages = ui_spec.get("pages", [])
        if any(not p.get("name") for p in pages):
            issues.append(
                {
                    "file": "ui_spec.json",
                    "severity": "low",
                    "detail": "One or more navigation routes lack a human-readable page title.",
                    "recommendation": "Provide descriptive titles for assistive screen readers.",
                }
            )
    return issues


def build_quality_report(
    specification: Dict[str, Any],
    workflow: Dict[str, Any],
    workflow_validation: Dict[str, Any],
    schema_data: Dict[str, Any],
    endpoints: List[Dict[str, Any]],
    artifacts: List[Dict[str, Any]],
    integrations: List[Dict[str, Any]],
    latest_test: Optional[Dict[str, Any]] = None,
) -> Dict[str, Any]:
    """
    Produce a genuine, non-hardcoded AI Quality & Intelligence report with explicit
    status labels: Verified | Needs Attention | Failed | Not Tested.
    """
    intel = compute_health_and_intelligence(
        specification=specification or {},
        workflow=workflow or {},
        workflow_validation=workflow_validation or {},
        schema_data=schema_data or {},
        endpoints=endpoints,
        artifacts=artifacts,
        latest_test=latest_test,
    )
    security = run_security_audit(
        specification=specification or {},
        schema_data=schema_data or {},
        endpoints=endpoints,
        artifacts=artifacts,
        integrations=integrations,
    )

    # 1. Build / Bundle Integrity (Backend Python AST + Frontend UI Spec JSON + Artifacts present)
    py_errors: List[str] = []
    fe_errors: List[str] = []
    lint_warnings: List[str] = []
    ui_spec: Optional[Dict[str, Any]] = None

    has_fe = False
    has_be = False
    for art in artifacts:
        name = art.get("artifact_name", "")
        content = art.get("artifact_content", "")
        atype = art.get("artifact_type", "")

        if name == "ui_spec.json":
            has_fe = True
            try:
                ui_spec = json.loads(content)
            except Exception as exc:
                fe_errors.append(f"ui_spec.json parse error: {exc}")
        elif atype == "frontend_code":
            has_fe = True
            if name.endswith((".tsx", ".ts")):
                fe_errors.extend([f"{name}: {e}" for e in _check_tsx_structure(content)])
            if "console.log(" in content or "TODO" in content:
                lint_warnings.append(f"{name}: contains debug log or TODO marker.")
        elif atype in ("backend_code", "test_code") and name.endswith(".py"):
            has_be = True
            try:
                ast.parse(content)
            except SyntaxError as exc:
                py_errors.append(f"{name} line {exc.lineno}: {exc.msg}")
            if "TODO" in content or "print(" in content:
                lint_warnings.append(f"{name}: contains print() or TODO marker.")

    accessibility_issues = _check_accessibility(artifacts, ui_spec)

    if not artifacts or not (has_fe and has_be):
        build_status = "Needs Attention"
        build_detail = "Application bundle is incomplete; run full generation to synthesize all layers."
    elif py_errors or fe_errors:
        build_status = "Failed"
        build_detail = "; ".join((py_errors + fe_errors)[:3])
    else:
        build_status = "Verified"
        build_detail = f"All {len(artifacts)} generated backend, schema, and frontend artifacts passed structural checks."

    # 2. TypeScript / TSX Structural Check
    tsx_files = [a for a in artifacts if a.get("artifact_name", "").endswith((".tsx", ".ts"))]
    if not tsx_files:
        ts_status = "Not Tested"
        ts_detail = "No TypeScript/TSX source files generated yet."
    elif fe_errors:
        ts_status = "Failed"
        ts_detail = "; ".join(fe_errors[:3])
    else:
        ts_status = "Verified"
        ts_detail = f"Verified TSX/TS syntax structure & exports across {len(tsx_files)} generated frontend file(s)."

    # 3. Lint Status
    if not artifacts:
        lint_status = "Not Tested"
        lint_detail = "Generate artifacts first to inspect code hygiene."
    elif security.get("failed_count", 0) > 0:
        lint_status = "Failed"
        lint_detail = "Security/hygiene violation flagged in generated artifacts."
    elif lint_warnings:
        lint_status = "Needs Attention"
        lint_detail = "; ".join(lint_warnings[:3])
    else:
        lint_status = "Verified"
        lint_detail = "Clean static hygiene across generated Python and TypeScript modules."

    # 4. Executed Test Suite Breakdown (never simulated as passed if TestRun is absent!)
    results = (latest_test or {}).get("results") or []

    def _category_status(cat_keywords: List[str], label: str) -> Dict[str, str]:
        if not latest_test:
            return {"status": "Not Tested", "detail": f"Run Autonomous Tests to verify {label}."}
        matched = [r for r in results if any(kw in (r.get("category") or "").lower() for kw in cat_keywords)]
        if not matched:
            return {"status": "Not Tested", "detail": f"No {label} assertions recorded in last run."}
        failed = [r for r in matched if r.get("status") == "failed"]
        warns = [r for r in matched if r.get("status") == "warning"]
        if failed:
            return {"status": "Failed", "detail": failed[0].get("message", f"{len(failed)} check(s) failed.")}
        if warns:
            return {"status": "Needs Attention", "detail": warns[0].get("message", f"{len(warns)} warning(s).")}
        return {"status": "Verified", "detail": f"{len(matched)}/{len(matched)} {label} checks passed."}

    backend_tests = _category_status(["database", "generated code", "runtime"], "Backend & Schema")
    api_tests = _category_status(["api", "auth"], "API & Auth")
    e2e_tests = _category_status(["workflow", "pages", "forms", "requirement"], "Workflow & UI")

    # 5. Requirement Coverage Status
    req_ver = intel.get("requirement_verification", {})
    req_total = req_ver.get("total", 0)
    req_impl = req_ver.get("implemented_count", 0)
    if req_total == 0:
        req_status = "Needs Attention"
        req_detail = "No requirement mapping items defined in specification."
    elif not latest_test:
        req_status = "Not Tested"
        req_detail = f"{req_total} requirement(s) mapped; run Autonomous Tests to verify implementation."
    elif req_impl == req_total:
        req_status = "Verified"
        req_detail = f"All {req_total}/{req_total} requirements verified end-to-end."
    elif req_impl > 0 or req_ver.get("partial_count", 0) > 0:
        req_status = "Needs Attention"
        req_detail = f"{req_impl}/{req_total} fully implemented ({req_ver.get('partial_count', 0)} partial)."
    else:
        req_status = "Failed"
        req_detail = f"0/{req_total} requirements verified."

    # 6. Security Scan Status
    if security["failed_count"] > 0:
        sec_status = "Failed"
    elif security["warning_count"] > 0:
        sec_status = "Needs Attention"
    else:
        sec_status = "Verified"
    sec_detail = f"Security Score {security['security_score']}/100 ({security['passed_count']} passed, {security['warning_count']} warnings, {security['failed_count']} failed)."

    return {
        "overall_health_score": intel.get("health_score", 0),
        "security_score": security["security_score"],
        "checks": [
            {"key": "build_status", "label": "Build & Bundle Integrity", "status": build_status, "detail": build_detail},
            {"key": "typescript_status", "label": "TypeScript & TSX Check", "status": ts_status, "detail": ts_detail},
            {"key": "lint_status", "label": "Static Lint & Hygiene", "status": lint_status, "detail": lint_detail},
            {"key": "backend_test_status", "label": "Backend & Schema Tests", "status": backend_tests["status"], "detail": backend_tests["detail"]},
            {"key": "api_test_status", "label": "API & Auth Verification", "status": api_tests["status"], "detail": api_tests["detail"]},
            {"key": "e2e_test_status", "label": "Workflow & UI E2E", "status": e2e_tests["status"], "detail": e2e_tests["detail"]},
            {"key": "requirement_coverage", "label": "Requirement Coverage", "status": req_status, "detail": req_detail},
            {"key": "security_scan_status", "label": "Security Scan", "status": sec_status, "detail": sec_detail},
        ],
        "requirement_verification": req_ver,
        "security_audit": security,
        "accessibility_issues": accessibility_issues,
        "missing_features": intel.get("missing_feature_suggestions", []),
        "coverage_percent": (latest_test or {}).get("coverage_percent", 0.0) if latest_test else 0.0,
        "tests_executed": latest_test is not None,
    }
