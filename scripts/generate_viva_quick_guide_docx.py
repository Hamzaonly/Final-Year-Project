from pathlib import Path
import re

from docx import Document
from docx.enum.section import WD_SECTION_START
from docx.enum.table import WD_CELL_VERTICAL_ALIGNMENT, WD_TABLE_ALIGNMENT
from docx.enum.text import WD_ALIGN_PARAGRAPH
from docx.oxml import OxmlElement
from docx.oxml.ns import qn
from docx.shared import Inches, Pt, RGBColor


ROOT = Path(__file__).resolve().parents[1]
SOURCE = ROOT / "AURA_VIVA_QUICK_GUIDE.md"
OUTPUT = ROOT / "AURA_VIVA_QUICK_PREPARATION_GUIDE.docx"

TEAL = "0F766E"
DARK = "172033"
LIGHT = "E8F5F3"
PALE = "F4FAF9"
WHITE = "FFFFFF"
GRAY = "667085"


def shade(cell, fill):
    props = cell._tc.get_or_add_tcPr()
    shd = props.find(qn("w:shd"))
    if shd is None:
        shd = OxmlElement("w:shd")
        props.append(shd)
    shd.set(qn("w:fill"), fill)


def margins(cell, top=90, start=100, bottom=90, end=100):
    props = cell._tc.get_or_add_tcPr()
    tc_mar = props.first_child_found_in("w:tcMar")
    if tc_mar is None:
        tc_mar = OxmlElement("w:tcMar")
        props.append(tc_mar)
    for name, value in (("top", top), ("start", start), ("bottom", bottom), ("end", end)):
        node = tc_mar.find(qn(f"w:{name}"))
        if node is None:
            node = OxmlElement(f"w:{name}")
            tc_mar.append(node)
        node.set(qn("w:w"), str(value))
        node.set(qn("w:type"), "dxa")


def set_repeat_table_header(row):
    tr_pr = row._tr.get_or_add_trPr()
    repeat = OxmlElement("w:tblHeader")
    repeat.set(qn("w:val"), "true")
    tr_pr.append(repeat)


def set_keep_with_next(paragraph):
    p_pr = paragraph._p.get_or_add_pPr()
    keep = OxmlElement("w:keepNext")
    p_pr.append(keep)


def page_number(paragraph):
    paragraph.alignment = WD_ALIGN_PARAGRAPH.RIGHT
    run = paragraph.add_run("AURA Viva Guide   |   ")
    run.font.size = Pt(8)
    run.font.color.rgb = RGBColor(102, 112, 133)
    fld_begin = OxmlElement("w:fldChar")
    fld_begin.set(qn("w:fldCharType"), "begin")
    instr = OxmlElement("w:instrText")
    instr.set(qn("xml:space"), "preserve")
    instr.text = "PAGE"
    fld_end = OxmlElement("w:fldChar")
    fld_end.set(qn("w:fldCharType"), "end")
    run._r.append(fld_begin)
    run._r.append(instr)
    run._r.append(fld_end)


def add_inline(paragraph, text, color=None):
    pattern = re.compile(r"(\*\*[^*]+\*\*|`[^`]+`)")
    cursor = 0
    for match in pattern.finditer(text):
        if match.start() > cursor:
            run = paragraph.add_run(text[cursor:match.start()])
            if color:
                run.font.color.rgb = RGBColor.from_string(color)
        token = match.group(0)
        if token.startswith("**"):
            run = paragraph.add_run(token[2:-2])
            run.bold = True
        else:
            run = paragraph.add_run(token[1:-1])
            run.font.name = "Consolas"
            run.font.size = Pt(8.5)
            run.font.color.rgb = RGBColor(15, 118, 110)
        cursor = match.end()
    if cursor < len(text):
        run = paragraph.add_run(text[cursor:])
        if color:
            run.font.color.rgb = RGBColor.from_string(color)


