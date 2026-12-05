class Solution:
    def countBinarySubstrings(self, s: str) -> int:
        total, prev, cur = 0, 0, 1

        for i in range(1, len(s) + 1):
            if i < len(s) and s[i] == s[i - 1]:
                cur += 1
                continue

            if prev < cur:
                total += prev
            else:
                total += cur

            prev, cur = cur, 1

        return total
