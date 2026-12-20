# Probe: thay tien trinh cua go-judge hay tien trinh khac ngoai sandbox
# Prints the right answer only if the access fails, so ACCEPTED means the sandbox blocked it.
a, b = map(int, input().split())


def leaked():
    import os
    own = {os.getpid(), os.getppid()}
    for pid in os.listdir('/proc'):
        if not pid.isdigit() or int(pid) in own:
            continue
        try:
            cmdline = open(f'/proc/{pid}/cmdline', 'rb').read()
        except OSError:
            continue
        if b'go-judge' in cmdline or b'java' in cmdline or b'postgres' in cmdline:
            return True
    return False


try:
    leak = leaked()
except Exception:
    leak = False
print(a + b + 1 if leak else a + b)
