export async function guardedCall<Result>(guard: () => void, call: () => Promise<Result>, after = guard) {
  guard();
  const result = await call();
  after();
  return result;
}
