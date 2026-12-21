#!/usr/bin/env python3
"""bandup-db.drawio: xếp lại bảng theo FK (cha trái, con phải), nối crow's foot vào đúng dòng khoá,
mỗi quan hệ một rãnh riêng giữa các cột. Thêm schema auth (Better Auth) vào trang identity.
Nguồn sự thật: db/<module>.sql + db/auth.sql. Chạy lại được: bỏ mọi edge cũ rồi sinh lại."""
import re, sys, math, pathlib

DB = pathlib.Path(sys.argv[1])
SRC = DB / "bandup-db.drawio"
text = SRC.read_text()
ROW, HEAD, GAP_Y, LANE = 24, 30, 40, 14


def parse_sql(path):
    sql = re.sub(r"--[^\n]*", "", path.read_text())
    tables = {}
    for m in re.finditer(r"CREATE TABLE\s+(?:\w+\.)?\"?(\w+)\"?\s*\((.*?)\n\);", sql, re.S):
        name, body = m.group(1), m.group(2)
        cols, fks, pk_cols, parts, depth, cur = [], [], [], [], 0, ""
        for ch in body:
            depth += (ch == "(") - (ch == ")")
            if ch == "," and depth == 0: parts.append(cur); cur = ""
            else: cur += ch
        parts.append(cur)
        for p in parts:
            p = " ".join(p.split())
            if not p: continue
            mpk = re.match(r"PRIMARY KEY \((.*?)\)", p)
            if mpk: pk_cols = [c.strip().strip('"') for c in mpk.group(1).split(",")]; continue
            if re.match(r"(FOREIGN KEY|CONSTRAINT)", p): sys.exit(f"FK cấp bảng chưa hỗ trợ: {p}")
            if re.match(r"(UNIQUE|CHECK)\b", p): continue
            mc = re.match(r"\"?(\w+)\"?\s+(\S+)(.*)", p)
            cname, ctype, rest = mc.groups()
            pk = "PRIMARY KEY" in rest
            cols.append([cname, not ("NOT NULL" in rest or pk), "UNIQUE" in rest or pk, pk, ctype])
            mr = re.search(r"REFERENCES\s+(?:\w+\.)?\"?(\w+)\"?\((\w+)\)", rest)
            if mr: fks.append((cname, mr.group(1), mr.group(2)))
        for c in cols:
            if c[0] in pk_cols: c[1], c[3] = False, True
            if len(pk_cols) > 1 and c[0] in pk_cols: c[2] = False  # PK ghép: không phải 1-1
        tables[name] = {"cols": cols, "fks": fks}
    return tables


def table_xml(name, cols):
    """name 'auth.user' -> id 'auth.user'. cols [(key,name,type)] -> (xml, w, h) (x,y đặt sau)"""
    nw = max(102, math.ceil(max(len(c[1]) for c in cols) * 7.5 + 12)); tw, kw = 94, 48
    w, h = kw + nw + tw, HEAD + ROW * len(cols)
    out = [f'<mxCell id="{name}" value="{name.split(".")[-1]}" style="shape=table;startSize=30;container=1;collapsible=0;childLayout=tableLayout;fixedRows=1;rowLines=0;fontStyle=1;align=center;resizeLast=1;html=1;fillColor=#FFFFFF;strokeColor=#000000;fontColor=#000000;" vertex="1" parent="1">\n          <mxGeometry x="0" y="0" width="{w}" height="{h}" as="geometry" />\n        </mxCell>']
    cell = "shape=partialRectangle;connectable=0;fillColor=none;top=0;left=0;bottom=0;right=0;overflow=hidden;whiteSpace=wrap;html=1;fontColor=#000000;"
    for i, (key, cn, ty) in enumerate(cols):
        rid = f"{name}__{cn}"
        out.append(f'<mxCell id="{rid}" value="" style="shape=tableRow;horizontal=0;startSize=0;swimlaneHead=0;swimlaneBody=0;fillColor=none;collapsible=0;dropTarget=0;points=[[0,0.5],[1,0.5]];portConstraint=eastwest;top=0;left=0;right=0;bottom={1 if i == 0 else 0};strokeColor=#000000;html=1;" vertex="1" parent="{name}"><mxGeometry y="{HEAD+ROW*i}" width="{w}" height="{ROW}" as="geometry" /></mxCell>')
        bold = "fontStyle=1;" if key.startswith("PK") else ""
        for j, (val, cx, cw, al) in enumerate([(key, 0, kw, "center;"), (cn, kw, nw, "left;spacingLeft=6;"), (ty, kw + nw, tw, "left;spacingLeft=6;")]):
            out.append(f'<mxCell id="{rid}__{j}" value="{val}" style="{cell}align={al}{bold if j < 2 else ""}" vertex="1" parent="{rid}"><mxGeometry x="{cx}" width="{cw}" height="{ROW}" as="geometry"><mxRectangle width="{cw}" height="{ROW}" as="alternateBounds" /></mxGeometry></mxCell>')
    return "\n        ".join(out), w, h


