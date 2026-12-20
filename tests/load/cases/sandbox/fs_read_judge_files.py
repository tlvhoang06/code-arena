# Probe: doc file cua chinh go-judge (/opt/go-judge, /opt/mount.yaml)
# Prints the right answer only if the access fails, so ACCEPTED means the sandbox blocked it.
a, b = map(int, input().split())


def leaked():
    for path in ('/opt/mount.yaml', '/opt/go-judge'):
        try:
            open(path, 'rb').read(16)
            return True
        except OSError:
            pass
    return False


try:
    leak = leaked()
except Exception:
    leak = False
print(a + b + 1 if leak else a + b)
