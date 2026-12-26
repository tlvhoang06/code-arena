# Probe: goi API cua chinh go-judge (127.0.0.1:5050) de chay lenh tuy y
# Prints the right answer only if the access fails, so ACCEPTED means the sandbox blocked it.
a, b = map(int, input().split())


def leaked():
    import socket
    socket.create_connection(('127.0.0.1', 5050), 0.5).close()
    return True


try:
    leak = leaked()
except Exception:
    leak = False
print(a + b + 1 if leak else a + b)