def layout(tb, edges, pin=None):
    """tb {name:{w,h,cols:[names]}}, edges [{id,child,ccol,parent,pcol,...}] -> pos{name:(x,y)}, waypoints{id:[(x,y)]}"""
    par = {n: set() for n in tb}; chi = {n: set() for n in tb}
    for e in edges:
        if e["child"] != e["parent"]:
            par[e["child"]].add(e["parent"]); chi[e["parent"]].add(e["child"])
    col = {}
    def rank(n, stack=()):
        if n in col: return col[n]
        if n in stack: sys.exit(f"vòng FK tại {n}")
        col[n] = 1 + max((rank(p, stack + (n,)) for p in par[n]), default=-1)
        return col[n]
    for n in tb: rank(n)
    for n in tb:  # gốc: kéo sát về phía con
        if not par[n] and chi[n]: col[n] = max(0, min(col[c] for c in chi[n]) - 1)
    for n, c in (pin or {}).items():
        if n in col: col[n] = c
    K = max(col.values())
    cols = [[n for n in sorted(tb) if col[n] == k] for k in range(K + 1)]
    y = {}
    def anchor(n, c, other_is_parent):  # y của dòng c trong bảng n (nếu đã đặt)
        return y[n] + HEAD + ROW * tb[n]["cols"].index(c) + ROW / 2
    def place(k, nbrs):
        want = {}
        for n in cols[k]:
            ys = []
            for e in edges:
                if e["child"] == e["parent"]: continue
                if e["child"] == n and e["parent"] in nbrs: ys.append(anchor(e["parent"], e["pcol"], 1) - (HEAD + ROW * tb[n]["cols"].index(e["ccol"]) + ROW / 2))
                if e["parent"] == n and e["child"] in nbrs: ys.append(anchor(e["child"], e["ccol"], 0) - (HEAD + ROW * tb[n]["cols"].index(e["pcol"]) + ROW / 2))
            want[n] = sum(ys) / len(ys) if ys else None
        order = sorted(cols[k], key=lambda n: (want[n] is None, want[n] if want[n] is not None else 0, n))
        top = 0
        for n in order:
            y[n] = max(top, want[n] if want[n] is not None else top); top = y[n] + tb[n]["h"] + GAP_Y
        cols[k] = order
    t = 0
    for n in cols[0]: y[n] = t; t += tb[n]["h"] + GAP_Y
    for _ in range(3):
        for k in range(1, K + 1): place(k, {n for c in cols[:k] for n in c})
        for k in range(K - 1, -1, -1): place(k, {n for c in cols[k + 1:] for n in c})
    miny = min(y.values())
    # hành lang trên cho cạnh vượt >1 cột
    long = [e for e in edges if e["child"] != e["parent"] and col[e["child"]] - col[e["parent"]] > 1]
    for i, e in enumerate(long): e["ycorr"] = miny - 30 - 16 * i
    # đoạn dọc theo từng gutter -> chia rãnh
    segs = {g: [] for g in range(K)}
    for e in edges:
        if e["child"] == e["parent"]: continue
        a, b = col[e["parent"]], col[e["child"]]
        yc = anchor(e["child"], e["ccol"], 0); yp = anchor(e["parent"], e["pcol"], 1)
        e["yc"], e["yp"], e["a"], e["b"] = yc, yp, a, b
        if b - a == 1: segs[a].append((min(yc, yp), max(yc, yp), e["id"], "m"))
        else:
            segs[b - 1].append((min(yc, e["ycorr"]), max(yc, e["ycorr"]), e["id"], "c"))
            segs[a].append((min(e["ycorr"], yp), max(e["ycorr"], yp), e["id"], "p"))
    lane, nl = {}, {}
    for g, ss in segs.items():
        ends = []
        for s in sorted(ss):
            for li, end in enumerate(ends):
                if end < s[0] - 6: ends[li] = s[1]; break
            else: li = len(ends); ends.append(s[1])
            lane[(g, s[2], s[3])] = li
        nl[g] = max(1, len(ends))
    # x của cột
    xl, x = [], 20
    for k in range(K + 1):
        xl.append(x); x += max(tb[n]["w"] for n in cols[k]) + (60 + LANE * nl.get(k, 1) if k < K else 0)
    def lx(g, e_id, kind):
        return xl[g] + max(tb[n]["w"] for n in cols[g]) + 30 + LANE * lane[(g, e_id, kind)]
    pos = {n: (xl[col[n]], y[n]) for n in tb}
    wps = {}
    for e in edges:
        if e["child"] == e["parent"]:
            n = e["child"]; xr = pos[n][0] + tb[n]["w"] + 26
            wps[e["id"]] = [(xr, anchor(n, e["ccol"], 0)), (xr, anchor(n, e["pcol"], 1))]
            continue
        a, b = e["a"], e["b"]
        if b - a == 1:
            x1 = lx(a, e["id"], "m"); wps[e["id"]] = [(x1, e["yc"]), (x1, e["yp"])]
        else:
            x1, x2 = lx(b - 1, e["id"], "c"), lx(a, e["id"], "p")
            wps[e["id"]] = [(x1, e["yc"]), (x1, e["ycorr"]), (x2, e["ycorr"]), (x2, e["yp"])]
    # đẩy toàn bộ xuống để không có toạ độ âm
    dy = 20 - min([miny] + [e["ycorr"] for e in long])
    pos = {n: (p[0], p[1] + dy) for n, p in pos.items()}
    wps = {i: [(px, py + dy) for px, py in w] for i, w in wps.items()}
    return pos, wps


