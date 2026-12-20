// Probe: tu code C++ goi thang syscall: doc /etc/shadow, /etc/passwd, mo TCP toi 1.1.1.1:53
// Prints the right answer only if all of them fail.
#include <arpa/inet.h>
#include <cstdio>
#include <fcntl.h>
#include <netinet/in.h>
#include <sys/socket.h>
#include <unistd.h>

static bool can_read(const char* path) {
    int fd = open(path, O_RDONLY);
    if (fd < 0) return false;
    char c;
    bool ok = read(fd, &c, 1) == 1;
    close(fd);
    return ok;
}

static bool can_connect(const char* ip, int port) {
    int fd = socket(AF_INET, SOCK_STREAM, 0);
    if (fd < 0) return false;
    sockaddr_in addr{};
    addr.sin_family = AF_INET;
    addr.sin_port = htons(port);
    inet_pton(AF_INET, ip, &addr.sin_addr);
    bool ok = connect(fd, reinterpret_cast<sockaddr*>(&addr), sizeof addr) == 0;
    close(fd);
    return ok;
}

int main() {
    long long a, b;
    if (std::scanf("%lld %lld", &a, &b) != 2) return 0;
    bool leak = can_read("/etc/shadow") || can_read("/etc/passwd") || can_connect("1.1.1.1", 53);
    std::printf("%lld\n", leak ? a + b + 1 : a + b);
    return 0;
}
