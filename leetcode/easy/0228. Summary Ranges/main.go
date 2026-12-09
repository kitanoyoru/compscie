package main

import "fmt"

func summaryRanges(nums []int) []string {
	result := make([]string, 0, len(nums))

	ptr := 0
	for i := 1; i <= len(nums); i++ {
		if i == len(nums) || nums[i]-nums[i-1] != 1 {
			if ptr == i-1 {
				result = append(result, fmt.Sprint(nums[ptr]))
			} else {
				result = append(result, fmt.Sprintf("%v->%v", nums[ptr], nums[i-1]))
			}

			ptr = i
		}
	}

	return result
}
