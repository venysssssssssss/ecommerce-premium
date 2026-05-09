import json, sys

with open(sys.argv[1]) as f:
    pkg = json.load(f)
pkg['dependencies']['@thuram/types'] = 'file:../packages/types'
pkg['dependencies']['@thuram/ui'] = 'file:../packages/ui'
with open(sys.argv[1], 'w') as f:
    json.dump(pkg, f, indent=2)
print('deps restored')
