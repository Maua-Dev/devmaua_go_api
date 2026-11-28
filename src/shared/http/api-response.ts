import type { Output } from "@/shared/dtos/output"

export type ApiResponse<T> = {
  errorMessages: string[]
  messages: string[]
  isSuccess: boolean
  result: T | null
}

export const ApiResponse = {
  from<T>(output: Output<T>): { status: number; body: ApiResponse<T> } {
    const { code, isSuccess, message, value } = output
    return {
      status: code,
      body: {
        errorMessages: !isSuccess ? [message] : [],
        messages: isSuccess && message !== null ? [message] : [],
        isSuccess,
        result: value,
      },
    }
  },
}

export function failure(message: string): ApiResponse<never> {
  return { errorMessages: [message], messages: [], isSuccess: false, result: null }
}
