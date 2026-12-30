#!/usr/bin/env python3
"""Read-only inspection of pinned release artifacts; not store/runtime acceptance."""
import hashlib
import json
import plistlib
from datetime import datetime, timezone
from pathlib import Path
from zipfile import ZipFile

ROOT = Path(__file__).resolve().parents[1]
SIGNED = ROOT / "delivery/android-coffee/piggygrowth-5.3.0-1-coffee-r2-signed.aab"
UNSIGNED = ROOT / "delivery/android-coffee/piggygrowth-5.3.0-1-coffee-r2-unsigned.aab"
IOS = ROOT / "build/ios-release-unsigned/Build/Products/Release-iphoneos/App.app"
PIN = "ea17f3da4527fa8b44053a0d259e04b0599404ad207264debc96a5fc257ac6cf"
checks = []

def check(name, ok, detail):
    checks.append({"check": name, "pass": bool(ok), "detail": detail})

def digest(data):
    return hashlib.sha256(data).hexdigest()

with ZipFile(SIGNED) as signed, ZipFile(UNSIGNED) as unsigned:
    check("signed AAB pinned hash", digest(SIGNED.read_bytes()) == PIN,
          {"sha256": digest(SIGNED.read_bytes()), "bytes": SIGNED.stat().st_size})
    changed = [n for n in unsigned.namelist()
               if n not in signed.namelist() or signed.read(n) != unsigned.read(n)]
    added = sorted(set(signed.namelist()) - set(unsigned.namelist()))
    check("signing preserves every unsigned entry", not changed, {"changed": changed})
    check("only signing metadata added", len(added) == 3 and all(n.startswith("META-INF/") for n in added), added)
    mismatches = []
    count = 0
    for source in (ROOT / "www").rglob("*"):
        if source.is_file():
            key = "base/assets/public/" + source.relative_to(ROOT / "www").as_posix()
            count += 1
            if key not in signed.namelist() or signed.read(key) != source.read_bytes():
                mismatches.append(source.relative_to(ROOT / "www").as_posix())
    check("AAB contains current bundled web files", not mismatches, {"files": count, "mismatches": mismatches})
    cfg = json.loads(signed.read("base/assets/capacitor.config.json"))
    check("AAB local runtime and formal ID", cfg.get("appId") == "com.hankhuang.piggygrowth" and
          not cfg.get("server", {}).get("url"), {"appId": cfg.get("appId"), "remote_url_present": bool(cfg.get("server", {}).get("url"))})
    # Inspect names only; never dump potentially sensitive file contents.
    suspicious = [n for n in signed.namelist() if
                  n.lower().endswith((".jks", ".keystore", ".p12", ".p8", ".mobileprovision"))
                  or Path(n).name in (".env", "google-services.json")]
    check("AAB has no credential-shaped file names", not suspicious, suspicious)

info = plistlib.loads((IOS / "Info.plist").read_bytes())
check("iOS Release formal identity/version", (
    info.get("CFBundleIdentifier"), info.get("CFBundleShortVersionString"), info.get("CFBundleVersion")
) == ("com.hankhuang.piggygrowth", "5.3.0", "1"), {
    k: info.get(k) for k in ("CFBundleIdentifier", "CFBundleShortVersionString", "CFBundleVersion")
})
manifests = []
for path in IOS.rglob("PrivacyInfo.xcprivacy"):
    data = plistlib.loads(path.read_bytes())
    manifests.append({"path": str(path.relative_to(IOS)), "tracking": data.get("NSPrivacyTracking"),
                      "accessed_api_types": data.get("NSPrivacyAccessedAPITypes", [])})
check("iOS app and framework privacy manifests", len(manifests) >= 3 and
      all(m["tracking"] is False for m in manifests), manifests)
mismatch = [p.relative_to(ROOT / "www").as_posix() for p in (ROOT / "www").rglob("*")
            if p.is_file() and (
                not (IOS / "public" / p.relative_to(ROOT / "www")).is_file()
                or p.read_bytes() != (IOS / "public" / p.relative_to(ROOT / "www")).read_bytes()
            )]
check("iOS Release contains current bundled web files", not mismatch, mismatch)
check("iOS Release excludes local StoreKit test configuration",
      not list(IOS.rglob("*.storekit")) and not list(IOS.rglob("*.xctest")),
      {"storekit_files": len(list(IOS.rglob("*.storekit"))), "test_bundles": len(list(IOS.rglob("*.xctest")))})
report = {
    "checked_at_utc": datetime.now(timezone.utc).isoformat(),
    "scope": "Artifact static audit only. Does not prove signing identity validity, store status, runtime UI, purchase, sandbox or physical-device acceptance.",
    "checks": checks,
    "all_checks_pass": all(c["pass"] for c in checks),
    "ios_distribution_ready": False,
    "ios_embedded_profile_present": (IOS / "embedded.mobileprovision").exists(),
}
print(json.dumps(report, ensure_ascii=False, indent=2))
raise SystemExit(0 if report["all_checks_pass"] else 1)
