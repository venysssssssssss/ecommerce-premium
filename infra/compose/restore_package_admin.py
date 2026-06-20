import json, sys

with open(sys.argv[1]) as f:
    pkg = json.load(f)
pkg['dependencies']['@fastshopping/types'] = 'file:../packages/types'
with open(sys.argv[1], 'w') as f:
    json.dump(pkg, f, indent=2)
print('deps restored')
