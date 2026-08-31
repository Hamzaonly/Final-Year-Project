from pathlib import Path

from docx import Document
from docx.enum.section import WD_SECTION
from docx.enum.table import WD_CELL_VERTICAL_ALIGNMENT, WD_ROW_HEIGHT_RULE
from docx.enum.text import WD_ALIGN_PARAGRAPH, WD_BREAK, WD_LINE_SPACING
from docx.oxml import OxmlElement
from docx.oxml.ns import qn
from docx.shared import Inches, Pt, RGBColor


OUTPUT = Path(__file__).resolve().parents[1] / "AURA_Functional_Requirements.docx"


PAGE_1 = [
    ("FR-01", "Candidate", "The system shall allow a new candidate to create an account using a full name, email address, and password."),
    ("FR-02", "System", "The system shall validate registration data, reject invalid or duplicate accounts, create the corresponding user profile, and display a meaningful error when registration fails."),
    ("FR-03", "System", "The system shall send an email-verification link after email/password registration and shall restrict protected AI interview features until the email has been verified."),
    ("FR-04", "Candidate", "The system shall allow a registered candidate to sign in using email/password credentials or Google sign-in and shall establish an authenticated session after successful verification."),
    ("FR-05", "Candidate", "The system shall provide a forgotten-password workflow that sends a password-reset message to the registered email address."),
    ("FR-06", "Candidate", "The system shall allow an authenticated candidate to view the stored profile, update the display name, and sign out; the registered email address shall remain read-only."),
    ("FR-07", "System", "The system shall protect the dashboard, profile, interview, results, history, and administration routes and shall redirect unauthenticated or unauthorized users appropriately."),
    ("FR-08", "System", "The system shall create or retrieve the candidate’s practice-credit balance, display the remaining balance, and prevent a new live session when no credits remain."),
    ("FR-09", "Candidate", "The system shall allow the candidate to specify the target job role, industry or sector, and key skills or technologies; the job role shall be required before proceeding."),
    ("FR-10", "Candidate", "The system shall preserve the entered setup information while the candidate moves forward or backward through the multi-step interview-configuration process."),
]


PAGE_2 = [
    ("FR-11", "Candidate", "The system shall accept an optional résumé in PDF or TXT format up to 8 MB and shall reject unsupported, unreadable, or oversized files with an explanatory message."),
    ("FR-12", "System", "The system shall extract the job role, industry, and key skills from an uploaded résumé and auto-fill the corresponding fields while allowing the candidate to review and edit the extracted values."),
    ("FR-13", "Candidate", "The system shall allow selection of Easy, Medium, or Hard difficulty and shall use the selected level to control the complexity and depth of generated questions."),
    ("FR-14", "Candidate", "The system shall allow selection of Technical, Behavioral, System Design, or Coding as the interview category."),
    ("FR-15", "Candidate", "The system shall allow the candidate to choose the number of questions from the supported session lengths and shall generate exactly that number for a full session."),
    ("FR-16", "Candidate", "The system shall allow selection of one of six interviewer personas and a compatible voice tone, and shall use these choices to influence wording, delivery, and feedback style."),
    ("FR-17", "System", "The system shall generate questions relevant to the selected role, industry, skills, difficulty, category, and persona, arranged as a coherent interview sequence."),
    ("FR-18", "System", "The system shall avoid duplicate or substantially repeated questions within the same interview and, when previous-question data is available, reduce repetition across sessions."),
    ("FR-19", "System", "The system shall use the Gemini service for question generation when available and shall automatically use the deterministic local generator when the service, API key, or network is unavailable."),
    ("FR-20", "System", "Before starting the interview, the system shall verify the credit balance, request camera and microphone permission, initialize the required analysis models, and report any unavailable input device."),
    ("FR-21", "System", "For every question, the system shall display the question, speak it through text-to-speech, show the current question number and interview state, and start answer capture only at the appropriate time."),
    ("FR-22", "Candidate", "During the session, the system shall provide controls to start or finish an answer, skip a question, mute the microphone, disable the camera, show or hide live analysis, adjust interview settings, and end the interview early with confirmation."),
]