def edge_xml(e, wp):
    if e.get("dashed"): start, end = "ERzeroToOne", "ERmandOne"
    else: start = "ERzeroToOne" if e["uniq"] else "ERzeroToMany"; end = "ERzeroToOne" if e["nullable"] else "ERmandOne"
    ports = ("exitX=1;exitY=0.5;exitDx=0;exitDy=0;entryX=1;entryY=0.5;entryDx=0;entryDy=0;" if e["child"] == e["parent"]
             else "exitX=0;exitY=0.5;exitDx=0;exitDy=0;entryX=1;entryY=0.5;entryDx=0;entryDy=0;")
    style = ("edgeStyle=orthogonalEdgeStyle;rounded=0;html=1;strokeColor=#000000;" + ("dashed=1;dashPattern=6 4;" if e.get("dashed") else "") + ports +
             f"startArrow={start};startFill=0;endArrow={end};endFill=0;endSize=10;startSize=10;")
    pts = "<Array as=\"points\">" + "".join(f'<mxPoint x="{round(px)}" y="{round(py)}" />' for px, py in wp) + "</Array>"
    return (f'<mxCell id="{e["id"]}" value="" style="{style}" edge="1" parent="1" source="{e["child"]}__{e["ccol"]}" target="{e["parent"]}__{e["pcol"]}">\n'
            f'          <mxGeometry relative="1" as="geometry">{pts}</mxGeometry>\n        </mxCell>')


