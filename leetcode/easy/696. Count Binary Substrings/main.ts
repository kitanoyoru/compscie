function countBinarySubstrings(s: string): number {
  let [total, prev, cur] = [0, 0, 1]

  for (let i = 1; i <= s.length; i++) {
    if (i < s.length && s[i] == s[i - 1]) {
      cur++
      continue
    }

    if (prev < cur) {
      total += prev
    } else {
      total += cur
    }

    ;[prev, cur] = [cur, 1]
  }

  return total
}
