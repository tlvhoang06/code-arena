int main() {
    // volatile: an empty endless loop could be optimised away by g++ -O2.
    volatile unsigned long long spins = 0;
    while (true) {
        spins = spins + 1;
    }
}
