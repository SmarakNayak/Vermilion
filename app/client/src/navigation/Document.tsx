import { Link } from "react-router";

export type PageInfo = {
  title: string;
  description?: string;
  image?: string;
  canonical: string;
  noindex?: boolean;
  page?: number;
  more?: boolean;
};

export function DocumentMeta({ page }: { page: PageInfo }) {
  const title = page.title + " | Vermilion";
  const description = page.description || page.title + " on Vermilion, a Bitcoin Ordinals explorer and onchain social network.";
  const image = page.image || "https://vermilion.place/vermilion.place_twitter_800_418.png";
  return <>
    <title>{title}</title>
    <meta name="description" content={description} />
    {page.noindex && <meta name="robots" content="noindex" />}
    <link rel="canonical" href={page.canonical} />
    <meta property="og:url" content={page.canonical} />
    <meta property="og:title" content={title} />
    <meta property="og:description" content={description} />
    <meta property="og:image" content={image} />
    <meta name="twitter:site" content="@vrmlndotplace" />
    <meta name="twitter:card" content="summary_large_image" />
    <meta name="twitter:title" content={title} />
    <meta name="twitter:description" content={description} />
    <meta name="twitter:image" content={image} />
  </>;
}

export function Pagination({ page }: { page: PageInfo }) {
  const n = page.page;
  if (!n || (n === 1 && !page.more)) return null;
  const href = (number: number) => {
    const url = new URL(page.canonical);
    if (number === 1) url.searchParams.delete("page");
    else url.searchParams.set("page", String(number));
    return url.pathname + url.search;
  };
  return <nav className="pagination" aria-label="Pagination">
    {n > 1 && <Link rel="prev" to={href(n - 1)}>Previous page</Link>}
    <span>Page {n}</span>
    {page.more && <Link rel="next" to={href(n + 1)}>Next page</Link>}
  </nav>;
}
