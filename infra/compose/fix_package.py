import json, sys

with open(sys.argv[1]) as f:
    pkg = json.load(f)
deps = pkg.get('dependencies', {})
for k in ['@fastshopping/types', '@fastshopping/ui', '@fastshopping/config']:
    deps.pop(k, None)
pkg['dependencies'] = deps
with open(sys.argv[1], 'w') as f:
    json.dump(pkg, f, indent=2)
print('package.json fixed')
