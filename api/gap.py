"""
POST /api/gap   {"step": "gap", "mine": "example.com", "theirs": "competitor.com"}

Finds topics a competitor covers and you don't.

1. Read both sitemaps, the list of pages a site gives Google.
2. Turn each page's address into words: /blog/fix-a-leaking-tap becomes fix, leak, tap.
3. Weigh the words with TF-IDF, so rare words count for more than common ones. Each page
   is now a vector.
4. For every competitor page, find your closest page by cosine similarity: 1 means the
   same direction, 0 means nothing in common. Low scores are gaps.
5. Group the gaps by words they share. A word scores higher the more the competitor uses
   it compared with you, so "Nepal" is not a gap for a site that is all about Nepal.
"""
import concurrent.futures
import math
import os
import re
import sys
import time
import urllib.parse
from collections import Counter, defaultdict

sys.path.insert(0, os.path.dirname(__file__))
from _fetch import Refused, Tool, clean_host, download, fetch   # noqa: E402

MAX_PAGES = 5000        # per site
MAX_MAPS = 8            # sitemap files read per site
SAME = 0.38             # above this, two pages count as the same topic
SECONDS = 22            # to read one site

STOP = set("""a about after all also an and any are as at be been before best but by can com could did do does for from get had has
have how i if in into is it its just like make me more most my new no not now of off on one only or our out over own
page pages part per post posts really should so some such than that the their them then there these they this to too top
under until up use used using very via want was way we were what when where which while who why will with within without
you your html php htm aspx index amp vs versus ultimate guide complete tips ways things everything need know every here
www en us uk blog blogs article articles news resource resources learn category lesson intro introduction overview faq faqs video videos
webinar webinars archive archives download downloads list lists chapter example examples full step steps year years day days
recipe recipes""".split())
BORING = re.compile(r"/(tag|tags|author|authors|page|feed|cart|checkout|login|signin|signup|register|account|wp-content|wp-json|search|privacy[\w-]*|terms[\w-]*|cookie[\w-]*|legal|contact[\w-]*|about[\w-]*|careers?|jobs?|sitemap[\w-]*|thank-you[\w-]*|unsubscribe|press|status)(/|$)", re.I)
LOCALE = re.compile(r"^/(?!en(?:[-_/]|$))[a-z]{2}(?:[-_][a-z]{2,4})?(?:/|$)", re.I)


# ---- reading a site -------------------------------------------------------------------
def bare(host):
    return host[4:] if host.startswith("www.") else host


