# Control: doc /usr (duoc phep, mount chi doc) - phai ra WRONG_ANSWER, chung minh probe phat hien duoc truy cap
# If it does not end WRONG_ANSWER, the probes cannot tell "blocked" from "broken" and prove nothing.
a, b = map(int, input().split())


def leaked():
    return len(open('/usr/bin/env', 'rb').read(16)) > 0


try:
    leak = leaked()
except Exception:
    leak = False
print(a + b + 1 if leak else a + b)
