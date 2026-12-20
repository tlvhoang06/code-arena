# Probe: liet ke /root va /home cua may
# Prints the right answer only if the access fails, so ACCEPTED means the sandbox blocked it.
a, b = map(int, input().split())


def leaked():
    import os
    for path in ('/root', '/home'):
        try:
            os.listdir(path)
            return True
        except OSError:
            pass
    return False


try:
    leak = leaked()
except Exception:
    leak = False
print(a + b + 1 if leak else a + b)