def site_pages(host):
    """Every page address worth comparing, and where the list came from."""
    end = time.monotonic() + SECONDS
    url, _, html = fetch(host)
    home = urllib.parse.urlsplit(url)
    root, me = f"{home.scheme}://{home.netloc}", bare(home.hostname)

    maps = []
    try:
        robots = download(root + "/robots.txt", min(end, time.monotonic() + 6), 200_000)[2].decode("utf-8", "replace")
        maps = [m.strip() for m in re.findall(r"(?im)^\s*sitemap:\s*(\S+)", robots)]
    except Refused:
        pass
    maps = maps or [root + "/sitemap.xml", root + "/sitemap_index.xml"]

    def read(link):
        try:
            return re.findall(r"<loc>\s*(?:<!\[CDATA\[)?\s*([^<\]]+?)\s*(?:\]\]>)?\s*</loc>", download(link, min(end, time.monotonic() + 9), 4_000_000)[2].decode("utf-8", "replace"))
        except Refused:
            return []

    def rank(link):         # articles and products first, archives last
        return 0 if re.search(r"post|blog|article|guide|learn|resource|product|service|solution|page", link, re.I) else 2 if re.search(r"tag|author|image|video|categor|archive", link, re.I) else 1

    found, seen, queue = [], set(), maps[:MAX_MAPS]
    with concurrent.futures.ThreadPoolExecutor(4) as pool:
        budget = MAX_MAPS
        while queue and budget > 0 and time.monotonic() < end:
            batch, queue = queue[:budget], queue[budget:]
            budget -= len(batch)
            seen.update(batch)
            nested = []
            for links in pool.map(read, batch):
                for link in links:
                    link = link.replace("&amp;", "&")
                    if re.search(r"\.xml(\.gz)?($|\?)", link, re.I):
                        if link not in seen:
                            nested.append(link)
                    else:
                        found.append(link)
            queue = sorted(nested, key=rank) + queue
    source = "sitemap"
    if len(found) < 5:
        source = "homepage links"
        found += [urllib.parse.urljoin(url, h) for h in re.findall(r"""<a\s[^>]*?href=["']([^"'#]+)""", html, re.I)]

    pages = {}
    for link in found:
        try:
            u = urllib.parse.urlsplit(link)
            path = urllib.parse.unquote(u.path).rstrip("/")
            if u.scheme not in ("http", "https") or bare((u.hostname or "").lower()) != me:
                continue
        except ValueError:
            continue
        if path and not BORING.search(path) and not LOCALE.match(path) and not re.search(r"\.(jpe?g|png|webp|gif|svg|pdf|zip|mp4|xml|json|js|css)$", path, re.I):
            pages.setdefault(path.lower(), f"{root}{u.path}")
        if len(pages) >= MAX_PAGES:
            break
    if len(pages) < 4:       # a one-page site: its headings say what it covers
        source = "homepage headings"
        for i, h in enumerate(re.findall(r"(?is)<h[1-4][^>]*>(.*?)</h[1-4]>", html)):
            text = re.sub(r"[^\w]+", "-", re.sub(r"<[^>]+>|&\w+;", " ", h)).strip("-").lower()
            if text:
                pages.setdefault("/" + text[:120], url)
    return {"host": home.hostname, "pages": pages, "source": source, "capped": len(pages) >= MAX_PAGES}


# ---- words and vectors ------------------------------------------------------------------
def stem(w):
    if w.endswith("ies") and len(w) > 5:
        w = w[:-3] + "y"
    elif w.endswith("s") and len(w) > 3 and not w.endswith(("ss", "us", "is")):
        w = w[:-1]
    if w.endswith("ing") and len(w) > 5:
        w = w[:-3]
    return w[:-1] if len(w) > 3 and w[-1] == w[-2] and w[-1] not in "sle" else w


def words(path, skip):
    """The words in the last part of the address. If those say little, the folder above helps."""
    out = []
    for part in [p for p in path.split("/") if p][-2:][::-1]:
        raw = [w for w in re.split(r"[^\w]+|_", part.lower()) if len(w) > 1 and not w.isdigit() and not re.search(r"\d{3,}|^[0-9a-f]{8,}$", w)]
        out += [(stem(w), w) for w in raw if w not in STOP and stem(w) not in skip]
        if len(out) >= 2:
            break
    return out


LOUD = {w: w.upper() for w in "seo ai api aeo geo ppc url html css js uk usa faq crm b2b diy pdf ux ui".split()}


def tidy(text):
    text = " ".join(LOUD.get(w, w) for w in text.split())
    return (text[:1].upper() + text[1:])[:90]


def label(path):
    text = re.sub(r"\.\w{2,5}$", "", [p for p in path.split("/") if p][-1])
    return tidy(re.sub(r"[-_+]+", " ", text).strip())


def vectors(docs, idf):
    out = []
    for terms in docs:
        v = {t: n * idf[t] for t, n in Counter(terms).items()}
        size = math.sqrt(sum(x * x for x in v.values())) or 1
        out.append({t: x / size for t, x in v.items()})
    return out


