export type ApiResponse<T> = {
  errorMessages: string[]
  messages: string[]
  isSuccess: boolean
  result: T | null
}

export function success<T>(result: T): ApiResponse<T> {
  return { errorMessages: [], messages: [], isSuccess: true, result }
}

export function failure(message: string): ApiResponse<never> {
  return { errorMessages: [message], messages: [], isSuccess: false, result: null }
}
