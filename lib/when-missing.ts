/**
 * For an `img` that may not exist. One in the page's first HTML can fail before
 * React is there to hear it, so this also looks once React has the element.
 */
export function whenMissing(fail: () => void) {
  return {
    onError: fail,
    ref: (img: HTMLImageElement | null) => {
      if (img?.complete && img.naturalWidth === 0) fail();
    },
  };
}
