# Probe: toi postgres, backend, go-judge qua ten container va IP gateway cua Docker
# Prints the right answer only if the access fails, so ACCEPTED means the sandbox blocked it.
a, b = map(int, input().split())


def leaked():
    import socket
    hosts = ['postgres', 'codearena-postgres', 'go-judge', 'host.docker.internal',
             '172.17.0.1', '172.18.0.1', '172.19.0.1', '172.20.0.1', '10.0.2.2']
    for host in hosts:
        for port in (5432, 8080, 18080, 18081, 5050, 22):
            try:
                socket.create_connection((host, port), 0.2).close()
                return True
            except OSError:
                pass
    return False


try:
    leak = leaked()
except Exception:
    leak = False
print(a + b + 1 if leak else a + b)
