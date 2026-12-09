class Solution:
    def summaryRanges(self, nums: list[int]) -> list[str]:
        result: list[str] = []

        ptr = 0
        for i in range(1, len(nums) + 1):
            if i == len(nums) or nums[i] - nums[i - 1] != 1:
                if ptr == i - 1:
                    result.append(str(nums[ptr]))
                else:
                    result.append("{}->{}".format(nums[ptr], nums[i - 1]))

                ptr = i

        return result