PAGE_3 = [
    ("FR-23", "System", "The system shall capture the candidate’s spoken answer and produce a final transcript by reconciling browser speech-recognition output with server-mediated transcription when both are available."),
    ("FR-24", "Candidate", "For coding-category questions, the system shall display an in-browser code editor, allow language selection and code entry, and include the submitted solution in answer evaluation."),
    ("FR-25", "System", "The system shall detect prolonged silence or lack of response, provide a gentle prompt where appropriate, and allow the candidate to continue, finish, or skip without losing completed answers."),
    ("FR-26", "System", "The system shall analyze the webcam feed on the candidate’s device to derive facial expression, dominant emotion, eye-contact or gaze, blink-rate, and attention indicators."),
    ("FR-27", "System", "The system shall analyze pose and hand landmarks on the candidate’s device to derive posture quality and gesture-activity indicators."),
    ("FR-28", "System", "The system shall analyze speech delivery to calculate supported verbal metrics, including clarity, speaking pace, filler-word usage, energy, and related prosody indicators."),
    ("FR-29", "System", "The system shall evaluate each answer for relevance, clarity, and professionalism and shall generate a numeric score together with specific, actionable feedback."),
    ("FR-30", "System", "The system shall use Gemini-backed transcription and answer evaluation when available and shall automatically use local rule-based evaluation when the remote service fails."),
    ("FR-31", "System", "The system shall combine textual, audio, and video evidence into per-question and overall scores using the defined weighted scoring method."),
    ("FR-32", "System", "When a modality is unavailable or intentionally disabled, the system shall exclude that modality and dynamically redistribute its weight so that the candidate is not penalized for missing data."),
    ("FR-33", "System", "When the interview finishes or is ended early, the system shall calculate answered, skipped, and coverage values; finalize duration and aggregate metrics; create a complete session record; and deduct credits according to consumed live-practice time."),
    ("FR-34", "Candidate", "The system shall present a completed-session results page containing the overall score, textual, audio, and visual sub-scores, skill summaries, charts, and configuration details."),
]


PAGE_4 = [
    ("FR-35", "Candidate", "The system shall provide a per-question results breakdown containing the original question, transcript or submitted code, score, evaluation metrics, and improvement feedback."),
    ("FR-36", "Candidate", "The system shall allow the candidate to export the completed interview report as a downloadable PDF document."),
    ("FR-37", "System", "The system shall save a completed session locally without delay and synchronize it with Firestore when authenticated connectivity is available."),
    ("FR-38", "System", "When displaying results, the dashboard, or history, the system shall merge local and cloud records, remove duplicates by interview identifier, and use a locally cached record if cloud synchronization is incomplete."),
    ("FR-39", "Candidate", "The system shall display dashboard statistics including credits remaining, interviews completed, average score, recent improvement, total practice time, recent sessions, and aggregate skill performance."),
    ("FR-40", "Candidate", "The system shall provide an interview-history view through which the candidate can search or paginate past sessions, reopen a results report, and delete a selected record after confirmation."),
    ("FR-41", "System", "The system shall enforce per-user ownership so that a candidate can create, read, list, update where permitted, and delete only records associated with the authenticated user identifier."),
    ("FR-42", "System", "The system shall store only transcripts, evaluations, configuration values, scores, and aggregated telemetry; raw webcam video and raw audio shall not be persisted as part of an interview record."),
    ("FR-43", "Administrator", "The system shall grant the administration panel only to an authorized administrator and shall display overview statistics for users, interviews, recent activity, average performance, and total practice time."),
    ("FR-44", "Administrator", "The system shall allow an authorized administrator to search and inspect candidate accounts, view each candidate’s usage and interview summaries, browse all interview records, and open detailed evaluations."),
    ("FR-45", "Administrator", "The system shall allow an authorized administrator to set a candidate’s available practice-credit balance after validating the entered amount."),
    ("FR-46", "System", "For invalid input, denied permission, unavailable services, failed synchronization, or missing records, the system shall display an actionable error or limited-mode option without exposing another user’s data or discarding valid local progress."),
]


def set_cell_shading(cell, fill):
    tc_pr = cell._tc.get_or_add_tcPr()
    shading = tc_pr.find(qn("w:shd"))
    if shading is None:
        shading = OxmlElement("w:shd")
        tc_pr.append(shading)
    shading.set(qn("w:fill"), fill)


def set_cell_margins(cell, top=65, start=85, bottom=65, end=85):
    tc = cell._tc
    tc_pr = tc.get_or_add_tcPr()
    tc_mar = tc_pr.first_child_found_in("w:tcMar")
    if tc_mar is None:
        tc_mar = OxmlElement("w:tcMar")
        tc_pr.append(tc_mar)
    for margin, value in (("top", top), ("start", start), ("bottom", bottom), ("end", end)):
        node = tc_mar.find(qn(f"w:{margin}"))
        if node is None:
            node = OxmlElement(f"w:{margin}")
            tc_mar.append(node)
        node.set(qn("w:w"), str(value))
        node.set(qn("w:type"), "dxa")


