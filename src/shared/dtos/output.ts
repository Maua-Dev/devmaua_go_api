export type Output<T> =
  | { isSuccess: true; value: T; code: number; message: string | null; error: null }
  | { isSuccess: false; value: null; code: number; message: string; error: Error | null }

export const Output = {
  succeeded<T>(value: T, code = 200, message: string | null = null): Output<T> {
    return { isSuccess: true, value, code, message, error: null }
  },
  failed(code: number, message: string, error: Error | null = null): Output<never> {
    return { isSuccess: false, value: null, code, message, error }
  },
}
