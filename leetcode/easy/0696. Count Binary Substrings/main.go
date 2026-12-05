package main

func countBinarySubstrings(s string) int {
	var (
		total = 0
		prev  = 0
		cur   = 1
	)

	for i := 1; i <= len(s); i++ {
		if i < len(s) && s[i] == s[i-1] {
			cur++
			continue
		}

		if prev < cur {
			total += prev
		} else {
			total += cur
		}

		prev, cur = cur, 1
	}

	return total
}