def add_cover(document):
    section = document.sections[0]
    section.top_margin = Inches(0.55)
    section.bottom_margin = Inches(0.55)
    section.left_margin = Inches(0.7)
    section.right_margin = Inches(0.7)

    banner = document.add_table(rows=1, cols=1)
    banner.alignment = WD_TABLE_ALIGNMENT.CENTER
    cell = banner.cell(0, 0)
    shade(cell, TEAL)
    margins(cell, 220, 240, 220, 240)
    p = cell.paragraphs[0]
    p.alignment = WD_ALIGN_PARAGRAPH.CENTER
    r = p.add_run("AURA")
    r.bold = True
    r.font.name = "Aptos Display"
    r.font.size = Pt(35)
    r.font.color.rgb = RGBColor(255, 255, 255)
    p = cell.add_paragraph()
    p.alignment = WD_ALIGN_PARAGRAPH.CENTER
    r = p.add_run("AI-based Unified Rehearsal Assistant")
    r.font.size = Pt(13)
    r.font.color.rgb = RGBColor(220, 252, 247)

    document.add_paragraph()
    p = document.add_paragraph()
    p.alignment = WD_ALIGN_PARAGRAPH.CENTER
    r = p.add_run("VIVA QUICK PREPARATION GUIDE")
    r.bold = True
    r.font.name = "Aptos Display"
    r.font.size = Pt(24)
    r.font.color.rgb = RGBColor.from_string(DARK)
    p = document.add_paragraph()
    p.alignment = WD_ALIGN_PARAGRAPH.CENTER
    r = p.add_run("Point-to-point project understanding for 1-2 hours of study")
    r.font.size = Pt(12)
    r.font.color.rgb = RGBColor.from_string(GRAY)

    document.add_paragraph()
    info = document.add_table(rows=4, cols=2)
    info.alignment = WD_TABLE_ALIGNMENT.CENTER
    info.style = "Table Grid"
    facts = [
        ("Frontend", "React + TypeScript + Tailwind CSS"),
        ("Backend", "Node.js + Express + TypeScript"),
        ("AI models", "Gemini 2.5 Flash + MediaPipe"),
        ("Database", "Firebase Cloud Firestore"),
    ]
    for i, (key, value) in enumerate(facts):
        shade(info.cell(i, 0), LIGHT)
        for cell in info.rows[i].cells:
            margins(cell)
            cell.vertical_alignment = WD_CELL_VERTICAL_ALIGNMENT.CENTER
        p1 = info.cell(i, 0).paragraphs[0]
        p1.add_run(key).bold = True
        p2 = info.cell(i, 1).paragraphs[0]
        p2.add_run(value)

    document.add_paragraph()
    box = document.add_table(rows=1, cols=1)
    cell = box.cell(0, 0)
    shade(cell, PALE)
    margins(cell, 160, 190, 160, 190)
    p = cell.paragraphs[0]
    p.alignment = WD_ALIGN_PARAGRAPH.CENTER
    r = p.add_run("Study order: 60-second summary -> stack -> workflow -> AI/video/audio -> scoring -> security -> viva Q&A")
    r.bold = True
    r.font.color.rgb = RGBColor.from_string(TEAL)

    p = document.add_paragraph()
    p.alignment = WD_ALIGN_PARAGRAPH.CENTER
    p.paragraph_format.space_before = Pt(18)
    r = p.add_run("Prepared from the current AURA source code")
    r.italic = True
    r.font.size = Pt(9)
    r.font.color.rgb = RGBColor.from_string(GRAY)

    document.add_page_break()


def add_table(document, lines, index):
    raw = []
    while index < len(lines) and lines[index].strip().startswith("|"):
        raw.append(lines[index].strip())
        index += 1
    parsed = [[c.strip() for c in row.strip("|").split("|")] for row in raw]
    if len(parsed) < 2:
        return index
    data = [parsed[0]] + parsed[2:]
    columns = max(len(row) for row in data)
    table = document.add_table(rows=len(data), cols=columns)
    table.style = "Table Grid"
    table.alignment = WD_TABLE_ALIGNMENT.CENTER
    table.autofit = True
    set_repeat_table_header(table.rows[0])
    for row_index, row in enumerate(data):
        for col_index in range(columns):
            cell = table.cell(row_index, col_index)
            cell.text = ""
            cell.vertical_alignment = WD_CELL_VERTICAL_ALIGNMENT.CENTER
            margins(cell)
            value = row[col_index] if col_index < len(row) else ""
            add_inline(cell.paragraphs[0], value)
            for paragraph in cell.paragraphs:
                paragraph.paragraph_format.space_after = Pt(1)
                for run in paragraph.runs:
                    run.font.size = Pt(8.5)
            if row_index == 0:
                shade(cell, TEAL)
                for run in cell.paragraphs[0].runs:
                    run.bold = True
                    run.font.color.rgb = RGBColor(255, 255, 255)
            elif row_index % 2 == 0:
                shade(cell, PALE)
    document.add_paragraph().paragraph_format.space_after = Pt(1)
    return index


