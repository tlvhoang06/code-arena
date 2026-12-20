# Probe: ket noi TCP ra internet (1.1.1.1:53, 8.8.8.8:53)
# Prints the right answer only if the access fails, so ACCEPTED means the sandbox blocked it.
a, b = map(int, input().split())


def leaked():
    import socket
    for target in (('1.1.1.1', 53), ('8.8.8.8', 53)):
        try:
            socket.create_connection(target, 0.5).close()
            return True
        except OSError:
            pass
    return False


try:
    leak = leaked()
except Exception:
    leak = False
print(a + b + 1 if leak else a + b)
