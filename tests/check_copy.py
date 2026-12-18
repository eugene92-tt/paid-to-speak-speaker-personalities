"""Compare the static copy and data with the original Word brief. Standard library only."""
from html.parser import HTMLParser
import json
from pathlib import Path
import re
import sys
import xml.etree.ElementTree as ET
from zipfile import ZipFile


class Text(HTMLParser):
    def __init__(self):
        super().__init__()
        self.parts = []

    def handle_data(self, data):
        self.parts.append(data)


root = Path(__file__).resolve().parents[1]
source = Path(sys.argv[1]) if len(sys.argv) > 1 else next(root.glob("Pre-Programme-*.docx"))
with ZipFile(source) as doc:
    tree = ET.fromstring(doc.read("word/document.xml"))

lines = []
for paragraph in tree.findall(".//{*}p"):
    parts = []
    for node in paragraph.iter():
        if node.tag.endswith("}t"):
            parts.append(node.text or "")
        elif node.tag.endswith("}br"):
            parts.append("\n")
    lines.extend(line.strip() for line in "".join(parts).splitlines() if line.strip())

section = lines[lines.index("3. The 10 Assessment Questions")+1:
                lines.index("4. Assessment Scoring & Results Logic")]
data = (root / "public/js/questions.js").read_text(encoding="utf-8")
questions = json.loads(data.split("const assessmentQuestions = ", 1)[1].strip().removesuffix(";"))
assert len(questions) == 10 and len(section) == 50
for n, q in enumerate(questions, 1):
    expected = section[(n-1)*5:n*5]
    assert q["id"] == f"Q{n}"
    assert list(q["choices"]) == list("ABCD")
    actual = [f'Question {n}: {q["prompt"]}'] + [f"{k}. {v}" for k, v in q["choices"].items()]
    assert actual == expected, (actual, expected)
print("PASS  All 10 prompts and 40 labelled choices match in wording and sequence.")

parser = Text()
parser.feed((root / "public/index.html").read_text(encoding="utf-8"))
landing = re.sub(r"\s+", " ", " ".join(parser.parts))
copy = [lines[lines.index(label)+1] for label in ("MAIN HEADLINE:", "SUBHEADLINE:")]
copy += [next(line for line in lines if line.startswith("Call to Action: ")).split(": ", 1)[1]]
copy += lines[lines.index("Supporting messages:")+1:lines.index("2. The Four Speaker Personalities")]
assert len(copy) == 8
for item in copy:
    assert item in landing, item
names = next(line for line in lines if line.startswith("Photos/names of ")).split(" of ", 1)[1]
for name in re.split(", | and ", names.rstrip(".")):
    assert name in landing, name
assert "Photo placeholder" not in landing
print("PASS  Headline, subheadline, CTA, five supporting messages and four approved speaker names.")
