import json, sys, os
d = sys.argv[1]
out = ["// Generado a partir de profiles/*.json (los perfiles del firmware).",
       "// Regenerar con: python3 scripts/gen_defaults.py profiles > src/defaults.js", "",
       "export const DEFAULT_PROFILES = {"]
for n, f in enumerate(['profile0','profile1','profile2','profile3','profile4','mouse']):
    data = json.load(open(os.path.join(d, f + '.json')))
    out.append(f"  {n}: {json.dumps(data, separators=(',', ':'), ensure_ascii=False)},")
out.append("};")
print("\n".join(out))