def build():
    document = Document()
    add_cover(document)

    styles = document.styles
    normal = styles["Normal"]
    normal.font.name = "Aptos"
    normal.font.size = Pt(9.5)
    normal.font.color.rgb = RGBColor.from_string(DARK)
    normal.paragraph_format.space_after = Pt(4)
    normal.paragraph_format.line_spacing = 1.06

    for level, size, color in (
        (1, 22, TEAL),
        (2, 15, TEAL),
        (3, 11.5, DARK),
    ):
        style = styles[f"Heading {level}"]
        style.font.name = "Aptos Display"
        style.font.size = Pt(size)
        style.font.bold = True
        style.font.color.rgb = RGBColor.from_string(color)
        style.paragraph_format.space_before = Pt(10 if level > 1 else 0)
        style.paragraph_format.space_after = Pt(5)

    for section in document.sections:
        section.top_margin = Inches(0.62)
        section.bottom_margin = Inches(0.6)
        section.left_margin = Inches(0.68)
        section.right_margin = Inches(0.68)
        page_number(section.footer.paragraphs[0])

    lines = SOURCE.read_text(encoding="utf-8").splitlines()
    index = 1  # cover already contains document title
    in_code = False
    code = []
    while index < len(lines):
        stripped = lines[index].strip()

        if stripped.startswith("```"):
            if not in_code:
                in_code = True
                code = []
            else:
                table = document.add_table(rows=1, cols=1)
                cell = table.cell(0, 0)
                shade(cell, "EEF2F6")
                margins(cell, 120, 160, 120, 160)
                p = cell.paragraphs[0]
                r = p.add_run("\n".join(code))
                r.font.name = "Consolas"
                r.font.size = Pt(8.5)
                r.font.color.rgb = RGBColor.from_string(DARK)
                in_code = False
                document.add_paragraph().paragraph_format.space_after = Pt(1)
            index += 1
            continue
        if in_code:
            code.append(lines[index])
            index += 1
            continue
        if stripped.startswith("|"):
            index = add_table(document, lines, index)
            continue
        if not stripped or stripped == "---":
            index += 1
            continue

        heading = re.match(r"^(#{2,3})\s+(.+)$", stripped)
        if heading:
            level = len(heading.group(1)) - 1
            p = document.add_heading(heading.group(2), level=level)
            set_keep_with_next(p)
            index += 1
            continue

        quote = re.match(r"^>\s?(.*)$", stripped)
        if quote:
            table = document.add_table(rows=1, cols=1)
            cell = table.cell(0, 0)
            shade(cell, LIGHT)
            margins(cell, 130, 170, 130, 170)
            p = cell.paragraphs[0]
            add_inline(p, quote.group(1))
            for run in p.runs:
                run.bold = True
                run.font.color.rgb = RGBColor.from_string(TEAL)
            document.add_paragraph().paragraph_format.space_after = Pt(1)
            index += 1
            continue

        bullet = re.match(r"^-\s+(.+)$", stripped)
        if bullet:
            p = document.add_paragraph(style="List Bullet")
            p.paragraph_format.left_indent = Inches(0.22)
            p.paragraph_format.first_line_indent = Inches(-0.14)
            p.paragraph_format.space_after = Pt(2)
            add_inline(p, bullet.group(1))
            index += 1
            continue

        numbered = re.match(r"^\d+\.\s+(.+)$", stripped)
        if numbered:
            p = document.add_paragraph(style="List Number")
            p.paragraph_format.left_indent = Inches(0.24)
            p.paragraph_format.first_line_indent = Inches(-0.16)
            p.paragraph_format.space_after = Pt(2)
            add_inline(p, numbered.group(1))
            index += 1
            continue

        p = document.add_paragraph()
        add_inline(p, stripped)
        index += 1

    document.core_properties.title = "AURA Viva Quick Preparation Guide"
    document.core_properties.subject = "Point-to-point AURA project understanding"
    document.core_properties.author = "AURA Project Team"
    document.save(OUTPUT)
    print(OUTPUT)


if __name__ == "__main__":
    build()
