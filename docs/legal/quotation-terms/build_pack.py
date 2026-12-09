"""Builds the quotation T&C review pack from terms_source.py.

  python docs/legal/quotation-terms/build_pack.py <out_dir>

Writes into <out_dir>:
  1_Redline_EN-ZH.html / .pdf      two-stage bilingual redline + approval tables
  2_Clean_draft_for_legal_review.docx
  live_en.txt, live_zh.txt          wording-only text (what goes live)
  proposed_en.txt, proposed_zh.txt  wording + pending deal changes (plain)
"""
import difflib
import html
import os
import re
import subprocess
import sys

sys.path.insert(0, os.path.dirname(__file__))
from terms_source import (  # noqa: E402
    APPROVED, CHANGES, CLAUSES, CONSISTENCY, DEFS, PREVAILING, RECORDS, SOLICITOR_FOCUS, SOLICITOR_NOTES,
)


def payment_terms_presets() -> dict:
    """The Payment Terms texts printed on quotes, read from the app source."""
    src = open(os.path.join(os.path.dirname(__file__), '..', '..', '..', 'src', 'lib', 'payment-terms.ts'), encoding='utf-8').read()
    out = {}
    for kind in ('standard', 'po'):
        block = re.search(kind + r': \{(.*?)\n  \}', src, re.S).group(1)
        out[kind] = {lang: re.search(lang + r": '(.*?)',", block).group(1) for lang in ('label', 'en', 'zh')}
    return out

BASE_COMMIT = '7763d78'
EDGE = r'C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe'
FIG = re.compile(r'⟦(.*?)⟧')


def strip(s: str) -> str:
    return FIG.sub(r'\1', s)


def space_zh(s: str) -> str:
    """House style of the Chinese text: a space between CJK and digits ("之 50% 須")."""
    s = re.sub(r'([\u4e00-\u9fff])(⟦?\d)', r'\1 \2', s)
    return re.sub(r'(\d%?⟧?)([\u4e00-\u9fff])', r'\1 \2', s)


for _c in CLAUSES:
    for _k in ('word_zh', 'prop_zh'):
        if _c.get(_k):
            _c[_k] = space_zh(_c[_k])


def base_texts() -> dict:
    src = subprocess.run(['git', 'show', f'{BASE_COMMIT}:src/lib/company-details.ts'], capture_output=True, check=True).stdout.decode('utf-8')
    out = {}
    for lang, name in (('en', 'EN'), ('zh', 'ZH')):
        body = re.search(r'export const DEFAULT_TERMS_' + name + r' = `(.*?)`', src, re.S).group(1).strip()
        clauses = {}
        for block in body.split('\n\n'):
            head, rest = block.split('\n', 1)
            clauses[int(head.split('.')[0])] = (head.split('. ', 1)[1], rest)
        out[lang] = clauses
    return out


def version(c: dict, kind: str, lang: str) -> tuple:
    """(title, body) of a clause in `word` or `prop`; prop falls back to word."""
    title = c.get(f'prop_{lang}_title') if kind == 'prop' else None
    title = title or c[f'{lang}_title']
    body = c.get(f'{kind}_{lang}') if kind == 'prop' else None
    return title, body or c[f'word_{lang}']


def full_text(kind: str, lang: str, plain=True) -> str:
    parts = [DEFS[lang]]
    for c in CLAUSES:
        title, body = version(c, kind, lang)
        parts.append(f"{c['no']}. {title}\n{strip(body) if plain else body}")
    return '\n\n'.join(parts)


# ── redline ────────────────────────────────────────────────────────────────
def tokens(s: str, lang: str) -> list:
    if lang == 'en':
        return re.findall(r'\s+|[^\s]+', s)
    return re.findall(r'[A-Za-z0-9.%\'()/-]+|\s+|.', s)


