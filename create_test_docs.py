import fitz
import zipfile
import os

def create_digital_pdf(filename):
    print(f"Creating digital PDF: {filename}")
    doc = fitz.open()
    page = doc.new_page()
    rect = fitz.Rect(50, 50, 550, 800)
    text = """
John Doe
Software Engineer
Email: john.doe@example.com

Summary
Passionate software developer with 5+ years of experience in building modern web applications.

Skills
JavaScript, Node.js, Express, Python, PyMuPDF, Docker, HTML, CSS.

Experience
Senior Developer at Tech Corp (2022 - Present)
- Designed and built scalable backend APIs.
- Migrated legacy services to Node.js microservices.

Education
Bachelor of Science in Computer Science
University of Technology (2015 - 2019)
"""
    page.insert_textbox(rect, text, fontsize=12)
    doc.save(filename)
    doc.close()

def create_scanned_pdf(source_pdf, output_pdf):
    print(f"Creating scanned PDF: {output_pdf} from {source_pdf}")
    if not os.path.exists(source_pdf):
        create_digital_pdf(source_pdf)
        
    doc = fitz.open()
    temp_doc = fitz.open(source_pdf)
    temp_page = temp_doc[0]
    
    # Render page to image at 150 DPI
    pix = temp_page.get_pixmap(dpi=150)
    img_bytes = pix.tobytes("png")
    
    scanned_page = doc.new_page(width=temp_page.rect.width, height=temp_page.rect.height)
    scanned_page.insert_image(scanned_page.rect, stream=img_bytes)
    
    doc.save(output_pdf)
    doc.close()
    temp_doc.close()

def create_docx(filename):
    print(f"Creating minimal DOCX: {filename}")
    # Content Types XML
    content_types_xml = """<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
  <Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
  <Default Extension="xml" ContentType="application/xml"/>
  <Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/>
</Types>"""

    # Relationships XML
    rels_xml = """<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/>
</Relationships>"""

    # Word Document XML
    document_xml = """<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">
  <w:body>
    <w:p><w:r><w:t>Jane Smith</w:t></w:r></w:p>
    <w:p><w:r><w:t>Product Manager</w:t></w:r></w:p>
    <w:p><w:r><w:t>Summary</w:t></w:r></w:p>
    <w:p><w:r><w:t>Experienced product leader with a track record of launching successful mobile applications.</w:t></w:r></w:p>
    <w:p><w:r><w:t>Skills</w:t></w:r></w:p>
    <w:p><w:r><w:t>Product Strategy, Agile, Scrum, JIRA, Roadmap, SQL, JavaScript.</w:t></w:r></w:p>
    <w:p><w:r><w:t>Experience</w:t></w:r></w:p>
    <w:p><w:r><w:t>Product Manager at AppCorp (2020 - 2023)</w:t></w:r></w:p>
    <w:p><w:r><w:t>- Led a cross-functional team of 8 engineers and 2 designers.</w:t></w:r></w:p>
    <w:p><w:r><w:t>Education</w:t></w:r></w:p>
    <w:p><w:r><w:t>MBA from Business School (2018 - 2020)</w:t></w:r></w:p>
  </w:body>
</w:document>"""

    with zipfile.ZipFile(filename, 'w') as docx:
        docx.writestr('[Content_Types].xml', content_types_xml)
        docx.writestr('_rels/.rels', rels_xml)
        docx.writestr('word/document.xml', document_xml)

if __name__ == "__main__":
    create_digital_pdf("test_digital.pdf")
    create_scanned_pdf("test_digital.pdf", "test_scanned.pdf")
    create_docx("test_document.docx")
    print("All test documents generated successfully!")
