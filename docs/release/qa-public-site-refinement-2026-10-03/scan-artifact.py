"""Scan publishable output without echoing any matching secret values."""
import base64
import hashlib
import json
import pathlib
import re

root = pathlib.Path(__file__).resolve().parents[3]
output = pathlib.Path(__file__).resolve().parent
patterns = {
    "private-key": re.compile(rb"-----BEGIN (?:RSA |EC |OPENSSH )?PRIVATE KEY-----"),
    "provider-key": re.compile(rb"\b(?:re_[A-Za-z0-9]{25,}|sk-(?:proj-)?[A-Za-z0-9_-]{32,}|gh[pousr]_[A-Za-z0-9]{30,})\b"),
    "private-service-jwt": re.compile(rb"eyJ[A-Za-z0-9_-]+\.eyJ[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+"),
}
approved_existing_media = {
    "client/dynamic-solvents-letterhead.pdf": "e989e998b2f564927c6eac777e5def65738c3a92d90253ae2c4d47d78455468f",
    "client/media/hero-terminal-v1.mp4": "d138ecf5f84b14f3ccccf41a2ef8da0e09fb0f5940498b7db55f657adf0017d0",
    "client/media/regional-road-v1.mp4": "3a096cddaccabc65d364f804412226ebb9492a1c53e88d139f4d672b72142360",
}
records, findings = [], []
for directory in [".openai", "client", "server"]:
    for path in sorted((root / "dist" / directory).rglob("*")):
        if not path.is_file() or ".wrangler" in path.parts or path.name == ".DS_Store" or path.name.startswith(".env"):
            continue
        relative = str(path.relative_to(root / "dist"))
        data = path.read_bytes()
        records.append({"path": relative, "bytes": len(data), "sha256": hashlib.sha256(data).hexdigest()})
        if path.suffix.lower() in {".pdf", ".mp4", ".zip", ".pem", ".key"} and approved_existing_media.get(relative) != records[-1]["sha256"]:
            findings.append({"path": relative, "kind": "unexpected-private-document-format"})
        if path.suffix.lower() not in {".js", ".json", ".css", ".html", ".map", ".txt", ".svg"}:
            continue
        for kind, pattern in patterns.items():
            matches = pattern.findall(data)
            if kind == "private-service-jwt":
                for token in matches:
                    try:
                        part = token.split(b".")[1]
                        claims = json.loads(base64.urlsafe_b64decode(part + b"=" * (-len(part) % 4)))
                        if claims.get("role") == "service_role":
                            findings.append({"path": relative, "kind": kind})
                    except (ValueError, UnicodeDecodeError, json.JSONDecodeError):
                        pass
            elif matches:
                findings.append({"path": relative, "kind": kind})
result = {"scope": "Packaged output only; preview .wrangler/.env excluded. Three hash-pinned, previously public letterhead/video assets retained; no new private documents allowed.", "approvedExistingMedia": approved_existing_media, "files": len(records), "bytes": sum(x["bytes"] for x in records), "findings": findings, "records": records}
(output / "ARTIFACT-SCAN.json").write_text(json.dumps(result, indent=2) + "\n")
print(json.dumps({"files": result["files"], "findings": findings}))
if findings:
    raise SystemExit(1)
