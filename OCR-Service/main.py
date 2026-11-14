import os
import cv2
import re
import numpy as np
from fastapi import FastAPI, UploadFile, File
from paddleocr import PaddleOCR
from plates import find_plates, tokens_from_paddle

# =========================
# STABILITY CONFIG
# =========================
os.environ["FLAGS_enable_pir_api"] = "0"
os.environ["FLAGS_enable_new_ir"] = "0"
os.environ["FLAGS_use_mkldnn"] = "0"
os.environ["PADDLE_DISABLE_MKLDNN"] = "1"
os.environ["CUDA_VISIBLE_DEVICES"] = "-1"

app = FastAPI()

ocr = PaddleOCR(
    use_angle_cls=True,
    lang="en",
    show_log=False,
    det_db_box_thresh=0.35,        # 🔥 Slightly lower for edge detection
    det_db_unclip_ratio=1.8        # 🔥 INCREASED - catches edge digits
)

# =========================
# IMAGE PREPROCESSING (BALANCED)
# =========================
# Padding added by preprocess(); subtracted again so plate boxes match the original image.
PAD_TOP = 20
PAD_LEFT = 40

def preprocess(img):
    """
    BALANCED preprocessing:
    - Light texture reduction
    - Preserve digit details
    - Enhance contrast
    - NO aggressive thresholding
    """
    
    gray = cv2.cvtColor(img, cv2.COLOR_BGR2GRAY)
    
    # 🔥 LIGHT bilateral filter (doesn't destroy digits)
    gray = cv2.bilateralFilter(gray, 5, 50, 50)
    
    # Light padding (INCREASED right padding to catch last digit)
    gray = cv2.copyMakeBorder(
        gray,
        PAD_TOP, 20, PAD_LEFT, 60,  # 🔥 More right padding (60 instead of 30)
        cv2.BORDER_CONSTANT,
        value=255
    )
    
    # 🔥 CLAHE for contrast (the REAL enhancer)
    clahe = cv2.createCLAHE(clipLimit=1.5, tileGridSize=(8, 8))
    gray = clahe.apply(gray)
    
    # Light Gaussian blur for smoothing
    gray = cv2.GaussianBlur(gray, (3, 3), 0)
    
    # 🔥 NO aggressive thresholding - PaddleOCR handles grayscale well
    
    return gray

# =========================
# LINE RECONSTRUCTION (IMPROVED)
# =========================
def reconstruct_text(result):
    """
    Improved text reconstruction:
    - Handles any character position
    - Groups by spatial proximity
    - Maintains reading order
    """

    if not result or not result[0]:
        return "", []

    all_tokens = []

    # Extract all detected tokens
    for line in result:
        for word in line:
            bbox = word[0]
            text = word[1][0]
            conf = word[1][1]

            # Get bounding box center
            x_center = (bbox[0][0] + bbox[2][0]) / 2
            y_center = (bbox[0][1] + bbox[2][1]) / 2
            
            # 🔥 LOWER confidence threshold (accept more detections)
            if conf < 0.2:
                continue

            all_tokens.append({
                'x': x_center,
                'y': y_center,
                'text': text,
                'conf': conf,
                'bbox': bbox
            })

    if not all_tokens:
        return "", []

    # 🔥 Sort by position: left-to-right (x-axis) primarily
    # This is the REAL fix: characters are horizontally aligned
    all_tokens.sort(key=lambda t: (t['x'], t['y']))
    
    # Group by X-position proximity (characters in same row)
    lines = []
    current_line = [all_tokens[0]]
    
    for token in all_tokens[1:]:
        # If x-position is close AND y-position is similar, same line
        x_gap = token['x'] - current_line[-1]['x']
        y_gap = abs(token['y'] - current_line[-1]['y'])
        
        # Same line if: x-gap is reasonable AND y-positions align
        if x_gap > 0 and x_gap < 250 and y_gap < 30:
            current_line.append(token)
        else:
            # New line
            if current_line:
                lines.append(current_line)
            current_line = [token]
    
    if current_line:
        lines.append(current_line)
    
    # Sort within lines (shouldn't need to, but just in case)
    for line in lines:
        line.sort(key=lambda t: t['x'])
    
    # Build final text
    full_text = ""
    all_confs = []
    
    for line in lines:
        for token in line:
            full_text += token['text']
            all_confs.append(token['conf'])
        # Optionally add line break
        # full_text += "\n"
    
    return full_text, all_confs

# =========================
# OCR CORE
# =========================
def run_ocr(img):
    """
    Reads the plate number from a preprocessed image. Prefers the most confident plate-shaped
    line (see plates.py); falls back to every digit in the image for tight crops where the
    letters are unreadable, which is how this endpoint always behaved.
    """
    result = ocr.ocr(img, cls=True)

    plates = find_plates(tokens_from_paddle(result))
    if plates:
        return plates[0].digits, plates[0].confidence

    text, confs = reconstruct_text(result)
    text = re.sub(r"[^0-9]", "", text)
    avg_conf = np.mean(confs) if confs else 0.0
    return text, float(avg_conf)


def run_plate_detection(img):
    """Every plate candidate in a photo or video frame, boxes in original-image pixels."""
    result = ocr.ocr(preprocess(img), cls=True)
    plates = []
    for plate in find_plates(tokens_from_paddle(result)):
        x1, y1, x2, y2 = plate.box
        plate.box = [max(x1 - PAD_LEFT, 0), max(y1 - PAD_TOP, 0), max(x2 - PAD_LEFT, 0), max(y2 - PAD_TOP, 0)]
        plates.append(plate.to_dict())
    return plates

# =========================
# API ENDPOINT
# =========================
@app.post("/ocr")
async def extract_text(file: UploadFile = File(...)):
    """
    Extract numbers from image with flexible positioning
    """
    
    try:
        image_bytes = await file.read()
        
        np_arr = np.frombuffer(image_bytes, np.uint8)
        img = cv2.imdecode(np_arr, cv2.IMREAD_COLOR)
        
        if img is None:
            return {"success": False, "error": "Invalid image format"}
        
        # Preprocess
        processed = preprocess(img)
        
        # Run OCR
        text, confidence = run_ocr(processed)
        
        if not text:
            return {
                "success": False,
                "error": "No text detected",
                "confidence": confidence
            }
        
        return {
            "success": True,
            "text": text,
            "confidence": confidence
        }
    
    except Exception as e:
        return {"success": False, "error": str(e)}


@app.post("/plates")
async def detect_plates(file: UploadFile = File(...)):
    """
    All number-plate candidates in an image (e.g. a street photo or video frame), most
    confident first: [{text, letters, digits, confidence, box: [x1, y1, x2, y2]}].
    """
    try:
        img = cv2.imdecode(np.frombuffer(await file.read(), np.uint8), cv2.IMREAD_COLOR)
        if img is None:
            return {"success": False, "error": "Invalid image format", "plates": []}
        return {"success": True, "plates": run_plate_detection(img)}
    except Exception as e:
        return {"success": False, "error": str(e), "plates": []}


# =========================
# TESTING (Optional)
# =========================
if __name__ == "__main__":
    import sys
    
    if len(sys.argv) > 1:
        test_img = cv2.imread(sys.argv[1])
        if test_img is not None:
            processed = preprocess(test_img)
            text, conf = run_ocr(processed)
            print(f"✅ Detected: {text}")
            print(f"📊 Confidence: {conf:.2%}")
        else:
            print("❌ Failed to load image")