def set_repeat_table_header(row):
    tr_pr = row._tr.get_or_add_trPr()
    repeat = OxmlElement("w:tblHeader")
    repeat.set(qn("w:val"), "true")
    tr_pr.append(repeat)


def prevent_row_split(row):
    tr_pr = row._tr.get_or_add_trPr()
    cant_split = OxmlElement("w:cantSplit")
    tr_pr.append(cant_split)


def set_column_width(cell, width):
    cell.width = width
    tc_pr = cell._tc.get_or_add_tcPr()
    tc_w = tc_pr.find(qn("w:tcW"))
    if tc_w is None:
        tc_w = OxmlElement("w:tcW")
        tc_pr.append(tc_w)
    tc_w.set(qn("w:w"), str(int(width.inches * 1440)))
    tc_w.set(qn("w:type"), "dxa")


def style_run(run, size=10, bold=False, color="1F2937"):
    run.font.name = "Times New Roman"
    run._element.rPr.rFonts.set(qn("w:eastAsia"), "Times New Roman")
    run.font.size = Pt(size)
    run.font.bold = bold
    run.font.color.rgb = RGBColor.from_string(color)


def add_requirements_table(doc, rows):
    table = doc.add_table(rows=1, cols=3)
    table.autofit = False
    table.style = "Table Grid"

    widths = (Inches(0.65), Inches(1.05), Inches(5.25))
    headers = ("ID", "Actor", "Functional Requirement")
    header = table.rows[0]
    set_repeat_table_header(header)
    prevent_row_split(header)
    header.height_rule = WD_ROW_HEIGHT_RULE.AT_LEAST
    header.height = Inches(0.27)

    for index, (cell, label, width) in enumerate(zip(header.cells, headers, widths)):
        set_column_width(cell, width)
        set_cell_shading(cell, "1F4E5F")
        set_cell_margins(cell)
        cell.vertical_alignment = WD_CELL_VERTICAL_ALIGNMENT.CENTER
        paragraph = cell.paragraphs[0]
        paragraph.alignment = WD_ALIGN_PARAGRAPH.CENTER if index < 2 else WD_ALIGN_PARAGRAPH.LEFT
        paragraph.paragraph_format.space_after = Pt(0)
        paragraph.paragraph_format.line_spacing = 1
        style_run(paragraph.add_run(label), size=10, bold=True, color="FFFFFF")

    for row_number, (req_id, actor, statement) in enumerate(rows, start=1):
        row = table.add_row()
        prevent_row_split(row)
        row.height_rule = WD_ROW_HEIGHT_RULE.AT_LEAST
        row.height = Inches(0.32)
        for cell, value, width, align in zip(
            row.cells,
            (req_id, actor, statement),
            widths,
            (WD_ALIGN_PARAGRAPH.CENTER, WD_ALIGN_PARAGRAPH.CENTER, WD_ALIGN_PARAGRAPH.JUSTIFY),
        ):
            set_column_width(cell, width)
            set_cell_margins(cell)
            cell.vertical_alignment = WD_CELL_VERTICAL_ALIGNMENT.CENTER
            if row_number % 2 == 0:
                set_cell_shading(cell, "F3F6F7")
            paragraph = cell.paragraphs[0]
            paragraph.alignment = align
            paragraph.paragraph_format.space_after = Pt(0)
            paragraph.paragraph_format.line_spacing = 1
            style_run(paragraph.add_run(value), size=9.5, bold=(cell is row.cells[0]))

    doc.add_paragraph().paragraph_format.space_after = Pt(0)


def add_heading(doc, text, level=2):
    paragraph = doc.add_paragraph()
    paragraph.style = doc.styles["Heading 2"] if level == 2 else doc.styles["Heading 3"]
    paragraph.paragraph_format.keep_with_next = True
    paragraph.paragraph_format.space_before = Pt(3 if level == 2 else 2)
    paragraph.paragraph_format.space_after = Pt(3)
    run = paragraph.add_run(text)
    style_run(run, size=12 if level == 2 else 11, bold=True, color="173B46")
    return paragraph


def add_body(doc, text, after=4):
    paragraph = doc.add_paragraph()
    paragraph.alignment = WD_ALIGN_PARAGRAPH.JUSTIFY
    paragraph.paragraph_format.line_spacing_rule = WD_LINE_SPACING.SINGLE
    paragraph.paragraph_format.space_after = Pt(after)
    run = paragraph.add_run(text)
    style_run(run, size=10.5)
    return paragraph


def add_page_break(doc):
    paragraph = doc.add_paragraph()
    paragraph.paragraph_format.space_after = Pt(0)
    paragraph.add_run().add_break(WD_BREAK.PAGE)


