from pathlib import Path
import re

from docx import Document
from docx.enum.section import WD_SECTION
from docx.enum.text import WD_ALIGN_PARAGRAPH
from docx.oxml import OxmlElement
from docx.oxml.ns import qn
from docx.shared import Inches, Pt, RGBColor


ROOT = Path(__file__).resolve().parents[1]
SOURCE = ROOT / "AURA_COMPLETE_PROJECT_DEFENSE_REPORT.md"
OUTPUT = ROOT / "AURA_COMPLETE_PROJECT_DEFENSE_REPORT.docx"


def set_cell_shading(cell, fill):
    tc_pr = cell._tc.get_or_add_tcPr()
    shading = OxmlElement("w:shd")
    shading.set(qn("w:fill"), fill)
    tc_pr.append(shading)


def add_inline_markdown(paragraph, text):
    pattern = re.compile(r"(\*\*[^*]+\*\*|`[^`]+`)")
    cursor = 0
    for match in pattern.finditer(text):
        if match.start() > cursor:
            paragraph.add_run(text[cursor:match.start()])
        token = match.group(0)
        if token.startswith("**"):
            run = paragraph.add_run(token[2:-2])
            run.bold = True
        else:
            run = paragraph.add_run(token[1:-1])
            run.font.name = "Consolas"
            run.font.size = Pt(9)
            run.font.color.rgb = RGBColor(15, 118, 110)
        cursor = match.end()
    if cursor < len(text):
        paragraph.add_run(text[cursor:])


def parse_table(lines, index, document):
    raw_rows = []
    while index < len(lines) and lines[index].strip().startswith("|"):
        raw_rows.append(lines[index].strip())
        index += 1
    if len(raw_rows) < 2:
        for row in raw_rows:
            document.add_paragraph(row)
        return index

    parsed = [
        [cell.strip() for cell in row.strip("|").split("|")]
        for row in raw_rows
    ]
    separator = parsed[1]
    if not all(re.fullmatch(r":?-{3,}:?", cell.replace(" ", "")) for cell in separator):
        for row in raw_rows:
            document.add_paragraph(row)
        return index

    data = [parsed[0]] + parsed[2:]
    column_count = max(len(row) for row in data)
    table = document.add_table(rows=len(data), cols=column_count)
    table.style = "Table Grid"
    for row_index, row in enumerate(data):
        for col_index in range(column_count):
            value = row[col_index] if col_index < len(row) else ""
            cell = table.cell(row_index, col_index)
            cell.text = ""
            add_inline_markdown(cell.paragraphs[0], value)
            if row_index == 0:
                set_cell_shading(cell, "0F766E")
                for run in cell.paragraphs[0].runs:
                    run.bold = True
                    run.font.color.rgb = RGBColor(255, 255, 255)
    document.add_paragraph()
    return index


def build():
    document = Document()
    section = document.sections[0]
    section.top_margin = Inches(0.65)
    section.bottom_margin = Inches(0.65)
    section.left_margin = Inches(0.7)
    section.right_margin = Inches(0.7)

    styles = document.styles
    styles["Normal"].font.name = "Aptos"
    styles["Normal"].font.size = Pt(10)
    styles["Normal"].paragraph_format.space_after = Pt(5)
    for level, size, color in [
        (1, 22, RGBColor(13, 148, 136)),
        (2, 16, RGBColor(15, 118, 110)),
        (3, 13, RGBColor(17, 94, 89)),
    ]:
        style = styles[f"Heading {level}"]
        style.font.name = "Aptos Display"
        style.font.size = Pt(size)
        style.font.color.rgb = color
        style.font.bold = True

    lines = SOURCE.read_text(encoding="utf-8").splitlines()
    index = 0
    in_code = False
    code_lines = []

    while index < len(lines):
        line = lines[index]
        stripped = line.strip()

        if stripped.startswith("```"):
            if not in_code:
                in_code = True
                code_lines = []
            else:
                paragraph = document.add_paragraph()
                paragraph.style = document.styles["Normal"]
                run = paragraph.add_run("\n".join(code_lines))
                run.font.name = "Consolas"
                run.font.size = Pt(8.5)
                paragraph.paragraph_format.left_indent = Inches(0.25)
                paragraph.paragraph_format.space_before = Pt(4)
                paragraph.paragraph_format.space_after = Pt(7)
                in_code = False
            index += 1
            continue

        if in_code:
            code_lines.append(line)
            index += 1
            continue

        if stripped.startswith("|"):
            index = parse_table(lines, index, document)
            continue

        heading = re.match(r"^(#{1,3})\s+(.+)$", stripped)
        if heading:
            level = len(heading.group(1))
            paragraph = document.add_heading(heading.group(2), level=level)
            if level == 1:
                paragraph.alignment = WD_ALIGN_PARAGRAPH.CENTER
            index += 1
            continue

        if stripped == "---":
            paragraph = document.add_paragraph()
            p_pr = paragraph._p.get_or_add_pPr()
            p_bdr = OxmlElement("w:pBdr")
            bottom = OxmlElement("w:bottom")
            bottom.set(qn("w:val"), "single")
            bottom.set(qn("w:sz"), "6")
            bottom.set(qn("w:color"), "99F6E4")
            p_bdr.append(bottom)
            p_pr.append(p_bdr)
            index += 1
            continue

        if not stripped:
            index += 1
            continue

        quote = re.match(r"^>\s?(.*)$", stripped)
        if quote:
            paragraph = document.add_paragraph()
            paragraph.paragraph_format.left_indent = Inches(0.3)
            paragraph.paragraph_format.right_indent = Inches(0.2)
            run = paragraph.add_run(quote.group(1))
            run.italic = True
            run.font.color.rgb = RGBColor(15, 118, 110)
            index += 1
            continue

        bullet = re.match(r"^-\s+(.+)$", stripped)
        if bullet:
            paragraph = document.add_paragraph(style="List Bullet")
            add_inline_markdown(paragraph, bullet.group(1))
            index += 1
            continue

        numbered = re.match(r"^\d+\.\s+(.+)$", stripped)
        if numbered:
            paragraph = document.add_paragraph(style="List Number")
            add_inline_markdown(paragraph, numbered.group(1))
            index += 1
            continue

        paragraph = document.add_paragraph()
        add_inline_markdown(paragraph, stripped)
        index += 1

    footer = document.sections[0].footer.paragraphs[0]
    footer.alignment = WD_ALIGN_PARAGRAPH.CENTER
    footer.add_run("AURA Complete Project Understanding and Viva Defense Report")
    document.save(OUTPUT)
    print(OUTPUT)


if __name__ == "__main__":
    build()