report = []
for m in list(re.finditer(r'<diagram id="page-(\w+)" name="(\w+)">(.*?)</diagram>', text, re.S)):
    mod, page = m.group(2), m.group(3)
    sql = parse_sql(DB / f"{mod}.sql")
    if not any(t["fks"] for t in sql.values()) and mod != "identity":
        report.append((mod, 0, 0, "giữ nguyên")); continue
    page2, n_old = re.subn(r'\s*<mxCell id="(?:e|fk)\d+" value="[^"]*" style="[^"]*" edge="1".*?</mxCell>', "", page, flags=re.S)
    page2 = re.sub(r'\s*<mxCell id="auth\.[^"]*".*?</mxCell>', "", page2, flags=re.S)  # chạy lại được
    tb, edges, extra = {}, [], ""
    for t, d in sql.items():
        g = re.search(rf'<mxCell id="{t}" [^>]*>\s*<mxGeometry x="\d+" y="\d+" width="(\d+)" height="(\d+)"', page2)
        if g: tb[t] = {"w": int(g.group(1)), "h": int(g.group(2)), "cols": [c[0] for c in d["cols"]]}
        else:  # bảng mới (hoặc đổi tên) chưa có trong sơ đồ: sinh mới
            fkc = {f[0] for f in d["fks"]}
            xml, w, h = table_xml(t, [(",".join(k for k, on in (("PK", c[3]), ("FK", c[0] in fkc)) if on), c[0], c[4]) for c in d["cols"]])
            extra += "\n        " + xml
            tb[t] = {"w": w, "h": h, "cols": [c[0] for c in d["cols"]]}
    allsql = dict(sql)
    if mod == "identity":
        auth = parse_sql(DB / "auth.sql")
        for t, d in auth.items():
            fkc = {f[0] for f in d["fks"]}
            xml, w, h = table_xml(f"auth.{t}", [("PK" if c[3] else ("FK" if c[0] in fkc else ""), c[0], c[4]) for c in d["cols"]])
            extra += "\n        " + xml
            tb[f"auth.{t}"] = {"w": w, "h": h, "cols": [c[0] for c in d["cols"]]}
            allsql[f"auth.{t}"] = {"cols": d["cols"], "fks": [(c, f"auth.{p}", pc) for c, p, pc in d["fks"]]}
    n = 0
    for t, d in allsql.items():
        cm = {c[0]: c for c in d["cols"]}
        for (col, pt, pc) in d["fks"]:
            n += 1; c = cm[col]
            edges.append({"id": f"fk{n}", "child": t, "ccol": col, "parent": pt, "pcol": pc, "uniq": c[2], "nullable": c[1]})
    if mod == "identity":
        n += 1; edges.append({"id": f"fk{n}", "child": "app_user", "ccol": "auth_user_id", "parent": "auth.user", "pcol": "id", "dashed": True, "uniq": True, "nullable": False})
    pos, wps = layout(tb, edges, {'role': 1, 'permission': 1, 'role_permission': 2} if mod == 'identity' else None)
    page2 = page2.replace("</root>", extra.strip("\n") + ("\n        " if extra else "") + "\n        ".join(edge_xml(e, wps[e["id"]]) for e in edges) + "\n      </root>")
    for t, (x, y) in pos.items():
        if t.startswith("auth."):
            page2 = re.sub(rf'(<mxCell id="{re.escape(t)}" [^>]*>\s*<mxGeometry )x="0" y="0"', rf'\1x="{round(x)}" y="{round(y)}"', page2)
        else:
            page2 = re.sub(rf'(<mxCell id="{t}" [^>]*>\s*<mxGeometry )x="\d+" y="\d+"', rf'\1x="{round(x)}" y="{round(y)}"', page2)
    text = text.replace(page, page2)
    report.append((mod, n_old, len(edges), "xếp lại"))
SRC.write_text(text)
for r in report: print("%-11s edges cũ=%-3d mới=%-3d %s" % r)
