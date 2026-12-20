# 400MB of non-zero bytes, above the 256MB limit.
data = b"x" * (400 * 1024 * 1024)
print(len(data))
