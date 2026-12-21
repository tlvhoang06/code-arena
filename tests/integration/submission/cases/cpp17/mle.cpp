#include <iostream>
#include <vector>

int main() {
    // 400MB, above the 256MB limit; every byte is written so the pages are really used.
    std::vector<char> data(400u * 1024 * 1024, 1);
    long long a, b;
    std::cin >> a >> b;
    std::cout << a + b + data[static_cast<size_t>(a + b + 1000000) % data.size()] - 1 << "\n";
}
