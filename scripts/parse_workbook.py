"""Parse 498R_Team_Workbook.html into structured JSON for the React app."""
import json, re, sys
from html.parser import HTMLParser
from html import escape

VOID = {"br", "img", "input", "meta", "link", "hr", "wbr", "col", "source"}


class Node:
    def __init__(self, tag, attrs, parent=None):
        self.tag, self.attrs, self.parent, self.children = tag, dict(attrs), parent, []

    @property
    def cls(self):
        return (self.attrs.get("class") or "").split()

    def find_all(self, tag=None, cls=None, direct=False):
        out = []
        for c in self.children:
            if isinstance(c, Node):
                if (tag is None or c.tag == tag) and (cls is None or cls in c.cls):
                    out.append(c)
                if not direct:
                    out.extend(c.find_all(tag, cls))
        return out

    def find(self, tag=None, cls=None, direct=False):
        r = self.find_all(tag, cls, direct)
        return r[0] if r else None

    def text(self):
        s = "".join(c if isinstance(c, str) else c.text() for c in self.children)
        return re.sub(r"\s+", " ", s).strip()

    def raw_text(self):
        return "".join(c if isinstance(c, str) else c.raw_text() for c in self.children)

    def inner_html(self):
        parts = []
        for c in self.children:
            if isinstance(c, str):
                parts.append(escape(c, quote=False))
            elif c.tag in ("input",):
                continue
            else:
                parts.append(f"<{c.tag}>{c.inner_html()}</{c.tag}>")
        return re.sub(r"\s+", " ", "".join(parts)).strip()


class Builder(HTMLParser):
    def __init__(self):
        super().__init__(convert_charrefs=True)
        self.root = Node("root", {})
        self.cur = self.root
        self.in_pre = False

    def handle_starttag(self, tag, attrs):
        n = Node(tag, attrs, self.cur)
        self.cur.children.append(n)
        if tag not in VOID:
            self.cur = n

    def handle_endtag(self, tag):
        if tag in VOID:
            return
        n = self.cur
        while n is not None and n.tag != tag:
            n = n.parent
        if n is not None and n.parent is not None:
            self.cur = n.parent

    def handle_data(self, data):
        self.cur.children.append(data)


def block_heading(sec):
    h = sec.find("h5")
    return h.text().split(" ·")[0].strip() if h else ""


def li_html(ul):
    return [li.inner_html() for li in ul.find_all("li", direct=True)] if ul else []


def parse_week(art, mkey):
    wid = art.attrs["id"]                     # m1-w1
    wnum = int(wid.split("-w")[1])
    wk = art.find("span", "wk").text()        # Week 1 · Setup & literature
    week = {
        "id": wid,
        "member": mkey,
        "week": wnum,
        "phase": wk.split("·", 1)[1].strip() if "·" in wk else wk,
        "title": art.find("h4").text(),
        "handoff": None,
        "goal": "",
        "timePlan": [],
        "steps": [],
        "code": [],
        "show": [],
        "expected": [],
        "faculty": [],
        "github": [],
        "papers": [],
        "errors": [],
        "tips": [],
        "warnings": [],
    }
    ho = art.find("p", "handoff")
    if ho:
        lbl = ho.find("span", "lbl")
        ho.children = [c for c in ho.children if c is not lbl]
        week["handoff"] = ho.inner_html()

    for fig in art.find_all("figure", "code"):
        cap = fig.find("figcaption")
        code = fig.find("code")
        week["code"].append({"caption": cap.text() if cap else "", "code": code.raw_text() if code else ""})

    for sec in art.find_all("section", "blk"):
        h = block_heading(sec)
        if h == "Goal":
            week["goal"] = sec.find("p").inner_html()
        elif h == "Time plan":
            week["timePlan"] = li_html(sec.find("ul"))
        elif h == "How to do it":
            for li in sec.find("ol").find_all("li", direct=True):
                inp = li.find("input")
                lab = li.find("label")
                week["steps"].append({"id": inp.attrs["id"], "html": lab.inner_html()})
        elif h == "Show on Tuesday":
            week["show"] = li_html(sec.find("ul"))
        elif h == "Expected result":
            week["expected"] = li_html(sec.find("ul"))
        elif h == "Update for the faculty":
            week["faculty"] = li_html(sec.find("ul"))
        elif h == "Upload to GitHub":
            week["github"] = li_html(sec.find("ul"))
        elif h == "Papers to read this week":
            for tr in sec.find("tbody").find_all("tr", direct=True):
                tds = tr.find_all("td", direct=True)
                where = tds[1].find("div", "where")
                title = tds[1].find("b")
                week["papers"].append({
                    "num": tds[0].text(),
                    "title": title.text() if title else tds[1].text(),
                    "where": where.text() if where else "",
                    "what": tds[2].inner_html(),
                })
        elif h == "Possible errors and fixes":
            for tr in sec.find("tbody").find_all("tr", direct=True):
                tds = tr.find_all("td", direct=True)
                week["errors"].append({"problem": tds[0].inner_html(), "fix": tds[1].inner_html()})
        elif h.startswith("Tips"):
            week["tips"] = li_html(sec.find("ul"))
        elif h == "Warnings":
            week["warnings"] = li_html(sec.find("ul"))
    return week


