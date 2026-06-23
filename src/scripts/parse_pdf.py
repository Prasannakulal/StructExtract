import fitz  # PyMuPDF
import pytesseract
from PIL import Image
import sys
import io
import os

def extract_text_from_pdf(pdf_path):
    doc = fitz.open(pdf_path)
    text = ""
    
    # 1. Try to extract digital text first
    for page_num in range(len(doc)):
        page = doc[page_num]
        page_text = page.get_text()
        if page_text:
            text += page_text + "\n"
            
    # Clean whitespace to check if the digital text is empty or near-empty
    cleaned_text = text.strip()
    
    # 2. If digital text is insufficient (e.g., less than 100 characters), trigger OCR
    if len(cleaned_text) < 100:
        ocr_text = ""
        for page_num in range(len(doc)):
            page = doc[page_num]
            # Render page as image (pixmap) with 150 DPI for balance of speed and accuracy
            pix = page.get_pixmap(dpi=150)
            # Convert pixmap bytes to PIL Image
            img_data = pix.tobytes("png")
            img = Image.open(io.BytesIO(img_data))
            
            # Run Tesseract OCR on the page image
            try:
                page_ocr_text = pytesseract.image_to_string(img)
                ocr_text += page_ocr_text + "\n"
            except Exception as e:
                sys.stderr.write(f"OCR Warning: Failed to OCR page {page_num + 1}. Error: {str(e)}\n")
                
        # If we successfully extracted any OCR text, use it
        if ocr_text.strip():
            text = ocr_text

    return text

if __name__ == "__main__":
    if len(sys.argv) < 2:
        sys.stderr.write("Error: PDF path argument missing.\n")
        sys.exit(1)
        
    pdf_path = sys.argv[1]
    if not os.path.exists(pdf_path):
        sys.stderr.write(f"Error: File not found at {pdf_path}\n")
        sys.exit(1)
        
    try:
        extracted = extract_text_from_pdf(pdf_path)
        sys.stdout.write(extracted)
    except Exception as e:
        sys.stderr.write(f"Error processing PDF: {str(e)}\n")
        sys.exit(1)
