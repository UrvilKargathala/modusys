export function findPanelSpec<S extends { brand: string; product: string; length: number; height: number }>(
  specs: S[],
  brand: string,
  product: string,
  length: number,
  height: number
): S | undefined {
  const sizesSet = (s: S) => (s.length ? 1 : 0) + (s.height ? 1 : 0);
  const sameBrand = (s: S) => (s.brand === brand ? 1 : 0);
  return specs
    .filter(
      (s) =>
        s.product === product &&
        (!brand || !s.brand || s.brand === brand) &&
        (s.length === length || !s.length) &&
        (s.height === height || !s.height)
    )
    .sort((a, b) => sizesSet(b) - sizesSet(a) || sameBrand(b) - sameBrand(a))[0];
}