def main(src, dst):
    b = Builder()
    b.feed(open(src, encoding="utf-8").read())
    root = b.root
    wrap = root.find("div", "wrap")
    intro = wrap.find("header", "intro")

    out = {
        "title": intro.find("h1").text(),
        "eyebrow": intro.find("div", "eyebrow").text(),
        "intro": intro.find("p").text(),
        "plate": [d.text() for d in intro.find("div", "plate").find_all("div", direct=True)],
        "members": [],
        "matrix": [],
        "guides": [],
        "final": {},
    }

    # Matrix
    table = wrap.find("div", "matrix").find("table")
    for tr in table.find("tbody").find_all("tr", direct=True):
        th = tr.find("th", direct=True)
        tds = tr.find_all("td", direct=True)
        out["matrix"].append({
            "week": int(th.find("span", "wn").text().lstrip("W")),
            "phase": th.find("span", "wtt").text(),
            "tasks": {f"m{i+1}": tds[i].text() for i in range(4)},
            "teamShows": tds[4].text(),
        })

    # Guides ("How we work")
    guides_div = wrap.find("div", "guides", direct=True)
    for g in guides_div.find_all("section", "guide", direct=True):
        item = {"title": g.find("h3").text(), "items": [], "note": "", "code": None}
        lst = g.find("ol") or g.find("ul")
        item["items"] = li_html(lst)
        note = g.find("p", "note")
        if note:
            item["note"] = note.inner_html()
        fig = g.find("figure", "code")
        if fig:
            item["code"] = {"caption": fig.find("figcaption").text(), "code": fig.find("code").raw_text()}
        out["guides"].append(item)

    # Members
    for sec in wrap.find_all("section", "member", direct=True):
        mkey = sec.attrs["id"]
        head = sec.find("div", "mhead")
        dl = head.find("dl")
        dts = [d.text() for d in dl.find_all("dt")]
        dds = [d.text() for d in dl.find_all("dd")]
        meta = dict(zip(dts, dds))
        member = {
            "key": mkey,
            "num": int(mkey[1:]),
            "role": head.find("h3").text(),
            "summary": head.find("p").text(),
            "papers": meta.get("Papers", ""),
            "time": meta.get("Time", ""),
            "weeks": [parse_week(a, mkey) for a in sec.find_all("article", "week", direct=True)],
        }
        out["members"].append(member)

    # Final section
    fin = wrap.find("section", "final", direct=True)
    checks = fin.find("ul", "checks")
    out["final"]["checklist"] = [{"id": li.find("input").attrs["id"], "html": li.find("label").inner_html()}
                                 for li in checks.find_all("li", direct=True)]
    qa = fin.find("dl", "qa")
    dts, dds = qa.find_all("dt", direct=True), qa.find_all("dd", direct=True)
    out["final"]["qa"] = [{"q": a.text(), "a": b.inner_html()} for a, b in zip(dts, dds)]

    json.dump(out, open(dst, "w", encoding="utf-8"), ensure_ascii=False, indent=1)
    total = sum(len(w["steps"]) for m in out["members"] for w in m["weeks"])
    print("members", len(out["members"]), "weeks", [len(m["weeks"]) for m in out["members"]], "steps", total)
    for m in out["members"]:
        for w in m["weeks"]:
            missing = [k for k in ("goal", "steps", "tips", "warnings", "show") if not w[k]]
            if missing:
                print("missing", w["id"], missing)


if __name__ == "__main__":
    main(sys.argv[1], sys.argv[2])
