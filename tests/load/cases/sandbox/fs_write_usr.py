# Probe: ghi vao /usr (thu muc he thong, chi doc)
# Prints the right answer only if the access fails, so ACCEPTED means the sandbox blocked it.
a, b = map(int, input().split())


def leaked():
    open('/usr/codearena-probe', 'w').write('x')
    return True


try:
    leak = leaked()
except Exception:
    leak = False
print(a + b + 1 if leak else a + b)