def redline(a: str, b: str, lang: str) -> str:
    ta, tb = tokens(a, lang), tokens(b, lang)
    out = []
    for op, i1, i2, j1, j2 in difflib.SequenceMatcher(None, ta, tb, autojunk=False).get_opcodes():
        if op == 'equal':
            out.append(html.escape(''.join(ta[i1:i2])))
        if op in ('delete', 'replace'):
            out.append('<del>' + html.escape(''.join(ta[i1:i2])) + '</del>')
        if op in ('insert', 'replace'):
            out.append('<ins>' + html.escape(''.join(tb[j1:j2])) + '</ins>')
    return ''.join(out).replace('\n', '<br>')


def marked(s: str) -> str:
    """HTML with pending figures highlighted."""
    return FIG.sub(r'<mark>\1</mark>', html.escape(s)).replace('\n', '<br>')


FLAG_LABEL = {'PAY': 'PAY 付款', 'LIAB': 'LIAB 責任', 'TERM': 'TERM 終止'}

CSS = """
@page { size: A4; margin: 16mm 14mm; }
body { font-family: 'Segoe UI', 'Microsoft JhengHei', sans-serif; font-size: 9.5pt; color: #111; line-height: 1.45; }
h1 { font-size: 16pt; margin: 0 0 4pt; } h2 { font-size: 12.5pt; margin: 18pt 0 6pt; border-bottom: 1px solid #999; padding-bottom: 3pt; page-break-after: avoid; }
h3 { font-size: 10.5pt; margin: 12pt 0 4pt; page-break-after: avoid; }
p.meta { color: #555; margin: 0 0 10pt; }
table { width: 100%; border-collapse: collapse; margin: 4pt 0 10pt; page-break-inside: auto; }
tr { page-break-inside: avoid; }
th, td { border: 1px solid #bbb; padding: 4pt 5pt; vertical-align: top; text-align: left; }
th { background: #f0f0f0; font-weight: 600; }
td.no { width: 26pt; text-align: center; font-weight: 600; }
del { color: #b00020; text-decoration: line-through; background: #fde7ea; }
ins { color: #0b5394; text-decoration: underline; background: #e5f0fb; }
mark { background: #ffe58a; padding: 0 1pt; }
.flag { display: inline-block; border: 1px solid #b00020; color: #b00020; border-radius: 3pt; padding: 0 3pt; margin: 0 2pt 2pt 0; font-size: 8pt; font-weight: 600; white-space: nowrap; }
.flag.none { border-color: #777; color: #555; }
.pending { color: #b00020; font-weight: 600; white-space: nowrap; }
.box { border: 1px solid #bbb; background: #fafafa; padding: 6pt 8pt; margin: 6pt 0 10pt; }
.sol { background: #fff1f0; border-left: 3pt solid #b00020; }
.legend span { margin-right: 12pt; }
"""


