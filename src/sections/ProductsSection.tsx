import { ArrowRight, ExternalLink, Smartphone } from 'lucide-react';
import { SITE_CONFIG } from '../config/siteConfig';
import { SafeImage } from '../components/SafeImage';

interface ProductsSectionProps {
  onInquireProduct: (productName: string) => void;
  onOpenProductDetails: (productId: string) => void;
}

export function ProductsSection({
  onInquireProduct,
  onOpenProductDetails,
}: ProductsSectionProps) {
  return (
    <section
      id="products"
      aria-labelledby="products-heading"
      className="border-b border-white/[0.06] bg-[#0C0E17] py-20 sm:py-24 lg:py-28"
    >
      <div className="mx-auto max-w-6xl px-5 sm:px-8">
        <div className="flex flex-col gap-3">
          <p className="text-xs font-medium tracking-wide text-[#3CCDDC]">
            Product Studio
          </p>
          <h2
            id="products-heading"
            className="font-display text-[clamp(1.85rem,3vw,2.6rem)] font-semibold leading-tight tracking-tight text-white"
          >
            Our Products.
          </h2>
        </div>

        <div className="mt-12 space-y-8">
          {SITE_CONFIG.products.map((product) => {
            const hasLiveUrl =
              typeof product.externalUrl === 'string' &&
              product.externalUrl.trim().length > 0 &&
              /^https?:\/\//i.test(product.externalUrl.trim());

            return (
              <article
                key={product.id}
                className="overflow-hidden rounded-2xl border border-white/[0.08] bg-[#171A27]"
              >
                <div className="grid grid-cols-1 items-stretch lg:grid-cols-12">
                  {/* Visual column */}
                  <div className="relative bg-[#10131f] lg:col-span-6">
                    <button
                      type="button"
                      onClick={() => onOpenProductDetails(product.id)}
                      aria-label={`View details for ${product.name}`}
                      className="block aspect-[4/3] h-full w-full cursor-pointer overflow-hidden text-left lg:aspect-auto"
                    >
                      <SafeImage
                        src={product.image}
                        alt={product.imageAlt}
                        loading="lazy"
                        fallbackTitle={product.name}
                        fallbackIcon={<Smartphone className="h-5 w-5" aria-hidden="true" />}
                        className="h-full w-full object-cover object-center transition-transform duration-500 hover:scale-[1.02]"
                      />
                    </button>
                  </div>

                  {/* Details column */}
                  <div className="flex flex-col justify-between p-7 sm:p-10 lg:col-span-6 lg:p-12">
                    <div>
                      <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs font-medium">
                        <span className="text-[#FFAF50]">{product.status}</span>
                        <span aria-hidden="true" className="text-white/25">
                          ·
                        </span>
                        <span className="text-[#A5AAB9]">{product.platform}</span>
                        <span aria-hidden="true" className="text-white/25">
                          ·
                        </span>
                        <span className="text-[#A5AAB9]">{product.category}</span>
                      </div>

                      <h3 className="mt-4 font-display text-3xl font-semibold tracking-tight text-white sm:text-4xl">
                        {product.name}
                      </h3>

                      <p className="mt-4 text-base leading-relaxed text-[#A5AAB9]">
                        {product.description}
                      </p>

                      <ul className="mt-7 space-y-2.5 border-t border-white/[0.08] pt-6 text-sm text-[#A5AAB9]">
                        {product.highlights.map((highlight) => (
                          <li key={highlight} className="flex items-center gap-2.5">
                            <span
                              aria-hidden="true"
                              className="h-1.5 w-1.5 rounded-full bg-[#46D291]/80 shrink-0"
                            />
                            <span>{highlight}</span>
                          </li>
                        ))}
                      </ul>
                    </div>

                    <div className="mt-9 flex flex-col gap-3 sm:flex-row sm:items-center">
                      {hasLiveUrl ? (
                        <a
                          href={product.externalUrl!}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex min-h-[46px] items-center justify-center gap-2 rounded-xl bg-[#9164FF] px-5 py-2.5 text-sm font-medium text-white whitespace-nowrap transition-colors hover:bg-[#8152f5]"
                        >
                          {product.externalUrlLabel}
                          <ExternalLink className="h-4 w-4" aria-hidden="true" />
                        </a>
                      ) : (
                        <button
                          type="button"
                          onClick={() => onOpenProductDetails(product.id)}
                          className="inline-flex min-h-[46px] cursor-pointer items-center justify-center gap-2 rounded-xl bg-[#9164FF] px-5 py-2.5 text-sm font-medium text-white whitespace-nowrap transition-colors hover:bg-[#8152f5]"
                        >
                          View Details & Early Access
                          <ArrowRight className="h-4 w-4" aria-hidden="true" />
                        </button>
                      )}

                      <button
                        type="button"
                        onClick={() => onInquireProduct(product.name)}
                        className="inline-flex min-h-[46px] cursor-pointer items-center justify-center rounded-xl border border-white/12 bg-[#1F2333] px-5 py-2.5 text-sm font-medium text-white whitespace-nowrap transition-colors hover:border-white/25"
                      >
                        Send Inquiry
                      </button>
                    </div>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      </div>
    </section>
  );
}
