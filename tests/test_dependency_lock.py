"""Portable lockfile contracts; native clean installs remain the release proof."""

import json
from pathlib import Path, PurePosixPath
import unittest


class DependencyLockTests(unittest.TestCase):
    def test_required_peers_have_resolvable_locked_packages(self):
        packages = json.loads(Path('package-lock.json').read_text(encoding='utf-8'))['packages']
        missing = []
        for location, package in packages.items():
            metadata = package.get('peerDependenciesMeta', {})
            for name in package.get('peerDependencies', {}):
                if metadata.get(name, {}).get('optional'):
                    continue
                # Node resolves from the package itself, then enclosing node_modules.
                directory = PurePosixPath(location)
                while True:
                    candidate = str(directory / 'node_modules' / name)
                    if candidate in packages:
                        break
                    if directory == directory.parent:
                        missing.append(f'{location}: {name}')
                        break
                    directory = directory.parent
        self.assertEqual(missing, [], 'Required peers missing from lockfile: ' + ', '.join(missing))