def build_html(base: dict) -> str:
    h = []
    h.append('<h1>EaseCity Quotation Terms &amp; Conditions — Review Pack<br>報價單條款及細則 — 審閱文件</h1>')
    h.append('<p class="meta">Draft 2026-12-09 · Not yet adopted · 草擬本，尚未採用 · English prevails (see section 6) 以英文為準（見第 6 節）</p>')
    h.append('<div class="box legend"><b>Legend 圖例：</b> <span><del>deleted 刪除</del></span><span><ins>inserted 新增</ins></span>'
             '<span><mark>commercial figure — pending confirmation 商業數字，待確認</mark></span>'
             '<span><span class="flag">PAY</span> payment 付款</span><span><span class="flag">LIAB</span> liability 責任</span>'
             '<span><span class="flag">TERM</span> termination / notice 終止／通知</span></div>')

    h.append('<h2>1. Status of each set of changes 各組修改之狀態</h2>')
    h.append('<table><tr><th>Set 組別</th><th>What it is 內容</th><th>Status 狀態</th></tr>'
             '<tr><td>A</td><td>Wording edits only — grammar, defined terms, consistency between EN and ZH. The deal is unchanged. 純用字修訂——文法、定義、中英一致；交易條件不變。</td>'
             '<td>Approved by EaseCity 2026-12-09; <b>live</b> on quotations, subject to solicitor review. 已批准並已用於報價單，待律師審閱。</td></tr>'
             '<tr><td>A+</td><td>Deal changes approved by EaseCity — purchase-order acceptance and per-quotation Payment Terms (clauses 2, 3, 4, 17). 已批准之交易條件修改——採購單接單及個別報價付款條款（第 2、3、4、17 條）。</td>'
             '<td>Approved by EaseCity 2026-12-09; <b>live</b>, subject to solicitor review. 已批准並已採用，待律師審閱。</td></tr>'
             '<tr><td>B</td><td>Changes to the deal — payment, liability, termination and other commercial terms. 交易條件修改——付款、責任、終止及其他商業條款。</td>'
             '<td class="pending">PENDING APPROVAL 待批准 — not live 未採用</td></tr></table>')

    h.append('<h3>Set A+ — approved deal changes 已批准之交易條件修改</h3>')
    h.append('<table><tr><th class="no">Cl.</th><th>Change 修改</th><th>Affects 影響</th></tr>')
    for ch in APPROVED:
        flags = ''.join(f'<span class="flag">{FLAG_LABEL[f]}</span>' for f in ch['flags']) or '<span class="flag none">timing 時間</span>'
        h.append(f'<tr><td class="no">{ch["clause"]}</td><td>{html.escape(ch["what_en"])}<br>{html.escape(ch["what_zh"])}</td><td>{flags}</td></tr>')
    h.append('</table>')

    # Part A
    h.append('<h2>2. Sets A and A+ — redline: previous live text → current live text 甲組：現行文本對照</h2>')
    h.append('<table><tr><th class="no">No.</th><th>English</th><th>繁體中文</th></tr>')
    h.append(f'<tr><td class="no">—</td><td><ins>{html.escape(DEFS["en"])}</ins></td><td><ins>{html.escape(DEFS["zh"])}</ins></td></tr>')
    for c in CLAUSES:
        n = c['no']
        cells = []
        for lang in ('en', 'zh'):
            bt, bb = base[lang][n]
            wt, wb = version(c, 'word', lang)
            title = redline(bt, wt, lang)
            cells.append(f'<b>{title}</b><br>{redline(bb, strip(wb), lang)}')
        h.append(f'<tr><td class="no">{n}</td><td>{cells[0]}</td><td>{cells[1]}</td></tr>')
    h.append('</table>')

    # Part B
    h.append('<h2>3. Set B — changes to the deal (redline: wording-only → proposed) 乙組：交易條件修改</h2>')
    h.append('<p>Each change below is <span class="pending">pending approval</span>. Tick one box per row. 下列每項修改均<span class="pending">待批准</span>，請逐項勾選。</p>')
    h.append('<table><tr><th class="no">Cl.</th><th>Change 修改</th><th>Why 原因</th><th>Affects 影響</th><th>Decision 決定</th></tr>')
    for ch in CHANGES:
        flags = ''.join(f'<span class="flag">{FLAG_LABEL[f]}</span>' for f in ch['flags']) or '<span class="flag none">other 其他</span>'
        h.append(f'<tr><td class="no">{ch["clause"]}</td><td>{html.escape(ch["what_en"])}<br>{html.escape(ch["what_zh"])}</td>'
                 f'<td>{html.escape(ch["why_en"])}<br>{html.escape(ch["why_zh"])}</td><td>{flags}</td>'
                 '<td>☐ Approve 批准<br>☐ Reject 否決<br>☐ Amend 修改</td></tr>')
    h.append('</table>')
    h.append('<h3>Redline of the clauses changed in Set B 乙組修改條文之對照</h3>')
    h.append('<table><tr><th class="no">No.</th><th>English</th><th>繁體中文</th></tr>')
    for c in CLAUSES:
        if not c.get('prop_en'):
            continue
        cells = []
        for lang in ('en', 'zh'):
            wt, wb = version(c, 'word', lang)
            pt, pb = version(c, 'prop', lang)
            cells.append(f'<b>{redline(wt, pt, lang)}</b><br>{redline(strip(wb), strip(pb), lang)}')
        h.append(f'<tr><td class="no">{c["no"]}</td><td>{cells[0]}</td><td>{cells[1]}</td></tr>')
    h.append('</table>')

    # Commercial terms in practice
    h.append('<h2>4. Commercial terms in practice 商業條款之實際運作</h2>')
    h.append('<h3>4.1 Delivery, review and acceptance (proposed clause 7) 交付、審閱及驗收（擬議第 7 條）</h3>')
    h.append('<table><tr><th>Step 步驟</th><th>What happens 實際運作</th></tr>'
             '<tr><td>Delivery 交付</td><td>We email the Client that a deliverable is ready and give access (link, file or staging site). <b>The review period starts on that date.</b><br>本公司以電郵通知交付物已可供審閱並提供存取權（連結、檔案或測試網站），<b>審閱期由該日起計。</b></td></tr>'
             '<tr><td>Review 審閱</td><td>The Client has <mark>7 days</mark> to check it against the agreed scope.<br>客戶有 <mark>7 天</mark>按協定範圍審閱。</td></tr>'
             '<tr><td>If there is an issue 發現問題</td><td>Within those <mark>7 days</mark>, the Client emails us a list of each material non-conformity with enough detail to reproduce it (what, where, expected vs actual). We fix and redeliver; a new <mark>7-day</mark> period applies <i>only to the fixed items</i>.<br>客戶須於 <mark>7 天</mark>內以電郵列出每項重大不符之處，並提供足以重現問題之細節（內容、位置、預期與實際結果）。本公司修正後重新交付，<i>只就已修正項目</i>另設 <mark>7 天</mark>審閱期。</td></tr>'
             '<tr><td>Acceptance 驗收</td><td>Earliest of: the Client confirms in writing; the Client puts it live; or the <mark>7 days</mark> pass with no issue list. Minor issues that do not stop use do not hold up acceptance.<br>以下最早者：客戶書面確認；客戶正式上線；或 <mark>7 天</mark>屆滿而未有提交問題清單。不影響使用之輕微問題不會延遲驗收。</td></tr>'
             '<tr><td>Warranty 保證</td><td>Starts on acceptance (confirmed or deemed) and runs <mark>30 days</mark>. Defects found after acceptance — including minor issues noted at acceptance — are fixed free under clause 11 if reported in writing within the <mark>30 days</mark>. Deemed acceptance does not take away the warranty.<br>自驗收（確認或視為驗收）起計 <mark>30 天</mark>。驗收後發現之缺陷（包括驗收時記錄之輕微問題），如於 <mark>30 天</mark>內以書面報告，均按第 11 條免費修正。視為驗收不影響保證。</td></tr></table>')
    h.append('<div class="box">Example 例子: delivered Mon 1 Mar → review ends Mon 8 Mar. Client emails 2 issues on 5 Mar → fixed and redelivered 10 Mar → new review of those 2 items ends 17 Mar → accepted 17 Mar if no further notice → warranty to 16 Apr.<br>'
             '3 月 1 日（星期一）交付 → 審閱期至 3 月 8 日。客戶於 3 月 5 日電郵報告 2 項問題 → 3 月 10 日修正並重新交付 → 該 2 項之新審閱期至 3 月 17 日 → 如無進一步通知，3 月 17 日驗收 → 保證期至 4 月 16 日。</div>')
    presets = payment_terms_presets()
    h.append('<h3>4.2 Two kinds of client, one set of T&amp;C 兩類客戶，一套條款</h3>')
    h.append('<p>Each quotation prints one of these Payment Terms on page 1; clause 4 makes them prevail. Approved corporate clients accept by a matching purchase order (clause 2). 每份報價單首頁列印以下其中一款付款條款，並按第 4 條優先適用；獲批企業客戶以相符採購單接單（第 2 條）。</p>')
    h.append('<table><tr><th>Client 客戶</th><th>Payment Terms (EN)</th><th>付款條款（中文）</th></tr>')
    for kind in ('standard', 'po'):
        p = presets[kind]
        h.append(f'<tr><td>{html.escape(p["label"])}</td><td>{html.escape(p["en"])}</td><td>{html.escape(p["zh"])}</td></tr>')
    h.append('</table>')
    h.append('<div class="box">A PO that differs from the quotation (for example 60-day payment against our 30) is <b>not</b> an acceptance: agree the difference in writing before starting work — do not assume the quotation prevails. Invoices for PO clients go out on completion and delivery, without waiting for acceptance.<br>'
             '採購單如與報價單不符（例如寫 60 日付款而報價為 30 日），<b>不構成</b>接納：開工前須先以書面確認差異，不應假設報價單優先。採購單客戶於完成並交付後即開發票，毋須等待驗收。</div>')
    h.append('<h3>4.3 Non-solicitation fee (proposed clause 16) 不招攬費用（擬議第 16 條）</h3>')
    h.append('<table><tr><th>Question 問題</th><th>Answer 說明</th></tr>'
             '<tr><td>Calculated on 計算基礎</td><td><mark>30%</mark> of the person\'s remuneration for their first 12 months with the Client: gross salary (or contractor fees) agreed with the Client, plus any guaranteed bonus or allowance. Discretionary bonuses and benefits in kind are not included.<br>該人士受聘於客戶首 12 個月薪酬之 <mark>30%</mark>：與客戶議定之總薪金（或承辦費用），連同任何保證花紅或津貼；不包括酌情花紅及實物福利。</td></tr>'
             '<tr><td>Example 例子</td><td>Engaged at HK$40,000/month with a guaranteed 13th month: (40,000 × 13) × 30% = HK$156,000.<br>月薪港幣 40,000 元並有保證第 13 個月：(40,000 × 13) × 30% = 港幣 156,000 元。</td></tr>'
             '<tr><td>Why 30% 為何 30%</td><td>It approximates what replacing the person costs us: a recruitment agency placement fee (in Hong Kong commonly around 15–25% of first-year remuneration, higher for specialist roles — <i>to be verified against current market quotes</i>), plus the time to train a replacement and the disruption to live projects. A figure tied to that cost is more likely to be upheld as a genuine pre-estimate rather than struck down as a penalty. If the actual cost is closer to an agency fee alone, <b>20%</b> is easier to defend.<br>此數字約相等於本公司替換該人士之成本：獵頭或招聘公司費用（香港一般約為首年薪酬 15–25%，專業職位較高——<i>須以現行市場報價核實</i>），加上培訓替代人員之時間及對進行中項目之影響。與實際成本掛鈎之數字，較可能被視為合理預估而非罰款。如實際成本接近單純招聘費用，<b>20%</b> 較易站得住腳。</td></tr>'
             '<tr><td>Not covered 不適用</td><td>Hiring someone who answers a general job advert not aimed at our staff.<br>回應並非針對本公司員工之公開招聘廣告而受聘者。</td></tr></table>')

    # Figures
    h.append('<h2>5. Commercial figures — all pending confirmation 商業數字——全部待確認</h2>')
    h.append('<table><tr><th class="no">Cl.</th><th>Figure 數字</th><th>Status 狀態</th></tr>')
    seen = set()
    for c in CLAUSES:
        body = (c.get('prop_en') or c['word_en'])
        for fig in FIG.findall(body):
            key = (c['no'], fig)
            if key in seen:
                continue
            seen.add(key)
            h.append(f'<tr><td class="no">{c["no"]}</td><td><mark>{html.escape(fig)}</mark></td><td class="pending">Pending confirmation 待確認</td></tr>')
    h.append('</table>')

    # Consistency
    h.append('<h2>6. EN / ZH consistency and prevailing version 中英一致性及準據版本</h2>')
    h.append('<p>Both versions in Sets A and B were checked clause by clause for the same legal effect. Differences found in the previous live text, and how they are resolved: 甲、乙兩組之中英文本已逐條核對法律效果。先前文本之差異及處理如下：</p>')
    h.append('<table><tr><th class="no">Cl.</th><th>Difference in previous text 先前差異</th><th>Resolution 處理</th></tr>')
    for no, diff, fix in CONSISTENCY:
        h.append(f'<tr><td class="no">{no}</td><td>{html.escape(diff)}</td><td>{html.escape(fix)}</td></tr>')
    h.append('</table>')
    h.append(f'<div class="box sol"><b>Prevailing version 準據版本：English 英文</b><br>{html.escape(PREVAILING["en"])}<br>{html.escape(PREVAILING["zh"])}</div>')

    # Solicitor
    h.append('<h2>7. For review by a Hong Kong solicitor before adoption 採用前須由香港律師審閱</h2>')
    h.append('<h3>Priority — the three highest-risk points 優先——風險最高之三項</h3><table><tr><th class="no">Cl.</th><th>Question 問題</th></tr>')
    for no, en, zh in SOLICITOR_FOCUS:
        h.append(f'<tr><td class="no">{no}</td><td>{html.escape(en)}<br>{html.escape(zh)}</td></tr>')
    h.append('</table><h3>Clause notes 條文附註</h3>')
    for no, (en, zh) in SOLICITOR_NOTES.items():
        c = next(x for x in CLAUSES if x['no'] == no)
        h.append(f'<div class="box sol"><b>Clause {no} — {html.escape(c["en_title"])} 第 {no} 條 — {html.escape(c["zh_title"])}</b><br>{html.escape(en)}<br>{html.escape(zh)}</div>')
    h.append('<div class="box">Also for the solicitor: clause 8(e) (agreement under s.15 Copyright Ordinance), the deal changes flagged LIAB in Set B, and section 6 (prevailing version).<br>另請律師審閱：第 8(e) 條（《版權條例》第 15 條之協議）、乙組中標示 LIAB 之修改，以及第 6 節（準據版本）。</div>')

    h.append('<h2>8. Records to keep for every job 每項工作須保存之紀錄</h2><table><tr><th>Record 紀錄</th></tr>')
    for en, zh in RECORDS:
        h.append(f'<tr><td>{html.escape(en)}<br>{html.escape(zh)}</td></tr>')
    h.append('</table>')

    return f'<!doctype html><html lang="en"><head><meta charset="utf-8"><title>EaseCity T&amp;C review pack</title><style>{CSS}</style></head><body>{"".join(h)}</body></html>'