def add_page_header(doc):
    section = doc.sections[0]
    header = section.header
    table = header.add_table(rows=1, cols=2, width=Inches(6.95))
    table.autofit = False
    table.columns[0].width = Inches(3.2)
    table.columns[1].width = Inches(3.75)
    left, right = table.rows[0].cells
    left.text = ""
    right.text = ""
    p_left = left.paragraphs[0]
    p_right = right.paragraphs[0]
    p_right.alignment = WD_ALIGN_PARAGRAPH.RIGHT
    style_run(p_left.add_run("Chapter 2: System Analysis"), size=9, color="64748B")
    style_run(p_right.add_run("AI Powered Mock Interviewer"), size=9, color="64748B")

    footer = section.footer
    paragraph = footer.paragraphs[0]
    paragraph.alignment = WD_ALIGN_PARAGRAPH.CENTER
    run = paragraph.add_run()
    style_run(run, size=9, color="64748B")
    fld_char_1 = OxmlElement("w:fldChar")
    fld_char_1.set(qn("w:fldCharType"), "begin")
    instr_text = OxmlElement("w:instrText")
    instr_text.set(qn("xml:space"), "preserve")
    instr_text.text = " PAGE "
    fld_char_2 = OxmlElement("w:fldChar")
    fld_char_2.set(qn("w:fldCharType"), "end")
    run._r.append(fld_char_1)
    run._r.append(instr_text)
    run._r.append(fld_char_2)


def configure_document(doc):
    section = doc.sections[0]
    section.page_width = Inches(8.5)
    section.page_height = Inches(11)
    section.top_margin = Inches(0.72)
    section.bottom_margin = Inches(0.68)
    section.left_margin = Inches(0.78)
    section.right_margin = Inches(0.77)
    section.header_distance = Inches(0.28)
    section.footer_distance = Inches(0.30)

    normal = doc.styles["Normal"]
    normal.font.name = "Times New Roman"
    normal._element.rPr.rFonts.set(qn("w:eastAsia"), "Times New Roman")
    normal.font.size = Pt(10.5)

    for style_name in ("Heading 1", "Heading 2", "Heading 3"):
        style = doc.styles[style_name]
        style.font.name = "Times New Roman"
        style._element.rPr.rFonts.set(qn("w:eastAsia"), "Times New Roman")

    props = doc.core_properties
    props.title = "AURA Functional Requirements"
    props.subject = "Thesis-ready functional requirements for the AI-Powered Mock Interviewer"
    props.author = "Hamza Amin and Muhammad Ibrahim"
    props.keywords = "AURA, functional requirements, AI mock interviewer, thesis"


def main():
    doc = Document()
    configure_document(doc)
    add_page_header(doc)

    title = doc.add_paragraph()
    title.paragraph_format.space_after = Pt(4)
    title.paragraph_format.keep_with_next = True
    run = title.add_run("2.1 Functional Requirements")
    style_run(run, size=15, bold=True, color="173B46")

    add_body(
        doc,
        "Functional requirements define the services, responses, and processing behavior that the AI-Based Unified Rehearsal Assistant (AURA) must provide. They translate the project scope and use cases into clear, verifiable statements. Each requirement is assigned a unique identifier so that it can be traced to design components and test cases.",
        after=3,
    )
    add_body(
        doc,
        "The primary actor is the Candidate. Supporting services include Firebase Authentication and Firestore for identity and persistence, Gemini for generative processing, and the browser’s speech and MediaPipe runtimes for live analysis. An Authorized Administrator manages system-level usage and practice credits. The word “shall” indicates mandatory behavior of the implemented system.",
        after=4,
    )

    add_heading(doc, "2.1.1 User Authentication, Account, and Initial Setup")
    add_requirements_table(doc, PAGE_1)

    add_heading(doc, "2.1.2 Interview Configuration and Question Generation")
    add_requirements_table(doc, PAGE_2)

    add_heading(doc, "2.1.3 Live Interview, Analysis, and Scoring")
    add_requirements_table(doc, PAGE_3)

    add_heading(doc, "2.1.4 Results, History, Persistence, and Administration")
    add_requirements_table(doc, PAGE_4)

    add_heading(doc, "2.1.5 Requirement Acceptance")
    add_body(
        doc,
        "A functional requirement is considered satisfied when its stated behavior can be demonstrated through the user interface or verified through the corresponding service, repository, security-rule, or API test. The identifiers FR-01 to FR-46 may therefore be reused in the testing chapter to establish direct traceability between requirements and test cases.",
        after=0,
    )

    doc.save(OUTPUT)
    print(OUTPUT)


if __name__ == "__main__":
    main()
