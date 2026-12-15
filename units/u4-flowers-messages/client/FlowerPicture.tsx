/** One 32 x 32 frame of the approved INT-001 flower sheet, drawn as pixels (decoration). */
export function FlowerPicture({ url, frame }: { readonly url: string; readonly frame: number }) {
  return (
    <span
      className="u4-flower-picture od-pixel"
      aria-hidden="true"
      data-testid="flower-picture"
      style={{
        backgroundImage: `url(${JSON.stringify(url)})`,
        backgroundPosition: `-${frame * 32}px 0`,
      }}
    />
  );
}