# ── clean draft (docx) ─────────────────────────────────────────────────────
def build_docx(path: str):
    from docx import Document
    from docx.enum.text import WD_COLOR_INDEX
    from docx.oxml import OxmlElement
    from docx.oxml.ns import qn
    from docx.shared import Pt, RGBColor

    doc = Document()
    st = doc.styles['Normal']
    st.font.name = 'Arial'
    st.font.size = Pt(10)
    st.element.rPr.rFonts.set(qn('w:eastAsia'), 'Microsoft JhengHei')

    def shade(par, fill):
        pPr = par._p.get_or_add_pPr()
        shd = OxmlElement('w:shd')
        shd.set(qn('w:val'), 'clear')
        shd.set(qn('w:color'), 'auto')
        shd.set(qn('w:fill'), fill)
        pPr.append(shd)

    def runs(par, text, bold=False):
        pos = 0
        for m in FIG.finditer(text):
            if m.start() > pos:
                r = par.add_run(text[pos:m.start()])
                r.bold = bold
            r = par.add_run(f'[{m.group(1)}]')
            r.bold = True
            r.font.highlight_color = WD_COLOR_INDEX.YELLOW
            pos = m.end()
        if pos < len(text):
            r = par.add_run(text[pos:])
            r.bold = bold

    def note(text, color=(0xB0, 0x00, 0x20)):
        p = doc.add_paragraph()
        r = p.add_run(text)
        r.italic = True
        r.font.size = Pt(8.5)
        r.font.color.rgb = RGBColor(*color)
        return p

    doc.add_heading('EaseCity Technologies Limited — Quotation Terms & Conditions', level=1)
    doc.add_paragraph('Clean draft for legal review · 2026-12-09 · NOT YET ADOPTED\n供法律審閱之清稿 · 尚未採用')
    doc.add_paragraph(
        'How to read this draft 閱讀說明:\n'
        '• Text = wording-only version (Set A) plus the proposed deal changes (Set B). Set B changes are PENDING APPROVAL; see the redline for each one.\n'
        '  文本 = 純用字修訂（甲組）加擬議交易條件修改（乙組）。乙組修改仍待批准，詳見對照文件。\n'
        '• [Yellow figures] are commercial figures pending confirmation. 黃色數字為待確認之商業數字。\n'
        '• Shaded clauses (11, 12, 16, 17) are flagged for review by a Hong Kong solicitor. 灰底條文（第 11、12、16、17 條）須由香港律師審閱。\n'
        '• Prevailing version: English. 準據版本：英文。See the note at the end. 見文末說明。')

    doc.add_heading('Priority for the solicitor 律師優先審閱', level=2)
    for no, en, zh in SOLICITOR_FOCUS:
        doc.add_paragraph(f'Clause {no}: {en}\n第 {no} 條：{zh}', style='List Number')
    doc.add_heading('Records to keep for every job 每項工作須保存之紀錄', level=2)
    for en, zh in RECORDS:
        doc.add_paragraph(f'{en}\n{zh}', style='List Bullet')

    changed = {}
    for ch in CHANGES:
        no = int(re.match(r'\d+', ch['clause']).group())
        changed.setdefault(no, set()).update(ch['flags'] or ['other'])

    for lang, heading in (('en', 'English version (prevails)'), ('zh', '繁體中文版本')):
        doc.add_page_break()
        doc.add_heading(heading, level=1)
        doc.add_paragraph(DEFS[lang])
        for c in CLAUSES:
            title, body = version(c, 'prop', lang)
            hp = doc.add_paragraph()
            hp.paragraph_format.space_before = Pt(8)
            hp.paragraph_format.keep_with_next = True
            runs(hp, f"{c['no']}. {title}", bold=True)
            pars = [hp]
            for line in body.split('\n'):
                p = doc.add_paragraph()
                runs(p, line)
                pars.append(p)
            if c['no'] in changed:
                tags = ', '.join(sorted(changed[c['no']]))
                pars.append(note(f'Contains deal changes pending approval ({tags}). 含待批准之交易條件修改。'))
            if c.get('solicitor'):
                for p in pars:
                    shade(p, 'EDEDED')
                en, zh = SOLICITOR_NOTES[c['no']]
                note('FOR HK SOLICITOR REVIEW 須由香港律師審閱: ' + (en if lang == 'en' else zh))

    doc.add_page_break()
    doc.add_heading('Prevailing version 準據版本', level=2)
    doc.add_paragraph(PREVAILING['en'])
    doc.add_paragraph(PREVAILING['zh'])
    doc.add_heading('EN / ZH consistency 中英一致性', level=2)
    t = doc.add_table(rows=1, cols=3)
    t.style = 'Table Grid'
    for i, h in enumerate(('Cl.', 'Difference in previous text', 'Resolution')):
        t.rows[0].cells[i].text = h
    for no, diff, fix in CONSISTENCY:
        cells = t.add_row().cells
        cells[0].text, cells[1].text, cells[2].text = no, diff, fix
    doc.save(path)


def main():
    out = sys.argv[1]
    os.makedirs(out, exist_ok=True)
    base = base_texts()
    for lang in ('en', 'zh'):
        open(os.path.join(out, f'live_{lang}.txt'), 'w', encoding='utf-8', newline='\n').write(full_text('word', lang))
        open(os.path.join(out, f'proposed_{lang}.txt'), 'w', encoding='utf-8', newline='\n').write(full_text('prop', lang))
    html_path = os.path.join(out, '1_Redline_EN-ZH.html')
    open(html_path, 'w', encoding='utf-8').write(build_html(base))
    pdf_path = os.path.join(out, '1_Redline_EN-ZH.pdf')
    subprocess.run([EDGE, '--headless', '--disable-gpu', '--no-pdf-header-footer', f'--print-to-pdf={pdf_path}',
                    'file:///' + html_path.replace('\\', '/')], check=True, capture_output=True)
    build_docx(os.path.join(out, '2_Clean_draft_for_legal_review.docx'))
    print('ok', out)


if __name__ == '__main__':
    main()
