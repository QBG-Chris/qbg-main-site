import type { CSSProperties } from "react";
import { TriangleAlert } from "lucide-react";
import { cn } from "@/lib/utils";
import type { Product, Stock } from "./backbar-stock";

const shapes = {
  tube: { most: 4, box: "h-22 [--wide:1.625rem]", body: "inset-x-[4%] top-1.5 bottom-3 rounded-b-md", label: "bottom-[24%]" },
  tub: { most: 3, box: "h-17 [--wide:3.25rem]", body: "inset-x-[5%] top-2.5 bottom-0 rounded-b-lg", label: "bottom-[24%]" },
  bottle: { most: 3, box: "h-26 [--wide:2.375rem]", body: "inset-x-0 top-5 bottom-0 rounded-t-[0.9rem] rounded-b-md", label: "bottom-[22%]" },
};
const share = (count: number, index: number) => Math.min(1, Math.max(0, count - index));

/**
 * Products side by side on a shelf, as many containers of each as are in stock, with the open one part
 * full. On a card, the shelf goes to `live` while it plays.
 */
export default function BackbarShelf({ products, stock, live = stock, hasNames = true, className }: {
  products: readonly Product[];
  stock: Stock;
  live?: Stock;
  hasNames?: boolean;
  className?: string;
}) {
  return (
    <ul className={cn("grid", className)}>
      {products.map((product) => {
        const { id, name, shape, lowAt } = product;
        const [count, liveCount] = [stock[id], live[id]];
        return (
          <li key={id} className="flex min-w-0 flex-col">
            <div aria-hidden="true" className="flex h-32 items-end justify-center px-1">
              {Array.from({ length: shapes[shape].most }, (_, index) => (
                <Container key={index} product={product} fill={share(count, index)} liveFill={share(liveCount, index)} />
              ))}
            </div>
            <div aria-hidden="true" className="-mr-px h-3 bg-linear-to-b from-[#c99a6b] to-[#a5764a] shadow-[0_6px_10px_-4px_rgb(0_0_0/0.35)] dark:from-[#8a6544] dark:to-[#64472e]" />
            <div className="flex flex-1 flex-col items-center px-1 pt-2 pb-5 text-center text-xs leading-tight sm:text-[13px]">
              {hasNames && <p className="mb-1 font-bold">{name}</p>}
              <p className="grid tabular-nums">
                <StockTag count={count} lowAt={lowAt} className={cn(liveCount !== count && "transition-opacity duration-200 live:opacity-0 live:delay-[1000ms]")} />
                {liveCount !== count && (
                  <StockTag count={liveCount} lowAt={lowAt} className="scale-75 opacity-0 transition duration-200 live:scale-100 live:opacity-100 live:delay-[1000ms] live:duration-500 live:ease-pop" />
                )}
              </p>
            </div>
          </li>
        );
      })}
    </ul>
  );
}

function StockTag({ count, lowAt, className }: { count: number; lowAt: number; className?: string }) {
  const isLow = count <= lowAt;
  return (
    <span
      className={cn(
        "col-start-1 row-start-1 inline-flex items-center justify-center gap-1 rounded-full px-2 py-0.5 font-semibold whitespace-nowrap transition-colors duration-300",
        isLow ? "bg-amber-300 text-amber-950" : "bg-background/70 text-foreground/75",
        className,
      )}
    >
      {isLow && <TriangleAlert role="img" aria-label="Low stock" className="size-3" />}
      {count} left
    </span>
  );
}

/** One of a product, small, in a list. As in the app, it's as full as what's left of twice the low-stock number. */
export function ProductPicture({ product, count }: { product: Product; count: number }) {
  const fill = share(count / product.lowAt / 2, 0);
  return (
    <span aria-hidden="true" className="flex h-26 w-14 shrink-0 items-end justify-center [zoom:0.44]">
      <Container isPlain product={product} fill={fill} liveFill={fill} />
    </span>
  );
}

const gone = "mx-0 max-w-0 -translate-y-8 opacity-0 delay-500";

/** One tube, tub or bottle. An empty one leaves the shelf once it has drained, and a new one drops in. */
function Container({ product: { shape, color, label }, fill, liveFill, isPlain }: {
  product: Product;
  fill: number;
  liveFill: number;
  /** Without its label, and tinted where it's empty, so it shows up small and on white. */
  isPlain?: boolean;
}) {
  const { box, body, label: labelPlace } = shapes[shape];
  return (
    <span
      className={cn(
        "relative block w-full min-w-0 transition-[max-width,margin,opacity,translate] duration-500",
        fill ? "mx-px max-w-(--wide) ease-pop sm:mx-0.5" : gone,
        fill > 0 && !liveFill && "live:mx-0 live:max-w-0 live:-translate-y-8 live:opacity-0 live:delay-[900ms]",
        box,
      )}
    >
      {shape === "tube" && (
        <>
          <span className="absolute inset-x-0 top-0 h-1.5 rounded-t-[2px] bg-[#c9c5d0] dark:bg-[#8f8b98]" />
          <span className="absolute inset-x-[20%] bottom-0 h-3 rounded-b-[3px] bg-[#2b2730] dark:bg-[#0f0d11]" />
        </>
      )}
      {shape === "tub" && <span className="absolute inset-x-0 top-0 h-2.5 rounded-t-md bg-[#2b2730] dark:bg-[#0f0d11]" />}
      {shape === "bottle" && (
        <>
          <span className="absolute inset-x-[30%] top-0 h-3 rounded-t-[3px] bg-[#2b2730] dark:bg-[#0f0d11]" />
          <span className="absolute inset-x-[34%] top-3 h-2.5 bg-white/80" />
        </>
      )}
      <span
        className={cn("absolute overflow-hidden bg-white/80 ring-1 ring-black/10 ring-inset dark:bg-white/20", body)}
        style={isPlain ? { backgroundColor: `color-mix(in srgb, ${color} 28%, white)` } : undefined}
      >
        <span
          className="absolute inset-x-0 bottom-0 h-(--fill) transition-[height] duration-700 ease-in-out live:h-(--live-fill) live:delay-300"
          style={{ backgroundColor: color, "--fill": `${fill * 100}%`, "--live-fill": `${liveFill * 100}%` } as CSSProperties}
        />
        <span className="absolute inset-y-0 left-[16%] w-[14%] bg-white/30" />
        {!isPlain && <span className={cn("absolute inset-x-0 bg-white text-center text-[10px] leading-4 font-extrabold text-[#211f25] max-sm:text-[8px]", labelPlace)}>{label}</span>}
      </span>
    </span>
  );
}