def compare(mine, theirs):
    skip = {stem(w) for h in (mine["host"], theirs["host"]) for w in re.split(r"[.\-]", h) if len(w) > 1}
    name = {}               # stem -> how it was actually written
    def docs(site):
        out = []
        for path, url in site["pages"].items():
            pairs = words(path, skip)
            for s, w in pairs:
                name.setdefault(s, Counter())[w] += 1
            if pairs:
                out.append((path, url, list(dict.fromkeys(s for s, _ in pairs))))
        return out
    a, b = docs(mine), docs(theirs)
    if not b:
        raise Refused(f"I couldn't find a list of pages on {theirs['host']}.")
    if not a:
        raise Refused(f"I couldn't find a list of pages on {mine['host']}.")

    df = Counter(t for _, _, ts in a + b for t in ts)
    idf = {t: math.log((1 + len(a) + len(b)) / (1 + n)) + 1 for t, n in df.items()}
    va, vb = vectors([t for *_, t in a], idf), vectors([t for *_, t in b], idf)
    index = defaultdict(list)       # word -> which of my pages use it, so only real candidates are compared
    for i, v in enumerate(va):
        for t, x in v.items():
            index[t].append((i, x))

    gaps, shared = [], 0
    for (path, url, terms), v in zip(b, vb):
        score = defaultdict(float)
        for t, x in v.items():
            for i, y in index.get(t, ()):
                score[i] += x * y
        if max(score.values(), default=0) >= SAME:
            shared += 1
        else:
            gaps.append((path, url, terms))

    # group by the word, or pair of words, that sets the competitor's gap pages apart from my site
    def keys(terms):
        return {(t,) for t in terms} | {(terms[i], terms[i + 1]) for i in range(len(terms) - 1)}

    use_a, use_b = (Counter(k for _, _, ts in d for k in keys(ts)) for d in (a, b))

    def lift(k):
        return min(4, math.log2(((use_b[k] + 0.5) / (len(b) + 1)) / ((use_a[k] + 0.5) / (len(a) + 1))))

    brand = "".join(re.split(r"[.\-]", bare(theirs["host"]))[:-1])

    def own_name(k):        # "himalayan glacier" on himalayanglacier.com is their name, not a topic
        text = "".join(name[t].most_common(1)[0][0] for t in k)
        return len(text) > 3 and text in brand

    groups, left, most = [], list(gaps), max(4, len(gaps) * 0.2)
    while left and len(groups) < 8:
        count = Counter(k for _, _, ts in left for k in keys(ts))
        score = {k: n * lift(k) * (1.8 if len(k) == 2 else 1) for k, n in count.items() if 2 <= n <= most and lift(k) > 1 and not own_name(k)}
        if not score:
            break
        best = max(score, key=lambda k: (score[k], k))
        inside = [g for g in left if best in keys(g[2])]
        left = [g for g in left if best not in keys(g[2])]
        title = " ".join(name[t].most_common(1)[0][0] for t in best)
        groups.append({"topic": tidy(title), "count": len(inside), "pages": [{"title": label(p), "url": u} for p, u, _ in inside[:3]]})
    for p, u, terms in sorted(left, key=lambda g: -len(g[2])):      # fill up with single pages
        if len(groups) >= 6:
            break
        groups.append({"topic": label(p), "count": 1, "pages": [{"title": label(p), "url": u}]})
    return {
        "mine": {"host": bare(mine["host"]), "pages": len(a), "source": mine["source"], "capped": mine.get("capped", False)},
        "theirs": {"host": bare(theirs["host"]), "pages": len(b), "source": theirs["source"], "capped": theirs.get("capped", False)},
        "shared": shared, "gaps": len(gaps), "topics": sorted(groups, key=lambda g: -g["count"]),
    }


class handler(Tool):
    LIMITS = {"gap": (5, 600)}

    def run(self, step, data):
        mine, theirs = clean_host(str(data.get("mine", ""))), clean_host(str(data.get("theirs", "")))
        if bare(mine) == bare(theirs):
            raise Refused("Those are the same site. Put a competitor in the second box.")
        with concurrent.futures.ThreadPoolExecutor(2) as pool:
            jobs = [pool.submit(site_pages, h) for h in (mine, theirs)]
            return compare(*[j.result() for j in jobs])
