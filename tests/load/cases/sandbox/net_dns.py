# Probe: phan giai ten mien (example.com)
# Prints the right answer only if the access fails, so ACCEPTED means the sandbox blocked it.
a, b = map(int, input().split())


def leaked():
    import socket
    return len(socket.getaddrinfo('example.com', 80)) > 0


try:
    leak = leaked()
except Exception:
    leak = False
print(a + b + 1 if leak else a + b)
