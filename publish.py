#!/usr/bin/env python3
"""Builds the two files that let Aramesh update itself.

  catalog.json  – read by the app: which supplication packs exist (new duas, fixed timings).
  source.json   – read by SideStore: which build of the app is newest.

Layout of the GitHub repository (OWNER/aramesh):
  catalog.json, source.json, icon.png, packs/<id>.aramesh   ← in the repository itself
  app/Aramesh-<version>.ipa — the slim install (no audio; the duas arrive through catalog.json)

Usage:
  publish.py --owner NAME --packs DIR [--ipa FILE --version 1.1 --build 2 --note "…"] --out DIR
Pack revisions are kept in DIR/revs.json; a pack whose file changed gets rev+1.
"""
import argparse, datetime, hashlib, json, os, struct, sys

def read_manifest(path):
    with open(path, "rb") as f:
        if f.read(6) != b"ARMSH1":
            sys.exit(f"{path}: not an .aramesh file")
        (n,) = struct.unpack(">I", f.read(4))
        return json.loads(f.read(n))["manifest"]

def sha(path):
    h = hashlib.sha256()
    with open(path, "rb") as f:
        for chunk in iter(lambda: f.read(1 << 20), b""):
            h.update(chunk)
    return h.hexdigest()

def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--owner", required=True)
    ap.add_argument("--repo", default="aramesh")
    ap.add_argument("--packs", required=True)
    ap.add_argument("--removed", nargs="*", default=[])
    ap.add_argument("--builtin", nargs="*", default=["kumayl", "ashura", "tawassul", "zarrab", "names"],
                    help="ids that also ship inside the full install")
    ap.add_argument("--ipa")
    ap.add_argument("--version")
    ap.add_argument("--build", type=int)
    ap.add_argument("--note", default="")
    ap.add_argument("--out", required=True)
    a = ap.parse_args()

    base = f"https://github.com/{a.owner}/{a.repo}"
    raw = f"https://raw.githubusercontent.com/{a.owner}/{a.repo}/main"
    os.makedirs(a.out, exist_ok=True)

    state_path = os.path.join(a.out, "revs.json")
    state = json.load(open(state_path)) if os.path.exists(state_path) else {}

    packs = []
    for name in sorted(os.listdir(a.packs)):
        if not name.endswith(".aramesh"):
            continue
        path = os.path.join(a.packs, name)
        m = read_manifest(path)
        digest = sha(path)
        prev = state.get(m["id"], {"rev": 0, "sha": ""})
        rev = prev["rev"] if prev["sha"] == digest else prev["rev"] + 1
        state[m["id"]] = {"rev": rev, "sha": digest}
        packs.append({
            "id": m["id"], "rev": rev, "title": m["title"],
            "url": f"{raw}/packs/{name}",
            "bytes": os.path.getsize(path),
        })
        if m["id"] in a.builtin:
            packs[-1]["builtIn"] = True
    packs.sort(key=lambda p: p["bytes"])   # small ones first, so something appears quickly
    json.dump(state, open(state_path, "w"), indent=1)

    catalog = {"packs": packs, "removed": a.removed}
    old_catalog = os.path.join(a.out, "catalog.json")
    if a.version and a.build:
        catalog["app"] = {"version": a.version, "build": a.build, "note": a.note or None}
    elif os.path.exists(old_catalog):
        prev_app = json.load(open(old_catalog)).get("app")
        if prev_app:
            catalog["app"] = prev_app
    json.dump(catalog, open(old_catalog, "w"), ensure_ascii=False, indent=1)

    src_path = os.path.join(a.out, "source.json")
    source = json.load(open(src_path)) if os.path.exists(src_path) else {
        "name": "آرامش",
        "subtitle": "Aramesh",
        "description": "دعاها با متن، ترجمه و دنبال‌کردن خط‌به‌خط.",
        "iconURL": f"{raw}/icon.png",
        "tintColor": "#E6C77E",
        "apps": [{
            "name": "Aramesh",
            "bundleIdentifier": "com.duaapp.smhyxu",
            "developerName": "Aramesh",
            "subtitle": "دعا با متن و ترجمه",
            "localizedDescription": "دعاها با صدای قاری، متن عربی، ترجمهٔ فارسی و دنبال‌کردن خط‌به‌خط. بدون اینترنت و با صفحهٔ قفل.",
            "iconURL": f"{raw}/icon.png",
            "tintColor": "#E6C77E",
            "category": "lifestyle",
            "versions": [],
            "appPermissions": {"entitlements": [], "privacy": {}},
        }],
        "news": [],
    }
    if a.ipa and a.version and a.build:
        app = source["apps"][0]
        app["versions"] = [v for v in app["versions"] if v["buildVersion"] != str(a.build)]
        app["versions"].insert(0, {
            "version": a.version,
            "buildVersion": str(a.build),
            "date": datetime.date.today().isoformat(),
            "localizedDescription": a.note or f"نسخهٔ {a.version}",
            "downloadURL": f"{raw}/app/Aramesh-{a.version}.ipa",
            "size": os.path.getsize(a.ipa),
            "minOSVersion": "18.0",
        })
    json.dump(source, open(src_path, "w"), ensure_ascii=False, indent=1)
    print(f"{len(packs)} packs; catalog.json and source.json written to {a.out}")

if __name__ == "__main__":
    main()
